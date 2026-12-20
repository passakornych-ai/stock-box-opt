'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  Download,
  Pencil,
  Save,
  Search,
  Trash2,
  X,
  
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type SortKey =
  | 'part_name'
  | 'type_carton'
  | 'lot_no'
  | 'location_name'
  | 'qty_balance'

interface DropdownOption {
  value: string
  label: string
}

interface SoftSelectProps {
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
}

<<<<<<< HEAD
interface EditStockModalState {
=======
interface EditingStockState {
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
  row: Record<string, unknown>
  idColumn: 'stock_box_id' | 'id'
  idValue: string
  partName: string
  typeCarton: string
  lotNo: string
  locationName: string
  qtyBalance: string
  status: string
}

<<<<<<< HEAD
interface DeleteStockModalState {
  row: Record<string, unknown>
  idColumn: 'stock_box_id' | 'id'
  idValue: string
  partName: string
  lotNo: string
  locationName: string
  qtyBalance: number
}

=======
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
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
}: SoftSelectProps) {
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
    <div ref={containerRef} className="relative w-full">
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
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-64 overflow-y-auto rounded-2xl border p-1.5"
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

const getStockRowKey = (
  r: Record<string, unknown>
): { column: 'stock_box_id' | 'id'; value: string } | null => {
  if (r?.stock_box_id !== undefined && r?.stock_box_id !== null && String(r.stock_box_id).trim() !== '') {
    return { column: 'stock_box_id', value: String(r.stock_box_id).trim() }
  }
  if (r?.id !== undefined && r?.id !== null && String(r.id).trim() !== '') {
    return { column: 'id', value: String(r.id).trim() }
  }
  return null
}

const getStockBoxId = (r: Record<string, unknown>, idx: number) =>
  getStockRowKey(r)?.value || `row-${idx}`

const getStockRecordKey = (
  r: Record<string, unknown>
): { column: 'stock_box_id' | 'id'; value: string } | null => {
  if (
    r?.stock_box_id !== undefined &&
    r?.stock_box_id !== null &&
    String(r.stock_box_id).trim() !== ''
  ) {
    return { column: 'stock_box_id', value: String(r.stock_box_id) }
  }
  if (r?.id !== undefined && r?.id !== null && String(r.id).trim() !== '') {
    return { column: 'id', value: String(r.id) }
  }
  return null
}

const getPartName = (r: Record<string, unknown>) =>
  String(r?.part_name || '-').trim()

const getTypeCarton = (r: Record<string, unknown>) =>
  String(r?.type_carton || '-').trim()

const getTypeCategory = (r: Record<string, unknown>) =>
  String(r?.type || '').trim()

const getLotNo = (r: Record<string, unknown>) =>
  String(r?.lot_no || '-').trim()

const getLocation = (r: Record<string, unknown>) =>
  String(r?.location_name || '-').trim()

const getQtyBalance = (r: Record<string, unknown>) => {
  const num = Number(r?.qty_balance ?? 0)
  return Number.isFinite(num) ? num : 0
}

const getStatusText = (r: Record<string, unknown>) => {
  if (r?.status) return String(r.status).trim()
  return getQtyBalance(r) > 0 ? 'พร้อมใช้' : 'หมด'
}

async function writeDashboardActivityLog(params: {
  user: SessionUser | null
  action: 'STOCK_UPDATE' | 'STOCK_DELETE'
  stockBoxId: string
  partName: string
  summary: string
  meta: Record<string, unknown>
}): Promise<boolean> {
  try {
    const actor =
      params.user?.display_name || params.user?.username || 'admin'
    const nowIso = new Date().toISOString()

    const { error } = await supabase.from('activity_logs').insert({
      action: params.action,
      module: 'dashboard',
      target_table: 'stock_box',
      target_id: params.stockBoxId,
      part_name: params.partName,
      description: params.summary,
      actor,
      role: params.user?.role || 'admin',
      metadata: params.meta,
      created_at: nowIso,
    })

    if (error) {
      console.warn('ActivityLog insert skipped:', error.message)
      return false
    }
    return true
  } catch (err) {
    console.warn('ActivityLog insert error:', err)
    return false
  }
}

export default function StockPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  const [stockRows, setStockRows] = useState<Array<Record<string, unknown>>>([])
  const [searchColumn, setSearchColumn] = useState<string>('ALL')
  const [typeFilter, setTypeFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [sortKey, setSortKey] = useState<SortKey>('part_name')
  const [sortAsc, setSortAsc] = useState<boolean>(true)

<<<<<<< HEAD
  const [editingRow, setEditingRow] = useState<EditStockModalState | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [deletingRow, setDeletingRow] = useState<DeleteStockModalState | null>(null)
  const [deletingStock, setDeletingStock] = useState(false)
=======
  const [editingRow, setEditingRow] = useState<EditingStockState | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [deletingRow, setDeletingRow] = useState<Record<string, unknown> | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const isAdmin = useMemo(
    () => (user?.role || '').trim().toLowerCase() === 'admin',
    [user?.role]
  )

  const loadStockData = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: st, error: stErr }, { count }] = await Promise.all([
        supabase
          .from('stock_box')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('pending_transactions')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'PENDING'),
      ])

      if (stErr) {
        setToast({
          msg: `โหลดข้อมูล stock_box ไม่สำเร็จ: ${stErr.message}`,
          type: 'error',
        })
      } else if (st) {
        setStockRows(st as Array<Record<string, unknown>>)
      }
      setPendingCount(count || 0)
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
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      router.push('/login')
      return unsubscribe
    }

    void loadStockData()

    return unsubscribe
  }, [router, loadStockData])

  const searchColumnOptions: DropdownOption[] = useMemo(
    () => [
      { value: 'ALL', label: 'ALL COLUMNS' },
      { value: 'part_name', label: 'CARTON PART NO.' },
      { value: 'type_carton', label: 'TYPE_CARTONS' },
      { value: 'lot_no', label: 'LOT (FIFO)' },
      { value: 'location_name', label: 'LOCATION' },
      { value: 'status', label: 'STATUS' },
    ],
    []
  )

  const typeDropdownOptions: DropdownOption[] = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => {
      const cat = getTypeCategory(r)
      const carton = getTypeCarton(r)
      if (cat && cat !== '-') set.add(cat)
      if (carton && carton !== '-') set.add(carton)
    })
    return [
      { value: 'ALL', label: 'Type: ทั้งหมด' },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b))
        .map((t) => ({ value: t, label: t })),
    ]
  }, [stockRows])

  const statusDropdownOptions: DropdownOption[] = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => {
      const st = getStatusText(r)
      if (st) set.add(st)
    })
    return [
      { value: 'ALL', label: 'สถานะ: ทั้งหมด' },
      ...Array.from(set).map((st) => ({ value: st, label: st })),
    ]
  }, [stockRows])

  const kpiStats = useMemo(() => {
    const totalBoxes = stockRows.length
    const totalQtyBalance = stockRows.reduce(
      (sum, r) => sum + getQtyBalance(r),
      0
    )
    const outOfListQty = stockRows
      .filter((r) => {
        const cat = getTypeCategory(r).toLowerCase()
        const st = getStatusText(r).toLowerCase()
        return cat.includes('นอกรายการ') || st.includes('นอกรายการ')
      })
      .reduce((sum, r) => sum + getQtyBalance(r), 0)

    const activeLocSet = new Set<string>()
    stockRows.forEach((r) => {
      const loc = getLocation(r)
      if (loc && loc !== '-' && getQtyBalance(r) > 0) {
        activeLocSet.add(loc.toUpperCase())
      }
    })

    return {
      totalBoxes,
      totalQtyBalance,
      outOfListQty,
      activeLocations: activeLocSet.size,
    }
  }, [stockRows])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const list = stockRows.filter((r) => {
      const part = getPartName(r)
      const carton = getTypeCarton(r)
      const cat = getTypeCategory(r)
      const lot = getLotNo(r)
      const loc = getLocation(r)
      const status = getStatusText(r)

      if (typeFilter !== 'ALL' && carton !== typeFilter && cat !== typeFilter) {
        return false
      }

      if (statusFilter !== 'ALL' && status !== statusFilter) {
        return false
      }

      if (q) {
        if (searchColumn === 'part_name') return part.toLowerCase().includes(q)
        if (searchColumn === 'type_carton') return carton.toLowerCase().includes(q)
        if (searchColumn === 'lot_no') return lot.toLowerCase().includes(q)
        if (searchColumn === 'location_name') return loc.toLowerCase().includes(q)
        if (searchColumn === 'status') return status.toLowerCase().includes(q)

        return (
          part.toLowerCase().includes(q) ||
          carton.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          lot.toLowerCase().includes(q) ||
          loc.toLowerCase().includes(q) ||
          status.toLowerCase().includes(q) ||
          getStockBoxId(r, 0).toLowerCase().includes(q)
        )
      }

      return true
    })

    return [...list].sort((a, b) => {
      if (sortKey === 'qty_balance') {
        return sortAsc
          ? getQtyBalance(a) - getQtyBalance(b)
          : getQtyBalance(b) - getQtyBalance(a)
      }
      const va =
        sortKey === 'part_name'
          ? getPartName(a)
          : sortKey === 'type_carton'
          ? getTypeCarton(a)
          : sortKey === 'lot_no'
          ? getLotNo(a)
          : getLocation(a)
      const vb =
        sortKey === 'part_name'
          ? getPartName(b)
          : sortKey === 'type_carton'
          ? getTypeCarton(b)
          : sortKey === 'lot_no'
          ? getLotNo(b)
          : getLocation(b)
      return sortAsc
        ? va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' })
        : vb.localeCompare(va, undefined, { numeric: true, sensitivity: 'base' })
    })
  }, [
    stockRows,
    searchQuery,
    searchColumn,
    typeFilter,
    statusFilter,
    sortKey,
    sortAsc,
  ])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(key)
      setSortAsc(true)
    }
  }

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown size={13} className="opacity-55 shrink-0" />
    }
    return sortAsc ? (
      <ArrowUp size={13} className="text-sky-600 shrink-0" />
    ) : (
      <ArrowDown size={13} className="text-sky-600 shrink-0" />
    )
  }

  const handleOpenEdit = (r: Record<string, unknown>) => {
    if (!isAdmin) return
    const keyInfo = getStockRowKey(r)
    if (!keyInfo) {
      setToast({
        msg: 'ไม่พบคีย์หลักของแถวนี้ ไม่สามารถแก้ไขได้',
        type: 'error',
      })
      return
    }

    setEditingRow({
      row: r,
      idColumn: keyInfo.column,
      idValue: keyInfo.value,
      partName: getPartName(r) === '-' ? '' : getPartName(r),
      typeCarton: getTypeCarton(r) === '-' ? '' : getTypeCarton(r),
      lotNo: getLotNo(r) === '-' ? '' : getLotNo(r),
      locationName: getLocation(r) === '-' ? '' : getLocation(r),
      qtyBalance: String(getQtyBalance(r)),
      status: String(r?.status || getStatusText(r) || 'พร้อมใช้'),
    })
  }

    const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRow || !isAdmin || savingEdit) return

    const qtyNum = Number(editingRow.qtyBalance)
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      setToast({ msg: 'QTY ต้องเป็นตัวเลข 0 ขึ้นไป', type: 'error' })
      return
    }

    const cleanPart = editingRow.partName.trim()
    if (!cleanPart) {
      setToast({ msg: 'กรุณาระบุ CARTON PART NO.', type: 'error' })
      return
    }

    setSavingEdit(true)
    try {
      const cleanType = editingRow.typeCarton.trim() || null
      const cleanLot = editingRow.lotNo.trim() || null
      const cleanLoc = editingRow.locationName.trim().toUpperCase() || null
      const nextStatus =
        editingRow.status.trim() || (qtyNum > 0 ? 'พร้อมใช้' : 'หมด')

      const beforeSnapshot = {
        part_name: getPartName(editingRow.row),
        type_carton: getTypeCarton(editingRow.row),
        lot_no: getLotNo(editingRow.row),
        location_name: getLocation(editingRow.row),
        qty_balance: getQtyBalance(editingRow.row),
        status: getStatusText(editingRow.row),
      }

      const afterSnapshot = {
        part_name: cleanPart,
        type_carton: cleanType || '-',
        lot_no: cleanLot || '-',
        location_name: cleanLoc || '-',
        qty_balance: qtyNum,
        status: nextStatus,
      }

      const { error } = await supabase
        .from('stock_box')
        .update({
          part_name: cleanPart,
          type_carton: cleanType,
          lot_no: cleanLot,
          location_name: cleanLoc,
          qty_balance: qtyNum,
        })
        .eq(editingRow.idColumn, editingRow.idValue)

      if (error) {
        setToast({
          msg: `แก้ไขสต๊อกไม่สำเร็จ: ${error.message}`,
          type: 'error',
        })
        return
      }

      async function writeDashboardActivityLog(params: {
  user: SessionUser | null
  action: 'STOCK_UPDATE' | 'STOCK_DELETE'
  stockBoxId: string
  partName: string
  summary: string
  meta: Record<string, unknown>
}): Promise<boolean> {
  try {
    const actor =
      params.user?.display_name || params.user?.username || 'admin'
    const nowIso = new Date().toISOString()

    const { error } = await supabase.from('activity_logs').insert({
      action: params.action,
      module: 'dashboard',
      target_table: 'stock_box',
      target_id: params.stockBoxId,
      part_name: params.partName,
      description: params.summary,
      actor,
      role: params.user?.role || 'admin',
      metadata: params.meta,
      created_at: nowIso,
    })

    if (error) {
      console.warn('ActivityLog insert skipped:', error.message)
      return false
    }
    return true
  } catch (err) {
    console.warn('ActivityLog insert error:', err)
    return false
  }
}


      setEditingRow(null)
      await loadStockData()
      setToast({
        msg: 'อัปเดตข้อมูลสต๊อกและบันทึก ActivityLog เรียบร้อยแล้ว',
        type: 'success',
      })
    } finally {
      setSavingEdit(false)
    }
  }


  const handleOpenDelete = (r: Record<string, unknown>) => {
    if (!isAdmin) return
    const keyInfo = getStockRowKey(r)
    if (!keyInfo) {
      setToast({
        msg: 'ไม่พบคีย์หลักของแถวนี้ ไม่สามารถลบได้',
        type: 'error',
      })
      return
    }

    setDeletingRow({
      row: r,
      idColumn: keyInfo.column,
      idValue: keyInfo.value,
      partName: getPartName(r),
      lotNo: getLotNo(r),
      locationName: getLocation(r),
      qtyBalance: getQtyBalance(r),
    })
  }

  const handleConfirmDelete = async () => {
    if (!deletingRow || !isAdmin || deletingStock) return

    setDeletingStock(true)
    try {
      const { error } = await supabase
        .from('stock_box')
        .delete()
        .eq(deletingRow.idColumn, deletingRow.idValue)

      if (error) {
        setToast({
          msg: `ลบสต๊อกไม่สำเร็จ: ${error.message}`,
          type: 'error',
        })
        return
      }

      const deletedName = deletingRow.partName
      setDeletingRow(null)
      await loadStockData()
      setToast({
        msg: `ลบรายการ ${deletedName} ออกจาก stock_box แล้ว`,
        type: 'success',
      })
    } finally {
      setDeletingStock(false)
    }
  }

  const handleExportExcel = () => {
    if (filteredRows.length === 0) {
      setToast({ msg: 'ไม่มีข้อมูลสต๊อกสำหรับ Export', type: 'error' })
      return
    }
    const rows = filteredRows.map((r, idx) => ({
      STOCK_BOX_ID: getStockBoxId(r, idx),
      CARTON_PART_NO: getPartName(r),
      TYPE_CARTONS: getTypeCarton(r),
      TYPE: getTypeCategory(r) || '-',
      LOT_FIFO: getLotNo(r),
      LOCATION: getLocation(r),
      QTY: getQtyBalance(r),
      STATUS: getStatusText(r),
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'StockBox')
    XLSX.writeFile(wb, `stock-box-${new Date().toISOString().slice(0, 10)}.xlsx`)
    setToast({
      msg: `Export Excel สำเร็จ (${rows.length} รายการ)`,
      type: 'success',
    })
  }

  const handleOpenEdit = (r: Record<string, unknown>) => {
    if (!isAdmin) return
    const key = getStockRecordKey(r)
    if (!key) {
      setToast({ msg: 'ไม่พบคีย์อ้างอิงของรายการนี้', type: 'error' })
      return
    }
    setEditingRow({
      row: r,
      idColumn: key.column,
      idValue: key.value,
      partName: getPartName(r) === '-' ? '' : getPartName(r),
      typeCarton: getTypeCarton(r) === '-' ? '' : getTypeCarton(r),
      lotNo: getLotNo(r) === '-' ? '' : getLotNo(r),
      locationName: getLocation(r) === '-' ? '' : getLocation(r),
      qtyBalance: String(getQtyBalance(r)),
      status: getStatusText(r),
    })
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRow || !isAdmin || savingEdit) return

    const qtyNum = Number(editingRow.qtyBalance)
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      setToast({ msg: 'QTY ต้องเป็นตัวเลข 0 ขึ้นไป', type: 'error' })
      return
    }

    const cleanPart = editingRow.partName.trim()
    if (!cleanPart) {
      setToast({ msg: 'กรุณาระบุ CARTON PART NO.', type: 'error' })
      return
    }

    setSavingEdit(true)
    try {
      const cleanType = editingRow.typeCarton.trim() || null
      const cleanLot = editingRow.lotNo.trim() || null
      const cleanLoc = editingRow.locationName.trim().toUpperCase() || null
      const nextStatus =
        editingRow.status.trim() || (qtyNum > 0 ? 'พร้อมใช้' : 'หมด')

      const beforeSnapshot = {
        part_name: getPartName(editingRow.row),
        type_carton: getTypeCarton(editingRow.row),
        lot_no: getLotNo(editingRow.row),
        location_name: getLocation(editingRow.row),
        qty_balance: getQtyBalance(editingRow.row),
        status: getStatusText(editingRow.row),
      }

      const afterSnapshot = {
        part_name: cleanPart,
        type_carton: cleanType || '-',
        lot_no: cleanLot || '-',
        location_name: cleanLoc || '-',
        qty_balance: qtyNum,
        status: nextStatus,
      }

      const { error } = await supabase
        .from('stock_box')
        .update({
          part_name: cleanPart,
          type_carton: cleanType,
          lot_no: cleanLot,
          location_name: cleanLoc,
          qty_balance: qtyNum,
          status: nextStatus,
        })
        .eq(editingRow.idColumn, editingRow.idValue)

      if (error) {
        setToast({
          msg: `แก้ไขสต๊อกไม่สำเร็จ: ${error.message}`,
          type: 'error',
        })
        return
      }

      await writeDashboardActivityLog({
        user,
        action: 'STOCK_UPDATE',
        stockBoxId: editingRow.idValue,
        partName: cleanPart,
        summary: `แก้ไขสต๊อก ${cleanPart} (Lot: ${afterSnapshot.lot_no}, Loc: ${afterSnapshot.location_name}, QTY: ${beforeSnapshot.qty_balance} → ${afterSnapshot.qty_balance})`,
        meta: {
          before: beforeSnapshot,
          after: afterSnapshot,
        },
      })

      setEditingRow(null)
      await loadStockData()
      setToast({
        msg: 'อัปเดตข้อมูลสต๊อกและบันทึก ActivityLog เรียบร้อยแล้ว',
        type: 'success',
      })
    } finally {
      setSavingEdit(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingRow || !isAdmin || deletingBusy) return
    const key = getStockRecordKey(deletingRow)
    if (!key) {
      setToast({ msg: 'ไม่พบคีย์อ้างอิงสำหรับลบรายการ', type: 'error' })
      return
    }

    const deletedSnapshot = {
      part_name: getPartName(deletingRow),
      type_carton: getTypeCarton(deletingRow),
      lot_no: getLotNo(deletingRow),
      location_name: getLocation(deletingRow),
      qty_balance: getQtyBalance(deletingRow),
      status: getStatusText(deletingRow),
    }

    setDeletingBusy(true)
    try {
      const { error } = await supabase
        .from('stock_box')
        .delete()
        .eq(key.column, key.value)

      if (error) {
        setToast({
          msg: `ลบรายการไม่สำเร็จ: ${error.message}`,
          type: 'error',
        })
        return
      }

      await writeDashboardActivityLog({
        user,
        action: 'STOCK_DELETE',
        stockBoxId: key.value,
        partName: deletedSnapshot.part_name,
        summary: `ลบสต๊อก ${deletedSnapshot.part_name} (Lot: ${deletedSnapshot.lot_no}, Loc: ${deletedSnapshot.location_name}, QTY: ${deletedSnapshot.qty_balance})`,
        meta: {
          deleted: deletedSnapshot,
        },
      })

      setDeletingRow(null)
      await loadStockData()
      setToast({
        msg: 'ลบรายการสต๊อกและบันทึก ActivityLog เรียบร้อยแล้ว',
        type: 'success',
      })
    } finally {
      setDeletingBusy(false)
    }
  }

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
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? 'none'
      : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
  }

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(203, 213, 225, 0.85)',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

