'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, Send } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

interface MoveDraftItem {
  id: string
  part_name: string
  type_carton: string
  lot_no: string | null
  location_name: string | null
  new_location_name: string | null
  qty: number
  remark: string | null
}

export default function MovePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)

  const [stocks, setStocks] = useState<StockBoxRow[]>([])
  const [locations, setLocations] = useState<any[]>([])

  const [docNo, setDocNo] = useState('')
  const [partName, setPartName] = useState('')
  const [lotNo, setLotNo] = useState('')
  const [locationName, setLocationName] = useState('')
  const [newLocationName, setNewLocationName] = useState('')
  const [qty, setQty] = useState<number>(1)
  const [remark, setRemark] = useState('')
  const [timestamp, setTimestamp] = useState('')

  const [items, setItems] = useState<MoveDraftItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    setUser(JSON.parse(raw))

    setTimestamp(formatThaiTimestamp(new Date()))

    const init = async () => {
      setDocNo(await generateDocNumber('ย้ายตำแหน่ง'))
      const [{ data: sb }, { data: loc }] = await Promise.all([
        supabase
          .from('stock_box')
          .select('*')
          .gt('qty_balance', 0)
          .order('lot_no', { ascending: true }),
        supabase.from('locations').select('*').order('location_name'),
      ])
      if (sb) setStocks(sb as StockBoxRow[])
      if (loc) setLocations(loc)
    }
    init()

    const timer = setInterval(() => setTimestamp(formatThaiTimestamp(new Date())), 1000)
    return () => {
      clearInterval(timer)
      unsubscribe()
    }
  }, [router])

  const partOptions = useMemo(
    () => Array.from(new Set(stocks.map((s) => s.part_name))),
    [stocks]
  )

  const lotOptions = useMemo(() => {
    if (!partName) return []
    return Array.from(
      new Set(stocks.filter((s) => s.part_name === partName).map((s) => s.lot_no))
    ).sort()
  }, [stocks, partName])

  const locationOptions = useMemo(() => {
    if (!partName || !lotNo) return []
    return stocks.filter((s) => s.part_name === partName && s.lot_no === lotNo)
  }, [stocks, partName, lotNo])

  const selectedRow = useMemo(
    () =>
      stocks.find(
        (s) =>
          s.part_name === partName &&
          s.lot_no === lotNo &&
          s.location_name === locationName
      ) || null,
    [stocks, partName, lotNo, locationName]
  )

  const handlePartSelect = (val: string) => {
    setPartName(val)
    const lots = Array.from(
      new Set(stocks.filter((s) => s.part_name === val).map((s) => s.lot_no))
    ).sort()
    const firstLot = lots[0] || ''
    setLotNo(firstLot)
    const firstLoc =
      stocks.find((s) => s.part_name === val && s.lot_no === firstLot)?.location_name || ''
    setLocationName(firstLoc)
  }

  const handleLotSelect = (val: string) => {
    setLotNo(val)
    const firstLoc =
      stocks.find((s) => s.part_name === partName && s.lot_no === val)?.location_name || ''
    setLocationName(firstLoc)
  }

  const resetFormFields = () => {
    setPartName('')
    setLotNo('')
    setLocationName('')
    setNewLocationName('')
    setQty(1)
    setRemark('')
    setEditingId(null)
  }

  const buildCurrentItem = (id: string): MoveDraftItem => ({
    id,
    part_name: partName || '-',
    type_carton: selectedRow?.type_carton || '-',
    lot_no: lotNo || null,
    location_name: locationName || null,
    new_location_name: newLocationName.trim().toUpperCase() || null,
    qty: Number(qty) || 1,
    remark: remark.trim() || null,
  })

  const handleSaveDraftItem = () => {
    if (editingId) {
      setItems((prev) =>
        prev.map((row) => (row.id === editingId ? buildCurrentItem(editingId) : row))
      )
      setToast({ msg: 'อัปเดตรายการย้ายตำแหน่งที่เลือกเรียบร้อยแล้ว', type: 'success' })
      resetFormFields()
      return
    }

    const newItem = buildCurrentItem(`${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
    setItems((prev) => [...prev, newItem])
    setToast({ msg: 'เพิ่มรายการย้ายตำแหน่งเข้ารอ อนุมัติแล้ว', type: 'success' })
    resetFormFields()
  }

  const handleEditItem = (row: MoveDraftItem) => {
    setEditingId(row.id)
    setPartName(row.part_name === '-' ? '' : row.part_name)
    setLotNo(row.lot_no || '')
    setLocationName(row.location_name || '')
    setNewLocationName(row.new_location_name || '')
    setQty(row.qty)
    setRemark(row.remark || '')
  }

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id))
    if (editingId === id) resetFormFields()
  }

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setConfirmOpen(true)
  }

  const handleConfirmSend = async () => {
    if (!user) return
    const listToSend: MoveDraftItem[] =
      items.length > 0 ? items : [buildCurrentItem('single')]

    setSaving(true)
    const activeDocNo = docNo || (await generateDocNumber('ย้ายตำแหน่ง'))

    const payload = listToSend.map((row) => ({
      doc_no: activeDocNo,
      tx_type: 'MOVE',
      part_name: row.part_name,
      type_carton: row.type_carton,
      lot_no: row.lot_no,
      location_name: row.location_name,
      new_location_name: row.new_location_name,
      qty: row.qty,
      remark: row.remark,
      sub_type: 'ย้ายตำแหน่ง',
      status: 'PENDING',
      created_by: user.username,
    }))

    const { error } = await supabase.from('pending_transactions').insert(payload)

    setSaving(false)
    setConfirmOpen(false)

    if (error) {
      setToast({ msg: `ส่งรายการไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    setItems([])
    resetFormFields()
    setDocNo(await generateDocNumber('ย้ายตำแหน่ง'))

    setToast({
      msg: `ส่งเลขที่ ${activeDocNo} (${payload.length} รายการ) สถานะ รอ อนุมัติเรียบร้อยแล้ว`,
      type: 'success',
    })
    setTimeout(() => router.push('/dashboard'), 900)
  }

  const totalCount = items.length > 0 ? items.length : 1

  const inputCls = `w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-indigo-500'
      : 'bg-slate-50/70 border-slate-200 text-slate-800 focus:bg-white focus:border-indigo-500'
  }`
  const roCls = `w-full px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-not-allowed select-none ${
    darkMode
      ? 'bg-slate-900 border-slate-700/80 text-slate-400'
      : 'bg-slate-100 border-slate-200 text-slate-600'
  }`

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Navbar
          user={user}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
        />

        <div className="max-w-3xl mx-auto space-y-6">
          <div
            className={`rounded-2xl border p-6 sm:p-7 ${
              darkMode
                ? 'bg-slate-800/90 border-slate-700/80'
                : 'bg-white border-slate-200/80 shadow-2xs'
            }`}
          >
            <div className="mb-6">
              <h1 className="text-lg font-bold">3. ย้ายตำแหน่ง (Move Location)</h1>
              <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                เพิ่มหลายรายการภายใต้เลขที่เอกสารเดียวกันเพื่อทำรายงาน ข้อมูลจะบันทึกลงสต๊อกจริงเมื่อ Admin อนุมัติเท่านั้น
              </p>
            </div>

            <form onSubmit={handleOpenConfirm} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">MoveNO</label>
                  <input type="text" readOnly tabIndex={-1} value={docNo} className={roCls} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    ทำรายการล่าสุด
                  </label>
                  <input type="text" readOnly tabIndex={-1} value={timestamp} className={roCls} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">1. Carton Part</label>
                  <select
                    value={partName}
                    onChange={(e) => handlePartSelect(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- เลือก Part --</option>
                    {partOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5">2. Lot (FIFO)</label>
                  <select
                    value={lotNo}
                    onChange={(e) => handleLotSelect(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- เลือก Lot --</option>
                    {lotOptions.map((l, idx) => (
                      <option key={l} value={l}>
                        {idx === 0 ? `⭐ ${l} (เก่าสุด)` : l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5">3. Location ต้นทาง</label>
                  <select
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- เลือก Location --</option>
                    {locationOptions.map((r) => (
                      <option key={r.stock_box_id} value={r.location_name}>
                        {r.location_name} (เหลือ {r.qty_balance})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    Type Carton
                  </label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={selectedRow?.type_carton || '-'}
                    className={roCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">Lot</label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={lotNo || '-'}
                    className={roCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">Location</label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={locationName || '-'}
                    className={roCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    QtyBalance
                  </label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={selectedRow ? `${selectedRow.qty_balance} กล่อง` : '-'}
                    className={roCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">NewLocation</label>
                  <input
                    list="new-loc-list"
                    value={newLocationName}
                    onChange={(e) => setNewLocationName(e.target.value.toUpperCase())}
                    placeholder="ตำแหน่งใหม่"
                    className={inputCls}
                  />
                  <datalist id="new-loc-list">
                    {locations.map((l) => (
                      <option key={l.location_id} value={l.location_name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5">QTY</label>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5">Remark</label>
                  <input
                    type="text"
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveDraftItem}
                  className={`flex-1 py-3 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                    darkMode
                      ? 'bg-slate-700/80 border-slate-600 text-indigo-300 hover:bg-slate-700'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                  }`}
                >
                  <Plus size={17} />
                  {editingId ? 'บันทึกการแก้ไขรายการ' : 'เพิ่มรายการนี้เข้ารอ อนุมัติ'}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetFormFields}
                    className={`py-3 px-4 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                      darkMode
                        ? 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    ยกเลิกแก้ไข
                  </button>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  <Send size={16} />
                  {items.length > 0
                    ? `ส่งรายการทั้งหมด (${items.length} รายการ) • รอ อนุมัติ`
                    : 'ส่งรายการ • รอ อนุมัติ'}
                </button>
              </div>
            </form>
          </div>

          {items.length > 0 && (
            <div
              className={`rounded-2xl border p-5 sm:p-6 ${
                darkMode
                  ? 'bg-slate-800/90 border-slate-700/80'
                  : 'bg-white border-slate-200/80 shadow-2xs'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold">
                    รายการที่เพิ่มไว้ รอ อนุมัติ ({items.length} รายการ)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    เลขที่เอกสารรายงาน: <strong className="font-mono">{docNo}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setItems([])
                    resetFormFields()
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  ล้างทั้งหมด
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr
                      className={`border-b text-xs font-bold uppercase ${
                        darkMode
                          ? 'border-slate-700 text-slate-400'
                          : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Part / Lot</th>
                      <th className="py-2.5 px-3">จาก → ไป</th>
                      <th className="py-2.5 px-3 text-right">QTY</th>
                      <th className="py-2.5 px-3">Remark</th>
                      <th className="py-2.5 px-3 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y ${
                      darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
                    }`}
                  >
                    {items.map((row, index) => (
                      <tr
                        key={row.id}
                        className={
                          editingId === row.id
                            ? darkMode
                              ? 'bg-indigo-950/35'
                              : 'bg-indigo-50/80'
                            : ''
                        }
                      >
                        <td className="py-2.5 px-3 font-semibold">{index + 1}</td>
                        <td className="py-2.5 px-3 text-xs">
                          <div className="font-bold text-sm">{row.part_name}</div>
                          <div>
                            Lot: <b>{row.lot_no || '-'}</b>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs font-semibold">
                          {row.location_name || '-'} → {row.new_location_name || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold">{row.qty}</td>
                        <td className="py-2.5 px-3 text-xs">{row.remark || '-'}</td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditItem(row)}
                              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                              title="แก้ไขรายการ"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(row.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="ลบรายการ"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        darkMode={darkMode}
        title="ยืนยันการส่งรายการ รอ อนุมัติ"
        description={`ยืนยันส่งเลขที่เอกสาร "${docNo}" จำนวน ${totalCount} รายการ เข้าสถานะ รอ อนุมัติใช่หรือไม่? ข้อมูลจะบันทึกลงสต๊อกจริงต่อเมื่อ Admin อนุมัติแล้วเท่านั้น`}
        confirmText="ยืนยันส่ง รอ อนุมัติ"
        loading={saving}
        onConfirm={handleConfirmSend}
        onCancel={() => !saving && setConfirmOpen(false)}
      />

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}