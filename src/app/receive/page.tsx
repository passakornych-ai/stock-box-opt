'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, Send, ChevronDown, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import TransactionFileImporter from '@/components/TransactionFileImporter'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'
import { insertIntoDetailTable } from '@/lib/detailSaver'

const supabase = createClient()

interface DraftReceiveItem {
  id: string
  part_name: string
  type_carton: string
  lot_no: string
  new_location_name: string
  qty: number
  sub_type: string
  remark: string
}

const pickVal = (row: Record<string, string>, keys: string[]) => {
  for (const k of keys) {
    const found = Object.keys(row).find((rk) => rk.toLowerCase() === k.toLowerCase())
    if (found && row[found] !== '') return row[found]
  }
  return ''
}

const getProductPartName = (p: Record<string, unknown>) =>
  String(p?.part_name || p?.product_name || p?.carton_part || p?.name || '').trim()

const getProductTypeCarton = (p: Record<string, unknown>) =>
  String(p?.type_cartons || p?.type_carton || p?.type_name || p?.type || '-').trim()

const getLocationName = (l: Record<string, unknown>) =>
  String(l?.location_name || l?.location || l?.name || '').trim()

interface ComboboxInputProps {
  value: string
  options: string[]
  placeholder: string
  darkMode: boolean
  primaryTextColor: string
  mutedTextColor: string
  onChange: (val: string) => void
}

