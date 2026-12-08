'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Eye,
  Pencil,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, PendingTransaction } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type SortKey =
  | 'doc_no'
  | 'tx_type'
  | 'part_name'
  | 'qty'
  | 'created_by'
  | 'status'
  | 'created_at'

export default function ApprovalsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [rows, setRows] = useState<PendingTransaction[]>([])
  const [operators, setOperators] = useState<any[]>([])
  const [typesList, setTypesList] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>(
    'ALL'
  )
  const [searchText, setSearchText] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('created_at')
  const [sortAsc, setSortAsc] = useState(false)

  const [detailRow, setDetailRow] = useState<PendingTransaction | null>(null)
  const [editRow, setEditRow] = useState<PendingTransaction | null>(null)
  const [editForm, setEditForm] = useState({
    part_name: '',
    type_carton: '-',
    lot_no: '',
    location_name: '',
    new_location_name: '',
    qty: 1,
    order_number: '',
    service_tag: '',
    remark: '',
    blow: '-',
    stick: '-',
    change: '-',
    pull: '-',
    sub_type: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)

  const [confirmAction, setConfirmAction] = useState<{
    type: 'APPROVE' | 'REJECT'
    tx: PendingTransaction
  } | null>(null)
  const [processingAction, setProcessingAction] = useState(false)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadPending = async () => {
    setLoading(true)
    const [{ data, error }, { data: ops }, { data: tp }] = await Promise.all([
      supabase
        .from('pending_transactions')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('operators').select('*').order('operator'),
      supabase.from('types').select('*').order('type_name'),
    ])

    if (error) {
      setToast({ msg: `โหลดข้อมูลไม่สำเร็จ: ${error.message}`, type: 'error' })
    } else if (data) {
      setRows(data as PendingTransaction[])
    }
    if (ops) setOperators(ops)
    if (tp) setTypesList(tp)
    setLoading(false)
  }

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    const parsed: SessionUser = JSON.parse(raw)
    if (parsed.role !== 'admin') {
      router.push('/dashboard')
      return unsubscribe
    }
    setUser(parsed)
    loadPending()

    return unsubscribe
  }, [router])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(key)
      setSortAsc(true)
    }
  }

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown size={13} className="opacity-45" />
    return sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />
  }

  const displayedRows = useMemo(() => {
    const filtered = rows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false
      if (!searchText.trim()) return true
      const q = searchText.toLowerCase()
      return (
        (r.doc_no || '').toLowerCase().includes(q) ||
        (r.part_name || '').toLowerCase().includes(q) ||
        (r.lot_no || '').toLowerCase().includes(q) ||
        (r.location_name || '').toLowerCase().includes(q) ||
        (r.new_location_name || '').toLowerCase().includes(q) ||
        (r.created_by || '').toLowerCase().includes(q)
      )
    })

    return [...filtered].sort((a, b) => {
      const valA = (a as any)[sortKey]
      const valB = (b as any)[sortKey]

      if (sortKey === 'qty') {
        const numA = Number(valA) || 0
        const numB = Number(valB) || 0
        return sortAsc ? numA - numB : numB - numA
      }

      const strA = String(valA ?? '').toLowerCase()
      const strB = String(valB ?? '').toLowerCase()
      if (strA < strB) return sortAsc ? -1 : 1
      if (strA > strB) return sortAsc ? 1 : -1
      return 0
    })
  }, [rows, statusFilter, searchText, sortKey, sortAsc])

  const openEditModal = (tx: PendingTransaction) => {
    setEditRow(tx)
    setEditForm({
      part_name: tx.part_name || '',
      type_carton: tx.type_carton || '-',
      lot_no: tx.lot_no || '',
      location_name: tx.location_name || '',
      new_location_name: tx.new_location_name || '',
      qty: Number(tx.qty) || 1,
      order_number: tx.order_number || '',
      service_tag: tx.service_tag || '',
      remark: tx.remark || '',
      blow: (tx as any).blow || '-',
      stick: (tx as any).stick || '-',
      change: (tx as any).change || '-',
      pull: (tx as any).pull || '-',
      sub_type: tx.sub_type || (tx.tx_type === 'RECEIVE' ? 'กล่องรับเข้าคลัง' : ''),
    })
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editRow) return
    setSavingEdit(true)

    const { error } = await supabase
      .from('pending_transactions')
      .update({
        part_name: editForm.part_name.trim() || '-',
        type_carton: editForm.type_carton.trim() || '-',
        lot_no: editForm.lot_no.trim() || null,
        location_name: editForm.location_name.trim().toUpperCase() || null,
        new_location_name: editForm.new_location_name.trim().toUpperCase() || null,
        qty: Number(editForm.qty) || 1,
        order_number: editRow.tx_type === 'ISSUE' ? editForm.order_number.trim() || null : null,
        service_tag:
          editRow.tx_type === 'ISSUE' ? editForm.service_tag.trim().toUpperCase() || null : null,
        remark: editForm.remark.trim() || null,
        blow: editForm.blow || '-',
        stick: editForm.stick || '-',
        change: editForm.change || '-',
        pull: editForm.pull || '-',
        sub_type: editForm.sub_type || null,
      })
      .eq('id', editRow.id)

    setSavingEdit(false)
    if (error) {
      setToast({ msg: `แก้ไขไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    setToast({ msg: `บันทึกการแก้ไข "${editRow.doc_no}" เรียบร้อยแล้ว`, type: 'success' })
    setEditRow(null)
    loadPending()
  }

  const handleConfirmAction = async () => {
    if (!confirmAction || !user) return
    const { type, tx } = confirmAction
    setProcessingAction(true)

    if (type === 'APPROVE') {
      const { error } = await supabase.rpc('approve_pending_transaction', {
        p_tx_id: tx.id,
        p_admin_username: user.username,
      })
      setProcessingAction(false)
      setConfirmAction(null)
      if (error) {
        setToast({ msg: `อนุมัติไม่สำเร็จ: ${error.message}`, type: 'error' })
      } else {
        setToast({ msg: `อนุมัติและบันทึกรายการ "${tx.doc_no}" สำเร็จ`, type: 'success' })
        loadPending()
      }
      return
    }

    const { error } = await supabase
      .from('pending_transactions')
      .update({
        status: 'REJECTED',
        reviewed_by: user.username,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', tx.id)

    setProcessingAction(false)
    setConfirmAction(null)
    if (error) {
      setToast({ msg: `ปฏิเสธไม่สำเร็จ: ${error.message}`, type: 'error' })
    } else {
      setToast({ msg: `ปฏิเสธรายการ "${tx.doc_no}" เรียบร้อยแล้ว`, type: 'success' })
      loadPending()
    }
  }

  const pendingCount = rows.filter((r) => r.status === 'PENDING').length

  const fieldCls = `px-3.5 py-2 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-rose-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-rose-500'
  }`

  const thBtnCls =
    'inline-flex items-center gap-1.5 font-bold uppercase text-xs tracking-wide cursor-pointer hover:text-sky-600 transition'

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadPending}
          refreshing={loading}
        />

        <div
          className={`rounded-2xl border p-5 sm:p-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h1 className="text-lg font-bold">ตรวจสอบ & บันทึกรายการเข้าฐานข้อมูล (Admin)</h1>
              <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                คลิกหัวตารางเพื่อเรียงข้อมูล กดดูรายละเอียดเพื่อตรวจสอบหรือแก้ไขก่อนอนุมัติ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ค้นหาเลขที่, Part, Lot, Location..."
                className={`${fieldCls} min-w-[220px]`}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className={`${fieldCls} font-medium`}
              >
                <option value="ALL">สถานะ: ทั้งหมด</option>
                <option value="PENDING">รอ อนุมัติ</option>
                <option value="APPROVED">บันทึกแล้ว</option>
                <option value="REJECTED">ปฏิเสธแล้ว</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr
                  className={`border-b ${
                    darkMode
                      ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                      : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                  }`}
                >
                  <th className="py-3.5 px-4">
                    <button type="button" onClick={() => handleSort('doc_no')} className={thBtnCls}>
                      เลขที่รายการ {renderSortIcon('doc_no')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button type="button" onClick={() => handleSort('tx_type')} className={thBtnCls}>
                      ประเภท {renderSortIcon('tx_type')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('part_name')}
                      className={thBtnCls}
                    >
                      PART {renderSortIcon('part_name')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('qty')}
                      className={`${thBtnCls} justify-end w-full`}
                    >
                      QTY {renderSortIcon('qty')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('created_by')}
                      className={thBtnCls}
                    >
                      ผู้ส่ง {renderSortIcon('created_by')}
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className={`${thBtnCls} justify-center w-full`}
                    >
                      สถานะ / ดำเนินการ {renderSortIcon('status')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${
                  darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
                }`}
              >
                {displayedRows.map((tx) => (
                  <tr
                    key={tx.id}
                    className={darkMode ? 'hover:bg-slate-700/35' : 'hover:bg-slate-50/80'}
                  >
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold">{tx.doc_no}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          tx.tx_type === 'RECEIVE'
                            ? 'bg-sky-100 text-sky-700'
                            : tx.tx_type === 'ISSUE'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {tx.tx_type === 'RECEIVE'
                          ? 'รับเข้า'
                          : tx.tx_type === 'ISSUE'
                          ? 'เบิกใช้'
                          : 'ย้ายตำแหน่ง'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-sm">{tx.part_name}</td>
                    <td className="py-3.5 px-4 text-right font-extrabold">{tx.qty}</td>
                    <td className="py-3.5 px-4 text-xs">{tx.created_by}</td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailRow(tx)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition ${
                            darkMode
                              ? 'bg-slate-700/80 border-slate-600 text-slate-200 hover:bg-slate-700'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Eye size={13} /> รายละเอียด
                        </button>

                        {tx.status === 'PENDING' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'APPROVE', tx })}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <CheckCircle2 size={13} /> อนุมัติ & บันทึก
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'REJECT', tx })}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <XCircle size={13} /> ปฏิเสธ
                            </button>
                          </>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              tx.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {tx.status === 'APPROVED' ? 'บันทึกแล้ว' : 'ปฏิเสธแล้ว'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal ดูรายละเอียด */}
      {detailRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200/70 dark:border-slate-700">
              <div>
                <h2 className="text-base font-bold">รายละเอียดรายการ</h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">{detailRow.doc_no}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">ประเภท</span>
                <strong className="font-semibold">{detailRow.tx_type}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">สถานะ</span>
                <strong className="font-semibold">
                  {detailRow.status === 'PENDING'
                    ? 'รอ อนุมัติ'
                    : detailRow.status === 'APPROVED'
                    ? 'บันทึกแล้ว'
                    : 'ปฏิเสธแล้ว'}
                </strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Carton Part</span>
                <strong className="font-bold">{detailRow.part_name}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Type Carton</span>
                <strong className="font-semibold">{detailRow.type_carton || '-'}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Lot</span>
                <strong className="font-mono">{detailRow.lot_no || '-'}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">QTY</span>
                <strong className="font-extrabold">{detailRow.qty}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Location ต้นทาง</span>
                <strong className="font-semibold">{detailRow.location_name || '-'}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Location ปลายทาง</span>
                <strong className="font-semibold">{detailRow.new_location_name || '-'}</strong>
              </div>

              {/* เฉพาะ ISSUE จึงแสดง Order Number และ Service Tag */}
              {detailRow.tx_type === 'ISSUE' && (
                <>
                  <div>
                    <span className="text-xs text-slate-400 block">Order Number</span>
                    <strong className="font-semibold">{detailRow.order_number || '-'}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Service Tag</span>
                    <strong className="font-semibold">{detailRow.service_tag || '-'}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">เป่าสติ๊กเกอร์</span>
                    <strong className="font-semibold">{(detailRow as any).blow || '-'}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">ติดสติ๊กเกอร์</span>
                    <strong className="font-semibold">{(detailRow as any).stick || '-'}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">เปลี่ยนกล่อง</span>
                    <strong className="font-semibold">{(detailRow as any).change || '-'}</strong>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">หยิบกล่อง</span>
                    <strong className="font-semibold">{(detailRow as any).pull || '-'}</strong>
                  </div>
                </>
              )}

              <div>
                <span className="text-xs text-slate-400 block">ผู้ส่งรายการ</span>
                <strong className="font-semibold">{detailRow.created_by}</strong>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">ผู้ตรวจรายการ</span>
                <strong className="font-semibold">{detailRow.reviewed_by || '-'}</strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-400 block">Type / Remark</span>
                <strong className="font-semibold">
                  {detailRow.sub_type || '-'} {detailRow.remark ? `• ${detailRow.remark}` : ''}
                </strong>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              {detailRow.status === 'PENDING' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = detailRow
                    setDetailRow(null)
                    openEditModal(target)
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={14} /> แก้ไขรายการนี้
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
                  darkMode
                    ? 'bg-slate-700 border-slate-600 text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal แก้ไขก่อนอนุมัติ ให้ตรงกับฟอร์มแต่ละประเภท */}
      {editRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            className={`w-full max-w-xl rounded-2xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200/70 dark:border-slate-700">
              <div>
                <h2 className="text-base font-bold">
                  แก้ไขรายการก่อนอนุมัติ ({editRow.tx_type})
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">{editRow.doc_no}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditRow(null)}
                disabled={savingEdit}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-sm">
              {editRow.tx_type === 'ISSUE' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Order_Number</label>
                    <input
                      type="text"
                      value={editForm.order_number}
                      onChange={(e) => setEditForm({ ...editForm, order_number: e.target.value })}
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Service_Tag</label>
                    <input
                      type="text"
                      value={editForm.service_tag}
                      onChange={(e) =>
                        setEditForm({ ...editForm, service_tag: e.target.value.toUpperCase() })
                      }
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Carton Part</label>
                  <input
                    type="text"
                    value={editForm.part_name}
                    onChange={(e) => setEditForm({ ...editForm, part_name: e.target.value })}
                    className={`${fieldCls} w-full`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Lot</label>
                  <input
                    type="text"
                    value={editForm.lot_no}
                    onChange={(e) => setEditForm({ ...editForm, lot_no: e.target.value })}
                    className={`${fieldCls} w-full`}
                  />
                </div>
              </div>

              {editRow.tx_type === 'RECEIVE' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Type Carton</label>
                    <input
                      type="text"
                      value={editForm.type_carton}
                      onChange={(e) => setEditForm({ ...editForm, type_carton: e.target.value })}
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Location</label>
                    <input
                      type="text"
                      value={editForm.new_location_name}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          new_location_name: e.target.value.toUpperCase(),
                        })
                      }
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">QTY</label>
                    <input
                      type="number"
                      min={1}
                      value={editForm.qty}
                      onChange={(e) => setEditForm({ ...editForm, qty: Number(e.target.value) })}
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                </div>
              )}

              {editRow.tx_type === 'MOVE' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Location ต้นทาง</label>
                    <input
                      type="text"
                      value={editForm.location_name}
                      onChange={(e) =>
                        setEditForm({ ...editForm, location_name: e.target.value.toUpperCase() })
                      }
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">NewLocation</label>
                    <input
                      type="text"
                      value={editForm.new_location_name}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          new_location_name: e.target.value.toUpperCase(),
                        })
                      }
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">QTY</label>
                    <input
                      type="number"
                      min={1}
                      value={editForm.qty}
                      onChange={(e) => setEditForm({ ...editForm, qty: Number(e.target.value) })}
                      className={`${fieldCls} w-full`}
                    />
                  </div>
                </div>
              )}

              {editRow.tx_type === 'ISSUE' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">QTY</label>
                      <input
                        type="number"
                        min={1}
                        value={editForm.qty}
                        onChange={(e) => setEditForm({ ...editForm, qty: Number(e.target.value) })}
                        className={`${fieldCls} w-full`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Remark</label>
                      <input
                        type="text"
                        value={editForm.remark}
                        onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                        className={`${fieldCls} w-full`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'เป่าสติ๊กเกอร์', key: 'blow' as const },
                      { label: 'ติดสติ๊กเกอร์', key: 'stick' as const },
                      { label: 'เปลี่ยนกล่อง', key: 'change' as const },
                      { label: 'หยิบกล่อง', key: 'pull' as const },
                    ].map((op) => (
                      <div key={op.key}>
                        <label className="block text-xs font-semibold mb-1">{op.label}</label>
                        <select
                          value={editForm[op.key]}
                          onChange={(e) =>
                            setEditForm({ ...editForm, [op.key]: e.target.value })
                          }
                          className={`${fieldCls} w-full`}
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
                </>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                {editRow.tx_type === 'RECEIVE' ? (
                  <select
                    value={editForm.sub_type || 'กล่องรับเข้าคลัง'}
                    onChange={(e) => setEditForm({ ...editForm, sub_type: e.target.value })}
                    className={`${fieldCls} w-full`}
                  >
                    <option value="กล่องรับเข้าคลัง">กล่องรับเข้าคลัง</option>
                    <option value="กล่องนอกรายการ">กล่องนอกรายการ</option>
                  </select>
                ) : editRow.tx_type === 'ISSUE' ? (
                  <select
                    value={editForm.sub_type}
                    onChange={(e) => setEditForm({ ...editForm, sub_type: e.target.value })}
                    className={`${fieldCls} w-full`}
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
                    value={editForm.remark}
                    onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                    className={`${fieldCls} w-full`}
                    placeholder="Remark"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditRow(null)}
                  disabled={savingEdit}
                  className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
                    darkMode
                      ? 'bg-slate-700 border-slate-600 text-slate-200'
                      : 'bg-slate-100 border-slate-200 text-slate-700'
                  }`}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal ยืนยันก่อนอนุมัติ / ปฏิเสธ */}
      <ConfirmModal
        open={Boolean(confirmAction)}
        darkMode={darkMode}
        title={
          confirmAction?.type === 'APPROVE'
            ? 'ยืนยันอนุมัติและบันทึกลงฐานข้อมูล'
            : 'ยืนยันการปฏิเสธรายการ'
        }
        description={
          confirmAction?.type === 'APPROVE'
            ? `ยืนยันอนุมัติและบันทึกรายการ "${confirmAction.tx.doc_no}" (Part: ${confirmAction.tx.part_name}, QTY: ${confirmAction.tx.qty}) ลงฐานข้อมูลจริงใช่หรือไม่?`
            : `ยืนยันปฏิเสธรายการ "${confirmAction?.tx.doc_no}"ใช่หรือไม่?`
        }
        confirmText={confirmAction?.type === 'APPROVE' ? 'ยืนยันอนุมัติ' : 'ยืนยันปฏิเสธ'}
        loading={processingAction}
        onConfirm={handleConfirmAction}
        onCancel={() => !processingAction && setConfirmAction(null)}
      />

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}