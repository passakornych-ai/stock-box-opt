'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()
const CENTER_SESSION_KEY = 'form_center_session_user'
const MAIN_SESSION_KEY = 'fifo_session_user'

type CheckCategory = 'EMC' | 'SNP'
type ActiveTab = 'DASHBOARD' | 'WORK'
type SortField = 'check_date' | 'doc_no'
type SortDir = 'desc' | 'asc'

interface PendingCheckItem {
  id: string
  category: CheckCategory
  order_number: string
  order_prefix: '3810' | '0107'
  digit_count: number
  created_at: string
}

interface CheckHeaderRow {
  id: string
  doc_no: string
  check_date: string
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED'
  total_items: number
  emc_count: number
  snp_count: number
  created_by: string
  created_at: string
}

interface CheckDetailRow {
  id: string
  header_id: string
  doc_no: string
  category: CheckCategory
  order_number: string
  order_prefix: '3810' | '0107'
  digit_count: number
  created_at: string
}

const VALID_PREFIXES = ['3810', '0107'] as const
const EXPORT_HEADER_BG_HEX = 'C9DAF8'

const THAI_MONTHS = [
  { value: '01', label: 'มกราคม (01)' },
  { value: '02', label: 'กุมภาพันธ์ (02)' },
  { value: '03', label: 'มีนาคม (03)' },
  { value: '04', label: 'เมษายน (04)' },
  { value: '05', label: 'พฤษภาคม (05)' },
  { value: '06', label: 'มิถุนายน (06)' },
  { value: '07', label: 'กรกฎาคม (07)' },
  { value: '08', label: 'สิงหาคม (08)' },
  { value: '09', label: 'กันยายน (09)' },
  { value: '10', label: 'ตุลาคม (10)' },
  { value: '11', label: 'พฤศจิกายน (11)' },
  { value: '12', label: 'ธันวาคม (12)' },
]

