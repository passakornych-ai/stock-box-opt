'use client'
import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  Plus,
  Pencil,
  Trash2,
  Send,
  ExternalLink,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { generateDocNumber, formatThaiTimestamp } from '@/lib/docNumber'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type BoxFormMode = 'RECEIVE' | 'ISSUE' | 'MOVE'

interface DraftBoxItem {
  id: string
  tx_type: BoxFormMode
  part_name: string
  type_carton: string
  lot_no: string
  location_name: string
  new_location_name: string
  qty: number
  order_number: string
  service_tag: string
  sub_type: string
  remark: string
  blow: string
  stick: string
  change: string
  pull: string
}

interface BoxTransactionFormsProps {
  user: SessionUser | null
  darkMode: boolean
  onSubmitted?: () => void
}

export default function BoxTransactionForms({
  user,
  darkMode,
  onSubmitted,
}: BoxTransactionFormsProps) {
  const [formMode, setFormMode] = useState<BoxFormMode>('ISSUE')
  const [stocks, setStocks] = useState<StockBoxRow[]>([])
  const [operators, setOperators] = useState<any[]>([])
  const [typesList, setTypesList] = useState<any[]>([])
  const [docNo, setDocNo] = useState('กำลังสร้างเลขที่...')
  const [items, setItems] = useState<DraftBoxItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)

  // ฟิลด์ร่วมและเฉพาะฟอร์ม
  const [orderNumber, setOrderNumber] = useState('')
  const [serviceTag, setServiceTag] = useState('')
  const [selectedPart, setSelectedPart] = useState('')
  const [selectedLot, setSelectedLot] = useState('')
  const [selectedLoc, setSelectedLoc] = useState('')
  const [newLoc, setNewLoc] = useState('')
  const [typeCarton, setTypeCarton] = useState('-')
  const [qty, setQty] = useState<number>(1)
  const [subType, setSubType] = useState('กล่องรับเข้าคลัง')
  const [remark, setRemark] = useState('')
  const [blow, setBlow] = useState('-')
  const [stick, setStick] = useState('-')
  const [changeOp, setChangeOp] = useState('-')
  const [pull, setPull] = useState('-')

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const prefixByMode = (mode: BoxFormMode) => {
    if (mode === 'RECEIVE') return 'รับเข้าคลัง'
    if (mode === 'ISSUE') return 'เบิกใช้'
    return 'ย้ายตำแหน่ง'
  }

  const refreshDocNo = async (mode: BoxFormMode) => {
    setDocNo('กำลังสร้างเลขที่...')
    const nextDoc = await generateDocNumber(prefixByMode(mode))
    setDocNo(nextDoc)
  }

  useEffect(() => {
    const init = async () => {
      const [{ data: sb }, { data: ops }, { data: tp }] = await Promise.all([
        supabase.from('stock_box').select('*').order('part_name'),
        supabase.from('operators').select('*').order('operator'),
        supabase.from('types').select('*').order('type_name'),
      ])
      if (sb) setStocks(sb as StockBoxRow[])
      if (ops) setOperators(ops)
      if (tp && tp.length > 0) {
        setTypesList(tp)
        setSubType(tp[0].type_name)
      }
      await refreshDocNo(formMode)
    }
    init()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const resetFields = (mode: BoxFormMode = formMode) => {
    setEditingId(null)
    setOrderNumber('')
    setServiceTag('')
    setSelectedPart('')
    setSelectedLot('')
    setSelectedLoc('')
    setNewLoc('')
    setTypeCarton('-')
    setQty(1)
    setRemark('')
    setBlow('-')
    setStick('-')
    setChangeOp('-')
    setPull('-')
    if (mode === 'RECEIVE') {
      setSubType('กล่องรับเข้าคลัง')
    } else if (mode === 'ISSUE' && typesList.length > 0) {
      setSubType(typesList[0].type_name)
    } else {
      setSubType('ย้ายตำแหน่ง')
    }
  }

  const handleSwitchMode = async (nextMode: BoxFormMode) => {
    setFormMode(nextMode)
    setItems([])
    resetFields(nextMode)
    await refreshDocNo(nextMode)
  }

  const partOptions = useMemo(() => {
    if (formMode === 'RECEIVE') {
      return Array.from(new Set(stocks.map((s) => s.part_name))).sort()
    }
    return Array.from(
      new Set(stocks.filter((s) => (s.qty_balance || 0) > 0).map((s) => s.part_name))
    ).sort()
  }, [stocks, formMode])

  const lotOptions = useMemo(() => {
    if (!selectedPart) return []
    const rows = stocks.filter(
      (s) => s.part_name === selectedPart && (formMode === 'RECEIVE' || (s.qty_balance || 0) > 0)
    )
    return Array.from(new Set(rows.map((s) => s.lot_no))).sort()
  }, [stocks, selectedPart, formMode])

  const locOptions = useMemo(() => {
    if (!selectedPart || !selectedLot) return []
    return stocks.filter(
      (s) =>
        s.part_name === selectedPart &&
        s.lot_no === selectedLot &&
        (formMode === 'RECEIVE' || (s.qty_balance || 0) > 0)
    )
  }, [stocks, selectedPart, selectedLot, formMode])

  const activeStockRow = useMemo(() => {
    if (!selectedPart || !selectedLot || !selectedLoc) return null
    return (
      stocks.find(
        (s) =>
          s.part_name === selectedPart &&
          s.lot_no === selectedLot &&
          s.location_name === selectedLoc
      ) || null
    )
  }, [stocks, selectedPart, selectedLot, selectedLoc])

  const handleAddOrUpdateItem = () => {
    const cleanPart = selectedPart.trim().toUpperCase()
    const cleanLot = selectedLot.trim()
    const cleanQty = Number(qty) || 0

    if (!cleanPart || !cleanLot || cleanQty <= 0) {
      setToast({ msg: 'กรุณาระบุ Part, Lot และจำนวน QTY ให้ถูกต้อง', type: 'error' })
      return
    }

    if (formMode === 'RECEIVE' && !newLoc.trim()) {
      setToast({ msg: 'กรุณาระบุ Location ที่รับเข้า', type: 'error' })
      return
    }

    if (formMode === 'ISSUE') {
      if (!selectedLoc) {
        setToast({ msg: 'กรุณาเลือก Location ที่เบิก', type: 'error' })
        return
      }
      if (activeStockRow && cleanQty > (activeStockRow.qty_balance || 0)) {
        setToast({
          msg: `ยอดคงเหลือไม่พอ (คงเหลือ ${activeStockRow.qty_balance})`,
          type: 'error',
        })
        return
      }
    }

    if (formMode === 'MOVE') {
      if (!selectedLoc || !newLoc.trim()) {
        setToast({ msg: 'กรุณาเลือก Location ต้นทางและระบุ Location ปลายทาง', type: 'error' })
        return
      }
      if (activeStockRow && cleanQty > (activeStockRow.qty_balance || 0)) {
        setToast({
          msg: `ยอดคงเหลือไม่พอสำหรับย้าย (คงเหลือ ${activeStockRow.qty_balance})`,
          type: 'error',
        })
        return
      }
    }

    const record: DraftBoxItem = {
      id: editingId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tx_type: formMode,
      part_name: cleanPart,
      type_carton: activeStockRow?.type_carton || typeCarton || '-',
      lot_no: cleanLot,
      location_name: formMode === 'RECEIVE' ? '-' : selectedLoc.trim().toUpperCase(),
      new_location_name:
        formMode === 'ISSUE' ? '-' : newLoc.trim().toUpperCase(),
      qty: cleanQty,
      order_number: formMode === 'ISSUE' ? orderNumber.trim() : '',
      service_tag: formMode === 'ISSUE' ? serviceTag.trim().toUpperCase() : '',
      sub_type: subType,
      remark: remark.trim(),
      blow: formMode === 'ISSUE' ? blow : '-',
      stick: formMode === 'ISSUE' ? stick : '-',
      change: formMode === 'ISSUE' ? changeOp : '-',
      pull: formMode === 'ISSUE' ? pull : '-',
    }

    if (editingId) {
      setItems((prev) => prev.map((it) => (it.id === editingId ? record : it)))
      setToast({ msg: 'อัปเดตรายการในชุดเรียบร้อยแล้ว', type: 'success' })
    } else {
      setItems((prev) => [...prev, record])
      setToast({ msg: 'เพิ่มรายการลงในชุดเรียบร้อยแล้ว', type: 'success' })
    }

    resetFields(formMode)
  }

  const handleEditDraft = (item: DraftBoxItem) => {
    setEditingId(item.id)
    setSelectedPart(item.part_name)
    setSelectedLot(item.lot_no)
    setSelectedLoc(item.location_name === '-' ? '' : item.location_name)
    setNewLoc(item.new_location_name === '-' ? '' : item.new_location_name)
    setTypeCarton(item.type_carton || '-')
    setQty(item.qty)
    setOrderNumber(item.order_number)
    setServiceTag(item.service_tag)
    setSubType(item.sub_type)
    setRemark(item.remark)
    setBlow(item.blow)
    setStick(item.stick)
    setChangeOp(item.change)
    setPull(item.pull)
  }

  const handleDeleteDraft = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id))
    if (editingId === id) resetFields(formMode)
  }

  const handleConfirmSend = async () => {
    if (!user || items.length === 0) return
    setSaving(true)
    const activeDocNo = docNo
    const nowIso = new Date().toISOString()

    const payload = items.map((it) => ({
      doc_no: activeDocNo,
      tx_type: it.tx_type,
      part_name: it.part_name,
      type_carton: it.type_carton || '-',
      lot_no: it.lot_no,
      location_name: it.location_name === '-' ? null : it.location_name,
      new_location_name: it.new_location_name === '-' ? null : it.new_location_name,
      qty: it.qty,
      order_number: it.order_number || null,
      service_tag: it.service_tag || null,
      sub_type: it.sub_type || null,
      remark: it.remark || null,
      blow: it.blow || '-',
      stick: it.stick || '-',
      change: it.change || '-',
      pull: it.pull || '-',
      status: 'PENDING',
      created_by: user.username,
      created_at: nowIso,
    }))

    const { error } = await supabase.from('pending_transactions').insert(payload)

    setSaving(false)
    setConfirmOpen(false)

    if (error) {
      setToast({ msg: `ส่งรายการไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    setItems([])
    resetFields(formMode)
    await refreshDocNo(formMode)
    onSubmitted?.()

    setToast({
      msg: `ส่งเลขที่ ${activeDocNo} (${payload.length} รายการ) สถานะ รอ อนุมัติเรียบร้อยแล้ว`,
      type: 'success',
    })
  }

  const fieldCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/75 border-slate-700 text-slate-100 focus:border-sky-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-sky-500'
  }`

  const fullPageHref =
    formMode === 'RECEIVE' ? '/receive' : formMode === 'ISSUE' ? '/issue' : '/move'

  return (
    <div className="space-y-5">
      {/* แถบเลือก 3 แบบฟอร์มทำรายการกล่อง */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${
          darkMode
            ? 'bg-slate-800/90 border-slate-700/80'
            : 'bg-white border-slate-200/80 shadow-2xs'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchMode('RECEIVE')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
              formMode === 'RECEIVE'
                ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                : darkMode
                ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ArrowDownToLine size={15} /> 1. รับเข้าคลัง
          </button>

          <button
            type="button"
            onClick={() => handleSwitchMode('ISSUE')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
              formMode === 'ISSUE'
                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                : darkMode
                ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ArrowUpFromLine size={15} /> 2. เบิกใช้
          </button>

          <button
            type="button"
            onClick={() => handleSwitchMode('MOVE')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
              formMode === 'MOVE'
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                : darkMode
                ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ArrowLeftRight size={15} /> 3. ย้ายตำแหน่ง
          </button>
        </div>

        <Link
          href={fullPageHref}
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
            darkMode
              ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-700'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          เปิดหน้าเต็ม <ExternalLink size={13} />
        </Link>
      </div>

      {/* การ์ดแบบฟอร์มตามประเภทที่เลือก */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 ${
          darkMode
            ? 'bg-slate-800/90 border-slate-700/80'
            : 'bg-white border-slate-200/80 shadow-2xs'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-700">
          <div>
            <h2 className="text-base font-extrabold">
              {formMode === 'RECEIVE'
                ? 'ฟอร์มรับกล่องเข้าคลัง'
                : formMode === 'ISSUE'
                ? 'ฟอร์มเบิกใช้กล่อง'
                : 'ฟอร์มย้ายตำแหน่งกล่อง'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              เลขที่เอกสาร: <strong className="font-mono text-sky-500">{docNo}</strong>
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">{formatThaiTimestamp()}</span>
        </div>

        <div className="space-y-4">
          {formMode === 'ISSUE' && (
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
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1.5">1. Carton Part</label>
              {formMode === 'RECEIVE' ? (
                <input
                  type="text"
                  list="receive-part-options"
                  value={selectedPart}
                  onChange={(e) => setSelectedPart(e.target.value.toUpperCase())}
                  placeholder="พิมพ์หรือเลือก Part"
                  className={fieldCls}
                />
              ) : (
                <select
                  value={selectedPart}
                  onChange={(e) => {
                    setSelectedPart(e.target.value)
                    setSelectedLot('')
                    setSelectedLoc('')
                  }}
                  className={fieldCls}
                >
                  <option value="">-- เลือก Part --</option>
                  {partOptions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
              <datalist id="receive-part-options">
                {partOptions.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">2. Lot (FIFO)</label>
              {formMode === 'RECEIVE' ? (
                <input
                  type="text"
                  value={selectedLot}
                  onChange={(e) => setSelectedLot(e.target.value)}
                  placeholder="เช่น 2026-12-09"
                  className={fieldCls}
                />
              ) : (
                <select
                  value={selectedLot}
                  onChange={(e) => {
                    setSelectedLot(e.target.value)
                    setSelectedLoc('')
                  }}
                  className={fieldCls}
                >
                  <option value="">-- เลือก Lot --</option>
                  {lotOptions.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {formMode === 'RECEIVE' ? (
              <div>
                <label className="block text-xs font-bold mb-1.5">3. Location รับเข้า</label>
                <input
                  type="text"
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value.toUpperCase())}
                  placeholder="เช่น TA201/1"
                  className={fieldCls}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  3. Location {formMode === 'MOVE' ? 'ต้นทาง' : ''}
                </label>
                <select
                  value={selectedLoc}
                  onChange={(e) => setSelectedLoc(e.target.value)}
                  className={fieldCls}
                >
                  <option value="">-- เลือก Location --</option>
                  {locOptions.map((r) => (
                    <option key={r.stock_box_id} value={r.location_name}>
                      {r.location_name} (คงเหลือ {r.qty_balance})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {formMode === 'MOVE' && (
              <div>
                <label className="block text-xs font-bold mb-1.5">4. NewLocation (ปลายทาง)</label>
                <input
                  type="text"
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value.toUpperCase())}
                  placeholder="เช่น TA202/2"
                  className={fieldCls}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold mb-1.5">
                QTY {activeStockRow ? `(คงเหลือ ${activeStockRow.qty_balance})` : ''}
              </label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className={fieldCls}
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Type</label>
              {formMode === 'RECEIVE' ? (
                <select
                  value={subType}
                  onChange={(e) => setSubType(e.target.value)}
                  className={fieldCls}
                >
                  <option value="กล่องรับเข้าคลัง">กล่องรับเข้าคลัง</option>
                  <option value="กล่องนอกรายการ">กล่องนอกรายการ</option>
                </select>
              ) : formMode === 'ISSUE' ? (
                <select
                  value={subType}
                  onChange={(e) => setSubType(e.target.value)}
                  className={fieldCls}
                >
                  {typesList.map((t) => (
                    <option key={t.type_id} value={t.type_name}>
                      {t.type_name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="หมายเหตุการย้ายตำแหน่ง"
                  className={fieldCls}
                />
              )}
            </div>
          </div>

          {formMode === 'ISSUE' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'เป่าสติ๊กเกอร์', val: blow, set: setBlow },
                  { label: 'ติดสติ๊กเกอร์', val: stick, set: setStick },
                  { label: 'เปลี่ยนกล่อง', val: changeOp, set: setChangeOp },
                  { label: 'หยิบกล่อง', val: pull, set: setPull },
                ].map((op) => (
                  <div key={op.label}>
                    <label className="block text-xs font-bold mb-1">{op.label}</label>
                    <select
                      value={op.val}
                      onChange={(e) => op.set(e.target.value)}
                      className={fieldCls}
                    >
                      <option value="-">-</option>
                      {operators.map((o) => (
                        <option key={o.opt_id} value={o.operator}>
                          {o.operator}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Remark</label>
                <input
                  type="text"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="หมายเหตุเพิ่มเติม"
                  className={fieldCls}
                />
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={() => resetFields(formMode)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                ยกเลิกแก้ไข
              </button>
            )}
            <button
              type="button"
              onClick={handleAddOrUpdateItem}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={16} />
              {editingId ? 'บันทึกรายการที่แก้' : 'เพิ่มรายการนี้เข้ารอ อนุมัติ'}
            </button>
          </div>
        </div>
      </div>

      {/* รายการที่เพิ่มไว้ในชุดเอกสารปัจจุบัน */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 ${
          darkMode
            ? 'bg-slate-800/90 border-slate-700/80'
            : 'bg-white border-slate-200/80 shadow-2xs'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold">
              รายการที่เพิ่มไว้ รอ อนุมัติ ({items.length} รายการ)
            </h3>
            <p className="text-xs font-mono text-slate-400">เลขที่เอกสาร: {docNo}</p>
          </div>
          <button
            type="button"
            disabled={items.length === 0 || saving}
            onClick={() => setConfirmOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Send size={15} /> ส่งรายการทั้งหมด ({items.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className={`border-b text-xs font-bold uppercase ${
                  darkMode
                    ? 'border-slate-700 text-slate-400'
                    : 'border-slate-200/70 text-slate-500'
                }`}
              >
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">PART</th>
                <th className="py-2.5 px-3">LOT</th>
                <th className="py-2.5 px-3">LOCATION</th>
                <th className="py-2.5 px-3 text-right">QTY</th>
                <th className="py-2.5 px-3 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-slate-700/60">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                    ยังไม่มีรายการในชุดเอกสารนี้
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="py-2.5 px-3 text-slate-400">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-bold">{it.part_name}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{it.lot_no}</td>
                    <td className="py-2.5 px-3 text-xs">
                      {it.tx_type === 'RECEIVE'
                        ? it.new_location_name
                        : it.tx_type === 'MOVE'
                        ? `${it.location_name} → ${it.new_location_name}`
                        : it.location_name}
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold">{it.qty}</td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditDraft(it)}
                          className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(it.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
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

      <ConfirmModal
        open={confirmOpen}
        darkMode={darkMode}
        title="ยืนยันส่งรายการเข้าคิวรออนุมัติ"
        description={`ยืนยันส่งเลขที่เอกสาร "${docNo}" จำนวน ${items.length} รายการเพื่อรอ Admin อนุมัติใช่หรือไม่?`}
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