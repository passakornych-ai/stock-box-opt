'use client'

import React, { useEffect, useState, useMemo, useRef } from 'react'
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
  ArrowLeftRight,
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
  fieldStyle: React.CSSProperties
  onChange: (val: string) => void
}

function ComboboxInput({
  value,
  options,
  placeholder,
  darkMode,
  disabled = false,
  fieldStyle,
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
          style={fieldStyle}
          className="w-full pr-9 pl-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none focus:border-violet-400 transition disabled:opacity-50"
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
            className={`transition-transform ${open ? 'rotate-180 text-violet-500' : ''}`}
          />
        </button>
      </div>

      {open && !disabled && (
        <div
          style={{
            backgroundColor: darkMode
              ? 'rgba(30, 41, 59, 0.98)'
              : 'rgba(255, 255, 255, 0.98)',
            borderColor: darkMode
              ? 'rgba(148, 163, 184, 0.2)'
              : 'rgba(203, 213, 225, 0.9)',
            boxShadow: darkMode
              ? '0 18px 40px -12px rgba(2, 6, 23, 0.75)'
              : '0 18px 40px -12px rgba(15, 23, 42, 0.16)',
          }}
          className="absolute z-30 mt-1.5 w-full max-h-56 overflow-y-auto rounded-2xl border py-1.5 text-sm backdrop-blur-md"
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
                      ? 'bg-violet-500/20 text-violet-300 font-bold'
                      : 'bg-violet-50 text-violet-700 font-bold'
                    : darkMode
                    ? 'text-slate-200 hover:bg-slate-700/70'
                    : 'text-slate-700 hover:bg-slate-100'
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

  const primaryTextColor = darkMode ? '#f1f5f9' : '#0f172a'
  const secondaryTextColor = darkMode ? '#cbd5e1' : '#334155'
  const mutedTextColor = darkMode ? '#94a3b8' : '#64748b'

  const softCardStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(148, 163, 184, 0.24)',
    boxShadow: darkMode
      ? '0 10px 28px -12px rgba(2, 6, 23, 0.65), 0 1px 0 0 rgba(255, 255, 255, 0.04) inset'
      : '0 10px 28px -14px rgba(15, 23, 42, 0.10), 0 2px 6px -2px rgba(15, 23, 42, 0.04)',
  }

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? '0 4px 12px -6px rgba(2, 6, 23, 0.6)'
      : '0 4px 12px -6px rgba(15, 23, 42, 0.08)',
  }

  const softSurfaceStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(203, 213, 225, 0.85)',
  }

  const inputFieldStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: !darkMode
      ? '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset'
      : 'none',
  }

  const readonlyFieldStyle: React.CSSProperties = {
    backgroundColor: darkMode
      ? 'rgba(15, 23, 42, 0.55)'
      : '#f1f5f9',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.14)'
      : 'rgba(203, 213, 225, 0.75)',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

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
      setToast({ msg: 'เพิ่มรายการย้ายตำแหน่งเข้ารอบันทึกแล้ว', type: 'success' })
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

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(139, 92, 246, 0.12) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(14, 165, 233, 0.08) 0px, transparent 48%)'
          : 'radial-gradient(at 15% 0%, rgba(221, 214, 254, 0.55) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(186, 230, 253, 0.35) 0px, transparent 48%)',
        color: primaryTextColor,
      }}
      className="min-h-screen transition-colors"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push('/form/center')}
            style={softPillStyle}
            className="px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
          >
            <ArrowLeft size={15} /> กลับหน้า Form Center
          </button>

          <button
            type="button"
            onClick={() => setSavedDarkMode(!darkMode)}
            aria-label={darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            title={darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
            style={{
              ...softPillStyle,
              color: darkMode ? '#fbbf24' : secondaryTextColor,
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border hover:-translate-y-0.5 transition cursor-pointer"
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <div
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-7 transition-all"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-3">
              <div
                style={{
                  backgroundColor: darkMode
                    ? 'rgba(139, 92, 246, 0.18)'
                    : '#ede9fe',
                  color: darkMode ? '#c4b5fd' : '#6d28d9',
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
              >
                <ArrowLeftRight size={20} />
              </div>
              <div>
                <h1
                  style={{ color: primaryTextColor }}
                  className="text-lg font-extrabold tracking-tight"
                >
                  ย้ายตำแหน่งจัดเก็บ (Move Location)
                </h1>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  เลขที่เอกสาร:{' '}
                  <strong
                    style={{ color: darkMode ? '#c4b5fd' : '#7c3aed' }}
                    className="font-mono"
                  >
                    {docNo || '...'}
                  </strong>
                  {timestampText ? ` • ${timestampText}` : ''}
                </p>
              </div>
            </div>
            <span
              style={{
                backgroundColor: darkMode
                  ? 'rgba(139, 92, 246, 0.18)'
                  : '#ede9fe',
                color: darkMode ? '#c4b5fd' : '#6d28d9',
              }}
              className="px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide"
            >
              MOVE
            </span>
          </div>

          <form onSubmit={handleAddOrUpdateItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  1. Carton Part
                </label>
                <ComboboxInput
                  value={partName}
                  options={partOptions}
                  placeholder="พิมพ์หรือกดเลือก Part..."
                  darkMode={darkMode}
                  fieldStyle={inputFieldStyle}
                  onChange={(val) => {
                    setPartName(val)
                    setLotNo('')
                    setLocationName('')
                  }}
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  2. Lot
                </label>
                <ComboboxInput
                  value={lotNo}
                  options={lotOptions}
                  placeholder="พิมพ์หรือกดเลือก Lot..."
                  darkMode={darkMode}
                  fieldStyle={inputFieldStyle}
                  onChange={(val) => {
                    setLotNo(val)
                    setLocationName('')
                  }}
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  3. Location (เดิม)
                </label>
                <ComboboxInput
                  value={locationName}
                  options={sourceLocationOptions}
                  placeholder="พิมพ์หรือกดเลือก Location เดิม..."
                  darkMode={darkMode}
                  fieldStyle={inputFieldStyle}
                  onChange={(val) => setLocationName(val.toUpperCase())}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-xs font-semibold mb-1"
                >
                  Type Carton
                </label>
                <input
                  type="text"
                  readOnly
                  value={getStockTypeCarton(selectedStock)}
                  style={readonlyFieldStyle}
                  className="w-full px-3.5 py-2 rounded-xl border text-sm font-semibold outline-none"
                />
              </div>
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-xs font-semibold mb-1"
                >
                  Lot
                </label>
                <input
                  type="text"
                  readOnly
                  value={lotNo || selectedStock?.lot_no || '-'}
                  style={readonlyFieldStyle}
                  className="w-full px-3.5 py-2 rounded-xl border text-sm font-mono font-semibold outline-none"
                />
              </div>
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-xs font-semibold mb-1"
                >
                  Location เดิม
                </label>
                <input
                  type="text"
                  readOnly
                  value={locationName || '-'}
                  style={readonlyFieldStyle}
                  className="w-full px-3.5 py-2 rounded-xl border text-sm font-semibold outline-none"
                />
              </div>
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-xs font-semibold mb-1"
                >
                  QtyBalance
                </label>
                <input
                  type="text"
                  readOnly
                  value={selectedStock ? getStockQty(selectedStock) : '-'}
                  style={readonlyFieldStyle}
                  className="w-full px-3.5 py-2 rounded-xl border text-sm font-extrabold tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  4. New Location (ปลายทาง)
                </label>
                <ComboboxInput
                  value={newLocationName}
                  options={targetLocationOptions}
                  placeholder="พิมพ์หรือกดเลือก เช่น TA202/2"
                  darkMode={darkMode}
                  fieldStyle={inputFieldStyle}
                  onChange={(val) => setNewLocationName(val.toUpperCase())}
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  QTY (จำนวนย้าย)
                </label>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) =>
                    setQty(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  style={inputFieldStyle}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold tabular-nums outline-none focus:border-violet-400 transition"
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  Remark
                </label>
                <input
                  type="text"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="หมายเหตุ (ถ้ามี)"
                  style={inputFieldStyle}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium outline-none focus:border-violet-400 transition"
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-2">
              <button
                type="submit"
                style={{
                  background:
                    'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                  color: '#ffffff',
                  boxShadow: '0 8px 20px -8px rgba(217, 119, 6, 0.5)',
                }}
                className="w-full sm:w-auto px-6 py-2.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <Plus size={16} />
                {editingId ? 'บันทึกรายการที่แก้ไข' : 'เพิ่มรายการนี้เข้ารอบันทึก'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetFormFields}
                  style={softPillStyle}
                  className="px-4 py-2 rounded-2xl border text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
                >
                  ยกเลิกการแก้ไข
                </button>
              )}

              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => setConfirmOpen(true)}
                style={
                  items.length > 0
                    ? {
                        background:
                          'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#ffffff',
                        boxShadow: '0 8px 20px -8px rgba(5, 150, 105, 0.55)',
                      }
                    : {
                        backgroundColor: darkMode
                          ? 'rgba(16, 185, 129, 0.14)'
                          : '#d1fae5',
                        color: darkMode
                          ? 'rgba(110, 231, 183, 0.55)'
                          : 'rgba(4, 120, 87, 0.5)',
                      }
                }
                className={`w-full sm:w-auto px-6 py-2.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 transition ${
                  items.length > 0
                    ? 'hover:-translate-y-0.5 cursor-pointer'
                    : 'cursor-not-allowed'
                }`}
              >
                <Send size={16} /> บันทึกรายการทั้งหมด ({items.length} รายการ)
              </button>
            </div>
          </form>
        </div>

        <div
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-7 transition-all"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2
                style={{ color: primaryTextColor }}
                className="text-base font-extrabold"
              >
                รายการที่เพิ่มไว้ ({items.length} รายการ • รวม {totalQty} กล่อง)
              </h2>
              <p
                style={{ color: darkMode ? '#c4b5fd' : '#7c3aed' }}
                className="text-xs font-mono font-bold mt-0.5"
              >
                เลขที่เอกสารรายงาน: {docNo || '-'}
              </p>
            </div>
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-xs font-extrabold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                ล้างทั้งหมด
              </button>
            )}
          </div>

          <div
            style={{
              borderColor: darkMode
                ? 'rgba(148, 163, 184, 0.16)'
                : 'rgba(203, 213, 225, 0.75)',
            }}
            className="overflow-x-auto rounded-2xl border"
          >
            <table className="w-full text-left border-collapse text-sm whitespace-nowrap">
              <thead style={tableHeaderStyle}>
                <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">Carton Part</th>
                  <th className="py-3 px-3">Type Carton</th>
                  <th className="py-3 px-3">Lot</th>
                  <th className="py-3 px-3">Location เดิม</th>
                  <th className="py-3 px-3">New Location</th>
                  <th className="py-3 px-3 text-right">QTY</th>
                  <th className="py-3 px-3">Remark</th>
                  <th
                    style={{
                      ...tableHeaderStyle,
                      borderColor: darkMode
                        ? 'rgba(148, 163, 184, 0.14)'
                        : 'rgba(203, 213, 225, 0.75)',
                    }}
                    className="sticky right-0 z-10 py-3 px-3 text-center border-l"
                  >
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody
                style={{
                  borderColor: darkMode
                    ? 'rgba(148, 163, 184, 0.12)'
                    : 'rgba(226, 232, 240, 0.85)',
                }}
                className="divide-y"
              >
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      style={{ ...softSurfaceStyle, color: mutedTextColor }}
                      className="py-9 text-center text-xs font-bold"
                    >
                      ยังไม่มีรายการในเอกสารนี้
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => (
                    <tr
                      key={it.id}
                      style={{
                        backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                      }}
                      className={`transition-colors ${
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-violet-50/40'
                      }`}
                    >
                      <td
                        style={{ color: mutedTextColor }}
                        className="py-3 px-3 text-xs font-semibold"
                      >
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 text-xs font-extrabold">
                        {it.part_name}
                      </td>
                      <td className="py-3 px-3 text-xs">{it.type_carton}</td>
                      <td className="py-3 px-3 text-xs font-mono">{it.lot_no}</td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        {it.location_name}
                      </td>
                      <td
                        style={{ color: darkMode ? '#c4b5fd' : '#7c3aed' }}
                        className="py-3 px-3 text-xs font-extrabold"
                      >
                        {it.new_location_name}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-black tabular-nums">
                        {it.qty}
                      </td>
                      <td className="py-3 px-3 text-xs">{it.remark || '-'}</td>
                      <td
                        style={{
                          backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                          borderColor: darkMode
                            ? 'rgba(148, 163, 184, 0.14)'
                            : 'rgba(203, 213, 225, 0.75)',
                        }}
                        className="sticky right-0 z-10 py-3 px-3 text-center border-l"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditItem(it)}
                            aria-label="แก้ไขรายการ"
                            title="แก้ไขรายการ"
                            style={{
                              backgroundColor: darkMode
                                ? 'rgba(14, 165, 233, 0.16)'
                                : '#e0f2fe',
                              color: darkMode ? '#7dd3fc' : '#0369a1',
                            }}
                            className="p-1.5 rounded-xl hover:opacity-85 transition cursor-pointer"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(it.id)}
                            aria-label="ลบรายการ"
                            title="ลบรายการ"
                            style={{
                              backgroundColor: darkMode
                                ? 'rgba(244, 63, 94, 0.16)'
                                : '#ffe4e6',
                              color: darkMode ? '#fda4af' : '#be123c',
                            }}
                            className="p-1.5 rounded-xl hover:opacity-85 transition cursor-pointer"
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