<<<<<<< HEAD
  const columnCount = isAdmin ? 7 : 6
=======
  const stickyActionShadow = darkMode
    ? 'shadow-[-8px_0_16px_-12px_rgba(2,6,23,0.9)]'
    : 'shadow-[-8px_0_16px_-12px_rgba(15,23,42,0.22)]'

  const colCount = isAdmin ? 7 : 6
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220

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
<<<<<<< HEAD
      {/* Modal แก้ไขสต๊อก (เฉพาะ Admin) */}
=======
      {/* Modal แก้ไขสต๊อก (Admin) */}
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
      {editingRow && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
<<<<<<< HEAD
          aria-label="แก้ไขรายการสต๊อก"
=======
          aria-label="แก้ไขข้อมูลสต๊อก"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-lg rounded-3xl border p-6 transition-all"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5 dark:border-slate-700/70">
              <div>
<<<<<<< HEAD
                <h3 className="text-base font-extrabold">แก้ไขรายการสต๊อก (Admin)</h3>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5 font-mono">
                  {editingRow.idColumn}: {editingRow.idValue}
=======
                <h3 className="text-base font-extrabold">แก้ไขข้อมูลสต๊อก</h3>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  {editingRow.idColumn}:{' '}
                  <span className="font-mono">{editingRow.idValue}</span>
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
                style={{ color: mutedTextColor }}
                className="rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEdit(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    CARTON PART NO. *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingRow.partName}
                    onChange={(e) =>
                      setEditingRow({ ...editingRow, partName: e.target.value })
                    }
                    style={softInputStyle}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    TYPE_CARTONS
                  </label>
                  <input
                    type="text"
                    value={editingRow.typeCarton}
                    onChange={(e) =>
                      setEditingRow({ ...editingRow, typeCarton: e.target.value })
                    }
                    style={softInputStyle}
<<<<<<< HEAD
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold outline-none focus:border-sky-400"
=======
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    LOT (FIFO)
                  </label>
                  <input
                    type="text"
                    value={editingRow.lotNo}
                    onChange={(e) =>
                      setEditingRow({ ...editingRow, lotNo: e.target.value })
                    }
                    style={softInputStyle}
<<<<<<< HEAD
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold outline-none focus:border-sky-400"
=======
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono outline-none focus:border-sky-400"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    LOCATION
                  </label>
                  <input
                    type="text"
                    value={editingRow.locationName}
                    onChange={(e) =>
                      setEditingRow({
                        ...editingRow,
<<<<<<< HEAD
                        locationName: e.target.value,
                      })
                    }
                    style={softInputStyle}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400"
=======
                        locationName: e.target.value.toUpperCase(),
                      })
                    }
                    style={softInputStyle}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono uppercase outline-none focus:border-sky-400"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
