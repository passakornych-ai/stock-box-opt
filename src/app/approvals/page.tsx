'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  Pencil,
  CheckCircle2,
  XCircle,
  X,
  PackagePlus,
  PackageMinus,
  ArrowLeftRight,
  CheckSquare,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, PendingTransaction } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type TxCategory = 'RECEIVE' | 'ISSUE' | 'MOVE'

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

interface DocGroup {
  docNo: string
  txType: TxCategory
  items: PendingTransaction[]
  pendingItems: PendingTransaction[]
  totalQty: number
  createdBy: string
  latestCreatedAt: string
  approvedCount: number
  rejectedCount: number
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

const THAI_MONTH_LABELS: Record<string, string> = {
  '01': '01 - ม.ค.',
  '02': '02 - ก.พ.',
  '03': '03 - มี.ค.',
  '04': '04 - เม.ย.',
  '05': '05 - พ.ค.',
  '06': '06 - มิ.ย.',
  '07': '07 - ก.ค.',
  '08': '08 - ส.ค.',
  '09': '09 - ก.ย.',
  '10': '10 - ต.ค.',
  '11': '11 - พ.ย.',
  '12': '12 - ธ.ค.',
}

const CATEGORY_META: Record<
  TxCategory,
  {
    label: string
    icon: React.ComponentType<{ size?: number; className?: string }>
  }
> = {
  RECEIVE: { label: 'รับเข้า', icon: PackagePlus },
  ISSUE: { label: 'เบิกใช้', icon: PackageMinus },
  MOVE: { label: 'ย้ายตำแหน่ง', icon: ArrowLeftRight },
}

const CATEGORY_ORDER: TxCategory[] = ['RECEIVE', 'ISSUE', 'MOVE']

const extractDatePartsFromDocNo = (
  tx: PendingTransaction
): { year: string; month: string; day: string } | null => {
  const rawDoc = String(tx.doc_no || '').trim()
  const compactMatch = rawDoc.match(
    /(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/
  )
  if (compactMatch) {
    return {
      year: compactMatch[1],
      month: compactMatch[2],
      day: compactMatch[3],
    }
  }

  const rawCreated = String(tx.created_at || '').trim()
  const createdMatch = rawCreated.match(
    /(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/
  )
  if (createdMatch) {
    return {
      year: createdMatch[1],
      month: createdMatch[2],
      day: createdMatch[3],
    }
  }

  return null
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

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TxCategory>('ALL')
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  >('ALL')
  const [yearFilter, setYearFilter] = useState<string>('ALL')
  const [monthFilter, setMonthFilter] = useState<string>('ALL')
  const [dayFilter, setDayFilter] = useState<string>('ALL')
  const [searchText, setSearchText] = useState('')

  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({})
  const [selectedIds, setSelectedIds] = useState<string[]>([])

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
    tx?: PendingTransaction
    batchIds?: string[]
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
        const list = data as PendingTransaction[]
        setRows(list)
        // กางเลขที่รายการที่ยังมีสถานะ PENDING ให้อัตโนมัติ
        setExpandedDocs((prev) => {
          const next = { ...prev }
          list.forEach((item) => {
            const key = `${item.tx_type}::${item.doc_no}`
            if (next[key] === undefined && item.status === 'PENDING') {
              next[key] = true
            }
          })
          return next
        })
        // ลบ id ที่ไม่เป็น PENDING ออกจาก selection
        const validPending = new Set(
          list.filter((x) => x.status === 'PENDING').map((x) => String(x.id))
        )
        setSelectedIds((prev) => prev.filter((id) => validPending.has(id)))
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

  const yearDropdownOptions: DropdownOption[] = useMemo(() => {
    const set = new Set<string>()
    rows.forEach((r) => {
      const parts = extractDatePartsFromDocNo(r)
      if (parts?.year) set.add(parts.year)
    })
    return [
      { value: 'ALL', label: 'ปี: ทั้งหมด' },
      ...Array.from(set)
        .sort((a, b) => b.localeCompare(a))
        .map((y) => ({ value: y, label: `ปี ${y}` })),
    ]
  }, [rows])

  const monthDropdownOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'ALL', label: 'เดือน: ทั้งหมด' },
      ...Object.entries(THAI_MONTH_LABELS).map(([val, label]) => ({
        value: val,
        label,
      })),
    ],
    []
  )

