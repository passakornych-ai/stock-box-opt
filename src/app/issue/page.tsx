'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, Send, ChevronDown, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import TransactionFileImporter from '@/components/TransactionFileImporter'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'
import { insertIntoDetailTable } from '@/lib/detailSaver'

const supabase = createClient()

const ORDER_PREFIXES = ['3810', '1070'] as const
const SERVICE_TAG_LENGTH = 7

interface DraftIssueItem {
  id: string
  part_name: string
  type_carton: string
  lot_no: string
  location_name: string
  qty: number
  order_number: string
  service_tag: string
  sub_type: string
  blow: string
  stick: string
  change: string
  pull: string
  remark: string
}

const pickVal = (row: Record<string, string>, keys: string[]) => {
  for (const k of keys) {
    const found = Object.keys(row).find((rk) => rk.toLowerCase() === k.toLowerCase())
    if (found && row[found] !== '') return row[found]
  }
  return ''
}

const getStockTypeCarton = (r?: StockBoxRow) =>
  r
    ? String(
        (r as unknown as Record<string, unknown>).type_name ||
          (r as unknown as Record<string, unknown>).type_carton ||
          (r as unknown as Record<string, unknown>).type_cartons ||
          '-'
      )
    : '-'

const getStockQty = (r?: StockBoxRow) =>
  r
    ? Number(
        (r as unknown as Record<string, unknown>).qty_balance ??
          (r as unknown as Record<string, unknown>).qty ??
          0
      )
    : 0

const getOrderPrefixError = (rawOrder: string): string | null => {
  const trimmed = rawOrder.trim()
  if (!trimmed) return null
  const valid = ORDER_PREFIXES.some((prefix) => trimmed.startsWith(prefix))
  if (!valid) {
    return 'Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 1070 เท่านั้น'
  }
  return null
}

const getServiceTagError = (rawTag: string): string | null => {
  const trimmed = rawTag.trim().toUpperCase()
  if (!trimmed) return null
  if (trimmed.length < SERVICE_TAG_LENGTH) {
    return `Service_Tag น้อยกว่า ${SERVICE_TAG_LENGTH} หลัก (ปัจจุบัน ${trimmed.length} หลัก)`
  }
  if (trimmed.length > SERVICE_TAG_LENGTH) {
    return `Service_Tag เกิน ${SERVICE_TAG_LENGTH} หลัก (ปัจจุบัน ${trimmed.length} หลัก)`
  }
  return null
}

interface ComboboxSelectProps {
  value: string
  options: string[]
  placeholder: string
  darkMode: boolean
  primaryTextColor: string
  mutedTextColor: string
  disabled?: boolean
  onChange: (val: string) => void
}