<<<<<<< HEAD
                    QTY BALANCE *
=======
                    QTY *
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={editingRow.qtyBalance}
                    onChange={(e) =>
                      setEditingRow({ ...editingRow, qtyBalance: e.target.value })
                    }
                    style={softInputStyle}
<<<<<<< HEAD
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-black outline-none focus:border-sky-400"
=======
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold outline-none focus:border-sky-400"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    STATUS
                  </label>
                  <input
                    type="text"
                    value={editingRow.status}
                    onChange={(e) =>
                      setEditingRow({ ...editingRow, status: e.target.value })
                    }
<<<<<<< HEAD
                    placeholder="เช่น พร้อมใช้, หมด"
                    style={softInputStyle}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold outline-none focus:border-sky-400"
=======
                    style={softInputStyle}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingRow(null)}
<<<<<<< HEAD
                  style={softPillStyle}
                  className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
=======
                  style={{
                    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                    color: secondaryTextColor,
                  }}
                  className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:opacity-85 transition cursor-pointer"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
<<<<<<< HEAD
                    boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
=======
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:opacity-95 transition cursor-pointer disabled:opacity-60"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                >
                  <Save size={14} />
                  <span>{savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

<<<<<<< HEAD
      {/* Modal ยืนยันลบสต๊อก (เฉพาะ Admin) */}
=======
      {/* Modal ยืนยันลบสต๊อก (Admin) */}
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
      {deletingRow && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
<<<<<<< HEAD
          aria-label="ยืนยันการลบรายการสต๊อก"
=======
          aria-label="ยืนยันการลบสต๊อก"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-md rounded-3xl border p-6 transition-all"
          >
            <h3 className="text-base font-extrabold text-rose-600 dark:text-rose-400">
              ยืนยันการลบรายการสต๊อก
            </h3>
            <p
              style={{ color: secondaryTextColor }}
<<<<<<< HEAD
              className="mt-2 text-xs sm:text-sm leading-relaxed"
            >
              ต้องการลบ{' '}
              <span className="font-mono font-extrabold">
                {deletingRow.partName}
              </span>{' '}
              (Lot: <span className="font-mono">{deletingRow.lotNo}</span> ·
              Location: <span className="font-mono">{deletingRow.locationName}</span> ·
              QTY: <span className="font-mono font-bold">{deletingRow.qtyBalance}</span>)
              ออกจาก <code>stock_box</code> ใช่หรือไม่?
=======
              className="mt-2 text-xs sm:text-sm"
            >
              ต้องการลบ{' '}
              <span className="font-mono font-extrabold">
                {getPartName(deletingRow)}
              </span>{' '}
              (Lot: <span className="font-mono">{getLotNo(deletingRow)}</span> ·
              Location:{' '}
              <span className="font-mono">{getLocation(deletingRow)}</span> · QTY:{' '}
              <span className="font-mono font-bold">
                {getQtyBalance(deletingRow)}
              </span>
              ) ออกจากระบบใช่หรือไม่?
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
<<<<<<< HEAD
                disabled={deletingStock}
                onClick={() => setDeletingRow(null)}
                style={softPillStyle}
                className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
=======
                disabled={deletingBusy}
                onClick={() => setDeletingRow(null)}
                style={{
                  backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                  color: secondaryTextColor,
                }}
                className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:opacity-85 transition cursor-pointer"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
              >
                ยกเลิก
              </button>
              <button
                type="button"
<<<<<<< HEAD
                disabled={deletingStock}
=======
                disabled={deletingBusy}
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                onClick={() => void handleConfirmDelete()}
                style={{
                  background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
                  color: '#ffffff',
<<<<<<< HEAD
                  boxShadow: '0 6px 14px -6px rgba(225, 29, 72, 0.5)',
                }}
                className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
              >
                {deletingStock ? 'กำลังลบ...' : 'ยืนยันลบ'}
=======
                }}
                className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:opacity-95 transition cursor-pointer disabled:opacity-60"
              >
                {deletingBusy ? 'กำลังลบ...' : 'ยืนยันลบ'}
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadStockData}
          refreshing={loading}
        />

        {/* KPI Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(14, 165, 233, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #f2f9ff, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                TOTAL BOXES
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(14,165,233,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#38bdf8' : '#0284c7' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {kpiStats.totalBoxes.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              จำนวนรายการกล่องในระบบ
            </p>
          </div>

          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(16, 185, 129, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #f2fdf8, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                TOTAL QTY BALANCE
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#34d399' : '#059669' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {kpiStats.totalQtyBalance.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              ยอดรวมจำนวนกล่องในระบบ
            </p>
          </div>

          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(244, 63, 94, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #fff5f7, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                OUT OF LIST QTY
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#fb7185' : '#e11d48' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {kpiStats.outOfListQty.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              จำนวนกล่องนอกรายการ
            </p>
          </div>

          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(99, 102, 241, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #f5f6ff, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                ACTIVE LOCATIONS
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#818cf8' : '#4f46e5' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {kpiStats.activeLocations.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              ช่องจัดเก็บที่มีสต๊อกอยู่
            </p>
          </div>

          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(245, 158, 11, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #fffcf2, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                PENDING APPROVAL
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#fbbf24' : '#d97706' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {pendingCount.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              รออนุมัติเข้าระบบ
            </p>
          </div>
        </section>

        {/* Filter & Table */}
        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 space-y-5 transition-all"
        >
          {/* แถบค้นหาและตัวกรอง */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <SoftDropdown
              id="filter-search-col"
              value={searchColumn}
              options={searchColumnOptions}
              onChange={setSearchColumn}
              ariaLabel="เลือกคอลัมน์ค้นหา"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
            />

            <SoftDropdown
              id="filter-type"
              value={typeFilter}
              options={typeDropdownOptions}
              onChange={setTypeFilter}
              ariaLabel="กรองตาม Type"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
            />

            <div className="relative">
              <Search
                size={16}
                style={{ color: mutedTextColor }}
                className="absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={softInputStyle}
                placeholder="พิมพ์คำค้นหาตามคอลัมน์ที่เลือก..."
                className="w-full rounded-2xl border pl-10 pr-3.5 py-2.5 text-xs sm:text-sm font-medium outline-none focus:border-sky-400 transition"
              />
            </div>

            <SoftDropdown
              id="filter-status"
              value={statusFilter}
              options={statusDropdownOptions}
              onChange={setStatusFilter}
              ariaLabel="กรองตามสถานะ"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
            />
          </div>

          {/* แถบสรุปจำนวนและปุ่ม Export */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div
              style={{ color: mutedTextColor }}
              className="text-xs font-medium"
            >
              เรียงตาม:{' '}
              <span
                style={{ color: primaryTextColor }}
                className="font-extrabold"
              >
                {sortKey === 'qty_balance'
                  ? 'QTY'
                  : sortKey === 'part_name'
                  ? 'CARTON PART NO.'
                  : sortKey === 'type_carton'
                  ? 'TYPE_CARTONS'
                  : sortKey === 'lot_no'
                  ? 'LOT (FIFO)'
                  : 'LOCATION'}
              </span>{' '}
              ({sortAsc ? 'น้อย → มาก' : 'มาก → น้อย'})
            </div>

            <div className="flex flex-wrap items-center gap-3 ml-auto">
              <div
                style={{ color: secondaryTextColor }}
                className="inline-flex items-center gap-2 text-xs font-bold"
              >
                <span>SHOWING:</span>
                <span
                  style={{
                    backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                    color: darkMode ? '#7dd3fc' : '#0369a1',
                  }}
                  className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-extrabold"
                >
                  {filteredRows.length}
                </span>
              </div>

              <button
                type="button"
                onClick={handleExportExcel}
                style={{
                  background:
                    'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow: '0 6px 16px -6px rgba(5, 150, 105, 0.45)',
                }}
                className="px-4 py-2 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <Download size={14} />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* ตารางสต๊อกคงเหลือ */}
          <div
            style={{
              borderColor: darkMode
                ? 'rgba(148, 163, 184, 0.16)'
                : 'rgba(203, 213, 225, 0.75)',
            }}
            className="overflow-x-auto rounded-2xl border"
          >
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead style={tableHeaderStyle}>
                <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('part_name')}
                      style={{ color: primaryTextColor }}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>CARTON PART NO.</span>
                      {renderSortIcon('part_name')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('type_carton')}
                      style={{ color: primaryTextColor }}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>TYPE_CARTONS</span>
                      {renderSortIcon('type_carton')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('lot_no')}
                      style={{ color: primaryTextColor }}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>LOT (FIFO)</span>
                      {renderSortIcon('lot_no')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('location_name')}
                      style={{ color: primaryTextColor }}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>LOCATION</span>
                      {renderSortIcon('location_name')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 text-right whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort('qty_balance')}
                      style={{ color: primaryTextColor }}
                      className="inline-flex items-center justify-end gap-1.5 ml-auto cursor-pointer"
                    >
                      <span>QTY</span>
                      {renderSortIcon('qty_balance')}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 text-right whitespace-nowrap"
                  >
                    STATUS
                  </th>
                  {isAdmin && (
                    <th
<<<<<<< HEAD
                      style={{ color: primaryTextColor }}
                      className="py-3.5 px-4 text-center whitespace-nowrap"
=======
                      style={{
                        color: primaryTextColor,
                        backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                      }}
                      className={`sticky right-0 z-20 py-3.5 px-4 text-center whitespace-nowrap ${stickyActionShadow}`}
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                    >
                      จัดการ
                    </th>
                  )}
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
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
<<<<<<< HEAD
                      colSpan={columnCount}
=======
                      colSpan={colCount}
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                      style={{ color: mutedTextColor }}
                      className="py-12 text-center text-xs sm:text-sm font-bold"
                    >
                      {loading
                        ? 'กำลังโหลดข้อมูล...'
                        : 'ไม่พบรายการสต๊อกตามเงื่อนไขที่ค้นหา'}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, idx) => {
                    const qty = getQtyBalance(r)
                    const statusText = getStatusText(r)
                    const locText = getLocation(r)
                    const hasLoc = locText && locText !== '-'
                    const isAvailable = qty > 0
                    const rowBg = darkMode ? '#1e293b' : '#ffffff'

                    return (
                      <tr
                        key={getStockBoxId(r, idx)}
                        style={{ backgroundColor: rowBg }}
                        className={`group transition-colors ${
                          !isAvailable ? 'opacity-75' : ''
                        }`}
                      >
                        <td
                          style={{ color: primaryTextColor }}
                          className={`py-3.5 px-4 font-mono font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap ${
                            darkMode
                              ? 'group-hover:bg-slate-800/70'
                              : 'group-hover:bg-sky-50/60'
                          }`}
                        >
                          {getPartName(r)}
                        </td>

                        <td
                          className={`py-3.5 px-4 whitespace-nowrap ${
                            darkMode
                              ? 'group-hover:bg-slate-800/70'
                              : 'group-hover:bg-sky-50/60'
                          }`}
                        >
                          <span
                            style={{
                              backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                              color: secondaryTextColor,
                              borderColor: darkMode
                                ? 'rgba(148, 163, 184, 0.2)'
                                : 'rgba(203, 213, 225, 0.7)',
                            }}
                            className="inline-block px-3 py-1 rounded-full border text-xs font-bold"
                          >
                            {getTypeCarton(r)}
                          </span>
                        </td>

                        <td
                          style={{ color: mutedTextColor }}
                          className={`py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap ${
                            darkMode
                              ? 'group-hover:bg-slate-800/70'
                              : 'group-hover:bg-sky-50/60'
                          }`}
                        >
                          {getLotNo(r)}
                        </td>

                        <td
                          className={`py-3.5 px-4 whitespace-nowrap ${
                            darkMode
                              ? 'group-hover:bg-slate-800/70'
                              : 'group-hover:bg-sky-50/60'
                          }`}
                        >
                          {hasLoc ? (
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
                              className="inline-block font-mono text-xs font-extrabold px-3 py-1 rounded-full border"
                            >
                              {locText}
                            </span>
                          ) : (
                            <span
                              style={{ color: mutedTextColor }}
                              className="font-mono text-xs"
                            >
                              -
                            </span>
                          )}
                        </td>

                        <td
                          style={{
                            color: isAvailable
                              ? primaryTextColor
                              : mutedTextColor,
                          }}
                          className={`py-3.5 px-4 text-right font-mono font-black text-sm tabular-nums whitespace-nowrap ${
                            darkMode
                              ? 'group-hover:bg-slate-800/70'
                              : 'group-hover:bg-sky-50/60'
                          }`}
                        >
                          {qty.toLocaleString()}
                        </td>

                        <td
                          className={`py-3.5 px-4 text-right whitespace-nowrap ${
                            darkMode
                              ? 'group-hover:bg-slate-800/70'
                              : 'group-hover:bg-sky-50/60'
                          }`}
                        >
                          <span
                            style={
                              isAvailable
                                ? {
                                    backgroundColor: darkMode
                                      ? 'rgba(16, 185, 129, 0.16)'
                                      : '#ecfdf5',
                                    color: darkMode ? '#6ee7b7' : '#047857',
                                    borderColor: darkMode
                                      ? 'rgba(52, 211, 153, 0.3)'
                                      : 'rgba(167, 243, 208, 0.9)',
                                  }
                                : {
                                    backgroundColor: darkMode
                                      ? 'rgba(100, 116, 139, 0.18)'
                                      : '#f1f5f9',
                                    color: mutedTextColor,
                                    borderColor: darkMode
                                      ? 'rgba(148, 163, 184, 0.2)'
                                      : 'rgba(203, 213, 225, 0.8)',
                                  }
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isAvailable ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {statusText}
                          </span>
                        </td>

                        {isAdmin && (
<<<<<<< HEAD
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="inline-flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(r)}
                                aria-label="แก้ไขรายการสต๊อก"
=======
                          <td
                            style={{ backgroundColor: rowBg }}
                            className={`sticky right-0 z-10 py-3.5 px-4 text-center whitespace-nowrap ${stickyActionShadow}`}
                          >
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(r)}
                                aria-label="แก้ไขสต๊อก"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                                title="แก้ไข"
                                className="inline-flex items-center justify-center rounded-xl p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 transition cursor-pointer"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
<<<<<<< HEAD
                                onClick={() => handleOpenDelete(r)}
                                aria-label="ลบรายการสต๊อก"
=======
                                onClick={() => setDeletingRow(r)}
                                aria-label="ลบสต๊อก"
>>>>>>> 7d179d619b70fc05e3ad3eaa7d5cab38ba498220
                                title="ลบ"
                                className="inline-flex items-center justify-center rounded-xl p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 transition cursor-pointer"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}