function ComboboxInput({
  value,
  options,
  placeholder,
  darkMode,
  primaryTextColor,
  mutedTextColor,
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
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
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
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
          }}
          placeholder={placeholder}
          autoComplete="off"
          style={{
            backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
            color: primaryTextColor,
            borderColor: open
              ? '#38bdf8'
              : darkMode
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(203, 213, 225, 0.88)',
            boxShadow: open
              ? '0 0 0 3px rgba(56, 189, 248, 0.16)'
              : darkMode
              ? 'none'
              : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
          }}
          className="w-full pr-9 pl-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none transition"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="เปิดรายการตัวเลือก"
          style={{ color: mutedTextColor }}
          className={`absolute right-2 p-1 rounded-xl transition cursor-pointer ${
            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-200/70'
          }`}
        >
          <ChevronDown
            size={16}
            className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div
          style={{
            backgroundColor: darkMode ? '#1e293b' : '#ffffff',
            borderColor: darkMode
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(203, 213, 225, 0.92)',
            boxShadow: darkMode
              ? '0 18px 38px -12px rgba(2, 6, 23, 0.85)'
              : '0 18px 38px -12px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.06)',
          }}
          className="absolute z-30 mt-1.5 w-full max-h-56 overflow-y-auto rounded-2xl border p-1.5 text-xs sm:text-sm"
        >
          {filteredOptions.length === 0 ? (
            <div style={{ color: mutedTextColor }} className="px-3 py-2 text-xs">
              {options.length === 0
                ? 'ยังไม่มีข้อมูลในตาราง — พิมพ์ค่าใหม่ได้เลย'
                : `ไม่พบในรายการ — ใช้ค่าที่พิมพ์ "${value}" ได้เลย`}
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const active = value === opt
              return (
                <button
                  key={opt}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    onChange(opt)
                    setOpen(false)
                  }}
                  style={{
                    backgroundColor: active
                      ? darkMode
                        ? 'rgba(14, 165, 233, 0.2)'
                        : '#e0f2fe'
                      : 'transparent',
                    color: active
                      ? darkMode
                        ? '#7dd3fc'
                        : '#0369a1'
                      : primaryTextColor,
                  }}
                  className={`w-full rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? ''
                      : darkMode
                      ? 'hover:bg-slate-700/55'
                      : 'hover:bg-slate-100/85'
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {active && <Check size={14} className="shrink-0" />}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

interface SelectPopupProps {
  value: string
  options: string[]
  placeholder?: string
  darkMode: boolean
  primaryTextColor: string
  mutedTextColor: string
  onChange: (val: string) => void
}

function SelectPopup({
  value,
  options,
  placeholder = 'เลือก...',
  darkMode,
  primaryTextColor,
  mutedTextColor,
  onChange,
}: SelectPopupProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
          color: value ? primaryTextColor : mutedTextColor,
          borderColor: open
            ? '#38bdf8'
            : darkMode
            ? 'rgba(148, 163, 184, 0.22)'
            : 'rgba(203, 213, 225, 0.88)',
          boxShadow: open
            ? '0 0 0 3px rgba(56, 189, 248, 0.16)'
            : darkMode
            ? 'none'
            : '0 2px 6px -3px rgba(15, 23, 42, 0.06)',
        }}
        className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold text-left outline-none transition flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="truncate">{value || placeholder}</span>
        <ChevronDown
          size={16}
          style={{ color: mutedTextColor }}
          className={`shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          style={{
            backgroundColor: darkMode ? '#1e293b' : '#ffffff',
            borderColor: darkMode
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(203, 213, 225, 0.92)',
            boxShadow: darkMode
              ? '0 18px 38px -12px rgba(2, 6, 23, 0.85)'
              : '0 18px 38px -12px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.06)',
          }}
          className="absolute z-40 mt-1.5 w-full max-h-60 overflow-y-auto rounded-2xl border p-1.5 text-xs sm:text-sm"
        >
          {options.length === 0 ? (
            <div style={{ color: mutedTextColor }} className="px-3 py-2 text-xs">
              ไม่มีตัวเลือก
            </div>
          ) : (
            options.map((opt) => {
              const active = value === opt
              return (
                <button
                  key={opt}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    onChange(opt)
                    setOpen(false)
                  }}
                  style={{
                    backgroundColor: active
                      ? darkMode
                        ? 'rgba(14, 165, 233, 0.2)'
                        : '#e0f2fe'
                      : 'transparent',
                    color: active
                      ? darkMode
                        ? '#7dd3fc'
                        : '#0369a1'
                      : primaryTextColor,
                  }}
                  className={`w-full rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? ''
                      : darkMode
                      ? 'hover:bg-slate-700/55'
                      : 'hover:bg-slate-100/85'
                  }`}
                >
                  <span className="leading-snug">{opt}</span>
                  {active && <Check size={14} className="shrink-0" />}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

const RECEIVE_SUB_TYPE_OPTIONS = ['กล่องรับเข้าคลัง', 'กล่องนอกรายการ']

export default function ReceivePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [docNo, setDocNo] = useState('')
  const [timestampText, setTimestampText] = useState('')
  const [defaultLot, setDefaultLot] = useState('')
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [productsMaster, setProductsMaster] = useState<Array<Record<string, unknown>>>([])
  const [locationsMaster, setLocationsMaster] = useState<Array<Record<string, unknown>>>([])
  const [typesCartonsMaster, setTypesCartonsMaster] = useState<Array<Record<string, unknown>>>([])

  const [partName, setPartName] = useState('')
  const [typeCarton, setTypeCarton] = useState('-')
  const [lotNo, setLotNo] = useState('')
  const [newLocationName, setNewLocationName] = useState('')
  const [qty, setQty] = useState<number | ''>(1)
  const [subType, setSubType] = useState('กล่องรับเข้าคลัง')
  const [remark, setRemark] = useState('')

  const [items, setItems] = useState<DraftReceiveItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadMasterData = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: pm }, { data: lm }, { data: tc }, { count }] = await Promise.all([
        supabase.from('products').select('*'),
        supabase.from('locations').select('*'),
        supabase.from('types_cartons').select('*'),
        supabase
          .from('pending_transactions')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'PENDING'),
      ])
      if (pm) setProductsMaster(pm as Array<Record<string, unknown>>)
      if (lm) setLocationsMaster(lm as Array<Record<string, unknown>>)
      if (tc) setTypesCartonsMaster(tc as Array<Record<string, unknown>>)
      setPendingCount(count || 0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const now = new Date()
    const todayIso = now.toISOString().slice(0, 10)
    setDefaultLot(todayIso)
    setLotNo((prev) => prev || todayIso)
    setTimestampText(formatThaiTimestamp(now))

    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    try {
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      router.push('/login')
      return unsubscribe
    }

    void loadMasterData()
    void generateDocNumber('รับเข้าคลัง').then(setDocNo)

    return unsubscribe
  }, [router, loadMasterData])

  const partOptions = useMemo(() => {
    const set = new Set<string>()
    productsMaster.forEach((p) => {
      const name = getProductPartName(p)
      if (name) set.add(name)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [productsMaster])

  const locationOptions = useMemo(() => {
    const set = new Set<string>()
    locationsMaster.forEach((l) => {
      const name = getLocationName(l).toUpperCase()
      if (name) set.add(name)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [locationsMaster])

  const typeCartonOptions = useMemo(() => {
    const set = new Set<string>()
    typesCartonsMaster.forEach((t) => {
      const name = String(
        t?.type_cartons || t?.type_carton || t?.type_name || t?.name || ''
      ).trim()
      if (name) set.add(name)
    })
    productsMaster.forEach((p) => {
      const name = getProductTypeCarton(p)
      if (name && name !== '-') set.add(name)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [typesCartonsMaster, productsMaster])

  const handlePartChange = (val: string) => {
    setPartName(val)
    const found = productsMaster.find(
      (p) => getProductPartName(p).toLowerCase() === val.trim().toLowerCase()
    )
    if (found) {
      let resolvedType = getProductTypeCarton(found)
      if (
        (resolvedType === '-' || !resolvedType) &&
        found.type_id &&
        typesCartonsMaster.length > 0
      ) {
        const matchedTc = typesCartonsMaster.find(
          (t) => String(t.type_id || t.id) === String(found.type_id)
        )
        if (matchedTc) {
          resolvedType = String(
            matchedTc.type_cartons ||
              matchedTc.type_carton ||
              matchedTc.type_name ||
              matchedTc.name ||
              '-'
          )
        }
      }
      setTypeCarton(resolvedType || '-')
    } else {
      setTypeCarton('-')
    }
  }

  const resetFormFields = () => {
    const fallbackLot = defaultLot || new Date().toISOString().slice(0, 10)
    setPartName('')
    setTypeCarton('-')
    setLotNo(fallbackLot)
    setNewLocationName('')
    setQty(1)
    setSubType('กล่องรับเข้าคลัง')
    setRemark('')
    setEditingId(null)
  }

  const handleAddOrUpdateItem = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPart = partName.trim()
    const cleanLoc = newLocationName.trim().toUpperCase()
    const cleanQty = Number(qty) || 0
    const fallbackLot = defaultLot || new Date().toISOString().slice(0, 10)

    if (!cleanPart || !cleanLoc || cleanQty <= 0) {
      setToast({
        msg: 'กรุณากรอก Carton Part, Location และ QTY ให้ครบถ้วน',
        type: 'error',
      })
      return
    }

    if (editingId) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editingId
            ? {
                ...it,
                part_name: cleanPart,
                type_carton: typeCarton.trim() || '-',
                lot_no: lotNo.trim() || fallbackLot,
                new_location_name: cleanLoc,
                qty: cleanQty,
                sub_type: subType,
                remark: remark.trim(),
              }
            : it
        )
      )
      setToast({ msg: 'อัปเดตรายการในเอกสารเรียบร้อยแล้ว', type: 'success' })
      resetFormFields()
      return
    }

    const newItem: DraftReceiveItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      part_name: cleanPart,
      type_carton: typeCarton.trim() || '-',
      lot_no: lotNo.trim() || fallbackLot,
      new_location_name: cleanLoc,
      qty: cleanQty,
      sub_type: subType,
      remark: remark.trim(),
    }

    setItems((prev) => [...prev, newItem])
    setToast({ msg: 'เพิ่มรายการเข้าเอกสาร รอ อนุมัติแล้ว', type: 'success' })
    resetFormFields()
  }

  const handleEditItem = (it: DraftReceiveItem) => {
    setEditingId(it.id)
    setPartName(it.part_name)
    setTypeCarton(it.type_carton)
    setLotNo(it.lot_no)
    setNewLocationName(it.new_location_name)
    setQty(it.qty)
    setSubType(it.sub_type)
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

  const handleImportRows = (rows: Record<string, string>[], fileName: string) => {
    const fallbackLot = defaultLot || new Date().toISOString().slice(0, 10)
    const imported = rows
      .map((r, idx) => {
        const pName = pickVal(r, ['part_name', 'part', 'carton_part', 'carton part'])
        const cleanQty = Math.max(
          1,
          Number(pickVal(r, ['qty', 'quantity', 'amount'])) || 1
        )
        const cleanLot = pickVal(r, ['lot_no', 'lot', 'lotno']) || fallbackLot
        const foundPart = productsMaster.find(
          (p) => getProductPartName(p).toLowerCase() === pName.toLowerCase()
        )
        const cleanTypeCarton =
          pickVal(r, ['type_carton', 'type_cartons', 'typecarton']) ||
          (foundPart ? getProductTypeCarton(foundPart) : '-')
        const cleanLoc = pickVal(r, [
          'new_location_name',
          'location',
          'to_location',
          'new_location',
        ]).toUpperCase()
        const cleanSubType = pickVal(r, ['sub_type', 'type']) || 'กล่องรับเข้าคลัง'
        const cleanRemark = pickVal(r, ['remark']) || `Import: ${fileName}`

        if (!pName || !cleanLoc) return null
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          part_name: pName,
          type_carton: cleanTypeCarton,
          lot_no: cleanLot,
          new_location_name: cleanLoc,
          qty: cleanQty,
          sub_type: cleanSubType,
          remark: cleanRemark,
        }
      })
      .filter(Boolean) as DraftReceiveItem[]

    if (imported.length === 0) {
      setToast({
        msg: 'ไม่พบข้อมูลที่สมบูรณ์ (ต้องมีคอลัมน์ part_name และ location)',
        type: 'error',
      })
      return
    }

    setItems((prev) => [...prev, ...imported])
    setToast({
      msg: `นำเข้า ${imported.length} รายการจากไฟล์ ${fileName} เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const handleConfirmSend = async () => {
    if (!user || items.length === 0) return
    setSaving(true)

    const activeDocNo = docNo || (await generateDocNumber('รับเข้าคลัง'))
    const nowIso = new Date().toISOString()

    const { error } = await insertIntoDetailTable(
      supabase,
      items.map((it) => ({
        docNo: activeDocNo,
        txType: 'RECEIVE',
        partName: it.part_name,
        typeCarton: it.type_carton,
        lotNo: it.lot_no,
        locationName: it.new_location_name,
        newLocationName: it.new_location_name,
        qty: it.qty,
        subType: it.sub_type,
        remark: it.remark || null,
        createdBy: user.username,
        createdAt: nowIso,
      }))
    )

    setSaving(false)
    setConfirmOpen(false)

    if (error) {
      setToast({ msg: `บันทึกรับเข้าไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    setItems([])
    resetFormFields()
    setDocNo(await generateDocNumber('รับเข้าคลัง'))
    setTimestampText(formatThaiTimestamp(new Date()))
    void loadMasterData()

    setToast({
      msg: `ส่งเลขที่ ${activeDocNo} (${items.length} รายการ) เข้าสู่สถานะ รอ อนุมัติ เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0)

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

  const softInputStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: darkMode
      ? 'none'
      : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
  }

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(203, 213, 225, 0.8)',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

  const stickyHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
    boxShadow: darkMode
      ? '-8px 0 14px -6px rgba(2, 6, 23, 0.7)'
      : '-8px 0 14px -6px rgba(15, 23, 42, 0.08)',
  }

  const stickyCellStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
    boxShadow: darkMode
      ? '-8px 0 14px -6px rgba(2, 6, 23, 0.7)'
      : '-8px 0 14px -6px rgba(15, 23, 42, 0.08)',
  }

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(14, 165, 233, 0.11) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(16, 185, 129, 0.08) 0px, transparent 48%)'
          : 'radial-gradient(at 15% 0%, rgba(186, 230, 253, 0.45) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(209, 250, 229, 0.38) 0px, transparent 48%)',
        color: primaryTextColor,
      }}
      className="min-h-screen transition-colors"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadMasterData}
          refreshing={loading}
        />

        {/* การ์ดฟอร์มรับกล่องเข้าคลัง */}
        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 transition-all"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-700/70">
            <div>
              <h1
                style={{ color: primaryTextColor }}
                className="text-lg sm:text-xl font-extrabold"
              >
                รับกล่องเข้าคลัง (Receive)
              </h1>
              <p style={{ color: mutedTextColor }} className="text-xs mt-1">
                เลขที่เอกสาร:{' '}
                <strong
                  style={{ color: darkMode ? '#38bdf8' : '#0284c7' }}
                  className="font-mono font-extrabold"
                >
                  {docNo || '...'}
                </strong>
                {timestampText ? ` • ${timestampText}` : ''}
              </p>
            </div>
            <span
              style={{
                backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                color: darkMode ? '#7dd3fc' : '#0369a1',
              }}
              className="px-3 py-1 rounded-full text-xs font-extrabold tracking-wider"
            >
              RECEIVE
            </span>
          </div>

          <TransactionFileImporter
            darkMode={darkMode}
            hintText="รองรับ .xlsx, .csv, .txt • คอลัมน์แนะนำ: part_name, lot_no, type_carton, location, qty, type, remark"
            onRowsParsed={handleImportRows}
          />

          <form onSubmit={handleAddOrUpdateItem} className="space-y-4 mt-4">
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
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
                  onChange={handlePartChange}
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  2. Lot
                </label>
                <input
                  type="date"
                  value={lotNo}
                  onChange={(e) => setLotNo(e.target.value)}
                  style={softInputStyle}
                  className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-sky-400 transition"
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  3. Location
                </label>
                <ComboboxInput
                  value={newLocationName}
                  options={locationOptions}
                  placeholder="พิมพ์หรือกดเลือก เช่น TA201/1"
                  darkMode={darkMode}
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
                  onChange={(val) => setNewLocationName(val.toUpperCase())}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  Type Carton
                </label>
                <ComboboxInput
                  value={typeCarton === '-' ? '' : typeCarton}
                  options={typeCartonOptions}
                  placeholder="-"
                  darkMode={darkMode}
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
                  onChange={(val) => setTypeCarton(val || '-')}
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  QTY
                </label>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) =>
                    setQty(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  style={softInputStyle}
                  className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold outline-none focus:border-sky-400 transition"
                />
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  Type
                </label>
                <SelectPopup
                  value={subType}
                  options={RECEIVE_SUB_TYPE_OPTIONS}
                  darkMode={darkMode}
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
                  onChange={setSubType}
                />
              </div>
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
                placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                style={softInputStyle}
                className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-sky-400 transition"
              />
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-3">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="submit"
                  style={{
                    background:
                      'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 16px -6px rgba(217, 119, 6, 0.45)',
                  }}
                  className="px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <Plus size={16} />
                  <span>
                    {editingId
                      ? 'บันทึกรายการที่แก้ไข'
                      : 'เพิ่มรายการนี้เข้ารอ อนุมัติ'}
                  </span>
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetFormFields}
                    style={softPillStyle}
                    className="px-4 py-2.5 rounded-2xl border text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
                  >
                    ยกเลิกการแก้ไข
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => setConfirmOpen(true)}
                style={{
                  background:
                    'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow:
                    items.length === 0
                      ? 'none'
                      : '0 6px 16px -6px rgba(5, 150, 105, 0.5)',
                }}
                className="px-6 py-2.5 rounded-2xl disabled:opacity-40 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <Send size={16} />
                <span>
                  ส่งรายการทั้งหมด ({items.length} รายการ) • รอ อนุมัติ
                </span>
              </button>
            </div>
          </form>
        </section>

        {/* การ์ดตารางรายการรอส่งอนุมัติ */}
        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 transition-all"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
            <div>
              <h2
                style={{ color: primaryTextColor }}
                className="text-base font-extrabold"
              >
                รายการที่เพิ่มไว้ รอ อนุมัติ ({items.length} รายการ • รวม{' '}
                {totalQty.toLocaleString()} กล่อง)
              </h2>
              <p
                style={{ color: darkMode ? '#38bdf8' : '#0284c7' }}
                className="text-xs font-mono font-bold mt-0.5"
              >
                เลขที่เอกสารรายงาน: {docNo || '-'}
              </p>
            </div>
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                style={{
                  backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                  color: darkMode ? '#fda4af' : '#be123c',
                  borderColor: darkMode
                    ? 'rgba(244, 63, 94, 0.28)'
                    : 'rgba(254, 205, 211, 0.9)',
                }}
                className="px-3 py-1.5 rounded-full border text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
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
            <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
              <thead style={tableHeaderStyle}>
                <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    #
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Carton Part
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Type Carton
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Lot
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Location
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-3.5 text-right"
                  >
                    QTY
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Type
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Remark
                  </th>
                  <th
                    style={stickyHeaderStyle}
                    className="sticky right-0 z-10 py-3.5 px-3.5 text-center"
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
                      style={{ color: mutedTextColor }}
                      className="py-10 text-center text-xs sm:text-sm font-bold"
                    >
                      ยังไม่มีรายการในเอกสารนี้
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => (
                    <tr
                      key={it.id}
                      className={`transition-colors ${
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-sky-50/60'
                      }`}
                    >
                      <td
                        style={{ color: mutedTextColor }}
                        className="py-3 px-3.5 text-xs font-bold"
                      >
                        {idx + 1}
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3 px-3.5 font-mono text-xs font-extrabold"
                      >
                        {it.part_name}
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <span
                          style={{
                            backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                            color: secondaryTextColor,
                            borderColor: darkMode
                              ? 'rgba(148, 163, 184, 0.2)'
                              : 'rgba(203, 213, 225, 0.7)',
                          }}
                          className="inline-block px-2.5 py-0.5 rounded-full border font-bold"
                        >
                          {it.type_carton}
                        </span>
                      </td>
                      <td
                        style={{ color: mutedTextColor }}
                        className="py-3 px-3.5 font-mono text-xs font-semibold"
                      >
                        {it.lot_no}
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <span
                          style={{
                            backgroundColor: darkMode
                              ? 'rgba(99, 102, 241, 0.16)'
                              : '#eef2ff',
                            color: darkMode ? '#a5b4fc' : '#4338ca',
                            borderColor: darkMode
                              ? 'rgba(129, 140, 248, 0.3)'
                              : 'rgba(199, 210, 254, 0.9)',
                          }}
                          className="inline-block font-mono font-extrabold px-2.5 py-0.5 rounded-full border"
                        >
                          {it.new_location_name}
                        </span>
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3 px-3.5 text-right font-mono text-xs sm:text-sm font-black tabular-nums"
                      >
                        {it.qty.toLocaleString()}
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <span
                          style={
                            it.sub_type === 'กล่องนอกรายการ'
                              ? {
                                  backgroundColor: darkMode
                                    ? 'rgba(244, 63, 94, 0.16)'
                                    : '#fff1f2',
                                  color: darkMode ? '#fda4af' : '#be123c',
                                  borderColor: darkMode
                                    ? 'rgba(244, 63, 94, 0.28)'
                                    : 'rgba(254, 205, 211, 0.9)',
                                }
                              : {
                                  backgroundColor: darkMode
                                    ? 'rgba(14, 165, 233, 0.16)'
                                    : '#e0f2fe',
                                  color: darkMode ? '#7dd3fc' : '#0369a1',
                                  borderColor: darkMode
                                    ? 'rgba(56, 189, 248, 0.28)'
                                    : 'rgba(186, 230, 253, 0.9)',
                                }
                          }
                          className="inline-block px-2.5 py-0.5 rounded-full border font-extrabold"
                        >
                          {it.sub_type}
                        </span>
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3 px-3.5 text-xs"
                      >
                        {it.remark || '-'}
                      </td>
                      <td
                        style={stickyCellStyle}
                        className="sticky right-0 z-10 py-3 px-3.5 text-center"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditItem(it)}
                            aria-label="แก้ไขรายการ"
                            style={{
                              backgroundColor: darkMode ? '#172554' : '#e0f2fe',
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
                            style={{
                              backgroundColor: darkMode ? '#3b1118' : '#ffe4e6',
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
        </section>
      </div>

      <ConfirmModal
        open={confirmOpen}
        darkMode={darkMode}
        title="ยืนยันส่งรายการรับเข้าคลัง"
        description={`ยืนยันส่งเลขที่เอกสาร "${docNo}" จำนวน ${items.length} รายการ (รวม ${totalQty} กล่อง) เข้าสู่สถานะ รอ อนุมัติ ใช่หรือไม่?`}
        confirmText="ยืนยันส่งรายการ"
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
