'use client'
import { useEffect, useState, useMemo, useRef } from 'react'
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

const getProductPartName = (p: any) =>
  String(p?.part_name || p?.product_name || p?.carton_part || p?.name || '').trim()

const getProductTypeCarton = (p: any) =>
  String(p?.type_cartons || p?.type_carton || p?.type_name || p?.type || '-').trim()

const getLocationName = (l: any) =>
  String(l?.location_name || l?.location || l?.name || '').trim()

interface ComboboxInputProps {
  value: string
  options: string[]
  placeholder: string
  darkMode: boolean
  focusRingClass: string
  onChange: (val: string) => void
}

function ComboboxInput({
  value,
  options,
  placeholder,
  darkMode,
  focusRingClass,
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
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full pr-9 pl-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
            darkMode
              ? `bg-slate-900/70 border-slate-700 text-slate-100 ${focusRingClass}`
              : `bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white ${focusRingClass}`
          }`}
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="เปิดรายการตัวเลือก"
          className={`absolute right-2 p-1 rounded-lg transition cursor-pointer ${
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

      {open && (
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
                ? 'ยังไม่มีข้อมูลในตาราง — พิมพ์ค่าใหม่ได้เลย'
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
                      ? 'bg-sky-900/50 text-sky-300 font-bold'
                      : 'bg-sky-50 text-sky-700 font-bold'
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
            ? 'bg-slate-900/70 border-slate-700 text-slate-100 hover:border-sky-500/70'
            : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-white hover:border-sky-500/70'
        }`}
      >
        <span className={`truncate ${!value ? 'text-slate-400' : 'font-medium'}`}>
          {value || placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 transition-transform ${
            darkMode ? 'text-slate-400' : 'text-slate-500'
          } ${open ? 'rotate-180 text-sky-500' : ''}`}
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
                        ? 'bg-sky-500/20 text-sky-300 font-bold'
                        : 'bg-sky-50 text-sky-700 font-bold'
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
                        darkMode ? 'text-sky-400' : 'text-sky-600'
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

const RECEIVE_SUB_TYPE_OPTIONS = ['กล่องรับเข้าคลัง', 'กล่องนอกรายการ']

export default function ReceivePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [docNo, setDocNo] = useState('')
  const [timestampText, setTimestampText] = useState('')
  const [defaultLot, setDefaultLot] = useState('')
  const [pendingCount, setPendingCount] = useState(0)

  const [productsMaster, setProductsMaster] = useState<any[]>([])
  const [locationsMaster, setLocationsMaster] = useState<any[]>([])
  const [typesCartonsMaster, setTypesCartonsMaster] = useState<any[]>([])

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

  const loadMasterData = async () => {
    const [{ data: pm }, { data: lm }, { data: tc }, { count }] = await Promise.all([
      supabase.from('products').select('*'),
      supabase.from('locations').select('*'),
      supabase.from('types_cartons').select('*'),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])
    if (pm) setProductsMaster(pm)
    if (lm) setLocationsMaster(lm)
    if (tc) setTypesCartonsMaster(tc)
    setPendingCount(count || 0)
  }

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
    setUser(JSON.parse(raw))
    loadMasterData()
    generateDocNumber('รับเข้าคลัง').then(setDocNo)

    return unsubscribe
  }, [router])

  const partOptions = useMemo(() => {
    const set = new Set<string>()
    productsMaster.forEach((p) => {
      const name = getProductPartName(p)
      if (name) set.add(name)
    })
    return Array.from(set).sort()
  }, [productsMaster])

  const locationOptions = useMemo(() => {
    const set = new Set<string>()
    locationsMaster.forEach((l) => {
      const name = getLocationName(l).toUpperCase()
      if (name) set.add(name)
    })
    return Array.from(set).sort()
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
    return Array.from(set).sort()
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
    loadMasterData()

    setToast({
      msg: `ส่งเลขที่ ${activeDocNo} (${items.length} รายการ) เข้าสู่สถานะ รอ อนุมัติ เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0)

  const fieldCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-sky-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-sky-500'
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
              <h1 className="text-lg font-extrabold">รับกล่องเข้าคลัง (Receive)</h1>
              <p
                className={`text-xs mt-0.5 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                เลขที่เอกสาร:{' '}
                <strong className="font-mono text-sky-600">{docNo || '...'}</strong>
                {timestampText ? ` • ${timestampText}` : ''}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-700">
              RECEIVE
            </span>
          </div>

          <TransactionFileImporter
            darkMode={darkMode}
            hintText="รองรับ .xlsx, .csv, .txt • คอลัมน์แนะนำ: part_name, lot_no, type_carton, location, qty, type, remark"
            onRowsParsed={handleImportRows}
          />

          <form onSubmit={handleAddOrUpdateItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">1. Carton Part</label>
                <ComboboxInput
                  value={partName}
                  options={partOptions}
                  placeholder="พิมพ์หรือกดเลือก Part..."
                  darkMode={darkMode}
                  focusRingClass="focus:border-sky-500"
                  onChange={handlePartChange}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">2. Lot</label>
                <input
                  type="date"
                  value={lotNo}
                  onChange={(e) => setLotNo(e.target.value)}
                  className={fieldCls}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">3. Location</label>
                <ComboboxInput
                  value={newLocationName}
                  options={locationOptions}
                  placeholder="พิมพ์หรือกดเลือก เช่น TA201/1"
                  darkMode={darkMode}
                  focusRingClass="focus:border-sky-500"
                  onChange={(val) => setNewLocationName(val.toUpperCase())}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Type Carton</label>
                <ComboboxInput
                  value={typeCarton === '-' ? '' : typeCarton}
                  options={typeCartonOptions}
                  placeholder="-"
                  darkMode={darkMode}
                  focusRingClass="focus:border-sky-500"
                  onChange={(val) => setTypeCarton(val || '-')}
                />
              </div>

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
                <label className="block text-xs font-bold mb-1.5">Type</label>
                <SelectPopup
                  value={subType}
                  options={RECEIVE_SUB_TYPE_OPTIONS}
                  darkMode={darkMode}
                  onChange={setSubType}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Remark</label>
              <input
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                className={fieldCls}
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
              <p className="text-xs font-mono text-sky-600 mt-0.5">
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
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-3 text-right">QTY</th>
                  <th className="py-3 px-3">Type</th>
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
                      <td className="py-3 px-3 text-xs font-bold">
                        {it.new_location_name}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-extrabold">
                        {it.qty}
                      </td>
                      <td className="py-3 px-3 text-xs">{it.sub_type}</td>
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
