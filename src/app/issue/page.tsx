'use client'
import { useEffect, useState, useMemo, useRef } from 'react'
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
        (r as any).type_name ||
          (r as any).type_carton ||
          (r as any).type_cartons ||
          '-'
      )
    : '-'

const getStockQty = (r?: StockBoxRow) =>
  r ? Number((r as any).qty_balance ?? (r as any).qty ?? 0) : 0

interface ComboboxSelectProps {
  value: string
  options: string[]
  placeholder: string
  darkMode: boolean
  disabled?: boolean
  onChange: (val: string) => void
}

function ComboboxSelect({
  value,
  options,
  placeholder,
  darkMode,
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
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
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
          className={`w-full pr-9 pl-3.5 py-2.5 rounded-xl border text-sm outline-none transition disabled:opacity-50 ${
            darkMode
              ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-amber-500'
              : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-amber-500'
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
              ไม่พบรายการในสต๊อกคงเหลือ
            </div>
          ) : (
            filteredOptions.map((opt) => (
              <button
                key={opt}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  onChange(opt)
                  setQuery(opt)
                  setOpen(false)
                }}
                className={`w-full text-left px-3.5 py-2 text-sm transition cursor-pointer ${
                  value === opt
                    ? darkMode
                      ? 'bg-amber-900/50 text-amber-300 font-bold'
                      : 'bg-amber-50 text-amber-700 font-bold'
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

interface SelectPopupProps {
  value: string
  options: string[]
  placeholder?: string
  darkMode: boolean
  onChange: (val: string) => void
}

function SelectPopup({
  value,
  options,
  placeholder = 'เลือก...',
  darkMode,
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
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-left outline-none transition flex items-center justify-between gap-2 cursor-pointer ${
          darkMode
            ? 'bg-slate-900/70 border-slate-700 text-slate-100 hover:border-amber-500/70'
            : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-white hover:border-amber-500/70'
        }`}
      >
        <span className={`truncate ${!value ? 'text-slate-400' : 'font-medium'}`}>
          {value || placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 transition-transform ${
            darkMode ? 'text-slate-400' : 'text-slate-500'
          } ${open ? 'rotate-180 text-amber-500' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-40 mt-1.5 w-full max-h-60 overflow-y-auto rounded-2xl border shadow-2xl py-1.5 text-sm backdrop-blur-md ${
            darkMode
              ? 'bg-slate-800/95 border-slate-700 text-slate-100 shadow-black/50'
              : 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-900/15'
          }`}
        >
          {options.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-slate-400">ไม่มีตัวเลือก</div>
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
                  className={`w-full text-left px-3.5 py-2.5 text-sm transition flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? darkMode
                        ? 'bg-amber-500/20 text-amber-300 font-bold'
                        : 'bg-amber-50 text-amber-700 font-bold'
                      : darkMode
                      ? 'hover:bg-slate-700/70 text-slate-200'
                      : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <span className="leading-snug">{opt}</span>
                  {active && (
                    <Check
                      size={15}
                      className={`shrink-0 ${
                        darkMode ? 'text-amber-400' : 'text-amber-600'
                      }`}
                    />
                  )}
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

  const [stockRows, setStockRows] = useState<StockBoxRow[]>([])
  const [operators, setOperators] = useState<any[]>([])
  const [typesList, setTypesList] = useState<any[]>([])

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

  const loadMasterData = async () => {
    const [{ data: st }, { data: ops }, { data: tp }, { count }] = await Promise.all([
      supabase.from('stock_box').select('*'),
      supabase.from('operators').select('*').order('operator'),
      supabase.from('types').select('*').order('type_name'),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])
    if (st) {
      const available = (st as StockBoxRow[]).filter((r) => getStockQty(r) > 0)
      setStockRows(available)
    }
    if (ops) setOperators(ops)
    if (tp && tp.length > 0) {
      setTypesList(tp)
      setSubType((prev) => prev || tp[0].type_name)
    }
    setPendingCount(count || 0)
  }

  useEffect(() => {
    setTimestampText(formatThaiTimestamp(new Date()))
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    setUser(JSON.parse(raw))
    loadMasterData()
    generateDocNumber('เบิกใช้').then(setDocNo)

    return unsubscribe
  }, [router])

  const partOptions = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => r.part_name && set.add(r.part_name))
    return Array.from(set).sort()
  }, [stockRows])

  const lotOptions = useMemo(() => {
    if (!partName) return []
    const matched = stockRows.filter((r) => r.part_name === partName)
    const set = new Set<string>()
    matched.forEach((r) => r.lot_no && set.add(r.lot_no))
    return Array.from(set).sort()
  }, [stockRows, partName])

  const locationOptions = useMemo(() => {
    if (!partName) return []
    const matched = stockRows.filter(
      (r) => r.part_name === partName && (!lotNo || r.lot_no === lotNo)
    )
    const set = new Set<string>()
    matched.forEach((r) => r.location_name && set.add(r.location_name))
    return Array.from(set).sort()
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
    setSubType(typesList[0]?.type_name || '')
    setEditingId(null)
  }

  const handleAddOrUpdateItem = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPart = partName.trim()
    const cleanLoc = locationName.trim().toUpperCase()
    const cleanQty = Number(qty) || 0

    if (!cleanPart || !cleanLoc || cleanQty <= 0) {
      setToast({
        msg: 'กรุณาเลือก Part, Location และระบุ QTY ให้ถูกต้อง',
        type: 'error',
      })
      return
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
      order_number: orderNumber.trim(),
      service_tag: serviceTag.trim().toUpperCase(),
      sub_type: subType || typesList[0]?.type_name || 'เบิกใช้',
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
        const ord = pickVal(r, ['order_number', 'order'])
        const tag = pickVal(r, ['service_tag', 'tag']).toUpperCase()
        const tSub =
          pickVal(r, ['sub_type', 'type']) || typesList[0]?.type_name || 'เบิกใช้'
        const b = pickVal(r, ['blow']) || '-'
        const s = pickVal(r, ['stick']) || '-'
        const c = pickVal(r, ['change']) || '-'
        const p = pickVal(r, ['pull']) || '-'
        const rem = pickVal(r, ['remark']) || `Import: ${fileName}`

        if (!pName || !loc) return null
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
    loadMasterData()

    setToast({
      msg: `ส่งเลขที่ ${activeDocNo} (${items.length} รายการ) เข้าสู่สถานะ รอ อนุมัติ เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0)

  const fieldCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-amber-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-amber-500'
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
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadMasterData}
        />

        <div
          className={`rounded-2xl border p-6 mb-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-700">
            <div>
              <h1 className="text-lg font-extrabold">เบิกใช้กล่อง (Issue FIFO)</h1>
              <p
                className={`text-xs mt-0.5 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                เลขที่เอกสาร:{' '}
                <strong className="font-mono text-amber-600">{docNo || '...'}</strong>
                {timestampText ? ` • ${timestampText}` : ''}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700">
              ISSUE
            </span>
          </div>

          <TransactionFileImporter
            darkMode={darkMode}
            hintText="รองรับ .xlsx, .csv, .txt • คอลัมน์แนะนำ: part_name, lot_no, location, qty, order_number, service_tag, type, remark"
            onRowsParsed={handleImportRows}
          />

          <form onSubmit={handleAddOrUpdateItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Order_Number</label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="ระบุ Order Number"
                  className={fieldCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5">Service_Tag</label>
                <input
                  type="text"
                  value={serviceTag}
                  onChange={(e) => setServiceTag(e.target.value.toUpperCase())}
                  placeholder="ระบุ Service Tag"
                  className={fieldCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">1. Carton Part</label>
                <ComboboxSelect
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
                <label className="block text-xs font-bold mb-1.5">2. Lot (FIFO)</label>
                <ComboboxSelect
                  value={lotNo}
                  options={lotOptions}
                  placeholder="พิมพ์หรือกดเลือก Lot..."
                  darkMode={darkMode}
                  disabled={!partName}
                  onChange={(val) => {
                    setLotNo(val)
                    setLocationName('')
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">3. Location</label>
                <ComboboxSelect
                  value={locationName}
                  options={locationOptions}
                  placeholder="พิมพ์หรือกดเลือก Location..."
                  darkMode={darkMode}
                  disabled={!partName}
                  onChange={(val) => setLocationName(val)}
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
                <label className="block text-xs text-slate-400 mb-1">Location</label>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">QTY</label>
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'เป่าสติ๊กเกอร์', val: blow, setter: setBlow },
                { label: 'ติดสติ๊กเกอร์', val: stick, setter: setStick },
                { label: 'เปลี่ยนกล่อง', val: change, setter: setChange },
                { label: 'หยิบกล่อง', val: pull, setter: setPull },
              ].map((op) => (
                <div key={op.label}>
                  <label className="block text-xs font-bold mb-1.5">{op.label}</label>
                  <SelectPopup
                    value={op.val}
                    options={operatorOptions}
                    darkMode={darkMode}
                    onChange={op.setter}
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Type</label>
              <SelectPopup
                value={subType}
                options={typeOptions}
                placeholder="เลือกประเภท..."
                darkMode={darkMode}
                onChange={setSubType}
              />
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Plus size={16} />
                {editingId ? 'บันทึกรายการที่แก้ไข' : 'เพิ่มรายการนี้เข้ารอ อนุมัติ'}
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
                <Send size={16} /> ส่งรายการทั้งหมด ({items.length} รายการ) • รอ อนุมัติ
              </button>
            </div>
          </form>
        </div>

        <div
          className={`rounded-2xl border p-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-extrabold">
                รายการที่เพิ่มไว้ รอ อนุมัติ ({items.length} รายการ • รวม {totalQty} กล่อง)
              </h2>
              <p className="text-xs font-mono text-amber-600 mt-0.5">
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
                  <th className="py-3 px-3">Order_Number</th>
                  <th className="py-3 px-3">Service_Tag</th>
                  <th className="py-3 px-3">Carton Part</th>
                  <th className="py-3 px-3">Lot</th>
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-3 text-right">QTY</th>
                  <th className="py-3 px-3">Remark</th>
                  <th className="py-3 px-3">เป่าสติ๊กเกอร์</th>
                  <th className="py-3 px-3">ติดสติ๊กเกอร์</th>
                  <th className="py-3 px-3">เปลี่ยนกล่อง</th>
                  <th className="py-3 px-3">หยิบกล่อง</th>
                  <th className="py-3 px-3">Type</th>
                  <th className={`py-3 px-3 text-center ${stickyHeaderCls}`}>จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-8 text-center text-xs text-slate-400">
                      ยังไม่มีรายการในเอกสารนี้
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="py-3 px-3 text-xs text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-3 text-xs font-mono">
                        {it.order_number || '-'}
                      </td>
                      <td className="py-3 px-3 text-xs font-mono">
                        {it.service_tag || '-'}
                      </td>
                      <td className="py-3 px-3 text-xs font-bold">{it.part_name}</td>
                      <td className="py-3 px-3 text-xs">{it.lot_no}</td>
                      <td className="py-3 px-3 text-xs font-bold">{it.location_name}</td>
                      <td className="py-3 px-3 text-right text-xs font-extrabold">
                        {it.qty}
                      </td>
                      <td className="py-3 px-3 text-xs">{it.remark || '-'}</td>
                      <td className="py-3 px-3 text-xs">{it.blow}</td>
                      <td className="py-3 px-3 text-xs">{it.stick}</td>
                      <td className="py-3 px-3 text-xs">{it.change}</td>
                      <td className="py-3 px-3 text-xs">{it.pull}</td>
                      <td className="py-3 px-3 text-xs">{it.sub_type}</td>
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