function ComboboxSelect({
  value,
  options,
  placeholder,
  darkMode,
  primaryTextColor,
  mutedTextColor,
  disabled = false,
  onChange,
}: ComboboxSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(value)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setQuery(value)
  }, [value])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery(value)
      }
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery(value)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [value])

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || q === value.toLowerCase()) return options
    return options.filter((opt) => opt.toLowerCase().includes(q))
  }, [options, query, value])

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          type="text"
          disabled={disabled}
          value={query}
          onFocus={() => !disabled && setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            if (e.target.value === '') onChange('')
          }}
          placeholder={placeholder}
          autoComplete="off"
          style={{
            backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
            color: primaryTextColor,
            borderColor: open
              ? '#f59e0b'
              : darkMode
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(203, 213, 225, 0.88)',
            boxShadow: open
              ? '0 0 0 3px rgba(245, 158, 11, 0.16)'
              : darkMode
              ? 'none'
              : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
          }}
          className="w-full pr-9 pl-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none transition disabled:opacity-50"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((prev) => !prev)}
          aria-label="เปิดรายการตัวเลือก"
          style={{ color: mutedTextColor }}
          className={`absolute right-2 p-1 rounded-xl transition cursor-pointer disabled:opacity-50 ${
            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-200/70'
          }`}
        >
          <ChevronDown
            size={16}
            className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && !disabled && (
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
              ไม่พบรายการในสต๊อกคงเหลือ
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
                    setQuery(opt)
                    setOpen(false)
                  }}
                  style={{
                    backgroundColor: active
                      ? darkMode
                        ? 'rgba(245, 158, 11, 0.2)'
                        : '#fef3c7'
                      : 'transparent',
                    color: active
                      ? darkMode
                        ? '#fcd34d'
                        : '#b45309'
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
            ? '#f59e0b'
            : darkMode
            ? 'rgba(148, 163, 184, 0.22)'
            : 'rgba(203, 213, 225, 0.88)',
          boxShadow: open
            ? '0 0 0 3px rgba(245, 158, 11, 0.16)'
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
                        ? 'rgba(245, 158, 11, 0.2)'
                        : '#fef3c7'
                      : 'transparent',
                    color: active
                      ? darkMode
                        ? '#fcd34d'
                        : '#b45309'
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

export default function IssuePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [docNo, setDocNo] = useState('')
  const [timestampText, setTimestampText] = useState('')
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [stockRows, setStockRows] = useState<StockBoxRow[]>([])
  const [operators, setOperators] = useState<Array<Record<string, unknown>>>([])
  const [typesList, setTypesList] = useState<Array<Record<string, unknown>>>([])
  const [pendingOrderNumbers, setPendingOrderNumbers] = useState<Set<string>>(
    () => new Set()
  )

  const [orderNumber, setOrderNumber] = useState('')
  const [serviceTag, setServiceTag] = useState('')
  const [partName, setPartName] = useState('')
  const [lotNo, setLotNo] = useState('')
  const [locationName, setLocationName] = useState('')
  const [qty, setQty] = useState<number | ''>(1)
  const [remark, setRemark] = useState('')
  const [blow, setBlow] = useState('-')
  const [stick, setStick] = useState('-')
  const [change, setChange] = useState('-')
  const [pull, setPull] = useState('-')
  const [subType, setSubType] = useState('')

  const [items, setItems] = useState<DraftIssueItem[]>([])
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
      const [
        { data: st },
        { data: ops },
        { data: tp },
        { count },
        { data: pendingOrders },
      ] = await Promise.all([
        supabase.from('stock_box').select('*'),
        supabase.from('operators').select('*').order('operator'),
        supabase.from('types').select('*').order('type_name'),
        supabase
          .from('pending_transactions')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'PENDING'),
        supabase
          .from('pending_transactions')
          .select('order_number')
          .eq('status', 'PENDING')
          .not('order_number', 'is', null),
      ])

      if (st) {
        const available = (st as StockBoxRow[]).filter((r) => getStockQty(r) > 0)
        setStockRows(available)
      }
      if (ops) setOperators(ops as Array<Record<string, unknown>>)
      if (tp && tp.length > 0) {
        const typedTp = tp as Array<Record<string, unknown>>
        setTypesList(typedTp)
        setSubType((prev) => prev || String(typedTp[0].type_name || ''))
      }
      setPendingCount(count || 0)

      const orderSet = new Set<string>()
      ;(pendingOrders || []).forEach((row) => {
        const val = String(
          (row as { order_number?: string | null }).order_number || ''
        )
          .trim()
          .toUpperCase()
        if (val) orderSet.add(val)
      })
      setPendingOrderNumbers(orderSet)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setTimestampText(formatThaiTimestamp(new Date()))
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
    void generateDocNumber('เบิกใช้').then(setDocNo)

    return unsubscribe
  }, [router, loadMasterData])

  const partOptions = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => r.part_name && set.add(r.part_name))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [stockRows])

  const lotOptions = useMemo(() => {
    if (!partName) return []
    const matched = stockRows.filter((r) => r.part_name === partName)
    const set = new Set<string>()
    matched.forEach((r) => r.lot_no && set.add(r.lot_no))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [stockRows, partName])

  const locationOptions = useMemo(() => {
    if (!partName) return []
    const matched = stockRows.filter(
      (r) => r.part_name === partName && (!lotNo || r.lot_no === lotNo)
    )
    const set = new Set<string>()
    matched.forEach((r) => r.location_name && set.add(r.location_name))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [stockRows, partName, lotNo])

  const operatorOptions = useMemo(() => {
    const list = operators
      .map((o) => String(o.operator || '').trim())
      .filter((name) => name && name !== '-')
    return ['-', ...list]
  }, [operators])

  const typeOptions = useMemo(() => {
    return typesList.map((t) => String(t.type_name || '').trim()).filter(Boolean)
  }, [typesList])

  const selectedStock = useMemo(() => {
    return stockRows.find(
      (r) =>
        r.part_name === partName &&
        (!lotNo || r.lot_no === lotNo) &&
        (!locationName || r.location_name === locationName)
    )
  }, [stockRows, partName, lotNo, locationName])

  const normalizedOrderNumber = orderNumber.trim().toUpperCase()
  const orderPrefixError = useMemo(
    () => getOrderPrefixError(orderNumber),
    [orderNumber]
  )
  const serviceTagError = useMemo(
    () => getServiceTagError(serviceTag),
    [serviceTag]
  )

  const duplicateInDraft = useMemo(() => {
    if (!normalizedOrderNumber) return null
    return (
      items.find(
        (it) =>
          it.id !== editingId &&
          it.order_number.trim().toUpperCase() === normalizedOrderNumber
      ) || null
    )
  }, [items, editingId, normalizedOrderNumber])

  const duplicateInPending = useMemo(() => {
    if (!normalizedOrderNumber) return false
    return pendingOrderNumbers.has(normalizedOrderNumber)
  }, [pendingOrderNumbers, normalizedOrderNumber])

  const resetFormFields = () => {
    setOrderNumber('')
    setServiceTag('')
    setPartName('')
    setLotNo('')
    setLocationName('')
    setQty(1)
    setRemark('')
    setBlow('-')
    setStick('-')
    setChange('-')
    setPull('-')
    setSubType(String(typesList[0]?.type_name || ''))
    setEditingId(null)
  }

  const handleAddOrUpdateItem = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPart = partName.trim()
    const cleanLoc = locationName.trim().toUpperCase()
    const cleanQty = Number(qty) || 0
    const cleanOrder = orderNumber.trim()
    const cleanOrderKey = cleanOrder.toUpperCase()
    const cleanTag = serviceTag.trim().toUpperCase()

    if (!cleanPart || !cleanLoc || cleanQty <= 0) {
      setToast({
        msg: 'กรุณาเลือก Part, Location และระบุ QTY ให้ถูกต้อง',
        type: 'error',
      })
      return
    }

    const orderErr = getOrderPrefixError(cleanOrder)
    if (orderErr) {
      setToast({ msg: orderErr, type: 'error' })
      return
    }

    const tagErr = getServiceTagError(cleanTag)
    if (tagErr) {
      setToast({ msg: tagErr, type: 'error' })
      return
    }

    if (cleanOrderKey) {
      const existsInDraft = items.some(
        (it) =>
          it.id !== editingId &&
          it.order_number.trim().toUpperCase() === cleanOrderKey
      )
      if (existsInDraft) {
        setToast({
          msg: `Order_Number "${cleanOrder}" ซ้ำกับรายการที่เพิ่มไว้ รอ อนุมัติ แล้ว`,
          type: 'error',
        })
        return
      }
      if (pendingOrderNumbers.has(cleanOrderKey)) {
        setToast({
          msg: `Order_Number "${cleanOrder}" มีอยู่ในรายการ รอ อนุมัติ บนระบบแล้ว`,
          type: 'error',
        })
        return
      }
    }

    const maxAvailable = getStockQty(selectedStock)
    if (selectedStock && cleanQty > maxAvailable) {
      setToast({
        msg: `จำนวนเบิก (${cleanQty}) มากกว่ายอดคงเหลือในช่องนี้ (${maxAvailable})`,
        type: 'error',
      })
      return
    }

    const payloadItem: DraftIssueItem = {
      id: editingId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      part_name: cleanPart,
      type_carton: getStockTypeCarton(selectedStock),
      lot_no: lotNo.trim() || selectedStock?.lot_no || '-',
      location_name: cleanLoc,
      qty: cleanQty,
      order_number: cleanOrder,
      service_tag: cleanTag,
      sub_type: subType || String(typesList[0]?.type_name || 'เบิกใช้'),
      blow,
      stick,
      change,
      pull,
      remark: remark.trim(),
    }

    if (editingId) {
      setItems((prev) => prev.map((it) => (it.id === editingId ? payloadItem : it)))
      setToast({ msg: 'อัปเดตรายการเบิกใช้เรียบร้อยแล้ว', type: 'success' })
    } else {
      setItems((prev) => [...prev, payloadItem])
      setToast({ msg: 'เพิ่มรายการเบิกใช้เข้ารอ อนุมัติแล้ว', type: 'success' })
    }
    resetFormFields()
  }

  const handleEditItem = (it: DraftIssueItem) => {
    setEditingId(it.id)
    setOrderNumber(it.order_number)
    setServiceTag(it.service_tag)
    setPartName(it.part_name)
    setLotNo(it.lot_no === '-' ? '' : it.lot_no)
    setLocationName(it.location_name)
    setQty(it.qty)
    setRemark(it.remark)
    setBlow(it.blow)
    setStick(it.stick)
    setChange(it.change)
    setPull(it.pull)
    setSubType(it.sub_type)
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
    const seenOrders = new Set<string>(pendingOrderNumbers)
    items.forEach((it) => {
      const k = it.order_number.trim().toUpperCase()
      if (k) seenOrders.add(k)
    })

    let skippedDuplicates = 0
    let skippedInvalid = 0

    const imported = rows
      .map((r, idx) => {
        const pName = pickVal(r, ['part_name', 'part', 'carton_part'])
        const lNo = pickVal(r, ['lot_no', 'lot', 'lotno']) || '-'
        const loc = pickVal(r, [
          'location_name',
          'location',
          'from_location',
        ]).toUpperCase()
        const cleanQty = Math.max(
          1,
          Number(pickVal(r, ['qty', 'quantity'])) || 1
        )
        const ord = pickVal(r, ['order_number', 'order']).trim()
        const ordKey = ord.toUpperCase()
        const tag = pickVal(r, ['service_tag', 'tag']).trim().toUpperCase()

        if (!pName || !loc) return null
        if (getOrderPrefixError(ord) || getServiceTagError(tag)) {
          skippedInvalid += 1
          return null
        }

        if (ordKey) {
          if (seenOrders.has(ordKey)) {
            skippedDuplicates += 1
            return null
          }
          seenOrders.add(ordKey)
        }

        const tSub =
          pickVal(r, ['sub_type', 'type']) ||
          String(typesList[0]?.type_name || 'เบิกใช้')
        const b = pickVal(r, ['blow']) || '-'
        const s = pickVal(r, ['stick']) || '-'
        const c = pickVal(r, ['change']) || '-'
        const p = pickVal(r, ['pull']) || '-'
        const rem = pickVal(r, ['remark']) || `Import: ${fileName}`

        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          part_name: pName,
          type_carton: '-',
          lot_no: lNo,
          location_name: loc,
          qty: cleanQty,
          order_number: ord,
          service_tag: tag,
          sub_type: tSub,
          blow: b,
          stick: s,
          change: c,
          pull: p,
          remark: rem,
        }
      })
      .filter(Boolean) as DraftIssueItem[]

    if (imported.length === 0) {
      const reasons: string[] = []
      if (skippedDuplicates > 0) reasons.push(`ซ้ำ ${skippedDuplicates}`)
      if (skippedInvalid > 0) reasons.push(`ไม่ผ่านเงื่อนไข ${skippedInvalid}`)
      setToast({
        msg:
          reasons.length > 0
            ? `ไม่พบรายการใหม่ (${reasons.join(', ')})`
            : 'ไม่พบข้อมูลที่สมบูรณ์ (ต้องมีคอลัมน์ part_name และ location)',
        type: 'error',
      })
      return
    }

    setItems((prev) => [...prev, ...imported])
    const notes: string[] = []
    if (skippedDuplicates > 0) notes.push(`ข้ามซ้ำ ${skippedDuplicates}`)
    if (skippedInvalid > 0) notes.push(`ข้ามไม่ผ่านเงื่อนไข ${skippedInvalid}`)
    setToast({
      msg:
        notes.length > 0
          ? `นำเข้า ${imported.length} รายการ (${notes.join(', ')})`
          : `นำเข้า ${imported.length} รายการจากไฟล์ ${fileName} เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const handleConfirmSend = async () => {
    if (!user || items.length === 0) return
    setSaving(true)

    const orderKeys = Array.from(
      new Set(
        items
          .map((it) => it.order_number.trim().toUpperCase())
          .filter(Boolean)
      )
    )

    if (orderKeys.length > 0) {
      const { data: existingPending, error: dupErr } = await supabase
        .from('pending_transactions')
        .select('order_number')
        .eq('status', 'PENDING')
        .in('order_number', orderKeys)

      if (!dupErr && existingPending && existingPending.length > 0) {
        const dupOrders = Array.from(
          new Set(
            existingPending
              .map((r) => String((r as { order_number?: string }).order_number || '').trim())
              .filter(Boolean)
          )
        )
        setSaving(false)
        setConfirmOpen(false)
        setToast({
          msg: `ไม่สามารถส่งได้ พบ Order_Number ซ้ำในคิว รอ อนุมัติ: ${dupOrders.join(', ')}`,
          type: 'error',
        })
        void loadMasterData()
        return
      }
    }

    const activeDocNo = docNo || (await generateDocNumber('เบิกใช้'))
    const nowIso = new Date().toISOString()

    const { error } = await insertIntoDetailTable(
      supabase,
      items.map((it) => ({
        docNo: activeDocNo,
        txType: 'ISSUE',
        partName: it.part_name,
        typeCarton: it.type_carton,
        lotNo: it.lot_no === '-' ? null : it.lot_no,
        locationName: it.location_name,
        newLocationName: null,
        qty: it.qty,
        orderNumber: it.order_number || null,
        serviceTag: it.service_tag || null,
        subType: it.sub_type,
        blow: it.blow,
        stick: it.stick,
        change: it.change,
        pull: it.pull,
        remark: it.remark || null,
        createdBy: user.username,
        createdAt: nowIso,
      }))
    )

    setSaving(false)
    setConfirmOpen(false)

    if (error) {
      setToast({ msg: `บันทึกเบิกใช้ไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    setItems([])
    resetFormFields()
    setDocNo(await generateDocNumber('เบิกใช้'))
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

  const softReadonlyStyle: React.CSSProperties = {
    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.65)' : '#f1f5f9',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(203, 213, 225, 0.7)',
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

  const orderHasAlert = Boolean(
    orderPrefixError || duplicateInDraft || duplicateInPending
  )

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

        {/* การ์ดฟอร์มเบิกใช้กล่อง */}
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
                เบิกใช้กล่อง (Issue Box)
              </h1>
              <p style={{ color: mutedTextColor }} className="text-xs mt-1">
                เลขที่เอกสาร:{' '}
                <strong
                  style={{ color: darkMode ? '#fbbf24' : '#d97706' }}
                  className="font-mono font-extrabold"
                >
                  {docNo || '...'}
                </strong>
                {timestampText ? ` • ${timestampText}` : ''}
              </p>
            </div>
            <span
              style={{
                backgroundColor: darkMode ? '#451a03' : '#fef3c7',
                color: darkMode ? '#fcd34d' : '#b45309',
              }}
              className="px-3 py-1 rounded-full text-xs font-extrabold tracking-wider"
            >
              ISSUE
            </span>
          </div>

          <TransactionFileImporter
            darkMode={darkMode}
            hintText="คอลัมน์แนะนำ: part_name, lot_no, location, qty, order_number (3810/1070), service_tag (7 หลัก), type, remark"
            onRowsParsed={handleImportRows}
          />

          <form onSubmit={handleAddOrUpdateItem} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  Order_Number (ขึ้นต้น 3810 / 1070)
                </label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="ระบุ Order Number (เช่น 3810... หรือ 1070...)"
                  style={{
                    ...softInputStyle,
                    borderColor: orderHasAlert
                      ? '#f43f5e'
                      : softInputStyle.borderColor,
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-amber-400 transition"
                />
                {orderPrefixError && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    {orderPrefixError}
                  </p>
                )}
                {!orderPrefixError && (duplicateInDraft || duplicateInPending) && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    {duplicateInDraft
                      ? `ตรวจพบ Order_Number ซ้ำในรายการที่เพิ่มไว้ รอ อนุมัติ (${orderNumber.trim()})`
                      : `ตรวจพบ Order_Number นี้กำลัง รอ อนุมัติ ในระบบแล้ว (${orderNumber.trim()})`}
                  </p>
                )}
              </div>

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  Service_Tag (ตัวพิมพ์ใหญ่ 7 หลัก)
                </label>
                <input
                  type="text"
                  value={serviceTag}
                  onChange={(e) => setServiceTag(e.target.value.toUpperCase())}
                  placeholder="ระบุ Service Tag (7 ตัวอักษร)"
                  style={{
                    ...softInputStyle,
                    borderColor: serviceTagError
                      ? '#f43f5e'
                      : softInputStyle.borderColor,
                  }}
                  className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-mono font-bold uppercase outline-none focus:border-amber-400 transition"
                />
                {serviceTagError && (
                  <p className="mt-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    {serviceTagError}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1.5"
                >
                  Carton Part
                </label>
                <ComboboxSelect
                  value={partName}
                  options={partOptions}
                  placeholder="พิมพ์หรือกดเลือก Part..."
                  darkMode={darkMode}
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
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
                  Lot
                </label>
                <ComboboxSelect
                  value={lotNo}
                  options={lotOptions}
                  placeholder="พิมพ์หรือกดเลือก Lot..."
                  darkMode={darkMode}
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
                  disabled={!partName}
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
                  Location
                </label>
                <ComboboxSelect
                  value={locationName}
                  options={locationOptions}
                  placeholder="พิมพ์หรือกดเลือก Location..."
                  darkMode={darkMode}
                  primaryTextColor={primaryTextColor}
                  mutedTextColor={mutedTextColor}
                  disabled={!partName}
                  onChange={(val) => setLocationName(val.toUpperCase())}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-[11px] font-bold mb-1"
                >
                  Type Carton
                </label>
                <input
                  type="text"
                  readOnly
                  value={getStockTypeCarton(selectedStock)}
                  style={softReadonlyStyle}
                  className="w-full px-3.5 py-2 rounded-2xl border text-xs sm:text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-[11px] font-bold mb-1"
                >
                  Lot
                </label>
                <input
                  type="text"
                  readOnly
                  value={lotNo || selectedStock?.lot_no || '-'}
                  style={softReadonlyStyle}
                  className="w-full px-3.5 py-2 rounded-2xl border font-mono text-xs sm:text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-[11px] font-bold mb-1"
                >
                  Location
                </label>
                <input
                  type="text"
                  readOnly
                  value={locationName || '-'}
                  style={softReadonlyStyle}
                  className="w-full px-3.5 py-2 rounded-2xl border font-mono text-xs sm:text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label
                  style={{ color: mutedTextColor }}
                  className="block text-[11px] font-bold mb-1"
                >
                  QtyBalance
                </label>
                <input
                  type="text"
                  readOnly
                  value={selectedStock ? getStockQty(selectedStock).toLocaleString() : '-'}
                  style={{
                    ...softReadonlyStyle,
                    color: selectedStock
                      ? darkMode
                        ? '#34d399'
                        : '#059669'
                      : secondaryTextColor,
                  }}
                  className="w-full px-3.5 py-2 rounded-2xl border font-mono text-xs sm:text-sm font-black outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold outline-none focus:border-amber-400 transition"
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
                  style={softInputStyle}
                  className="w-full px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-amber-400 transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'เป่าสติ๊กเกอร์', val: blow, setter: setBlow },
                { label: 'ติดสติ๊กเกอร์', val: stick, setter: setStick },
                { label: 'เปลี่ยนกล่อง', val: change, setter: setChange },
                { label: 'หยิบกล่อง', val: pull, setter: setPull },
              ].map((op) => (
                <div key={op.label}>
                  <label
                    style={{ color: secondaryTextColor }}
                    className="block text-xs font-extrabold mb-1.5"
                  >
                    {op.label}
                  </label>
                  <SelectPopup
                    value={op.val}
                    options={operatorOptions}
                    darkMode={darkMode}
                    primaryTextColor={primaryTextColor}
                    mutedTextColor={mutedTextColor}
                    onChange={op.setter}
                  />
                </div>
              ))}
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
                options={typeOptions}
                placeholder="เลือกประเภท..."
                darkMode={darkMode}
                primaryTextColor={primaryTextColor}
                mutedTextColor={mutedTextColor}
                onChange={setSubType}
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
                style={{ color: darkMode ? '#fbbf24' : '#d97706' }}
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
                    Order_Number
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Service_Tag
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Carton Part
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
                    Remark
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    เป่าสติ๊กเกอร์
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    ติดสติ๊กเกอร์
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    เปลี่ยนกล่อง
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    หยิบกล่อง
                  </th>
                  <th style={{ color: primaryTextColor }} className="py-3.5 px-3.5">
                    Type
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
                      colSpan={14}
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
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-amber-50/50'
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
                        className="py-3 px-3.5 text-xs font-mono font-bold"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <span>{it.order_number || '-'}</span>
                          {it.order_number &&
                            pendingOrderNumbers.has(
                              it.order_number.trim().toUpperCase()
                            ) && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                ซ้ำในคิว
                              </span>
                            )}
                        </div>
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3 px-3.5 text-xs font-mono font-bold uppercase"
                      >
                        {it.service_tag || '-'}
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3 px-3.5 font-mono text-xs font-extrabold"
                      >
                        {it.part_name}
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
                          {it.location_name}
                        </span>
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3 px-3.5 text-right font-mono text-xs sm:text-sm font-black tabular-nums"
                      >
                        {it.qty.toLocaleString()}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3 px-3.5 text-xs"
                      >
                        {it.remark || '-'}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3 px-3.5 text-xs"
                      >
                        {it.blow}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3 px-3.5 text-xs"
                      >
                        {it.stick}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3 px-3.5 text-xs"
                      >
                        {it.change}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3 px-3.5 text-xs"
                      >
                        {it.pull}
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <span
                          style={{
                            backgroundColor: darkMode
                              ? 'rgba(245, 158, 11, 0.16)'
                              : '#fef3c7',
                            color: darkMode ? '#fcd34d' : '#b45309',
                            borderColor: darkMode
                              ? 'rgba(251, 191, 36, 0.28)'
                              : 'rgba(253, 230, 138, 0.9)',
                          }}
                          className="inline-block px-2.5 py-0.5 rounded-full border font-extrabold"
                        >
                          {it.sub_type}
                        </span>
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
        title="ยืนยันส่งรายการเบิกใช้กล่อง"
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
