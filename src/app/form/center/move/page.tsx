'use client'
import { useEffect, useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Plus,
  Pencil,
  Trash2,
  Send,
  ChevronDown,
  ArrowLeft,
  Moon,
  Sun,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { insertIntoDetailTable } from '@/lib/detailSaver'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()
const FORM_CENTER_SESSION_KEY = 'form_center_session_user'

interface DraftMoveItem {
  id: string
  part_name: string
  type_carton: string
  lot_no: string
  location_name: string
  new_location_name: string
  qty: number
  remark: string
}

const getStockTypeCarton = (r?: StockBoxRow) =>
  r
    ? String(
        (r as any).type_name ||
          (r as any).type_carton ||
          (r as any).type_cartons ||
          '-'
      )
    : '-'

const getStockQty = (r?: StockBoxRow) =>
  r ? Number((r as any).qty_balance ?? (r as any).qty ?? 0) : 0

const getLocationName = (l: any) =>
  String(l?.location_name || l?.location || l?.name || '').trim()

interface ComboboxInputProps {
  value: string
  options: string[]
  placeholder: string
  darkMode: boolean
  disabled?: boolean
  onChange: (val: string) => void
}

function ComboboxInput({
  value,
  options,
  placeholder,
  darkMode,
  disabled = false,
  onChange,
}: ComboboxInputProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const filteredOptions = useMemo(() => {
    const q = value.trim().toLowerCase()
    if (!q) return options
    return options.filter((opt) => opt.toLowerCase().includes(q))
  }, [options, value])

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          type="text"
          disabled={disabled}
          value={value}
          onFocus={() => !disabled && setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full pr-9 pl-3.5 py-2.5 rounded-xl border text-sm outline-none transition disabled:opacity-50 ${
            darkMode
              ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-violet-500'
              : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-violet-500'
          }`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((prev) => !prev)}
          aria-label="เปิดรายการตัวเลือก"
          className={`absolute right-2 p-1 rounded-lg transition cursor-pointer disabled:opacity-50 ${
            darkMode
              ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60'
          }`}
        >
          <ChevronDown
            size={16}
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && !disabled && (
        <div
          className={`absolute z-30 mt-1.5 w-full max-h-56 overflow-y-auto rounded-xl border shadow-xl py-1 text-sm ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-100'
              : 'bg-white border-slate-200 text-slate-800'
          }`}
        >
          {filteredOptions.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-400">
              {options.length === 0
                ? 'ยังไม่มีข้อมูลในระบบ — พิมพ์ค่าใหม่ได้เลย'
                : `ไม่พบในรายการ — ใช้ค่าที่พิมพ์ "${value}" ได้เลย`}
            </div>
          ) : (
            filteredOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  onChange(opt)
                  setOpen(false)
                }}
                className={`w-full text-left px-3.5 py-2 text-sm transition cursor-pointer ${
                  value === opt
                    ? darkMode
                      ? 'bg-violet-900/50 text-violet-300 font-bold'
                      : 'bg-violet-50 text-violet-700 font-bold'
                    : darkMode
                    ? 'hover:bg-slate-700/70'
                    : 'hover:bg-slate-100'
                }`}
              >
                {opt}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default function FormCenterMovePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [docNo, setDocNo] = useState('')
  const [timestampText, setTimestampText] = useState('')

  const [stockRows, setStockRows] = useState<StockBoxRow[]>([])
  const [locationsMaster, setLocationsMaster] = useState<any[]>([])

  const [partName, setPartName] = useState('')
  const [lotNo, setLotNo] = useState('')
  const [locationName, setLocationName] = useState('')
  const [newLocationName, setNewLocationName] = useState('')
  const [qty, setQty] = useState<number | ''>(1)
  const [remark, setRemark] = useState('')

  const [items, setItems] = useState<DraftMoveItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadMasterData = async () => {
    const [{ data: st }, { data: lm }] = await Promise.all([
      supabase.from('stock_box').select('*'),
      supabase.from('locations').select('*'),
    ])
    if (st) {
      setStockRows((st as StockBoxRow[]).filter((r) => getStockQty(r) > 0))
    }
    if (lm) setLocationsMaster(lm)
  }

  useEffect(() => {
    setTimestampText(formatThaiTimestamp(new Date()))
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem(FORM_CENTER_SESSION_KEY)
    if (!raw) {
      router.replace('/form/center/login')
      return unsubscribe
    }

    try {
      setUser(JSON.parse(raw))
    } catch {
      localStorage.removeItem(FORM_CENTER_SESSION_KEY)
      router.replace('/form/center/login')
      return unsubscribe
    }

    loadMasterData()
    generateDocNumber('ย้ายตำแหน่ง').then(setDocNo)

    return unsubscribe
  }, [router])

  const partOptions = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => r.part_name && set.add(r.part_name))
    return Array.from(set).sort()
  }, [stockRows])

  const lotOptions = useMemo(() => {
    const qPart = partName.trim().toLowerCase()
    const matched = qPart
      ? stockRows.filter((r) => String(r.part_name || '').toLowerCase() === qPart)
      : stockRows
    const set = new Set<string>()
    matched.forEach((r) => r.lot_no && set.add(r.lot_no))
    return Array.from(set).sort()
  }, [stockRows, partName])

  const sourceLocationOptions = useMemo(() => {
    const qPart = partName.trim().toLowerCase()
    const qLot = lotNo.trim().toLowerCase()
    const matched = stockRows.filter(
      (r) =>
        (!qPart || String(r.part_name || '').toLowerCase() === qPart) &&
        (!qLot || String(r.lot_no || '').toLowerCase() === qLot)
    )
    const set = new Set<string>()
    matched.forEach((r) => r.location_name && set.add(r.location_name))
    return Array.from(set).sort()
  }, [stockRows, partName, lotNo])

  const targetLocationOptions = useMemo(() => {
    const set = new Set<string>()
    locationsMaster.forEach((l) => {
      const name = getLocationName(l).toUpperCase()
      if (name) set.add(name)
    })
    return Array.from(set).sort()
  }, [locationsMaster])

  const selectedStock = useMemo(() => {
    const qPart = partName.trim().toLowerCase()
    const qLot = lotNo.trim().toLowerCase()
    const qLoc = locationName.trim().toLowerCase()
    if (!qPart) return undefined
    return stockRows.find(
      (r) =>
        String(r.part_name || '').toLowerCase() === qPart &&
        (!qLot || String(r.lot_no || '').toLowerCase() === qLot) &&
        (!qLoc || String(r.location_name || '').toLowerCase() === qLoc)
    )
  }, [stockRows, partName, lotNo, locationName])

  const resetFormFields = () => {
    setPartName('')
    setLotNo('')
    setLocationName('')
    setNewLocationName('')
    setQty(1)
    setRemark('')
    setEditingId(null)
  }

  const handleAddOrUpdateItem = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPart = partName.trim()
    const cleanFromLoc = locationName.trim().toUpperCase()
    const cleanToLoc = newLocationName.trim().toUpperCase()
    const cleanQty = Number(qty) || 0

    if (!cleanPart || !cleanFromLoc || !cleanToLoc || cleanQty <= 0) {
      setToast({
        msg: 'กรุณากรอก Carton Part, Location เดิม, New Location และ QTY ให้ครบถ้วน',
        type: 'error',
      })
      return
    }

    if (cleanFromLoc === cleanToLoc) {
      setToast({
        msg: 'Location เดิม และ New Location ต้องไม่ซ้ำกัน',
        type: 'error',
      })
      return
    }

    const maxAvailable = getStockQty(selectedStock)
    if (selectedStock && cleanQty > maxAvailable) {
      setToast({
        msg: `จำนวนย้าย (${cleanQty}) มากกว่ายอดคงเหลือในตำแหน่งเดิม (${maxAvailable})`,
        type: 'error',
      })
      return
    }

    const payloadItem: DraftMoveItem = {
      id: editingId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      part_name: cleanPart,
      type_carton: getStockTypeCarton(selectedStock),
      lot_no: lotNo.trim() || selectedStock?.lot_no || '-',
      location_name: cleanFromLoc,
      new_location_name: cleanToLoc,
      qty: cleanQty,
      remark: remark.trim(),
    }

    if (editingId) {
      setItems((prev) => prev.map((it) => (it.id === editingId ? payloadItem : it)))
      setToast({ msg: 'อัปเดตรายการย้ายตำแหน่งเรียบร้อยแล้ว', type: 'success' })
    } else {
      setItems((prev) => [...prev, payloadItem])
      setToast({ msg: 'เพิ่มรายการย้ายตำแหน่งเข้ารอ บันทึกแล้ว', type: 'success' })
    }
    resetFormFields()
  }

  const handleEditItem = (it: DraftMoveItem) => {
    setEditingId(it.id)
    setPartName(it.part_name)
    setLotNo(it.lot_no === '-' ? '' : it.lot_no)
    setLocationName(it.location_name)
    setNewLocationName(it.new_location_name)
    setQty(it.qty)
    setRemark(it.remark)
  }

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id))
    if (editingId === id) resetFormFields()
  }

  const handleClearAll = () => {
    setItems([])
    resetFormFields()
  }

  const handleConfirmSend = async () => {
    if (!user || items.length === 0) return
    setSaving(true)

    const activeDocNo = docNo || (await generateDocNumber('ย้ายตำแหน่ง'))
    const nowIso = new Date().toISOString()

    const { error } = await insertIntoDetailTable(
      supabase,
      items.map((it) => ({
        docNo: activeDocNo,
        txType: 'MOVE',
        partName: it.part_name,
        typeCarton: it.type_carton,
        lotNo: it.lot_no === '-' ? null : it.lot_no,
        locationName: it.location_name,
        newLocationName: it.new_location_name,
        qty: it.qty,
        subType: 'ย้ายตำแหน่งจัดเก็บ',
        remark: it.remark || null,
        createdBy: user.username,
        createdAt: nowIso,
      }))
    )

    setSaving(false)
    setConfirmOpen(false)

    if (error) {
      setToast({ msg: `บันทึกย้ายตำแหน่งไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    setItems([])
    resetFormFields()
    setDocNo(await generateDocNumber('ย้ายตำแหน่ง'))
    setTimestampText(formatThaiTimestamp(new Date()))
    loadMasterData()

    setToast({
      msg: `บันทึกเลขที่ ${activeDocNo} (${items.length} รายการ) เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0)

  const fieldCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-violet-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-violet-500'
  }`

  const readonlyCls = `w-full px-3.5 py-2 rounded-xl border text-sm font-semibold ${
    darkMode
      ? 'bg-slate-900/40 border-slate-700/80 text-slate-300'
      : 'bg-slate-100/80 border-slate-200/80 text-slate-700'
  }`

  const stickyHeaderCls = darkMode
    ? 'sticky right-0 z-10 bg-slate-900 shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.5)]'
    : 'sticky right-0 z-10 bg-slate-50 shadow-[-8px_0_12px_-6px_rgba(15,23,42,0.08)]'

  const stickyCellCls = darkMode
    ? 'sticky right-0 z-10 bg-slate-800 shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.5)]'
    : 'sticky right-0 z-10 bg-white shadow-[-8px_0_12px_-6px_rgba(15,23,42,0.08)]'

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            type="button"
            onClick={() => router.push('/form/center')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ArrowLeft size={14} /> กลับหน้า Form Center
          </button>

          <button
            type="button"
            onClick={() => setSavedDarkMode(!darkMode)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-200'
                : 'bg-white border-slate-200 text-slate-700'
            }`}
          >
            {darkMode ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>

        <div
          className={`rounded-2xl border p-5 sm:p-6 mb-5 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-700">
            <div>
              <h1 className="text-lg font-extrabold">ย้ายตำแหน่งจัดเก็บ (Move Location)</h1>
              <p
                className={`text-xs mt-0.5 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                เลขที่เอกสาร:{' '}
                <strong className="font-mono text-violet-600">{docNo || '...'}</strong>
                {timestampText ? ` • ${timestampText}` : ''}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-violet-100 text-violet-700">
              MOVE
            </span>
          </div>

          <form onSubmit={handleAddOrUpdateItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">1. Carton Part</label>
                <ComboboxInput
                  value={partName}
                  options={partOptions}
                  placeholder="พิมพ์หรือกดเลือก Part..."
                  darkMode={darkMode}
                  onChange={(val) => {
                    setPartName(val)
                    setLotNo('')
                    setLocationName('')
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">2. Lot</label>
                <ComboboxInput
                  value={lotNo}
                  options={lotOptions}
                  placeholder="พิมพ์หรือกดเลือก Lot..."
                  darkMode={darkMode}
                  onChange={(val) => {
                    setLotNo(val)
                    setLocationName('')
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">3. Location (เดิม)</label>
                <ComboboxInput
                  value={locationName}
                  options={sourceLocationOptions}
                  placeholder="พิมพ์หรือกดเลือก Location เดิม..."
                  darkMode={darkMode}
                  onChange={(val) => setLocationName(val.toUpperCase())}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Type Carton</label>
                <input
                  type="text"
                  readOnly
                  value={getStockTypeCarton(selectedStock)}
                  className={readonlyCls}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Lot</label>
                <input
                  type="text"
                  readOnly
                  value={lotNo || selectedStock?.lot_no || '-'}
                  className={readonlyCls}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Location เดิม</label>
                <input
                  type="text"
                  readOnly
                  value={locationName || '-'}
                  className={readonlyCls}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">QtyBalance</label>
                <input
                  type="text"
                  readOnly
                  value={selectedStock ? getStockQty(selectedStock) : '-'}
                  className={readonlyCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  4. New Location (ปลายทาง)
                </label>
                <ComboboxInput
                  value={newLocationName}
                  options={targetLocationOptions}
                  placeholder="พิมพ์หรือกดเลือก เช่น TA202/2"
                  darkMode={darkMode}
                  onChange={(val) => setNewLocationName(val.toUpperCase())}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">QTY (จำนวนย้าย)</label>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) =>
                    setQty(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className={fieldCls}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Remark</label>
                <input
                  type="text"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="หมายเหตุ (ถ้ามี)"
                  className={fieldCls}
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Plus size={16} />
                {editingId ? 'บันทึกรายการที่แก้ไข' : 'เพิ่มรายการนี้เข้ารอ บันทึก'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetFormFields}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                >
                  ยกเลิกการแก้ไข
                </button>
              )}

              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => setConfirmOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Send size={16} /> บันทึกรายการทั้งหมด ({items.length} รายการ)
              </button>
            </div>
          </form>
        </div>

        <div
          className={`rounded-2xl border p-5 sm:p-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-extrabold">
                รายการที่เพิ่มไว้ ({items.length} รายการ • รวม {totalQty} กล่อง)
              </h2>
              <p className="text-xs font-mono text-violet-600 mt-0.5">
                เลขที่เอกสารรายงาน: {docNo || '-'}
              </p>
            </div>
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                ล้างทั้งหมด
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead>
                <tr
                  className={`border-b text-xs font-bold ${
                    darkMode
                      ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                      : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                  }`}
                >
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">Carton Part</th>
                  <th className="py-3 px-3">Type Carton</th>
                  <th className="py-3 px-3">Lot</th>
                  <th className="py-3 px-3">Location เดิม</th>
                  <th className="py-3 px-3">New Location</th>
                  <th className="py-3 px-3 text-right">QTY</th>
                  <th className="py-3 px-3">Remark</th>
                  <th className={`py-3 px-3 text-center ${stickyHeaderCls}`}>จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-xs text-slate-400">
                      ยังไม่มีรายการในเอกสารนี้
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="py-3 px-3 text-xs text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-3 text-xs font-bold">{it.part_name}</td>
                      <td className="py-3 px-3 text-xs">{it.type_carton}</td>
                      <td className="py-3 px-3 text-xs">{it.lot_no}</td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        {it.location_name}
                      </td>
                      <td className="py-3 px-3 text-xs font-bold text-violet-600 dark:text-violet-400">
                        {it.new_location_name}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-extrabold">
                        {it.qty}
                      </td>
                      <td className="py-3 px-3 text-xs">{it.remark || '-'}</td>
                      <td className={`py-3 px-3 text-center ${stickyCellCls}`}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditItem(it)}
                            className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(it.id)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        darkMode={darkMode}
        title="ยืนยันบันทึกรายการย้ายตำแหน่งจัดเก็บ"
        description={`ยืนยันบันทึกเลขที่เอกสาร "${docNo}" จำนวน ${items.length} รายการ (รวม ${totalQty} กล่อง) ใช่หรือไม่?`}
        confirmText="ยืนยันบันทึก"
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