const formatDateCompact = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}${m}${day}`
}

const formatDateIso = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const sanitizeFileName = (value: string) =>
  value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'check-stock'

const sanitizeDigits = (value: string) => value.replace(/\D+/g, '')

const detectOrderPrefix = (value: string): '3810' | '0107' | null => {
  const trimmed = sanitizeDigits(value)
  if (trimmed.startsWith('3810')) return '3810'
  if (trimmed.startsWith('0107')) return '0107'
  return null
}

function resolveDisplayName(u: SessionUser | null): string {
  if (!u) return 'User'
  const record = u as unknown as Record<string, unknown>
  for (const k of ['full_name', 'display_name', 'username', 'email']) {
    const val = record[k]
    if (typeof val === 'string' && val.trim().length > 0) return val.trim()
  }
  return 'User'
}

function resolveDisplayRole(u: SessionUser | null): string {
  if (!u) return 'USER'
  const roleVal = (u as unknown as Record<string, unknown>).role
  return typeof roleVal === 'string' && roleVal.trim().length > 0
    ? roleVal.trim().toUpperCase()
    : 'USER'
}

export default function CheckStockPage() {
  const router = useRouter()
  const orderInputRef = useRef<HTMLInputElement>(null)

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>('DASHBOARD')

  const [docNo, setDocNo] = useState('')
  const [checkDate, setCheckDate] = useState('')

  // Step 1 & Step 2
  const [category, setCategory] = useState<CheckCategory | ''>('')
  const [orderNumber, setOrderNumber] = useState('')
  const [orderError, setOrderError] = useState<string | null>(null)

  // รายการรอส่ง
  const [pendingItems, setPendingItems] = useState<PendingCheckItem[]>([])
  const [submitting, setSubmitting] = useState(false)

  // แก้ไขรายการรอส่ง
  const [editingPending, setEditingPending] = useState<PendingCheckItem | null>(null)
  const [editPendingCategory, setEditPendingCategory] = useState<CheckCategory>('EMC')
  const [editPendingOrder, setEditPendingOrder] = useState('')
  const [editPendingError, setEditPendingError] = useState<string | null>(null)

  // Dashboard state + Filter + Sort
  const [headers, setHeaders] = useState<CheckHeaderRow[]>([])
  const [loadingDash, setLoadingDash] = useState(false)
  const [exportingKey, setExportingKey] = useState<string | null>(null)

  const [filterYear, setFilterYear] = useState('')
  const [filterMonth, setFilterMonth] = useState('')
  const [filterDay, setFilterDay] = useState('')
  const [sortField, setSortField] = useState<SortField>('check_date')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  // Modal ดูรายละเอียดเอกสาร
  const [viewingHeader, setViewingHeader] = useState<CheckHeaderRow | null>(null)
  const [viewingItems, setViewingItems] = useState<CheckDetailRow[]>([])
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Modal แก้ไขเลขที่เอกสาร
  const [editingHeader, setEditingHeader] = useState<CheckHeaderRow | null>(null)
  const [editHeaderDocNo, setEditHeaderDocNo] = useState('')
  const [editHeaderError, setEditHeaderError] = useState<string | null>(null)
  const [savingHeader, setSavingHeader] = useState(false)

  // Modal ยืนยันลบเอกสาร
  const [targetDeleteHeader, setTargetDeleteHeader] = useState<CheckHeaderRow | null>(null)
  const [deletingHeader, setDeletingHeader] = useState(false)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true)
    try {
      const { data, error } = await supabase
        .from('stock_check_headers')
        .select('*')
        .order('check_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200)

      if (!error && data) {
        setHeaders(data as CheckHeaderRow[])
      }
    } finally {
      setLoadingDash(false)
    }
  }, [])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsub = subscribeDarkMode(setDarkMode)

    const now = new Date()
    setDocNo(`ST-EMC-SNP-${formatDateCompact(now)}`)
    setCheckDate(formatDateIso(now))

    const raw =
      localStorage.getItem(CENTER_SESSION_KEY) ||
      localStorage.getItem(MAIN_SESSION_KEY)
    if (!raw) {
      router.replace('/login')
      return unsub
    }
    try {
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      router.replace('/login')
      return unsub
    }

    void loadDashboard()
    return unsub
  }, [router, loadDashboard])

  const handleLogout = () => {
    localStorage.removeItem(CENTER_SESSION_KEY)
    localStorage.removeItem(MAIN_SESSION_KEY)
    router.replace('/login')
  }

  // ตัวเลือกปีจากข้อมูลจริง
  const yearOptions = useMemo(() => {
    const years = new Set<string>()
    headers.forEach((h) => {
      const y = String(h.check_date || '').slice(0, 4)
      if (/^\d{4}$/.test(y)) years.add(y)
    })
    return Array.from(years).sort((a, b) => b.localeCompare(a))
  }, [headers])

  const dayOptions = useMemo(
    () => Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')),
    []
  )

  const filteredAndSortedHeaders = useMemo(() => {
    const filtered = headers.filter((h) => {
      const parts = String(h.check_date || '').split('-')
      const y = parts[0] || ''
      const m = parts[1] || ''
      const d = parts[2] || ''

      if (filterYear && y !== filterYear) return false
      if (filterMonth && m !== filterMonth) return false
      if (filterDay && d !== filterDay) return false
      return true
    })

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === 'check_date') {
        const ta = new Date(a.check_date || a.created_at || 0).getTime()
        const tb = new Date(b.check_date || b.created_at || 0).getTime()
        cmp = (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0)
        if (cmp === 0) cmp = a.doc_no.localeCompare(b.doc_no)
      } else {
        cmp = a.doc_no.localeCompare(b.doc_no)
      }
      return sortDir === 'desc' ? -cmp : cmp
    })
  }, [headers, filterYear, filterMonth, filterDay, sortField, sortDir])

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
  }

  const clearDateFilters = () => {
    setFilterYear('')
    setFilterMonth('')
    setFilterDay('')
  }

  const digitCount = sanitizeDigits(orderNumber).length
  const matchedPrefix = detectOrderPrefix(orderNumber)

  const emcPendingCount = useMemo(
    () => pendingItems.filter((i) => i.category === 'EMC').length,
    [pendingItems]
  )
  const snpPendingCount = useMemo(
    () => pendingItems.filter((i) => i.category === 'SNP').length,
    [pendingItems]
  )

  const dashSummary = useMemo(() => {
    return filteredAndSortedHeaders.reduce(
      (acc, h) => {
        acc.docs += 1
        acc.total += Number(h.total_items || 0)
        acc.emc += Number(h.emc_count || 0)
        acc.snp += Number(h.snp_count || 0)
        return acc
      },
      { docs: 0, total: 0, emc: 0, snp: 0 }
    )
  }, [filteredAndSortedHeaders])

  // ===== Export .xlsx แยก 2 Sheet (EMC / SNP) มีหัวคอลัมน์แค่ Order_Number =====
  const writeTwoSheetExcel = async (
    emcOrders: string[],
    snpOrders: string[],
    fileBaseName: string,
    actionKey: string,
    successLabel: string
  ) => {
    if (emcOrders.length === 0 && snpOrders.length === 0) {
      setToast({ msg: 'ไม่มีรายการ Order_Number สำหรับ Export', type: 'error' })
      return
    }

    setExportingKey(actionKey)
    const safeFileName = `${sanitizeFileName(fileBaseName)}.xlsx`

    try {
      const ExcelJSModule = await import('exceljs')
      const ExcelJS = ExcelJSModule.default || ExcelJSModule
      const workbook = new ExcelJS.Workbook()

      const sheets: Array<{ name: string; orders: string[] }> = [
        { name: 'EMC', orders: emcOrders },
        { name: 'SNP', orders: snpOrders },
      ]

      sheets.forEach(({ name, orders }) => {
        const ws = workbook.addWorksheet(name)
        const headerRow = ws.addRow(['Order_Number'])
        headerRow.height = 24
        headerRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: 'FF0F172A' }, size: 11 }
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: `FF${EXPORT_HEADER_BG_HEX}` },
          }
          cell.alignment = { vertical: 'middle', horizontal: 'center' }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF94A3B8' } },
            left: { style: 'thin', color: { argb: 'FF94A3B8' } },
            bottom: { style: 'thin', color: { argb: 'FF64748B' } },
            right: { style: 'thin', color: { argb: 'FF94A3B8' } },
          }
        })

        orders.forEach((orderNo) => {
          const row = ws.addRow([orderNo])
          row.eachCell((cell) => {
            cell.alignment = { vertical: 'middle', horizontal: 'left' }
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            }
          })
        })

        const maxLen = orders.reduce(
          (m, v) => Math.max(m, String(v).length),
          'Order_Number'.length
        )
        ws.getColumn(1).width = Math.min(Math.max(maxLen + 6, 18), 40)
      })

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = safeFileName
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      const wb = XLSX.utils.book_new()
      const emcSheet = XLSX.utils.aoa_to_sheet([
        ['Order_Number'],
        ...emcOrders.map((o) => [o]),
      ])
      const snpSheet = XLSX.utils.aoa_to_sheet([
        ['Order_Number'],
        ...snpOrders.map((o) => [o]),
      ])
      XLSX.utils.book_append_sheet(wb, emcSheet, 'EMC')
      XLSX.utils.book_append_sheet(wb, snpSheet, 'SNP')
      XLSX.writeFile(wb, safeFileName)
    } finally {
      setExportingKey(null)
    }

    setToast({
      msg: `Export ${successLabel} สำเร็จ (EMC ${emcOrders.length} / SNP ${snpOrders.length})`,
      type: 'success',
    })
  }

  // Export จากปุ่มข้างนอก (รวมทุกเอกสารที่ผ่านตัวกรอง)
  const handleExportAllFiltered = async () => {
    const headerIds = filteredAndSortedHeaders.map((h) => h.id)
    if (headerIds.length === 0) {
      setToast({ msg: 'ไม่มีเอกสารสำหรับ Export', type: 'error' })
      return
    }

    setExportingKey('ALL')
    try {
      const { data, error } = await supabase
        .from('stock_check_items')
        .select('category, order_number')
        .in('header_id', headerIds)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)

      const rows = (data || []) as Array<{
        category: CheckCategory
        order_number: string
      }>
      const emcOrders = rows
        .filter((r) => r.category === 'EMC')
        .map((r) => r.order_number)
      const snpOrders = rows
        .filter((r) => r.category === 'SNP')
        .map((r) => r.order_number)

      const suffix = [filterYear || 'ALL', filterMonth || 'ALL', filterDay || 'ALL'].join('-')
      await writeTwoSheetExcel(
        emcOrders,
        snpOrders,
        `check-stock-${suffix}`,
        'ALL',
        'ไฟล์ Excel (2 Sheet: EMC / SNP)'
      )
    } catch (err: unknown) {
      setExportingKey(null)
      const message = err instanceof Error ? err.message : 'Export ไม่สำเร็จ'
      setToast({ msg: `เกิดข้อผิดพลาด: ${message}`, type: 'error' })
    }
  }

  // Export จากปุ่มข้างใน Modal ดูรายละเอียดเอกสาร
  const handleExportViewingHeader = async () => {
    if (!viewingHeader) return
    const emcOrders = viewingItems
      .filter((r) => r.category === 'EMC')
      .map((r) => r.order_number)
    const snpOrders = viewingItems
      .filter((r) => r.category === 'SNP')
      .map((r) => r.order_number)

    await writeTwoSheetExcel(
      emcOrders,
      snpOrders,
      viewingHeader.doc_no,
      `DOC:${viewingHeader.id}`,
      `เอกสาร ${viewingHeader.doc_no}`
    )
  }

  const handleSelectCategory = (nextCat: CheckCategory) => {
    setCategory(nextCat)
    setOrderError(null)
    requestAnimationFrame(() => orderInputRef.current?.focus())
  }

  const handleCommitStep2 = useCallback(() => {
    if (!category) {
      setToast({ msg: 'กรุณาเลือก Step 1: EMC หรือ SNP ก่อน', type: 'error' })
      return
    }

    const cleanOrder = sanitizeDigits(orderNumber)
    if (!cleanOrder) {
      setOrderError('กรุณากรอกหรือยิงบาร์โค้ด Order_Number เป็นตัวเลข')
      return
    }

    const prefix = detectOrderPrefix(cleanOrder)
    if (!prefix) {
      setOrderError('Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น')
      return
    }

    const isDuplicate = pendingItems.some(
      (item) => sanitizeDigits(item.order_number) === cleanOrder
    )
    if (isDuplicate) {
      setOrderError(`Order_Number "${cleanOrder}" มีอยู่ในรายการรอส่งแล้ว`)
      return
    }

    const newItem: PendingCheckItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      order_number: cleanOrder,
      order_prefix: prefix,
      digit_count: cleanOrder.length,
      created_at: new Date().toISOString(),
    }

    setPendingItems((prev) => [newItem, ...prev])
    setOrderNumber('')
    setOrderError(null)
    requestAnimationFrame(() => orderInputRef.current?.focus())
  }, [category, orderNumber, pendingItems])

  const handleOpenEditPending = (item: PendingCheckItem) => {
    setEditingPending(item)
    setEditPendingCategory(item.category)
    setEditPendingOrder(sanitizeDigits(item.order_number))
    setEditPendingError(null)
  }

  const handleSaveEditPending = () => {
    if (!editingPending) return
    const cleanOrder = sanitizeDigits(editPendingOrder)
    if (!cleanOrder) {
      setEditPendingError('กรุณากรอก Order_Number เป็นตัวเลข')
      return
    }
    const prefix = detectOrderPrefix(cleanOrder)
    if (!prefix) {
      setEditPendingError('Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น')
      return
    }
    const isDuplicate = pendingItems.some(
      (i) => i.id !== editingPending.id && sanitizeDigits(i.order_number) === cleanOrder
    )
    if (isDuplicate) {
      setEditPendingError(`Order_Number "${cleanOrder}" ซ้ำกับรายการอื่น`)
      return
    }

    setPendingItems((prev) =>
      prev.map((i) =>
        i.id === editingPending.id
          ? {
              ...i,
              category: editPendingCategory,
              order_number: cleanOrder,
              order_prefix: prefix,
              digit_count: cleanOrder.length,
            }
          : i
      )
    )
    setEditingPending(null)
    setToast({ msg: `อัปเดตรายการ ${cleanOrder} แล้ว`, type: 'success' })
  }

  const handleRemovePending = (id: string) => {
    setPendingItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleSubmitAll = async () => {
    if (!user || pendingItems.length === 0) return
    setSubmitting(true)

    try {
      const now = new Date()
      const activeDocNo = docNo || `ST-EMC-SNP-${formatDateCompact(now)}`
      const activeCheckDate = checkDate || formatDateIso(now)

      const emcCount = pendingItems.filter((i) => i.category === 'EMC').length
      const snpCount = pendingItems.filter((i) => i.category === 'SNP').length

      const { data: headerData, error: headerErr } = await supabase
        .from('stock_check_headers')
        .upsert(
          {
            doc_no: activeDocNo,
            check_date: activeCheckDate,
            status: 'SUBMITTED',
            total_items: pendingItems.length,
            emc_count: emcCount,
            snp_count: snpCount,
            created_by: resolveDisplayName(user),
            submitted_at: now.toISOString(),
          },
          { onConflict: 'doc_no' }
        )
        .select('id')
        .single()

      if (headerErr || !headerData) {
        throw new Error(headerErr?.message || 'ไม่สามารถสร้างหัวเอกสารได้')
      }

      const payloadItems = pendingItems.map((item) => ({
        header_id: headerData.id,
        doc_no: activeDocNo,
        category: item.category,
        order_number: item.order_number,
        order_prefix: item.order_prefix,
        digit_count: item.digit_count,
        scan_status: 'SUBMITTED',
        created_by: resolveDisplayName(user),
      }))

      const { error: itemsErr } = await supabase
        .from('stock_check_items')
        .upsert(payloadItems, { onConflict: 'doc_no,order_number' })

      if (itemsErr) throw new Error(itemsErr.message)

      setDocNo(activeDocNo)
      setCheckDate(activeCheckDate)
      setToast({
        msg: `บันทึกรายการทั้งหมด (${pendingItems.length} รายการ) ใน ${activeDocNo} เรียบร้อยแล้ว`,
        type: 'success',
      })
      setPendingItems([])
      await loadDashboard()
      requestAnimationFrame(() => orderInputRef.current?.focus())
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ'
      setToast({ msg: `เกิดข้อผิดพลาด: ${message}`, type: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleViewHeaderDetail = async (h: CheckHeaderRow) => {
    setViewingHeader(h)
    setViewingItems([])
    setLoadingDetail(true)
    try {
      const { data, error } = await supabase
        .from('stock_check_items')
        .select('*')
        .eq('header_id', h.id)
        .order('created_at', { ascending: false })

      if (!error && data) {
        setViewingItems(data as CheckDetailRow[])
      }
    } finally {
      setLoadingDetail(false)
    }
  }

  // ===== แก้ไขเลขที่เอกสาร (อัปเดตทั้ง Header และ Items) =====
  const handleOpenEditHeader = (h: CheckHeaderRow) => {
    setEditingHeader(h)
    setEditHeaderDocNo(h.doc_no)
    setEditHeaderError(null)
  }

  const handleSaveEditHeader = async () => {
    if (!editingHeader) return
    const nextDocNo = editHeaderDocNo.trim().toUpperCase()
    if (!nextDocNo) {
      setEditHeaderError('กรุณากรอกเลขที่เอกสาร')
      return
    }
    if (nextDocNo === editingHeader.doc_no) {
      setEditingHeader(null)
      return
    }

    setSavingHeader(true)
    try {
      const { error: headerErr } = await supabase
        .from('stock_check_headers')
        .update({ doc_no: nextDocNo, updated_at: new Date().toISOString() })
        .eq('id', editingHeader.id)

      if (headerErr) throw new Error(headerErr.message)

      const { error: itemsErr } = await supabase
        .from('stock_check_items')
        .update({ doc_no: nextDocNo })
        .eq('header_id', editingHeader.id)

      if (itemsErr) throw new Error(itemsErr.message)

      if (viewingHeader?.id === editingHeader.id) {
        setViewingHeader({ ...viewingHeader, doc_no: nextDocNo })
      }

      setToast({
        msg: `เปลี่ยนเลขที่เอกสารเป็น "${nextDocNo}" เรียบร้อยแล้ว`,
        type: 'success',
      })
      setEditingHeader(null)
      await loadDashboard()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'แก้ไขไม่สำเร็จ'
      setEditHeaderError(message)
    } finally {
      setSavingHeader(false)
    }
  }

  const handleConfirmDeleteHeader = async () => {
    if (!targetDeleteHeader) return
    setDeletingHeader(true)
    try {
      const { error } = await supabase
        .from('stock_check_headers')
        .delete()
        .eq('id', targetDeleteHeader.id)

      if (error) throw new Error(error.message)
      setToast({ msg: `ลบเอกสาร ${targetDeleteHeader.doc_no} แล้ว`, type: 'success' })
      if (viewingHeader?.id === targetDeleteHeader.id) {
        setViewingHeader(null)
      }
      await loadDashboard()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'ลบไม่สำเร็จ'
      setToast({ msg: `เกิดข้อผิดพลาด: ${message}`, type: 'error' })
    } finally {
      setDeletingHeader(false)
      setTargetDeleteHeader(null)
    }
  }

  // ===== ธีมกลางชุดเดียวกับ /center และเพื่อน =====
  const primaryTextColor = darkMode ? '#f1f5f9' : '#0f172a'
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

  const softSubCardStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? 'none'
      : '0 2px 10px -6px rgba(15, 23, 42, 0.08)',
  }

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? 'none'
      : '0 2px 8px -4px rgba(15, 23, 42, 0.06)',
  }

  const softInputStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: orderError
      ? '#f43f5e'
      : darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: darkMode
      ? 'none'
      : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

  const tableBorderStyle: React.CSSProperties = {
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(203, 213, 225, 0.75)',
  }

  const dividerStyle: React.CSSProperties = {
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.12)'
      : 'rgba(226, 232, 240, 0.85)',
  }

  const displayName = resolveDisplayName(user)
  const displayRole = resolveDisplayRole(user)
  const hasDateFilter = Boolean(filterYear || filterMonth || filterDay)

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown size={12} style={{ color: mutedTextColor }} />
    }
    return sortDir === 'desc' ? (
      <ArrowDown size={13} className="text-sky-500" />
    ) : (
      <ArrowUp size={13} className="text-sky-500" />
    )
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Navbar สไตล์เดียวกับเพื่อน (CHECK STOCK OS) */}
        <header style={softCardStyle} className="rounded-3xl border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  color: '#ffffff',
                }}
                className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-base shadow-sm"
              >
                CS
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{ color: primaryTextColor }}
                    className="text-lg sm:text-xl font-black tracking-tight"
                  >
                    CHECK STOCK OS
                  </span>
                  <span
                    style={{
                      backgroundColor: darkMode ? '#064e3b' : '#d1fae5',
                      color: darkMode ? '#6ee7b7' : '#047857',
                    }}
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                  >
                    • LIVE CHECK
                  </span>
                </div>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  ระบบตรวจนับสต๊อก EMC · SNP
                </p>
              </div>
            </div>

            {user && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  style={softPillStyle}
                  className="px-3.5 py-1.5 rounded-full border font-extrabold inline-flex items-center gap-1.5"
                >
                  <span>{displayName}</span>
                  <span style={{ color: mutedTextColor }}>•</span>
                  <span>{displayRole}</span>
                </span>

                <button
                  type="button"
                  onClick={() => router.push('/center')}
                  style={softPillStyle}
                  className="px-3.5 py-1.5 rounded-full border font-bold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <Home size={13} />
                  <span>หน้าหลัก</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  style={{
                    backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                    color: darkMode ? '#fda4af' : '#be123c',
                    borderColor: darkMode
                      ? 'rgba(244, 63, 94, 0.28)'
                      : 'rgba(254, 205, 211, 0.9)',
                  }}
                  className="px-3.5 py-1.5 rounded-full border font-bold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                >
                  <LogOut size={13} />
                  <span>ออกจากระบบ</span>
                </button>
              </div>
            )}
          </div>

          <div
            style={dividerStyle}
            className="pt-3.5 border-t flex flex-wrap items-center justify-between gap-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSavedDarkMode(!darkMode)}
                style={softPillStyle}
                className="px-3.5 py-2 rounded-full border font-bold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
              >
                {darkMode ? (
                  <>
                    <Sun size={14} className="text-amber-400" />
                    <span>โหมดสว่าง</span>
                  </>
                ) : (
                  <>
                    <Moon size={14} className="text-slate-600" />
                    <span>โหมดมืด</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('DASHBOARD')}
                style={
                  activeTab === 'DASHBOARD'
                    ? {
                        background:
                          'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#ffffff',
                        boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                      }
                    : softPillStyle
                }
                className="px-4 py-2 rounded-full border font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <LayoutDashboard size={14} />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('WORK')
                  requestAnimationFrame(() => orderInputRef.current?.focus())
                }}
                style={
                  activeTab === 'WORK'
                    ? {
                        background:
                          'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        color: '#ffffff',
                        boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                      }
                    : softPillStyle
                }
                className="px-4 py-2 rounded-full border font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <ClipboardCheck size={14} />
                <span>ทำรายการ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadDashboard()}
              style={{
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                color: '#ffffff',
                boxShadow: '0 6px 16px -6px rgba(2, 132, 199, 0.45)',
              }}
              className="px-4 py-2 rounded-full font-bold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
            >
              <RefreshCw size={14} className={loadingDash ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          </div>
        </header>

        {activeTab === 'DASHBOARD' ? (
          <section className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  เอกสารทั้งหมด
                </p>
                <p style={{ color: primaryTextColor }} className="text-2xl font-black mt-1">
                  {dashSummary.docs}
                </p>
              </div>
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  ยอดตรวจนับรวม
                </p>
                <p
                  style={{ color: darkMode ? '#34d399' : '#059669' }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.total}
                </p>
              </div>
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  EMC
                </p>
                <p
                  style={{ color: darkMode ? '#7dd3fc' : '#0284c7' }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.emc}
                </p>
              </div>
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  SNP
                </p>
                <p
                  style={{ color: darkMode ? '#fcd34d' : '#d97706' }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.snp}
                </p>
              </div>
            </div>

            {/* ตาราง Dashboard + ตัวกรอง วัน/เดือน/ปี + ปุ่ม Export .xlsx */}
            <div style={softCardStyle} className="rounded-3xl border p-5 space-y-4 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={filterDay}
                    onChange={(e) => setFilterDay(e.target.value)}
                    style={softInputStyle}
                    className="rounded-2xl border px-3 py-2 font-bold outline-none cursor-pointer"
                  >
                    <option value="">ทุกวัน</option>
                    {dayOptions.map((d) => (
                      <option key={d} value={d}>
                        วันที่ {d}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    style={softInputStyle}
                    className="rounded-2xl border px-3 py-2 font-bold outline-none cursor-pointer"
                  >
                    <option value="">ทุกเดือน</option>
                    {THAI_MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    style={softInputStyle}
                    className="rounded-2xl border px-3 py-2 font-bold outline-none cursor-pointer"
                  >
                    <option value="">ทุกปี</option>
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        ปี {y}
                      </option>
                    ))}
                  </select>

                  {hasDateFilter && (
                    <button
                      type="button"
                      onClick={clearDateFilters}
                      style={softPillStyle}
                      className="px-3 py-2 rounded-2xl border font-bold cursor-pointer hover:-translate-y-0.5 transition"
                    >
                      ล้างตัวกรอง
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={exportingKey !== null || filteredAndSortedHeaders.length === 0}
                  onClick={() => void handleExportAllFiltered()}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 16px -6px rgba(5, 150, 105, 0.45)',
                  }}
                  className="px-4 py-2 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-50"
                >
                  <Download size={14} />
                  <span>
                    {exportingKey === 'ALL' ? 'กำลัง Export...' : 'Export'}
                  </span>
                </button>
              </div>

              <div style={tableBorderStyle} className="overflow-x-auto rounded-2xl border">
                <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                  <thead style={tableHeaderStyle}>
                    <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleSort('doc_no')}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-xl font-extrabold uppercase tracking-wider transition cursor-pointer ${
                            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-200/80'
                          }`}
                        >
                          <span>เลขที่เอกสาร</span>
                          {renderSortIcon('doc_no')}
                        </button>
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleSort('check_date')}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-xl font-extrabold uppercase tracking-wider transition cursor-pointer ${
                            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-200/80'
                          }`}
                        >
                          <span>วันที่</span>
                          {renderSortIcon('check_date')}
                        </button>
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4 text-right">
                        EMC
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4 text-right">
                        SNP
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4 text-right">
                        รวม
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4 text-center">
                        ดูรายละเอียด
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4 text-center">
                        จัดการ
                      </th>
                    </tr>
                  </thead>
                  <tbody style={dividerStyle} className="divide-y">
                    {filteredAndSortedHeaders.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          style={{ color: mutedTextColor }}
                          className="py-10 text-center font-bold"
                        >
                          {loadingDash ? 'กำลังโหลด...' : 'ไม่พบประวัติ Check Stock'}
                        </td>
                      </tr>
                    ) : (
                      filteredAndSortedHeaders.map((h) => (
                        <tr
                          key={h.id}
                          className={
                            darkMode
                              ? 'hover:bg-slate-800/70 transition-colors'
                              : 'hover:bg-sky-50/50 transition-colors'
                          }
                        >
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-3 px-4 font-mono font-extrabold"
                          >
                            {h.doc_no}
                          </td>
                          <td
                            style={{ color: mutedTextColor }}
                            className="py-3 px-4 font-mono text-xs font-semibold"
                          >
                            {h.check_date}
                          </td>
                          <td
                            style={{ color: darkMode ? '#7dd3fc' : '#0284c7' }}
                            className="py-3 px-4 text-right font-mono font-bold"
                          >
                            {h.emc_count}
                          </td>
                          <td
                            style={{ color: darkMode ? '#fcd34d' : '#d97706' }}
                            className="py-3 px-4 text-right font-mono font-bold"
                          >
                            {h.snp_count}
                          </td>
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-3 px-4 text-right font-mono font-black"
                          >
                            {h.total_items}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => void handleViewHeaderDetail(h)}
                              style={softPillStyle}
                              className="px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                            >
                              <Eye size={13} />
                              <span>ดูรายละเอียด</span>
                            </button>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditHeader(h)}
                                style={{
                                  backgroundColor: darkMode
                                    ? 'rgba(14, 165, 233, 0.16)'
                                    : '#e0f2fe',
                                  color: darkMode ? '#7dd3fc' : '#0369a1',
                                  borderColor: darkMode
                                    ? 'rgba(56, 189, 248, 0.3)'
                                    : 'rgba(186, 230, 253, 0.9)',
                                }}
                                className="px-2.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                              >
                                <Edit3 size={12} />
                                <span>แก้ไข</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setTargetDeleteHeader(h)}
                                style={{
                                  backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                                  color: darkMode ? '#fda4af' : '#be123c',
                                  borderColor: darkMode
                                    ? 'rgba(244, 63, 94, 0.28)'
                                    : 'rgba(254, 205, 211, 0.9)',
                                }}
                                className="px-2.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                              >
                                <Trash2 size={12} />
                                <span>ลบ</span>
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
          </section>
        ) : (
          <section className="space-y-5">
            {/* การ์ดฟอร์ม Step-by-Step */}
            <div style={softCardStyle} className="rounded-3xl border p-5 sm:p-6 space-y-5">
              <div
                style={dividerStyle}
                className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b"
              >
                <div>
                  <h2 style={{ color: primaryTextColor }} className="text-lg font-extrabold">
                    ตรวจนับสต๊อก (Check Stock · EMC / SNP)
                  </h2>
                  <p
                    style={{ color: mutedTextColor }}
                    className="text-xs mt-1 flex flex-wrap items-center gap-2"
                  >
                    <span>เลขที่เอกสารอัตโนมัติ:</span>
                    <span
                      style={{
                        backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : '#eef2ff',
                        color: darkMode ? '#a5b4fc' : '#4338ca',
                        borderColor: darkMode
                          ? 'rgba(129, 140, 248, 0.35)'
                          : 'rgba(165, 180, 252, 0.9)',
                      }}
                      className="inline-flex items-center rounded-full border px-3 py-0.5 font-mono font-extrabold"
                    >
                      {docNo || '...'}
                    </span>
                  </p>
                </div>
                <span
                  style={{
                    backgroundColor: darkMode ? '#451a03' : '#fef3c7',
                    color: darkMode ? '#fcd34d' : '#b45309',
                  }}
                  className="px-3 py-1 rounded-full text-[11px] font-extrabold"
                >
                  CHECK STOCK
                </span>
              </div>

              {/* Step 1 */}
              <div style={softSubCardStyle} className="rounded-2xl border p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label style={{ color: primaryTextColor }} className="text-xs sm:text-sm font-extrabold">
                    1. เลือกหมวดตรวจนับ <span className="text-rose-500">*</span>
                  </label>
                  <span style={{ color: mutedTextColor }} className="text-[11px] font-semibold">
                    {category ? `เลือกแล้ว: ${category}` : 'กรุณาเลือก EMC หรือ SNP'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(['EMC', 'SNP'] as const).map((opt) => {
                    const active = category === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectCategory(opt)}
                        style={
                          active
                            ? {
                                background:
                                  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                color: '#ffffff',
                                borderColor: 'transparent',
                                boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                              }
                            : softPillStyle
                        }
                        className="py-3 rounded-2xl border text-sm font-black tracking-wide hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-center gap-2"
                      >
                        {active && <CheckCircle2 size={16} />}
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Step 2 */}
              <div style={softSubCardStyle} className="rounded-2xl border p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="order-number-input"
                    style={{ color: primaryTextColor }}
                    className="text-xs sm:text-sm font-extrabold"
                  >
                    2. Order_Number <span className="text-rose-500">*</span>
                  </label>
                  <span style={{ color: mutedTextColor }} className="font-mono text-xs font-extrabold">
                    {VALID_PREFIXES.join('/')} · {digitCount} หลัก
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={orderInputRef}
                    id="order-number-input"
                    type="number"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    min={0}
                    step={1}
                    disabled={!category}
                    value={orderNumber}
                    onChange={(e) => {
                      setOrderNumber(sanitizeDigits(e.target.value))
                      if (orderError) setOrderError(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleCommitStep2()
                      }
                    }}
                    placeholder={
                      category
                        ? `ยิงบาร์โค้ดหรือกรอก Order_Number (${category}) แล้วกด Enter...`
                        : 'เลือก Step 1 (EMC / SNP) ก่อน...'
                    }
                    autoComplete="off"
                    style={softInputStyle}
                    className="flex-1 rounded-2xl border px-4 py-3 font-mono text-sm font-bold outline-none focus:border-sky-400 transition disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    disabled={!category || !orderNumber.trim()}
                    onClick={handleCommitStep2}
                    style={{
                      background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 16px -6px rgba(2, 132, 199, 0.45)',
                    }}
                    className="px-5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-45"
                  >
                    เพิ่มเข้ารอส่ง (Enter)
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  {orderError ? (
                    <span style={{ color: darkMode ? '#fda4af' : '#e11d48' }} className="font-bold">
                      {orderError}
                    </span>
                  ) : (
                    <span style={{ color: mutedTextColor }}>
                      {matchedPrefix
                        ? `ตรวจพบ Prefix: ${matchedPrefix}`
                        : 'รองรับ Prefix 3810 หรือ 0107'}
                    </span>
                  )}
                </div>
              </div>

              {/* ปุ่มบันทึกรายการทั้งหมด */}
              <button
                type="button"
                disabled={pendingItems.length === 0 || submitting}
                onClick={() => void handleSubmitAll()}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow: '0 8px 20px -8px rgba(5, 150, 105, 0.5)',
                }}
                className="w-full py-3.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-45"
              >
                <Save size={17} />
                <span>
                  {submitting
                    ? 'กำลังบันทึก...'
                    : `บันทึกรายการทั้งหมด (${pendingItems.length} รายการ · EMC ${emcPendingCount} / SNP ${snpPendingCount})`}
                </span>
              </button>
            </div>

            {/* รายการรอส่ง */}
            <div style={softCardStyle} className="rounded-3xl border p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h3 style={{ color: primaryTextColor }} className="text-base font-extrabold">
                    รายการรอส่ง
                  </h3>
                  <span
                    style={{
                      backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                      color: darkMode ? '#7dd3fc' : '#0369a1',
                    }}
                    className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                  >
                    {pendingItems.length} รายการ
                  </span>
                </div>
                {pendingItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPendingItems([])}
                    style={{ color: darkMode ? '#fda4af' : '#e11d48' }}
                    className="text-xs font-extrabold hover:underline cursor-pointer"
                  >
                    ล้างรายการรอส่ง
                  </button>
                )}
              </div>

              <div style={tableBorderStyle} className="overflow-x-auto rounded-2xl border">
                <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                  <thead style={tableHeaderStyle}>
                    <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        #
                      </th>

                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleSort('check_date')}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-xl font-extrabold uppercase tracking-wider transition cursor-pointer ${
                            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-200/80'
                          }`}
                        >
                          <span>หมวด</span>
                          {renderSortIcon('check_date')}
                        </button>
                      </th>
                      
                      {/* <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        หมวด
                      </th> */}
                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        Order_Number
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3 px-4 text-center">
                        จัดการ
                      </th>
                    </tr>
                  </thead>
                  <tbody style={dividerStyle} className="divide-y">
                    {pendingItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          style={{ color: mutedTextColor }}
                          className="py-9 text-center font-bold"
                        >
                          ยังไม่มีรายการรอส่ง — เลือก Step 1 (EMC/SNP) แล้วกรอกหรือยิงบาร์โค้ด Order_Number
                        </td>
                      </tr>
                    ) : (
                      pendingItems.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={
                            darkMode
                              ? 'hover:bg-slate-800/70 transition-colors'
                              : 'hover:bg-sky-50/50 transition-colors'
                          }
                        >
                          <td style={{ color: mutedTextColor }} className="py-2.5 px-4 font-bold">
                            {pendingItems.length - idx}
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              style={
                                item.category === 'EMC'
                                  ? {
                                      backgroundColor: darkMode
                                        ? 'rgba(14, 165, 233, 0.18)'
                                        : '#e0f2fe',
                                      color: darkMode ? '#7dd3fc' : '#0369a1',
                                    }
                                  : {
                                      backgroundColor: darkMode
                                        ? 'rgba(245, 158, 11, 0.18)'
                                        : '#fef3c7',
                                      color: darkMode ? '#fcd34d' : '#b45309',
                                    }
                              }
                              className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                            >
                              {item.category}
                            </span>
                          </td>
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-2.5 px-4 font-mono font-extrabold"
                          >
                            {item.order_number}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEditPending(item)}
                                style={{
                                  backgroundColor: darkMode
                                    ? 'rgba(14, 165, 233, 0.16)'
                                    : '#e0f2fe',
                                  color: darkMode ? '#7dd3fc' : '#0369a1',
                                  borderColor: darkMode
                                    ? 'rgba(56, 189, 248, 0.3)'
                                    : 'rgba(186, 230, 253, 0.9)',
                                }}
                                className="px-2.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                              >
                                <Edit3 size={12} />
                                <span>แก้ไข</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemovePending(item.id)}
                                style={{
                                  backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                                  color: darkMode ? '#fda4af' : '#be123c',
                                  borderColor: darkMode
                                    ? 'rgba(244, 63, 94, 0.28)'
                                    : 'rgba(254, 205, 211, 0.9)',
                                }}
                                className="px-2.5 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                              >
                                <Trash2 size={12} />
                                <span>ลบ</span>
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
          </section>
        )}
      </div>

      {/* Modal แก้ไขรายการรอส่ง */}
      {editingPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4">
          <div style={softCardStyle} className="w-full max-w-md rounded-3xl border p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">แก้ไขรายการรอส่ง</h3>
              <button
                type="button"
                onClick={() => setEditingPending(null)}
                className="p-1.5 rounded-xl cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {(['EMC', 'SNP'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setEditPendingCategory(opt)}
                  style={
                    editPendingCategory === opt
                      ? {
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          color: '#ffffff',
                        }
                      : softPillStyle
                  }
                  className="py-2.5 rounded-2xl border text-xs font-extrabold cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>
            <input
              type="number"
              inputMode="numeric"
              pattern="[0-9]*"
              min={0}
              step={1}
              value={editPendingOrder}
              onChange={(e) => {
                setEditPendingOrder(sanitizeDigits(e.target.value))
                setEditPendingError(null)
              }}
              style={softInputStyle}
              className="w-full rounded-2xl border px-4 py-2.5 font-mono text-sm font-bold outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            {editPendingError && (
              <p className="text-xs font-bold text-rose-500">{editPendingError}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPending(null)}
                style={softPillStyle}
                className="px-4 py-2 rounded-2xl border text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleSaveEditPending}
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  color: '#ffffff',
                }}
                className="px-4 py-2 rounded-2xl text-xs font-extrabold cursor-pointer"
              >
                บันทึกการแก้ไข
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal ดูรายละเอียดเอกสาร + Export .xlsx (2 Sheet) */}
      {viewingHeader && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4">
          <div
            style={softCardStyle}
            className="w-full max-w-2xl rounded-3xl border p-6 max-h-[82vh] flex flex-col space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold font-mono">
                  {viewingHeader.doc_no}
                </h3>
                <p style={{ color: mutedTextColor }} className="text-xs">
                  วันที่ {viewingHeader.check_date} • EMC {viewingHeader.emc_count} / SNP{' '}
                  {viewingHeader.snp_count} • รวม {viewingHeader.total_items} รายการ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingHeader(null)}
                className="p-1.5 rounded-xl cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div style={tableBorderStyle} className="overflow-auto flex-1 rounded-2xl border">
              <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                <thead style={tableHeaderStyle}>
                  <tr className="text-[11px] font-extrabold uppercase">
                    <th className="py-2.5 px-3.5">#</th>
                    <th className="py-2.5 px-3.5">หมวด</th>
                    <th className="py-2.5 px-3.5">Order_Number</th>
                  </tr>
                </thead>
                <tbody style={dividerStyle} className="divide-y">
                  {loadingDetail ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-400 font-bold">
                        กำลังโหลดรายละเอียด...
                      </td>
                    </tr>
                  ) : viewingItems.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-400 font-bold">
                        ไม่พบรายการในเอกสารนี้
                      </td>
                    </tr>
                  ) : (
                    viewingItems.map((row, i) => (
                      <tr key={row.id}>
                        <td style={{ color: mutedTextColor }} className="py-2.5 px-3.5 font-bold">
                          {i + 1}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span
                            style={
                              row.category === 'EMC'
                                ? {
                                    backgroundColor: darkMode
                                      ? 'rgba(14, 165, 233, 0.18)'
                                      : '#e0f2fe',
                                    color: darkMode ? '#7dd3fc' : '#0369a1',
                                  }
                                : {
                                    backgroundColor: darkMode
                                      ? 'rgba(245, 158, 11, 0.18)'
                                      : '#fef3c7',
                                    color: darkMode ? '#fcd34d' : '#b45309',
                                  }
                            }
                            className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                          >
                            {row.category}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 font-mono font-extrabold">
                          {row.order_number}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={exportingKey !== null || loadingDetail || viewingItems.length === 0}
                onClick={() => void handleExportViewingHeader()}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                }}
                className="px-4 py-2 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download size={14} />
                <span>
                  {exportingKey === `DOC:${viewingHeader.id}`
                    ? 'กำลัง Export...'
                    : 'Export เอกสารนี้'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewingHeader(null)}
                style={softPillStyle}
                className="px-4 py-2 rounded-2xl border text-xs font-bold cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal แก้ไขเลขที่เอกสาร */}
      {editingHeader && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4">
          <div style={softCardStyle} className="w-full max-w-sm rounded-3xl border p-6 space-y-4">
            <h3 className="text-base font-extrabold">แก้ไขเลขที่เอกสาร</h3>
            <p style={{ color: mutedTextColor }} className="text-xs -mt-2">
              เลขที่เดิม: <span className="font-mono font-bold">{editingHeader.doc_no}</span>
            </p>
            <input
              type="text"
              value={editHeaderDocNo}
              onChange={(e) => {
                setEditHeaderDocNo(e.target.value.toUpperCase())
                if (editHeaderError) setEditHeaderError(null)
              }}
              placeholder="กรอกเลขที่เอกสารใหม่..."
              style={softInputStyle}
              className="w-full rounded-2xl border px-4 py-2.5 font-mono text-sm font-bold outline-none"
            />
            {editHeaderError && (
              <p className="text-xs font-bold text-rose-500">{editHeaderError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingHeader(null)}
                style={softPillStyle}
                className="px-4 py-2 rounded-2xl border text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={savingHeader}
                onClick={() => void handleSaveEditHeader()}
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  color: '#ffffff',
                }}
                className="px-4 py-2 rounded-2xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {savingHeader ? 'กำลังบันทึก...' : 'บันทึกเลขที่เอกสาร'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(targetDeleteHeader)}
        darkMode={darkMode}
        title="ยืนยันลบเอกสาร Check Stock"
        description={
          targetDeleteHeader
            ? `ต้องการลบเอกสาร "${targetDeleteHeader.doc_no}" (${targetDeleteHeader.total_items} รายการ) ใช่หรือไม่?`
            : ''
        }
        confirmText="ยืนยันลบ"
        loading={deletingHeader}
        onConfirm={handleConfirmDeleteHeader}
        onCancel={() => !deletingHeader && setTargetDeleteHeader(null)}
      />

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}
