'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  ChevronDown,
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

interface OperatorRecord {
  opt_id: string | number
  operator: string
}

interface TypeRecord {
  type_id: string | number
  type_name: string
}

interface DropdownOption {
  value: string
  label: string
}

interface SoftDropdownProps {
  id: string
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
  ariaLabel: string
  darkMode: boolean
  primaryTextColor: string
  mutedTextColor: string
  openMenuId: string | null
  setOpenMenuId: React.Dispatch<React.SetStateAction<string | null>>
  minWidthClass?: string
}

function SoftDropdown({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  darkMode,
  primaryTextColor,
  mutedTextColor,
  openMenuId,
  setOpenMenuId,
  minWidthClass = 'min-w-[175px]',
}: SoftDropdownProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const isOpen = openMenuId === id

  useEffect(() => {
    if (!isOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId((prev) => (prev === id ? null : prev))
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId((prev) => (prev === id ? null : prev))
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [id, isOpen, setOpenMenuId])

  const selectedOption =
    options.find((opt) => opt.value === value) || options[0]

  return (
    <div ref={containerRef} className={`relative ${minWidthClass}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        onClick={() => setOpenMenuId((prev) => (prev === id ? null : id))}
        style={{
          backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
          color: primaryTextColor,
          borderColor: isOpen
            ? '#38bdf8'
            : darkMode
            ? 'rgba(148, 163, 184, 0.22)'
            : 'rgba(203, 213, 225, 0.88)',
          boxShadow: isOpen
            ? '0 0 0 3px rgba(56, 189, 248, 0.16)'
            : darkMode
            ? 'none'
            : '0 2px 6px -3px rgba(15, 23, 42, 0.06)',
        }}
        className="w-full rounded-2xl border px-3.5 py-2.5 text-left text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer"
      >
        <span className="truncate">{selectedOption?.label || ''}</span>
        <ChevronDown
          size={16}
          style={{ color: mutedTextColor }}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          style={{
            backgroundColor: darkMode ? '#1e293b' : '#ffffff',
            borderColor: darkMode
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(203, 213, 225, 0.92)',
            boxShadow: darkMode
              ? '0 18px 38px -12px rgba(2, 6, 23, 0.85)'
              : '0 18px 38px -12px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.06)',
          }}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-60 overflow-y-auto rounded-2xl border p-1.5"
        >
          {options.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value)
                  setOpenMenuId(null)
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
                <span className="truncate">{opt.label}</span>
                {active && <Check size={14} className="shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function ApprovalsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [rows, setRows] = useState<PendingTransaction[]>([])
  const [operators, setOperators] = useState<OperatorRecord[]>([])
  const [typesList, setTypesList] = useState<TypeRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  >('ALL')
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

  const loadPending = useCallback(async () => {
    setLoading(true)
    try {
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
      if (ops) setOperators(ops as OperatorRecord[])
      if (tp) setTypesList(tp as TypeRecord[])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    try {
      const parsed: SessionUser = JSON.parse(raw)
      if (parsed.role !== 'admin') {
        router.push('/dashboard')
        return unsubscribe
      }
      setUser(parsed)
    } catch {
      router.push('/login')
      return unsubscribe
    }

    void loadPending()

    return unsubscribe
  }, [router, loadPending])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(key)
      setSortAsc(true)
    }
  }

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key)
      return <ArrowUpDown size={13} className="opacity-45" />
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
      const recA = a as unknown as Record<string, unknown>
      const recB = b as unknown as Record<string, unknown>
      const valA = recA[sortKey]
      const valB = recB[sortKey]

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
    const rec = tx as unknown as Record<string, unknown>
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
      blow: String(rec.blow || '-'),
      stick: String(rec.stick || '-'),
      change: String(rec.change || '-'),
      pull: String(rec.pull || '-'),
      sub_type:
        tx.sub_type || (tx.tx_type === 'RECEIVE' ? 'กล่องรับเข้าคลัง' : ''),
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
        new_location_name:
          editForm.new_location_name.trim().toUpperCase() || null,
        qty: Number(editForm.qty) || 1,
        order_number:
          editRow.tx_type === 'ISSUE'
            ? editForm.order_number.trim() || null
            : null,
        service_tag:
          editRow.tx_type === 'ISSUE'
            ? editForm.service_tag.trim().toUpperCase() || null
            : null,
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

    setToast({
      msg: `บันทึกการแก้ไข "${editRow.doc_no}" เรียบร้อยแล้ว`,
      type: 'success',
    })
    setEditRow(null)
    void loadPending()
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
        setToast({
          msg: `อนุมัติและบันทึกรายการ "${tx.doc_no}" สำเร็จ`,
          type: 'success',
        })
        void loadPending()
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
      setToast({
        msg: `ปฏิเสธรายการ "${tx.doc_no}" เรียบร้อยแล้ว`,
        type: 'success',
      })
      void loadPending()
    }
  }

  const pendingCount = rows.filter((r) => r.status === 'PENDING').length

  const statusFilterOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'ALL', label: 'สถานะ: ทั้งหมด' },
      { value: 'PENDING', label: 'รอ อนุมัติ' },
      { value: 'APPROVED', label: 'บันทึกแล้ว' },
      { value: 'REJECTED', label: 'ปฏิเสธแล้ว' },
    ],
    []
  )

  const operatorOptions: DropdownOption[] = useMemo(
    () => [
      { value: '-', label: '-' },
      ...operators.map((o) => ({ value: o.operator, label: o.operator })),
    ],
    [operators]
  )

  const receiveSubTypeOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'กล่องรับเข้าคลัง', label: 'กล่องรับเข้าคลัง' },
      { value: 'กล่องนอกรายการ', label: 'กล่องนอกรายการ' },
    ],
    []
  )

  const issueSubTypeOptions: DropdownOption[] = useMemo(
    () =>
      typesList.map((t) => ({
        value: t.type_name,
        label: t.type_name,
      })),
    [typesList]
  )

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
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(203, 213, 225, 0.8)',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

  const getTxBadgeStyle = (txType: string): React.CSSProperties => {
    if (txType === 'RECEIVE') {
      return {
        backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.18)' : '#e0f2fe',
        color: darkMode ? '#7dd3fc' : '#0369a1',
        borderColor: darkMode
          ? 'rgba(56, 189, 248, 0.3)'
          : 'rgba(186, 230, 253, 0.9)',
      }
    }
    if (txType === 'ISSUE') {
      return {
        backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
        color: darkMode ? '#fcd34d' : '#b45309',
        borderColor: darkMode
          ? 'rgba(251, 191, 36, 0.3)'
          : 'rgba(253, 230, 138, 0.9)',
      }
    }
    return {
      backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : '#e0e7ff',
      color: darkMode ? '#a5b4fc' : '#4338ca',
      borderColor: darkMode
        ? 'rgba(129, 140, 248, 0.3)'
        : 'rgba(199, 210, 254, 0.9)',
    }
  }

  const getStatusBadgeStyle = (status: string): React.CSSProperties => {
    if (status === 'APPROVED') {
      return {
        backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.18)' : '#d1fae5',
        color: darkMode ? '#6ee7b7' : '#047857',
        borderColor: darkMode
          ? 'rgba(52, 211, 153, 0.3)'
          : 'rgba(167, 243, 208, 0.9)',
      }
    }
    return softPillStyle
  }

  const detailRec = detailRow as unknown as Record<string, unknown> | null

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadPending}
          refreshing={loading}
        />

        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 transition-all"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-200/70 dark:border-slate-700/70">
            <div>
              <h1
                style={{ color: primaryTextColor }}
                className="text-lg sm:text-xl font-extrabold"
              >
                ตรวจสอบ & บันทึกรายการเข้าฐานข้อมูล (Admin)
              </h1>
              <p style={{ color: mutedTextColor }} className="text-xs mt-1">
                คลิกหัวตารางเพื่อเรียงข้อมูล กดดูรายละเอียดเพื่อตรวจสอบหรือแก้ไขก่อนอนุมัติ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ค้นหาเลขที่, Part, Lot, Location..."
                style={softInputStyle}
                className="px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-sky-400 transition min-w-[220px]"
              />

              <SoftDropdown
                id="approvals-status-filter"
                value={statusFilter}
                options={statusFilterOptions}
                onChange={(val) =>
                  setStatusFilter(
                    val as 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
                  )
                }
                ariaLabel="กรองสถานะรายการ"
                darkMode={darkMode}
                primaryTextColor={primaryTextColor}
                mutedTextColor={mutedTextColor}
                openMenuId={openMenuId}
                setOpenMenuId={setOpenMenuId}
              />
            </div>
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
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('doc_no')}
                      className="inline-flex items-center gap-1.5 font-extrabold uppercase text-[11px] tracking-wider cursor-pointer hover:opacity-80 transition"
                    >
                      <span>เลขที่รายการ</span>
                      {renderSortIcon('doc_no')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('tx_type')}
                      className="inline-flex items-center gap-1.5 font-extrabold uppercase text-[11px] tracking-wider cursor-pointer hover:opacity-80 transition"
                    >
                      <span>ประเภท</span>
                      {renderSortIcon('tx_type')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('part_name')}
                      className="inline-flex items-center gap-1.5 font-extrabold uppercase text-[11px] tracking-wider cursor-pointer hover:opacity-80 transition"
                    >
                      <span>PART</span>
                      {renderSortIcon('part_name')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 text-right"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('qty')}
                      className="inline-flex items-center justify-end gap-1.5 font-extrabold uppercase text-[11px] tracking-wider cursor-pointer hover:opacity-80 transition w-full"
                    >
                      <span>QTY</span>
                      {renderSortIcon('qty')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('created_by')}
                      className="inline-flex items-center gap-1.5 font-extrabold uppercase text-[11px] tracking-wider cursor-pointer hover:opacity-80 transition"
                    >
                      <span>ผู้ส่ง</span>
                      {renderSortIcon('created_by')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 text-center"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('status')}
                      className="inline-flex items-center justify-center gap-1.5 font-extrabold uppercase text-[11px] tracking-wider cursor-pointer hover:opacity-80 transition w-full"
                    >
                      <span>สถานะ / ดำเนินการ</span>
                      {renderSortIcon('status')}
                    </button>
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
                {displayedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ color: mutedTextColor }}
                      className="py-12 text-center text-xs sm:text-sm font-bold"
                    >
                      {loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบรายการที่รอตรวจสอบ'}
                    </td>
                  </tr>
                ) : (
                  displayedRows.map((tx) => (
                    <tr
                      key={tx.id}
                      className={`transition-colors ${
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-sky-50/50'
                      }`}
                    >
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 font-mono text-xs font-extrabold"
                      >
                        {tx.doc_no}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          style={getTxBadgeStyle(tx.tx_type)}
                          className="inline-block px-3 py-1 rounded-full border text-xs font-extrabold"
                        >
                          {tx.tx_type === 'RECEIVE'
                            ? 'รับเข้า'
                            : tx.tx_type === 'ISSUE'
                            ? 'เบิกใช้'
                            : 'ย้ายตำแหน่ง'}
                        </span>
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 font-mono font-extrabold text-xs sm:text-sm"
                      >
                        {tx.part_name}
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 text-right font-mono font-black text-xs sm:text-sm tabular-nums"
                      >
                        {Number(tx.qty || 0).toLocaleString()}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3.5 px-4 text-xs sm:text-sm font-bold"
                      >
                        {tx.created_by}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailRow(tx)}
                            style={softPillStyle}
                            className="px-3 py-1.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                          >
                            <Eye size={13} />
                            <span>รายละเอียด</span>
                          </button>

                          {tx.status === 'PENDING' ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({ type: 'APPROVE', tx })
                                }
                                style={{
                                  background:
                                    'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                  color: '#ffffff',
                                  boxShadow:
                                    '0 6px 14px -6px rgba(5, 150, 105, 0.45)',
                                }}
                                className="px-3 py-1.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                              >
                                <CheckCircle2 size={13} />
                                <span>อนุมัติ & บันทึก</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({ type: 'REJECT', tx })
                                }
                                style={{
                                  backgroundColor: darkMode
                                    ? '#3b1118'
                                    : '#fff1f2',
                                  color: darkMode ? '#fda4af' : '#be123c',
                                  borderColor: darkMode
                                    ? 'rgba(244, 63, 94, 0.28)'
                                    : 'rgba(254, 205, 211, 0.9)',
                                }}
                                className="px-2.5 py-1.5 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                              >
                                <XCircle size={13} />
                                <span>ปฏิเสธ</span>
                              </button>
                            </>
                          ) : (
                            <span
                              style={getStatusBadgeStyle(tx.status)}
                              className="px-3 py-1 rounded-full border text-xs font-extrabold"
                            >
                              {tx.status === 'APPROVED'
                                ? 'บันทึกแล้ว'
                                : 'ปฏิเสธแล้ว'}
                            </span>
                          )}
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

      {/* Modal รายละเอียดรายการ */}
      {detailRow && detailRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            style={softCardStyle}
            className="w-full max-w-lg rounded-3xl border p-6 max-h-[90vh] overflow-y-auto transition-all"
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-200/70 dark:border-slate-700/70">
              <div>
                <h2
                  style={{ color: primaryTextColor }}
                  className="text-base font-extrabold"
                >
                  รายละเอียดรายการ
                </h2>
                <p
                  style={{ color: mutedTextColor }}
                  className="text-xs font-mono mt-0.5"
                >
                  {detailRow.doc_no}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                aria-label="ปิดหน้าต่าง"
                style={{ color: mutedTextColor }}
                className={`p-1.5 rounded-xl transition cursor-pointer ${
                  darkMode ? 'hover:bg-slate-700/70' : 'hover:bg-slate-100'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  ประเภท
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-bold mt-0.5 block"
                >
                  {detailRow.tx_type}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  สถานะ
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-bold mt-0.5 block"
                >
                  {detailRow.status === 'PENDING'
                    ? 'รอ อนุมัติ'
                    : detailRow.status === 'APPROVED'
                    ? 'บันทึกแล้ว'
                    : 'ปฏิเสธแล้ว'}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  Carton Part
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-mono font-extrabold mt-0.5 block"
                >
                  {detailRow.part_name}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  Type Carton
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-bold mt-0.5 block"
                >
                  {detailRow.type_carton || '-'}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  Lot
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-mono font-bold mt-0.5 block"
                >
                  {detailRow.lot_no || '-'}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  QTY
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-mono font-black mt-0.5 block"
                >
                  {Number(detailRow.qty || 0).toLocaleString()}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  Location ต้นทาง
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-mono font-bold mt-0.5 block"
                >
                  {detailRow.location_name || '-'}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  Location ปลายทาง
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-mono font-bold mt-0.5 block"
                >
                  {detailRow.new_location_name || '-'}
                </strong>
              </div>

              {detailRow.tx_type === 'ISSUE' && (
                <>
                  <div style={softPillStyle} className="p-3 rounded-2xl border">
                    <span
                      style={{ color: mutedTextColor }}
                      className="text-xs block"
                    >
                      Order Number
                    </span>
                    <strong
                      style={{ color: primaryTextColor }}
                      className="font-mono font-bold mt-0.5 block"
                    >
                      {detailRow.order_number || '-'}
                    </strong>
                  </div>
                  <div style={softPillStyle} className="p-3 rounded-2xl border">
                    <span
                      style={{ color: mutedTextColor }}
                      className="text-xs block"
                    >
                      Service Tag
                    </span>
                    <strong
                      style={{ color: primaryTextColor }}
                      className="font-mono font-bold mt-0.5 block"
                    >
                      {detailRow.service_tag || '-'}
                    </strong>
                  </div>
                  <div style={softPillStyle} className="p-3 rounded-2xl border">
                    <span
                      style={{ color: mutedTextColor }}
                      className="text-xs block"
                    >
                      เป่าสติ๊กเกอร์
                    </span>
                    <strong
                      style={{ color: primaryTextColor }}
                      className="font-bold mt-0.5 block"
                    >
                      {String(detailRec.blow || '-')}
                    </strong>
                  </div>
                  <div style={softPillStyle} className="p-3 rounded-2xl border">
                    <span
                      style={{ color: mutedTextColor }}
                      className="text-xs block"
                    >
                      ติดสติ๊กเกอร์
                    </span>
                    <strong
                      style={{ color: primaryTextColor }}
                      className="font-bold mt-0.5 block"
                    >
                      {String(detailRec.stick || '-')}
                    </strong>
                  </div>
                  <div style={softPillStyle} className="p-3 rounded-2xl border">
                    <span
                      style={{ color: mutedTextColor }}
                      className="text-xs block"
                    >
                      เปลี่ยนกล่อง
                    </span>
                    <strong
                      style={{ color: primaryTextColor }}
                      className="font-bold mt-0.5 block"
                    >
                      {String(detailRec.change || '-')}
                    </strong>
                  </div>
                  <div style={softPillStyle} className="p-3 rounded-2xl border">
                    <span
                      style={{ color: mutedTextColor }}
                      className="text-xs block"
                    >
                      หยิบกล่อง
                    </span>
                    <strong
                      style={{ color: primaryTextColor }}
                      className="font-bold mt-0.5 block"
                    >
                      {String(detailRec.pull || '-')}
                    </strong>
                  </div>
                </>
              )}

              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  ผู้ส่งรายการ
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-bold mt-0.5 block"
                >
                  {detailRow.created_by}
                </strong>
              </div>
              <div style={softPillStyle} className="p-3 rounded-2xl border">
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  ผู้ตรวจรายการ
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-bold mt-0.5 block"
                >
                  {detailRow.reviewed_by || '-'}
                </strong>
              </div>
              <div
                style={softPillStyle}
                className="sm:col-span-2 p-3 rounded-2xl border"
              >
                <span style={{ color: mutedTextColor }} className="text-xs block">
                  Type / Remark
                </span>
                <strong
                  style={{ color: primaryTextColor }}
                  className="font-bold mt-0.5 block"
                >
                  {detailRow.sub_type || '-'}{' '}
                  {detailRow.remark ? `• ${detailRow.remark}` : ''}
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
                  style={{
                    background:
                      'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(2, 132, 199, 0.45)',
                  }}
                  className="px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <Pencil size={14} />
                  <span>แก้ไขรายการนี้</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                style={softPillStyle}
                className="px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold hover:-translate-y-0.5 transition cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal แก้ไขรายการ */}
      {editRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            style={softCardStyle}
            className="w-full max-w-xl rounded-3xl border p-6 max-h-[90vh] overflow-y-auto transition-all"
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-200/70 dark:border-slate-700/70">
              <div>
                <h2
                  style={{ color: primaryTextColor }}
                  className="text-base font-extrabold"
                >
                  แก้ไขรายการก่อนอนุมัติ ({editRow.tx_type})
                </h2>
                <p
                  style={{ color: mutedTextColor }}
                  className="text-xs font-mono mt-0.5"
                >
                  {editRow.doc_no}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditRow(null)}
                disabled={savingEdit}
                aria-label="ปิดหน้าต่างแก้ไข"
                style={{ color: mutedTextColor }}
                className={`p-1.5 rounded-xl transition cursor-pointer ${
                  darkMode ? 'hover:bg-slate-700/70' : 'hover:bg-slate-100'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="space-y-4 text-xs sm:text-sm"
            >
              {editRow.tx_type === 'ISSUE' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      Order_Number
                    </label>
                    <input
                      type="text"
                      value={editForm.order_number}
                      onChange={(e) =>
                        setEditForm({ ...editForm, order_number: e.target.value })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-medium outline-none focus:border-sky-400 transition"
                    />
                  </div>
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      Service_Tag
                    </label>
                    <input
                      type="text"
                      value={editForm.service_tag}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          service_tag: e.target.value.toUpperCase(),
                        })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-medium outline-none focus:border-sky-400 transition"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    style={{ color: secondaryTextColor }}
                    className="block text-xs font-extrabold mb-1"
                  >
                    Carton Part
                  </label>
                  <input
                    type="text"
                    value={editForm.part_name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, part_name: e.target.value })
                    }
                    style={softInputStyle}
                    className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                  />
                </div>
                <div>
                  <label
                    style={{ color: secondaryTextColor }}
                    className="block text-xs font-extrabold mb-1"
                  >
                    Lot
                  </label>
                  <input
                    type="text"
                    value={editForm.lot_no}
                    onChange={(e) =>
                      setEditForm({ ...editForm, lot_no: e.target.value })
                    }
                    style={softInputStyle}
                    className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-medium outline-none focus:border-sky-400 transition"
                  />
                </div>
              </div>

              {editRow.tx_type === 'RECEIVE' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      Type Carton
                    </label>
                    <input
                      type="text"
                      value={editForm.type_carton}
                      onChange={(e) =>
                        setEditForm({ ...editForm, type_carton: e.target.value })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-medium outline-none focus:border-sky-400 transition"
                    />
                  </div>
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      Location
                    </label>
                    <input
                      type="text"
                      value={editForm.new_location_name}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          new_location_name: e.target.value.toUpperCase(),
                        })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                    />
                  </div>
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      QTY
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={editForm.qty}
                      onChange={(e) =>
                        setEditForm({ ...editForm, qty: Number(e.target.value) })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                    />
                  </div>
                </div>
              )}

              {editRow.tx_type === 'MOVE' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      Location ต้นทาง
                    </label>
                    <input
                      type="text"
                      value={editForm.location_name}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          location_name: e.target.value.toUpperCase(),
                        })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                    />
                  </div>
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      NewLocation
                    </label>
                    <input
                      type="text"
                      value={editForm.new_location_name}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          new_location_name: e.target.value.toUpperCase(),
                        })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                    />
                  </div>
                  <div>
                    <label
                      style={{ color: secondaryTextColor }}
                      className="block text-xs font-extrabold mb-1"
                    >
                      QTY
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={editForm.qty}
                      onChange={(e) =>
                        setEditForm({ ...editForm, qty: Number(e.target.value) })
                      }
                      style={softInputStyle}
                      className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                    />
                  </div>
                </div>
              )}

              {editRow.tx_type === 'ISSUE' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        style={{ color: secondaryTextColor }}
                        className="block text-xs font-extrabold mb-1"
                      >
                        QTY
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editForm.qty}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            qty: Number(e.target.value),
                          })
                        }
                        style={softInputStyle}
                        className="w-full px-3.5 py-2.5 rounded-2xl border font-mono font-bold outline-none focus:border-sky-400 transition"
                      />
                    </div>
                    <div>
                      <label
                        style={{ color: secondaryTextColor }}
                        className="block text-xs font-extrabold mb-1"
                      >
                        Remark
                      </label>
                      <input
                        type="text"
                        value={editForm.remark}
                        onChange={(e) =>
                          setEditForm({ ...editForm, remark: e.target.value })
                        }
                        style={softInputStyle}
                        className="w-full px-3.5 py-2.5 rounded-2xl border font-medium outline-none focus:border-sky-400 transition"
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
                        <label
                          style={{ color: secondaryTextColor }}
                          className="block text-xs font-extrabold mb-1"
                        >
                          {op.label}
                        </label>
                        <SoftDropdown
                          id={`edit-op-${op.key}`}
                          value={editForm[op.key]}
                          options={operatorOptions}
                          onChange={(val) =>
                            setEditForm({ ...editForm, [op.key]: val })
                          }
                          ariaLabel={op.label}
                          darkMode={darkMode}
                          primaryTextColor={primaryTextColor}
                          mutedTextColor={mutedTextColor}
                          openMenuId={openMenuId}
                          setOpenMenuId={setOpenMenuId}
                          minWidthClass="min-w-0"
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div>
                <label
                  style={{ color: secondaryTextColor }}
                  className="block text-xs font-extrabold mb-1"
                >
                  Type
                </label>
                {editRow.tx_type === 'RECEIVE' ? (
                  <SoftDropdown
                    id="edit-subtype-receive"
                    value={editForm.sub_type || 'กล่องรับเข้าคลัง'}
                    options={receiveSubTypeOptions}
                    onChange={(val) =>
                      setEditForm({ ...editForm, sub_type: val })
                    }
                    ariaLabel="เลือกประเภทการรับเข้า"
                    darkMode={darkMode}
                    primaryTextColor={primaryTextColor}
                    mutedTextColor={mutedTextColor}
                    openMenuId={openMenuId}
                    setOpenMenuId={setOpenMenuId}
                    minWidthClass="min-w-0"
                  />
                ) : editRow.tx_type === 'ISSUE' ? (
                  <SoftDropdown
                    id="edit-subtype-issue"
                    value={editForm.sub_type}
                    options={issueSubTypeOptions}
                    onChange={(val) =>
                      setEditForm({ ...editForm, sub_type: val })
                    }
                    ariaLabel="เลือกประเภทการเบิกใช้"
                    darkMode={darkMode}
                    primaryTextColor={primaryTextColor}
                    mutedTextColor={mutedTextColor}
                    openMenuId={openMenuId}
                    setOpenMenuId={setOpenMenuId}
                    minWidthClass="min-w-0"
                  />
                ) : (
                  <input
                    type="text"
                    value={editForm.remark}
                    onChange={(e) =>
                      setEditForm({ ...editForm, remark: e.target.value })
                    }
                    style={softInputStyle}
                    className="w-full px-3.5 py-2.5 rounded-2xl border font-medium outline-none focus:border-sky-400 transition"
                    placeholder="Remark"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditRow(null)}
                  disabled={savingEdit}
                  style={softPillStyle}
                  className="px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold hover:-translate-y-0.5 transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  style={{
                    background:
                      'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(2, 132, 199, 0.45)',
                  }}
                  className="px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
            : `ยืนยันปฏิเสธรายการ "${confirmAction?.tx.doc_no}" ใช่หรือไม่?`
        }
        confirmText={
          confirmAction?.type === 'APPROVE' ? 'ยืนยันอนุมัติ' : 'ยืนยันปฏิเสธ'
        }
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
