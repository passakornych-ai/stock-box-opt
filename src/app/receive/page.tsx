'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, Send } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

interface ReceiveDraftItem {
  id: string
  lot_no: string
  part_name: string
  type_carton: string
  location_name: string
  qty: number
  sub_type: string
}

export default function ReceivePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)

  const [products, setProducts] = useState<any[]>([])
  const [typeCartons, setTypeCartons] = useState<any[]>([])
  const [locations, setLocations] = useState<any[]>([])

  const [docNo, setDocNo] = useState('')
  const [lotNo, setLotNo] = useState('')
  const [partName, setPartName] = useState('')
  const [typeCarton, setTypeCarton] = useState('-')
  const [locationName, setLocationName] = useState('')
  const [qty, setQty] = useState<number>(1)
  const [subType, setSubType] = useState('กล่องรับเข้าคลัง')
  const [timestamp, setTimestamp] = useState('')

  const [items, setItems] = useState<ReceiveDraftItem[]>([])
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

    const now = new Date()
    setLotNo(now.toISOString().split('T')[0])
    setTimestamp(formatThaiTimestamp(now))

    const init = async () => {
      setDocNo(await generateDocNumber('รับเข้าคลัง'))
      const [{ data: p }, { data: tc }, { data: loc }] = await Promise.all([
        supabase.from('products').select('*').order('part_name'),
        supabase.from('types_cartons').select('*').order('type_name'),
        supabase.from('locations').select('*').order('location_name'),
      ])
      if (p) setProducts(p)
      if (tc) setTypeCartons(tc)
      if (loc) setLocations(loc)
    }
    init()

    const timer = setInterval(() => setTimestamp(formatThaiTimestamp(new Date())), 1000)
    return () => {
      clearInterval(timer)
      unsubscribe()
    }
  }, [router])

  const handlePartChange = (val: string) => {
    setPartName(val)
    const found = products.find((item) => item.part_name === val)
    if (found?.type_name) setTypeCarton(found.type_name)
  }

  const resetFormFields = () => {
    setPartName('')
    setTypeCarton('-')
    setLocationName('')
    setQty(1)
    setSubType('กล่องรับเข้าคลัง')
    setEditingId(null)
  }

  const handleSaveDraftItem = () => {
    const fallbackLot = new Date().toISOString().split('T')[0]
    const cleanLoc = locationName.trim().toUpperCase() || '-'
    const cleanQty = Number(qty) || 1
    const cleanLot = lotNo || fallbackLot

    if (editingId) {
      setItems((prev) =>
        prev.map((row) =>
          row.id === editingId
            ? {
                ...row,
                lot_no: cleanLot,
                part_name: partName || '-',
                type_carton: typeCarton || '-',
                location_name: cleanLoc,
                qty: cleanQty,
                sub_type: subType || 'กล่องรับเข้าคลัง',
              }
            : row
        )
      )
      setToast({ msg: 'อัปเดตรายการที่เลือกเรียบร้อยแล้ว', type: 'success' })
      resetFormFields()
      return
    }

    const newItem: ReceiveDraftItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      lot_no: cleanLot,
      part_name: partName || '-',
      type_carton: typeCarton || '-',
      location_name: cleanLoc,
      qty: cleanQty,
      sub_type: subType || 'กล่องรับเข้าคลัง',
    }
    setItems((prev) => [...prev, newItem])
    setToast({ msg: 'เพิ่มรายการเข้ารอ อนุมัติแล้ว', type: 'success' })
    resetFormFields()
  }

  const handleEditItem = (row: ReceiveDraftItem) => {
    setEditingId(row.id)
    setLotNo(row.lot_no)
    setPartName(row.part_name === '-' ? '' : row.part_name)
    setTypeCarton(row.type_carton || '-')
    setLocationName(row.location_name === '-' ? '' : row.location_name)
    setQty(row.qty)
    setSubType(row.sub_type || 'กล่องรับเข้าคลัง')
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
    const fallbackLot = new Date().toISOString().split('T')[0]
    const listToSend: ReceiveDraftItem[] =
      items.length > 0
        ? items
        : [
            {
              id: 'single',
              lot_no: lotNo || fallbackLot,
              part_name: partName || '-',
              type_carton: typeCarton || '-',
              location_name: locationName.trim().toUpperCase() || '-',
              qty: Number(qty) || 1,
              sub_type: subType || 'กล่องรับเข้าคลัง',
            },
          ]

    setSaving(true)
    const activeDocNo = docNo || (await generateDocNumber('รับเข้าคลัง'))

    const payload = listToSend.map((row) => ({
      doc_no: activeDocNo,
      tx_type: 'RECEIVE',
      part_name: row.part_name,
      type_carton: row.type_carton,
      lot_no: row.lot_no,
      new_location_name: row.location_name,
      qty: row.qty,
      sub_type: row.sub_type,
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
    setDocNo(await generateDocNumber('รับเข้าคลัง'))

    setToast({
      msg: `ส่งเลขที่ ${activeDocNo} (${payload.length} รายการ) สถานะ รอ อนุมัติเรียบร้อยแล้ว`,
      type: 'success',
    })
    setTimeout(() => router.push('/dashboard'), 900)
  }

  const totalCount = items.length > 0 ? items.length : 1

  const inputCls = `w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-sky-500'
      : 'bg-slate-50/70 border-slate-200 text-slate-800 focus:bg-white focus:border-sky-500'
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
              <h1 className="text-lg font-bold">1. รับกล่องเข้าคลัง (Receive)</h1>
              <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                เพิ่มหลายรายการภายใต้เลขที่เอกสารเดียวกันเพื่อทำรายงาน ข้อมูลจะบันทึกลงสต๊อกจริงเมื่อ Admin อนุมัติเท่านั้น
              </p>
            </div>

            <form onSubmit={handleOpenConfirm} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    ReceiveNO (ล็อกไม่ให้แก้ไข)
                  </label>
                  <input type="text" readOnly tabIndex={-1} value={docNo} className={roCls} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    ทำรายการล่าสุด
                  </label>
                  <input type="text" readOnly tabIndex={-1} value={timestamp} className={roCls} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">Lot</label>
                  <input
                    type="date"
                    value={lotNo}
                    onChange={(e) => setLotNo(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Carton Part (Products)
                  </label>
                  <select
                    value={partName}
                    onChange={(e) => handlePartChange(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- เลือก Carton Part --</option>
                    {products.map((p) => (
                      <option key={p.product_id} value={p.part_name}>
                        {p.part_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Type Carton (Types_Cartons)
                  </label>
                  <select
                    value={typeCarton}
                    onChange={(e) => setTypeCarton(e.target.value)}
                    className={inputCls}
                  >
                    {typeCartons.map((tc) => (
                      <option key={tc.type_id} value={tc.type_name}>
                        {tc.type_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Location (Locations)
                  </label>
                  <input
                    list="loc-list"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value.toUpperCase())}
                    placeholder="พิมพ์หรือเลือก Location"
                    className={inputCls}
                  />
                  <datalist id="loc-list">
                    {locations.map((l) => (
                      <option key={l.location_id} value={l.location_name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <label className="block text-sm font-semibold mb-1.5">Type</label>
                  <select
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                    className={inputCls}
                  >
                    <option value="กล่องรับเข้าคลัง">กล่องรับเข้าคลัง</option>
                    <option value="กล่องนอกรายการ">กล่องนอกรายการ</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSaveDraftItem}
                  className={`flex-1 py-3 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                    darkMode
                      ? 'bg-slate-700/80 border-slate-600 text-sky-300 hover:bg-slate-700'
                      : 'bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100'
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
                  className="flex-1 py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm shadow-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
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
                      <th className="py-2.5 px-3">Lot</th>
                      <th className="py-2.5 px-3">Carton Part</th>
                      <th className="py-2.5 px-3">Type Carton</th>
                      <th className="py-2.5 px-3">Location</th>
                      <th className="py-2.5 px-3 text-right">QTY</th>
                      <th className="py-2.5 px-3">Type</th>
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
                              ? 'bg-sky-950/35'
                              : 'bg-sky-50/80'
                            : ''
                        }
                      >
                        <td className="py-2.5 px-3 font-semibold">{index + 1}</td>
                        <td className="py-2.5 px-3 font-mono text-xs">{row.lot_no}</td>
                        <td className="py-2.5 px-3 font-bold">{row.part_name}</td>
                        <td className="py-2.5 px-3">{row.type_carton}</td>
                        <td className="py-2.5 px-3">{row.location_name}</td>
                        <td className="py-2.5 px-3 text-right font-bold">{row.qty}</td>
                        <td className="py-2.5 px-3 text-xs">{row.sub_type}</td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditItem(row)}
                              className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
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