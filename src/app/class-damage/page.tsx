'use client'
import { useEffect, useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Trash2, Send, ChevronDown, AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import TransactionFileImporter from '@/components/TransactionFileImporter'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

interface DraftDamageItem {
  id: string
  order_number: string
  service_tag: string
  part_name: string
  type_carton: string
  qty: number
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

interface ComboboxInputProps {
  value: string
  options: string[]
  placeholder: string
  darkMode: boolean
  onChange: (val: string) => void
}

function ComboboxInput({
  value,
  options,
  placeholder,
  darkMode,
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
              ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-rose-500'
              : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-rose-500'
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
                      ? 'bg-rose-900/50 text-rose-300 font-bold'
                      : 'bg-rose-50 text-rose-700 font-bold'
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

export default function CenterClassDamagePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [docNo, setDocNo] = useState('')
  const [timestampText, setTimestampText] = useState('')
  const [pendingCount, setPendingCount] = useState(0)

  const [productsMaster, setProductsMaster] = useState<any[]>([])
  const [typesCartonsMaster, setTypesCartonsMaster] = useState<any[]>([])

  const [orderNumber, setOrderNumber] = useState('')
  const [serviceTag, setServiceTag] = useState('')
  const [partName, setPartName] = useState('')
  const [typeCarton, setTypeCarton] = useState('-')
  const [qty, setQty] = useState<number | ''>(1)
  const [remark, setRemark] = useState('')

  const [items, setItems] = useState<DraftDamageItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const buildDamageDocNo = async () => {
    try {
      const generated = await generateDocNumber('กล่องเสียหาย')
      if (generated) return generated
    } catch {
      // fallback ด้านล่างหาก generateDocNumber ไม่รองรับ prefix นี้
    }
    const now = new Date()
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`
    const rand = Math.floor(100 + Math.random() * 900)
    return `DMG-${ymd}-${rand}`
  }

  const loadMasterData = async () => {
    const [{ data: pm }, { data: tc }, { count }] = await Promise.all([
      supabase.from('products').select('*'),
      supabase.from('types_cartons').select('*'),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])
    if (pm) setProductsMaster(pm)
    if (tc) setTypesCartonsMaster(tc)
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
    buildDamageDocNo().then(setDocNo)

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
    }
  }

  const resetFormFields = () => {
    setOrderNumber('')
    setServiceTag('')
    setPartName('')
    setTypeCarton('-')
    setQty(1)
    setRemark('')
    setEditingId(null)
  }

  const handleAddOrUpdateItem = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPart = partName.trim()
    const cleanTypeCarton = typeCarton.trim() || '-'
    const cleanQty = Number(qty) || 0

    if (!cleanPart || cleanQty <= 0) {
      setToast({
        msg: 'กรุณาระบุ Part Name และจำนวน (QTY) ให้ถูกต้อง',
        type: 'error',
      })
      return
    }

    const payloadItem: DraftDamageItem = {
      id: editingId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      order_number: orderNumber.trim(),
      service_tag: serviceTag.trim().toUpperCase(),
      part_name: cleanPart,
      type_carton: cleanTypeCarton,
      qty: cleanQty,
      remark: remark.trim(),
    }

    if (editingId) {
      setItems((prev) => prev.map((it) => (it.id === editingId ? payloadItem : it)))
      setToast({ msg: 'อัปเดตรายการ Class Damage เรียบร้อยแล้ว', type: 'success' })
    } else {
      setItems((prev) => [...prev, payloadItem])
      setToast({ msg: 'เพิ่มรายการ Class Damage ลงตารางแล้ว', type: 'success' })
    }
    resetFormFields()
  }

  const handleEditItem = (it: DraftDamageItem) => {
    setEditingId(it.id)
    setOrderNumber(it.order_number)
    setServiceTag(it.service_tag)
    setPartName(it.part_name)
    setTypeCarton(it.type_carton)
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

  const handleImportRows = (rows: Record<string, string>[], fileName: string) => {
    const imported = rows
      .map((r, idx) => {
        const ord = pickVal(r, ['order_number', 'ordernumber', 'order'])
        const tag = pickVal(r, ['service_tag', 'servicetag', 'tag']).toUpperCase()
        const pName = pickVal(r, ['part_name', 'partname', 'part', 'carton_part'])
        const foundPart = productsMaster.find(
          (p) => getProductPartName(p).toLowerCase() === pName.toLowerCase()
        )
        const tCarton =
          pickVal(r, ['type_carton', 'type_cartons', 'typecarton', 'type']) ||
          (foundPart ? getProductTypeCarton(foundPart) : '-')
        const cleanQty = Math.max(1, Number(pickVal(r, ['qty', 'quantity'])) || 1)
        const rem = pickVal(r, ['remark']) || `Import: ${fileName}`

        if (!pName) return null
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          order_number: ord,
          service_tag: tag,
          part_name: pName,
          type_carton: tCarton || '-',
          qty: cleanQty,
          remark: rem,
        }
      })
      .filter(Boolean) as DraftDamageItem[]

    if (imported.length === 0) {
      setToast({
        msg: 'ไม่พบข้อมูลที่สมบูรณ์ (ต้องมีคอลัมน์ part_name)',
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

    const activeDocNo = docNo || (await buildDamageDocNo())
    const nowIso = new Date().toISOString()

    const payload = items.map((it) => ({
      doc_no: activeDocNo,
      order_number: it.order_number || null,
      service_tag: it.service_tag || null,
      part_name: it.part_name,
      type_carton: it.type_carton || '-',
      qty: it.qty,
      remark: it.remark || null,
      status: 'PENDING',
      created_by: user.username,
      created_at: nowIso,
    }))

    const { error } = await supabase.from('class_damage').insert(payload)

    setSaving(false)
    setConfirmOpen(false)

    if (error) {
      setToast({
        msg: `บันทึกข้อมูล Class Damage ไม่สำเร็จ: ${error.message}`,
        type: 'error',
      })
      return
    }

    setItems([])
    resetFormFields()
    setDocNo(await buildDamageDocNo())
    setTimestampText(formatThaiTimestamp(new Date()))
    loadMasterData()

    setToast({
      msg: `บันทึกเลขที่ ${activeDocNo} (${items.length} รายการ) ลงตาราง class_damage เรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0)

  const fieldCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-rose-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-rose-500'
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
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <AlertTriangle size={19} />
              </div>
              <div>
                <h1 className="text-lg font-extrabold">บันทึกกล่องเสียหาย (Class Damage)</h1>
                <p
                  className={`text-xs mt-0.5 ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  เลขที่เอกสาร:{' '}
                  <strong className="font-mono text-rose-600 dark:text-rose-400">
                    {docNo || '...'}
                  </strong>
                  {timestampText ? ` • ${timestampText}` : ''}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
              CLASS DAMAGE
            </span>
          </div>

          <TransactionFileImporter
            darkMode={darkMode}
            hintText="รองรับ .xlsx, .csv, .txt • คอลัมน์แนะนำ: order_number, service_tag, part_name, type_carton, qty, remark"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">Part Name</label>
                <ComboboxInput
                  value={partName}
                  options={partOptions}
                  placeholder="พิมพ์หรือกดเลือก Part Name..."
                  darkMode={darkMode}
                  onChange={handlePartChange}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Type Carton</label>
                <ComboboxInput
                  value={typeCarton === '-' ? '' : typeCarton}
                  options={typeCartonOptions}
                  placeholder="ระบุหรือเลือก Type Carton..."
                  darkMode={darkMode}
                  onChange={(val) => setTypeCarton(val || '-')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5">QTY (จำนวน)</label>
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

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1.5">
                  Remark (สาเหตุความเสียหาย / หมายเหตุ)
                </label>
                <input
                  type="text"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="เช่น กล่องฉีกขาด, เปียกน้ำ, บุบเสียหาย (ถ้ามี)"
                  className={fieldCls}
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-3 pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Plus size={16} />
                {editingId ? 'บันทึกรายการที่แก้ไข' : 'เพิ่มรายการ Class Damage'}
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
          className={`rounded-2xl border p-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-extrabold">
                รายการกล่องเสียหายที่รอส่ง ({items.length} รายการ • รวม {totalQty} กล่อง)
              </h2>
              <p className="text-xs font-mono text-rose-600 dark:text-rose-400 mt-0.5">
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
                  <th className="py-3 px-3">Part Name</th>
                  <th className="py-3 px-3">Type Carton</th>
                  <th className="py-3 px-3 text-right">QTY</th>
                  <th className="py-3 px-3">Remark</th>
                  <th className={`py-3 px-3 text-center ${stickyHeaderCls}`}>จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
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
                      <td className="py-3 px-3 text-xs">{it.type_carton}</td>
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
        title="ยืนยันบันทึกรายการ Class Damage"
        description={`ยืนยันบันทึกเลขที่เอกสาร "${docNo}" จำนวน ${items.length} รายการ (รวม ${totalQty} กล่อง) ลงฐานข้อมูลใช่หรือไม่?`}
        confirmText="ยืนยันบันทึกข้อมูล"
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