  const dayDropdownOptions: DropdownOption[] = useMemo(() => {
    const set = new Set<string>()
    rows.forEach((r) => {
      const parts = extractDatePartsFromDocNo(r)
      if (!parts) return
      if (yearFilter !== 'ALL' && parts.year !== yearFilter) return
      if (monthFilter !== 'ALL' && parts.month !== monthFilter) return
      set.add(parts.day)
    })
    return [
      { value: 'ALL', label: 'วัน: ทั้งหมด' },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b))
        .map((d) => ({ value: d, label: `วันที่ ${Number(d)}` })),
    ]
  }, [rows, yearFilter, monthFilter])

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false

      if (yearFilter !== 'ALL' || monthFilter !== 'ALL' || dayFilter !== 'ALL') {
        const parts = extractDatePartsFromDocNo(r)
        if (!parts) return false
        if (yearFilter !== 'ALL' && parts.year !== yearFilter) return false
        if (monthFilter !== 'ALL' && parts.month !== monthFilter) return false
        if (dayFilter !== 'ALL' && parts.day !== dayFilter) return false
      }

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
  }, [rows, statusFilter, yearFilter, monthFilter, dayFilter, searchText])

  const categoryCounts = useMemo(() => {
    const counts: Record<TxCategory, { total: number; pending: number }> = {
      RECEIVE: { total: 0, pending: 0 },
      ISSUE: { total: 0, pending: 0 },
      MOVE: { total: 0, pending: 0 },
    }
    filteredRows.forEach((r) => {
      const cat = (r.tx_type as TxCategory) || 'MOVE'
      if (!counts[cat]) return
      counts[cat].total += 1
      if (r.status === 'PENDING') counts[cat].pending += 1
    })
    return counts
  }, [filteredRows])

  const groupedByCategory = useMemo(() => {
    const map: Record<TxCategory, DocGroup[]> = {
      RECEIVE: [],
      ISSUE: [],
      MOVE: [],
    }
    const groupLookup = new Map<string, DocGroup>()

    filteredRows.forEach((r) => {
      const cat: TxCategory =
        r.tx_type === 'RECEIVE' || r.tx_type === 'ISSUE' ? r.tx_type : 'MOVE'
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) return

      const docNo = r.doc_no || '-'
      const key = `${cat}::${docNo}`
      let group = groupLookup.get(key)
      if (!group) {
        group = {
          docNo,
          txType: cat,
          items: [],
          pendingItems: [],
          totalQty: 0,
          createdBy: r.created_by || '-',
          latestCreatedAt: r.created_at || '',
          approvedCount: 0,
          rejectedCount: 0,
        }
        groupLookup.set(key, group)
        map[cat].push(group)
      }

      group.items.push(r)
      group.totalQty += Number(r.qty || 0)
      if (r.status === 'PENDING') group.pendingItems.push(r)
      else if (r.status === 'APPROVED') group.approvedCount += 1
      else if (r.status === 'REJECTED') group.rejectedCount += 1

      if ((r.created_at || '') > group.latestCreatedAt) {
        group.latestCreatedAt = r.created_at || ''
      }
    })

    // เรียงกลุ่ม: มี PENDING ไว้บนสุด ตามด้วยล่าสุด
    CATEGORY_ORDER.forEach((cat) => {
      map[cat].sort((a, b) => {
        const aHasPending = a.pendingItems.length > 0 ? 1 : 0
        const bHasPending = b.pendingItems.length > 0 ? 1 : 0
        if (aHasPending !== bHasPending) return bHasPending - aHasPending
        return b.latestCreatedAt.localeCompare(a.latestCreatedAt)
      })
    })

    return map
  }, [filteredRows, categoryFilter])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const toggleSelectMany = (ids: string[]) => {
    if (ids.length === 0) return
    setSelectedIds((prev) => {
      const set = new Set(prev)
      const allSelected = ids.every((id) => set.has(id))
      if (allSelected) {
        ids.forEach((id) => set.delete(id))
      } else {
        ids.forEach((id) => set.add(id))
      }
      return Array.from(set)
    })
  }

  const toggleExpandDoc = (key: string) => {
    setExpandedDocs((prev) => ({ ...prev, [key]: !prev[key] }))
  }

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
    const { type, tx, batchIds } = confirmAction
    setProcessingAction(true)

    // กรณีทำรายการเป็นชุด (Batch)
    if (batchIds && batchIds.length > 0) {
      if (type === 'APPROVE') {
        let successCount = 0
        let failCount = 0
        for (const id of batchIds) {
          const { error } = await supabase.rpc('approve_pending_transaction', {
            p_tx_id: id,
            p_admin_username: user.username,
          })
          if (error) failCount += 1
          else successCount += 1
        }
        setProcessingAction(false)
        setConfirmAction(null)
        setSelectedIds([])
        if (failCount > 0) {
          setToast({
            msg: `อนุมัติสำเร็จ ${successCount} รายการ, ไม่สำเร็จ ${failCount} รายการ`,
            type: 'error',
          })
        } else {
          setToast({
            msg: `อนุมัติและบันทึกเป็นชุดสำเร็จ ${successCount} รายการ`,
            type: 'success',
          })
        }
        void loadPending()
        return
      }

      const { error } = await supabase
        .from('pending_transactions')
        .update({
          status: 'REJECTED',
          reviewed_by: user.username,
          reviewed_at: new Date().toISOString(),
        })
        .in('id', batchIds)

      setProcessingAction(false)
      setConfirmAction(null)
      setSelectedIds([])
      if (error) {
        setToast({
          msg: `ปฏิเสธเป็นชุดไม่สำเร็จ: ${error.message}`,
          type: 'error',
        })
      } else {
        setToast({
          msg: `ปฏิเสธรายการที่เลือกเรียบร้อยแล้ว (${batchIds.length} รายการ)`,
          type: 'success',
        })
        void loadPending()
      }
      return
    }

    // กรณีทำรายการเดี่ยว
    if (!tx) {
      setProcessingAction(false)
      setConfirmAction(null)
      return
    }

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
        setSelectedIds((prev) => prev.filter((id) => id !== String(tx.id)))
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
      setSelectedIds((prev) => prev.filter((id) => id !== String(tx.id)))
      setToast({
        msg: `ปฏิเสธรายการ "${tx.doc_no}" เรียบร้อยแล้ว`,
        type: 'success',
      })
      void loadPending()
    }
  }

  const pendingCount = rows.filter((r) => r.status === 'PENDING').length
  const visibleCategories =
    categoryFilter === 'ALL'
      ? CATEGORY_ORDER.filter((cat) => groupedByCategory[cat].length > 0)
      : [categoryFilter]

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
    if (status === 'PENDING') {
      return {
        backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
        color: darkMode ? '#fcd34d' : '#b45309',
        borderColor: darkMode
          ? 'rgba(251, 191, 36, 0.3)'
          : 'rgba(253, 230, 138, 0.9)',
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
          className="rounded-3xl border p-5 sm:p-6 transition-all space-y-5"
        >
          {/* Header & Search */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-700/70">
            <div>
              <h1
                style={{ color: primaryTextColor }}
                className="text-lg sm:text-xl font-extrabold"
              >
                ตรวจสอบ & บันทึกรายการเข้าฐานข้อมูล (Admin)
              </h1>
              <p style={{ color: mutedTextColor }} className="text-xs mt-1">
                จัดกลุ่มตามหมวดและเลขที่รายการ คลิกเลขที่รายการเพื่อกางดูรายการย่อย และติ๊กถูกเพื่อทำรายการเป็นชุด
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

          {/* แถบกรอง วัน / เดือน / ปี ตามเลขที่รายการ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <SoftDropdown
              id="approvals-year-filter"
              value={yearFilter}
              options={yearDropdownOptions}
              onChange={(val) => {
                setYearFilter(val)
                setDayFilter('ALL')
              }}
              ariaLabel="กรองตามปีจากเลขที่รายการ"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              minWidthClass="min-w-0"
            />

            <SoftDropdown
              id="approvals-month-filter"
              value={monthFilter}
              options={monthDropdownOptions}
              onChange={(val) => {
                setMonthFilter(val)
                setDayFilter('ALL')
              }}
              ariaLabel="กรองตามเดือนจากเลขที่รายการ"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              minWidthClass="min-w-0"
            />

            <SoftDropdown
              id="approvals-day-filter"
              value={dayFilter}
              options={dayDropdownOptions}
              onChange={setDayFilter}
              ariaLabel="กรองตามวันจากเลขที่รายการ"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
              minWidthClass="min-w-0"
            />

            <button
              type="button"
              onClick={() => {
                setYearFilter('ALL')
                setMonthFilter('ALL')
                setDayFilter('ALL')
              }}
              disabled={
                yearFilter === 'ALL' &&
                monthFilter === 'ALL' &&
                dayFilter === 'ALL'
              }
              style={{
                backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                color: secondaryTextColor,
                borderColor: darkMode
                  ? 'rgba(148, 163, 184, 0.22)'
                  : 'rgba(203, 213, 225, 0.88)',
              }}
              className="rounded-2xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold transition cursor-pointer hover:opacity-85 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              ล้างตัวกรองวันที่
            </button>
          </div>

          {/* แท็บเลือกหมวด */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              style={
                categoryFilter === 'ALL'
                  ? {
                      background:
                        'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                      color: '#ffffff',
                      borderColor: 'transparent',
                    }
                  : softPillStyle
              }
              className="px-4 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-2 transition cursor-pointer"
            >
              <span>ทุกหมวด</span>
              <span className="px-2 py-0.5 rounded-full bg-black/10 text-[11px]">
                {filteredRows.length}
              </span>
            </button>

            {CATEGORY_ORDER.map((cat) => {
              const MetaIcon = CATEGORY_META[cat].icon
              const active = categoryFilter === cat
              const info = categoryCounts[cat]
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  style={active ? getTxBadgeStyle(cat) : softPillStyle}
                  className="px-4 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <MetaIcon size={14} />
                  <span>{CATEGORY_META[cat].label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[11px]">
                    {info.total}
                    {info.pending > 0 ? ` · รอ ${info.pending}` : ''}
                  </span>
                </button>
              )
            })}
          </div>

          {/* แถบทำรายการเป็นชุด (แสดงเมื่อมีการติ๊กถูก) */}
          {selectedIds.length > 0 && (
            <div
              style={{
                backgroundColor: darkMode ? '#0f172a' : '#f0f9ff',
                borderColor: darkMode
                  ? 'rgba(56, 189, 248, 0.35)'
                  : 'rgba(125, 211, 252, 0.9)',
              }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
            >
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold">
                <CheckSquare size={16} className="text-sky-500" />
                <span>เลือกแล้ว {selectedIds.length} รายการ (รออนุมัติ)</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({ type: 'APPROVE', batchIds: selectedIds })
                  }
                  style={{
                    background:
                      'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                  }}
                  className="px-3.5 py-2 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <CheckCircle2 size={14} />
                  <span>อนุมัติที่เลือก ({selectedIds.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({ type: 'REJECT', batchIds: selectedIds })
                  }
                  style={{
                    backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                    color: darkMode ? '#fda4af' : '#be123c',
                    borderColor: darkMode
                      ? 'rgba(244, 63, 94, 0.28)'
                      : 'rgba(254, 205, 211, 0.9)',
                  }}
                  className="px-3.5 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <XCircle size={14} />
                  <span>ปฏิเสธที่เลือก ({selectedIds.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  style={softPillStyle}
                  className="px-3 py-2 rounded-2xl border text-xs font-bold hover:opacity-85 transition cursor-pointer"
                >
                  ล้างที่เลือก
                </button>
              </div>
            </div>
          )}

          {/* แสดงรายการแยกตามหมวด -> เลขที่รายการ */}
          {filteredRows.length === 0 ? (
            <div
              style={{
                borderColor: darkMode
                  ? 'rgba(148, 163, 184, 0.16)'
                  : 'rgba(203, 213, 225, 0.75)',
                color: mutedTextColor,
              }}
              className="rounded-2xl border py-12 text-center text-xs sm:text-sm font-bold"
            >
              {loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบรายการที่รอตรวจสอบ'}
            </div>
          ) : (
            <div className="space-y-5">
              {visibleCategories.map((cat) => {
                const groups = groupedByCategory[cat]
                if (!groups || groups.length === 0) return null

                const MetaIcon = CATEGORY_META[cat].icon
                const catPendingIds = groups.flatMap((g) =>
                  g.pendingItems.map((i) => String(i.id))
                )
                const allCatSelected =
                  catPendingIds.length > 0 &&
                  catPendingIds.every((id) => selectedSet.has(id))

                return (
                  <div
                    key={cat}
                    style={{
                      borderColor: darkMode
                        ? 'rgba(148, 163, 184, 0.18)'
                        : 'rgba(203, 213, 225, 0.85)',
                    }}
                    className="rounded-2xl border overflow-hidden"
                  >
                    {/* หัวหมวด */}
                    <div
                      style={{
                        backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                      }}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/70 dark:border-slate-700/70"
                    >
                      <div className="flex items-center gap-2.5">
                        {catPendingIds.length > 0 && (
                          <input
                            type="checkbox"
                            checked={allCatSelected}
                            onChange={() => toggleSelectMany(catPendingIds)}
                            aria-label={`เลือกทั้งหมดในหมวด ${CATEGORY_META[cat].label}`}
                            className="h-4 w-4 rounded accent-sky-600 cursor-pointer"
                          />
                        )}
                        <span
                          style={getTxBadgeStyle(cat)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-extrabold"
                        >
                          <MetaIcon size={14} />
                          <span>หมวด{CATEGORY_META[cat].label}</span>
                        </span>
                        <span
                          style={{ color: mutedTextColor }}
                          className="text-xs font-bold"
                        >
                          {groups.length} เลขที่รายการ · รออนุมัติ{' '}
                          {catPendingIds.length} รายการ
                        </span>
                      </div>
                    </div>

                    {/* รายการกลุ่มเลขที่รายการ (doc_no) */}
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                      {groups.map((group) => {
                        const groupKey = `${group.txType}::${group.docNo}`
                        const isExpanded = Boolean(expandedDocs[groupKey])
                        const groupPendingIds = group.pendingItems.map((i) =>
                          String(i.id)
                        )
                        const allGroupSelected =
                          groupPendingIds.length > 0 &&
                          groupPendingIds.every((id) => selectedSet.has(id))

                        return (
                          <div key={groupKey}>
                            {/* แถวหัวเลขที่รายการ */}
                            <div
                              style={{
                                backgroundColor: darkMode
                                  ? '#1e293b'
                                  : '#ffffff',
                              }}
                              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                                darkMode
                                  ? 'hover:bg-slate-800/70'
                                  : 'hover:bg-sky-50/50'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {groupPendingIds.length > 0 ? (
                                  <input
                                    type="checkbox"
                                    checked={allGroupSelected}
                                    onChange={() =>
                                      toggleSelectMany(groupPendingIds)
                                    }
                                    aria-label={`เลือกเลขที่รายการ ${group.docNo}`}
                                    className="h-4 w-4 rounded accent-sky-600 cursor-pointer shrink-0"
                                  />
                                ) : (
                                  <span className="w-4 shrink-0" />
                                )}

                                <button
                                  type="button"
                                  onClick={() => toggleExpandDoc(groupKey)}
                                  className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                                >
                                  {isExpanded ? (
                                    <ChevronDown
                                      size={16}
                                      className="text-sky-500 shrink-0"
                                    />
                                  ) : (
                                    <ChevronRight
                                      size={16}
                                      style={{ color: mutedTextColor }}
                                      className="shrink-0"
                                    />
                                  )}
                                  <span
                                    style={{ color: primaryTextColor }}
                                    className="font-mono text-xs sm:text-sm font-extrabold truncate"
                                  >
                                    {group.docNo}
                                  </span>
                                  <span
                                    style={softPillStyle}
                                    className="px-2.5 py-0.5 rounded-full border text-[11px] font-bold whitespace-nowrap"
                                  >
                                    {group.items.length} รายการ
                                  </span>
                                  <span
                                    style={softPillStyle}
                                    className="px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-bold whitespace-nowrap"
                                  >
                                    รวม {group.totalQty.toLocaleString()} ชิ้น
                                  </span>
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 ml-auto">
                                <span
                                  style={{ color: mutedTextColor }}
                                  className="text-xs font-bold"
                                >
                                  ผู้ส่ง: {group.createdBy}
                                </span>
                                {group.pendingItems.length > 0 ? (
                                  <span
                                    style={getStatusBadgeStyle('PENDING')}
                                    className="px-2.5 py-1 rounded-full border text-[11px] font-extrabold"
                                  >
                                    รออนุมัติ {group.pendingItems.length}
                                  </span>
                                ) : (
                                  <span
                                    style={getStatusBadgeStyle(
                                      group.approvedCount > 0
                                        ? 'APPROVED'
                                        : 'REJECTED'
                                    )}
                                    className="px-2.5 py-1 rounded-full border text-[11px] font-extrabold"
                                  >
                                    {group.approvedCount > 0
                                      ? `บันทึกแล้ว (${group.approvedCount})`
                                      : `ปฏิเสธแล้ว (${group.rejectedCount})`}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* ตารางรายการย่อยด้านในเมื่อกางออก */}
                            {isExpanded && (
                              <div
                                style={{
                                  backgroundColor: darkMode
                                    ? '#0f172a'
                                    : '#f8fafc',
                                }}
                                className="overflow-x-auto border-t border-slate-200/70 dark:border-slate-700/70 px-3 sm:px-6 py-3"
                              >
                                <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                                  <thead>
                                    <tr
                                      style={{ color: mutedTextColor }}
                                      className="text-[11px] font-extrabold uppercase tracking-wider border-b border-slate-200/70 dark:border-slate-700/70"
                                    >
                                      <th className="py-2 px-2 w-8" />
                                      <th className="py-2 px-3">PART</th>
                                      <th className="py-2 px-3">LOT</th>
                                      <th className="py-2 px-3">LOCATION</th>
                                      <th className="py-2 px-3 text-right">
                                        QTY
                                      </th>
                                      <th className="py-2 px-3 text-center">
                                        สถานะ / ดำเนินการ
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                                    {group.items.map((tx) => {
                                      const txId = String(tx.id)
                                      const checked = selectedSet.has(txId)
                                      const locLabel =
                                        tx.tx_type === 'MOVE'
                                          ? `${tx.location_name || '-'} → ${
                                              tx.new_location_name || '-'
                                            }`
                                          : tx.new_location_name ||
                                            tx.location_name ||
                                            '-'

                                      return (
                                        <tr
                                          key={txId}
                                          className={`transition-colors ${
                                            checked
                                              ? darkMode
                                                ? 'bg-sky-950/35'
                                                : 'bg-sky-50'
                                              : ''
                                          }`}
                                        >
                                          <td className="py-2.5 px-2">
                                            {tx.status === 'PENDING' && (
                                              <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() =>
                                                  toggleSelectId(txId)
                                                }
                                                aria-label={`เลือกรายการ ${tx.part_name}`}
                                                className="h-4 w-4 rounded accent-sky-600 cursor-pointer"
                                              />
                                            )}
                                          </td>
                                          <td
                                            style={{ color: primaryTextColor }}
                                            className="py-2.5 px-3 font-mono font-extrabold text-xs sm:text-sm"
                                          >
                                            {tx.part_name}
                                          </td>
                                          <td
                                            style={{ color: mutedTextColor }}
                                            className="py-2.5 px-3 font-mono text-xs"
                                          >
                                            {tx.lot_no || '-'}
                                          </td>
                                          <td
                                            style={{
                                              color: secondaryTextColor,
                                            }}
                                            className="py-2.5 px-3 font-mono text-xs font-bold"
                                          >
                                            {locLabel}
                                          </td>
                                          <td
                                            style={{ color: primaryTextColor }}
                                            className="py-2.5 px-3 text-right font-mono font-black tabular-nums"
                                          >
                                            {Number(
                                              tx.qty || 0
                                            ).toLocaleString()}
                                          </td>
                                          <td className="py-2.5 px-3 text-center">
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
                                                      setConfirmAction({
                                                        type: 'APPROVE',
                                                        tx,
                                                      })
                                                    }
                                                    style={{
                                                      background:
                                                        'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                                      color: '#ffffff',
                                                    }}
                                                    className="px-3 py-1.5 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                                                  >
                                                    <CheckCircle2 size={13} />
                                                    <span>อนุมัติ & บันทึก</span>
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setConfirmAction({
                                                        type: 'REJECT',
                                                        tx,
                                                      })
                                                    }
                                                    style={{
                                                      backgroundColor: darkMode
                                                        ? '#3b1118'
                                                        : '#fff1f2',
                                                      color: darkMode
                                                        ? '#fda4af'
                                                        : '#be123c',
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
                                                  style={getStatusBadgeStyle(
                                                    tx.status
                                                  )}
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
                                      )
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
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
          confirmAction?.batchIds
            ? confirmAction.type === 'APPROVE'
              ? `ยืนยันอนุมัติเป็นชุด (${confirmAction.batchIds.length} รายการ)`
              : `ยืนยันปฏิเสธเป็นชุด (${confirmAction.batchIds.length} รายการ)`
            : confirmAction?.type === 'APPROVE'
            ? 'ยืนยันอนุมัติและบันทึกลงฐานข้อมูล'
            : 'ยืนยันการปฏิเสธรายการ'
        }
        description={
          confirmAction?.batchIds
            ? confirmAction.type === 'APPROVE'
              ? `ยืนยันอนุมัติและบันทึกรายการที่เลือกทั้ง ${confirmAction.batchIds.length} รายการลงฐานข้อมูลจริงใช่หรือไม่?`
              : `ยืนยันปฏิเสธรายการที่เลือกทั้ง ${confirmAction.batchIds.length} รายการใช่หรือไม่?`
            : confirmAction?.type === 'APPROVE'
            ? `ยืนยันอนุมัติและบันทึกรายการ "${confirmAction.tx?.doc_no}" (Part: ${confirmAction.tx?.part_name}, QTY: ${confirmAction.tx?.qty}) ลงฐานข้อมูลจริงใช่หรือไม่?`
            : `ยืนยันปฏิเสธรายการ "${confirmAction?.tx?.doc_no}" ใช่หรือไม่?`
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
