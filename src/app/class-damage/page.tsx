'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import XLSX from 'xlsx-js-style'
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  FileText,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
const MAIN_SESSION_KEY = 'fifo_session_user'
const CENTER_SESSION_KEY = 'form_center_session_user'

const CLASS_CATEGORIES = ['PN', 'DSV', 'DHL', 'EMC', 'SNP'] as const
type ClassCategory = (typeof CLASS_CATEGORIES)[number]
type ActiveView = 'dashboard' | 'form'
type PopupAccent = 'emerald' | 'rose' | 'sky' | 'indigo'

type DocSortKey = 'doc_no' | 'case_count' | 'total_qty'
type DetailSortKey =
  | 'order_number'
  | 'service_tag'
  | 'part_name'
  | 'type_carton'
  | 'qty'
  | 'status'
type SortDir = 'none' | 'asc' | 'desc'

interface SavedDamageRow {
  id: string
  doc_no: string | null
  order_number: string | null
  service_tag: string | null
  part_name: string | null
  type_carton: string | null
  qty: number | null
  remark: string | null
  status: string | null
  created_by: string | null
  created_at: string | null
}

interface GroupedDocument {
  doc_no: string
  category: string
  caseCount: number
  totalQty: number
  class1Count: number
  class2Count: number
  latestCreatedAt: string
  items: SavedDamageRow[]
}

interface LoadingPopupState {
  open: boolean
  title: string
  subtitle: string
  accent: PopupAccent
}

interface ParsedDateParts {
  year: string | null
  month: string | null
  day: string | null
}

const THAI_MONTH_NAMES: Record<string, string> = {
  '01': 'ม.ค.',
  '02': 'ก.พ.',
  '03': 'มี.ค.',
  '04': 'เม.ย.',
  '05': 'พ.ค.',
  '06': 'มิ.ย.',
  '07': 'ก.ค.',
  '08': 'ส.ค.',
  '09': 'ก.ย.',
  '10': 'ต.ค.',
  '11': 'พ.ย.',
  '12': 'ธ.ค.',
}

function resolveDisplayName(u: SessionUser | null): string {
  if (!u) return 'User'
  const record = u as unknown as Record<string, unknown>
  const candidates = [
    record.full_name,
    record.display_name,
    record.username,
    record.email,
  ]
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim()
    }
  }
  return 'User'
}

function resolveDisplayRole(u: SessionUser | null): string {
  if (!u) return 'USER'
  const record = u as unknown as Record<string, unknown>
  const roleVal = record.role
  if (typeof roleVal === 'string' && roleVal.trim().length > 0) {
    return roleVal.trim().toUpperCase()
  }
  return 'USER'
}

function normalizeClassLabel(
  status?: string | null,
  remark?: string | null
): 'Class1' | 'Class2' {
  const rawStatus = (status || '').trim()
  if (rawStatus === 'Class1' || rawStatus === 'Class2') {
    return rawStatus
  }
  const combined = `${rawStatus} ${remark || ''}`.toLowerCase()
  if (combined.includes('class2') || combined.includes('class 2')) {
    return 'Class2'
  }
  return 'Class1'
}

function formatRemarkDash(remark?: string | null): string {
  if (!remark) return '-'
  const cleaned = remark.replace(/\[(Class1|Class2)\]/gi, '').trim()
  return cleaned || '-'
}

function formatRemarkRaw(remark?: string | null): string {
  if (!remark) return ''
  return remark.replace(/\[(Class1|Class2)\]/gi, '').trim()
}

function detectCategoryFromDocNo(docNo?: string | null): string {
  const upper = (docNo || '').toUpperCase()
  for (const code of CLASS_CATEGORIES) {
    if (upper.includes(`-${code}-`) || upper.startsWith(`DM-${code}`)) {
      return code
    }
  }
  return '-'
}

function extractDateParts(row: SavedDamageRow): ParsedDateParts {
  if (row.created_at) {
    const parsed = new Date(row.created_at)
    if (!Number.isNaN(parsed.getTime())) {
      const year = String(parsed.getFullYear())
      const month = String(parsed.getMonth() + 1).padStart(2, '0')
      const day = String(parsed.getDate()).padStart(2, '0')
      return { year, month, day }
    }
  }

  const docNo = row.doc_no || ''
  const match8Digits = docNo.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/)
  if (match8Digits) {
    return {
      year: match8Digits[1],
      month: match8Digits[2],
      day: match8Digits[3],
    }
  }

  return { year: null, month: null, day: null }
}

function buildStyledSheet(targetRows: SavedDamageRow[]) {
  const headers = ['order', "s'tag", 'box', 'type_carton', 'remark']

  const sorted = [...targetRows].sort((a, b) => {
    const docCmp = (a.doc_no || '').localeCompare(b.doc_no || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    })
    if (docCmp !== 0) return docCmp

    const boxCmp = (a.part_name || '').localeCompare(b.part_name || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    })
    if (boxCmp !== 0) return boxCmp

    const orderCmp = (a.order_number || '').localeCompare(
      b.order_number || '',
      undefined,
      {
        numeric: true,
        sensitivity: 'base',
      }
    )
    if (orderCmp !== 0) return orderCmp

    return (a.service_tag || '').localeCompare(b.service_tag || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  })

  const aoa: Array<Array<string>> = [
    headers,
    ...sorted.map((r) => [
      (r.order_number || '').trim(),
      (r.service_tag || '').trim().toUpperCase(),
      (r.part_name || '').trim(),
      (r.type_carton || '').trim(),
      formatRemarkRaw(r.remark),
    ]),
  ]

  const ws = XLSX.utils.aoa_to_sheet(aoa)

  const headerStyle = {
    fill: {
      patternType: 'solid',
      fgColor: { rgb: 'C9DAF8' },
    },
    font: {
      name: 'Calibri',
      sz: 11,
      bold: true,
      color: { rgb: '000000' },
    },
    alignment: {
      horizontal: 'center',
      vertical: 'center',
    },
    border: {
      top: { style: 'thin', color: { rgb: '94A3B8' } },
      bottom: { style: 'thin', color: { rgb: '94A3B8' } },
      left: { style: 'thin', color: { rgb: '94A3B8' } },
      right: { style: 'thin', color: { rgb: '94A3B8' } },
    },
  }

  const dataCellStyle = {
    font: {
      name: 'Calibri',
      sz: 11,
      color: { rgb: '0F172A' },
    },
    alignment: {
      vertical: 'center',
    },
    border: {
      top: { style: 'thin', color: { rgb: 'E2E8F0' } },
      bottom: { style: 'thin', color: { rgb: 'E2E8F0' } },
      left: { style: 'thin', color: { rgb: 'E2E8F0' } },
      right: { style: 'thin', color: { rgb: 'E2E8F0' } },
    },
  }

  for (let c = 0; c < headers.length; c++) {
    const headerRef = XLSX.utils.encode_cell({ r: 0, c })
    if (ws[headerRef]) {
      ws[headerRef].s = headerStyle
    }
    for (let r = 1; r < aoa.length; r++) {
      const cellRef = XLSX.utils.encode_cell({ r, c })
      if (ws[cellRef]) {
        ws[cellRef].s = dataCellStyle
      }
    }
  }

  ws['!rows'] = [{ hpt: 24 }]
  ws['!cols'] = [
    { wch: 24 },
    { wch: 16 },
    { wch: 22 },
    { wch: 18 },
    { wch: 30 },
  ]

  return ws
}

export default function ClassDamageHubPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [activeView, setActiveView] = useState<ActiveView>('dashboard')
  const [rows, setRows] = useState<SavedDamageRow[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingPopup, setLoadingPopup] = useState<LoadingPopupState>({
    open: false,
    title: '',
    subtitle: '',
    accent: 'rose',
  })

  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [classFilter, setClassFilter] = useState<string>('ALL')

  const [dayFilter, setDayFilter] = useState<string>('ALL')
  const [monthFilter, setMonthFilter] = useState<string>('ALL')
  const [yearFilter, setYearFilter] = useState<string>('ALL')

  const [docSortKey, setDocSortKey] = useState<DocSortKey | null>(null)
  const [docSortDir, setDocSortDir] = useState<SortDir>('none')

  const [selectedDocNo, setSelectedDocNo] = useState<string | null>(null)
  const [detailSearchQuery, setDetailSearchQuery] = useState('')
  const [detailClassFilter, setDetailClassFilter] = useState<string>('ALL')
  const [detailSortKey, setDetailSortKey] = useState<DetailSortKey | null>(null)
  const [detailSortDir, setDetailSortDir] = useState<SortDir>('none')

  const resetLoadingPopup = () => {
    setLoadingPopup((prev) => (prev.open ? { ...prev, open: false } : prev))
  }

  const loadDamageRows = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('class_damage')
        .select(
          'id, doc_no, order_number, service_tag, part_name, type_carton, qty, remark, status, created_by, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(1000)

      if (!error && Array.isArray(data)) {
        setRows(data as SavedDamageRow[])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const handlePageShow = () => {
      resetLoadingPopup()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        resetLoadingPopup()
      }
    }

    window.addEventListener('pageshow', handlePageShow)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    try {
      const raw =
        localStorage.getItem(MAIN_SESSION_KEY) ||
        localStorage.getItem(CENTER_SESSION_KEY)
      if (raw) {
        setUser(JSON.parse(raw) as SessionUser)
      }
    } catch {
      setUser(null)
    }

    void loadDamageRows()

    return () => {
      window.removeEventListener('pageshow', handlePageShow)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      unsubscribe()
    }
  }, [loadDamageRows])

  const handleNavigateWithPopup = async (
    targetHref: string,
    title: string,
    subtitle: string,
    accent: PopupAccent,
    prefetchTable?: 'stock_box' | 'class_damage'
  ) => {
    if (loadingPopup.open) return
    setLoadingPopup({ open: true, title, subtitle, accent })

    try {
      const tasks: Array<PromiseLike<unknown>> = [
        new Promise((resolve) => setTimeout(resolve, 250)),
      ]
      if (prefetchTable) {
        tasks.unshift(
          supabase.from(prefetchTable).select('*', { count: 'exact', head: true })
        )
      }
      await Promise.all(tasks)
    } catch {
      // หากเช็กข้อมูลไม่สำเร็จ ยังสามารถนำทางไปยังหน้าปลายทางได้ตามปกติ
    }

    router.push(targetHref)
    setTimeout(() => {
      resetLoadingPopup()
    }, 1500)
  }

  const handleLogout = () => {
    localStorage.removeItem(MAIN_SESSION_KEY)
    localStorage.removeItem(CENTER_SESSION_KEY)
    void handleNavigateWithPopup(
      '/login',
      'กำลังออกจากระบบ...',
      'กำลังกลับไปยังหน้าเข้าสู่ระบบ...',
      'rose'
    )
  }

  const dateOptions = useMemo(() => {
    const days = new Set<string>()
    const months = new Set<string>()
    const years = new Set<string>()

    for (const r of rows) {
      const parts = extractDateParts(r)
      if (parts.day) days.add(parts.day)
      if (parts.month) months.add(parts.month)
      if (parts.year) years.add(parts.year)
    }

    return {
      days: Array.from(days).sort((a, b) => a.localeCompare(b)),
      months: Array.from(months).sort((a, b) => a.localeCompare(b)),
      years: Array.from(years).sort((a, b) => b.localeCompare(a)),
    }
  }, [rows])

  const stats = useMemo(() => {
    let totalQty = 0
    let class1Qty = 0
    let class2Qty = 0
    const docSet = new Set<string>()
    const typeSet = new Set<string>()

    for (const r of rows) {
      const qty = r.qty ?? 1
      totalQty += qty
      const cls = normalizeClassLabel(r.status, r.remark)
      if (cls === 'Class1') {
        class1Qty += qty
      } else {
        class2Qty += qty
      }
      if (r.doc_no?.trim()) {
        docSet.add(r.doc_no.trim())
      }
      if (r.type_carton?.trim()) {
        typeSet.add(r.type_carton.trim())
      }
    }

    return {
      totalRecords: rows.length,
      totalQty,
      class1Qty,
      class2Qty,
      activeDocs: docSet.size,
      activeTypes: typeSet.size,
    }
  }, [rows])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    return rows.filter((r) => {
      const cat = detectCategoryFromDocNo(r.doc_no)
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) {
        return false
      }

      const cls = normalizeClassLabel(r.status, r.remark)
      if (classFilter !== 'ALL' && cls !== classFilter) {
        return false
      }

      const dateParts = extractDateParts(r)
      if (yearFilter !== 'ALL' && dateParts.year !== yearFilter) {
        return false
      }
      if (monthFilter !== 'ALL' && dateParts.month !== monthFilter) {
        return false
      }
      if (dayFilter !== 'ALL' && dateParts.day !== dayFilter) {
        return false
      }

      if (!q) return true
      const haystack = [
        r.doc_no || '',
        r.order_number || '',
        r.service_tag || '',
        r.part_name || '',
        r.type_carton || '',
        formatRemarkDash(r.remark),
        cls,
        cat,
      ]
        .join(' ')
        .toLowerCase()

      return haystack.includes(q)
    })
  }, [
    rows,
    searchQuery,
    categoryFilter,
    classFilter,
    yearFilter,
    monthFilter,
    dayFilter,
  ])

  const hasDateFilter =
    dayFilter !== 'ALL' || monthFilter !== 'ALL' || yearFilter !== 'ALL'

  const resetDateFilters = () => {
    setDayFilter('ALL')
    setMonthFilter('ALL')
    setYearFilter('ALL')
  }

  const groupedDocuments = useMemo(() => {
    const map = new Map<string, GroupedDocument>()

    for (const r of filteredRows) {
      const docKey = (r.doc_no || '').trim() || 'ไม่ระบุเลขที่เอกสาร'
      const qty = r.qty ?? 1
      const cls = normalizeClassLabel(r.status, r.remark)

      let group = map.get(docKey)
      if (!group) {
        group = {
          doc_no: docKey,
          category: detectCategoryFromDocNo(docKey),
          caseCount: 0,
          totalQty: 0,
          class1Count: 0,
          class2Count: 0,
          latestCreatedAt: r.created_at || '',
          items: [],
        }
        map.set(docKey, group)
      }

      group.caseCount += 1
      group.totalQty += qty
      if (cls === 'Class1') {
        group.class1Count += 1
      } else {
        group.class2Count += 1
      }
      if ((r.created_at || '') > group.latestCreatedAt) {
        group.latestCreatedAt = r.created_at || ''
      }
      group.items.push(r)
    }

    const list = Array.from(map.values())

    if (!docSortKey || docSortDir === 'none') {
      return list
    }

    return [...list].sort((a, b) => {
      let cmp = 0
      if (docSortKey === 'doc_no') {
        cmp = a.doc_no.localeCompare(b.doc_no, undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      } else if (docSortKey === 'case_count') {
        cmp = a.caseCount - b.caseCount
      } else if (docSortKey === 'total_qty') {
        cmp = a.totalQty - b.totalQty
      }
      return docSortDir === 'asc' ? cmp : -cmp
    })
  }, [filteredRows, docSortKey, docSortDir])

  const selectedDocument = useMemo(() => {
    if (!selectedDocNo) return null
    const docItems = rows.filter(
      (r) => ((r.doc_no || '').trim() || 'ไม่ระบุเลขที่เอกสาร') === selectedDocNo
    )
    return {
      doc_no: selectedDocNo,
      category: detectCategoryFromDocNo(selectedDocNo),
      items: docItems,
    }
  }, [rows, selectedDocNo])

  const filteredDetailItems = useMemo(() => {
    if (!selectedDocument) return []
    const q = detailSearchQuery.trim().toLowerCase()

    const list = selectedDocument.items.filter((r) => {
      const cls = normalizeClassLabel(r.status, r.remark)
      if (detailClassFilter !== 'ALL' && cls !== detailClassFilter) {
        return false
      }
      if (!q) return true
      const haystack = [
        r.order_number || '',
        r.service_tag || '',
        r.part_name || '',
        r.type_carton || '',
        formatRemarkDash(r.remark),
        cls,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })

    if (!detailSortKey || detailSortDir === 'none') {
      return list
    }

    return [...list].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      switch (detailSortKey) {
        case 'order_number':
          valA = (a.order_number || '').toLowerCase()
          valB = (b.order_number || '').toLowerCase()
          break
        case 'service_tag':
          valA = (a.service_tag || '').toUpperCase()
          valB = (b.service_tag || '').toUpperCase()
          break
        case 'part_name':
          valA = (a.part_name || '').toLowerCase()
          valB = (b.part_name || '').toLowerCase()
          break
        case 'type_carton':
          valA = (a.type_carton || '').toLowerCase()
          valB = (b.type_carton || '').toLowerCase()
          break
        case 'qty':
          valA = a.qty ?? 1
          valB = b.qty ?? 1
          break
        case 'status':
          valA = normalizeClassLabel(a.status, a.remark)
          valB = normalizeClassLabel(b.status, b.remark)
          break
      }

      let cmp = 0
      if (typeof valA === 'number' && typeof valB === 'number') {
        cmp = valA - valB
      } else {
        cmp = String(valA).localeCompare(String(valB), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      }
      return detailSortDir === 'asc' ? cmp : -cmp
    })
  }, [
    selectedDocument,
    detailSearchQuery,
    detailClassFilter,
    detailSortKey,
    detailSortDir,
  ])

  const handleDocSort = (col: DocSortKey) => {
    if (docSortKey !== col) {
      setDocSortKey(col)
      setDocSortDir('asc')
      return
    }
    if (docSortDir === 'asc') {
      setDocSortDir('desc')
    } else if (docSortDir === 'desc') {
      setDocSortKey(null)
      setDocSortDir('none')
    } else {
      setDocSortDir('asc')
    }
  }

  const renderDocSortIcon = (col: DocSortKey) => {
    if (docSortKey !== col || docSortDir === 'none') {
      return <ArrowUpDown size={13} className="opacity-60 shrink-0" />
    }
    if (docSortDir === 'asc') {
      return <ArrowUp size={13} className="text-sky-700 shrink-0" />
    }
    return <ArrowDown size={13} className="text-sky-700 shrink-0" />
  }

  const handleDetailSort = (col: DetailSortKey) => {
    if (detailSortKey !== col) {
      setDetailSortKey(col)
      setDetailSortDir('asc')
      return
    }
    if (detailSortDir === 'asc') {
      setDetailSortDir('desc')
    } else if (detailSortDir === 'desc') {
      setDetailSortKey(null)
      setDetailSortDir('none')
    } else {
      setDetailSortDir('asc')
    }
  }

  const renderDetailSortIcon = (col: DetailSortKey) => {
    if (detailSortKey !== col || detailSortDir === 'none') {
      return <ArrowUpDown size={13} className="opacity-60 shrink-0" />
    }
    if (detailSortDir === 'asc') {
      return <ArrowUp size={13} className="text-sky-700 shrink-0" />
    }
    return <ArrowDown size={13} className="text-sky-700 shrink-0" />
  }

  const openDocumentModal = (docNo: string) => {
    setSelectedDocNo(docNo)
    setDetailSearchQuery('')
    setDetailClassFilter('ALL')
    setDetailSortKey(null)
    setDetailSortDir('none')
  }

  const handleExportExcel = (
    sourceRows: SavedDamageRow[],
    filenameBase?: string
  ) => {
    const class1Rows = sourceRows.filter(
      (r) => normalizeClassLabel(r.status, r.remark) === 'Class1'
    )
    const class2Rows = sourceRows.filter(
      (r) => normalizeClassLabel(r.status, r.remark) === 'Class2'
    )

    const wb = XLSX.utils.book_new()
    const wsClass1 = buildStyledSheet(class1Rows)
    const wsClass2 = buildStyledSheet(class2Rows)

    XLSX.utils.book_append_sheet(wb, wsClass1, 'Class1')
    XLSX.utils.book_append_sheet(wb, wsClass2, 'Class2')

    const safeFileName = filenameBase
      ? `${filenameBase.replace(/[^a-zA-Z0-9_-]/g, '_')}.xlsx`
      : 'class-damage-dashboard.xlsx'
    XLSX.writeFile(wb, safeFileName)
  }

  const formCards: Array<{
    code: ClassCategory
    title: string
    desc: string
    href: string
  }> = CLASS_CATEGORIES.map((code, idx) => ({
    code,
    title: `${idx + 1}. บันทึกกล่องเสียหาย (${code})`,
    desc: `เลขที่เอกสาร DM-${code}-YYYYMMDD · ระบุ Order_Number, Service_Tag, Part Name, Type และ Remark`,
    href: `/class-damage/form/${code}`,
  }))

  const displayName = resolveDisplayName(user)
  const displayRole = resolveDisplayRole(user)

  // สีตัวอักษรล็อกด้วย inline color เพื่อกันคลาสโดน override
  const primaryTextColor = darkMode ? '#f8fafc' : '#0f172a'
  const secondaryTextColor = darkMode ? '#cbd5e1' : '#334155'
  const mutedTextColor = darkMode ? '#94a3b8' : '#475569'
  const headerBgColor = darkMode ? '#0f172a' : '#e2e8f0'
  const surfaceBgColor = darkMode ? '#1e293b' : '#ffffff'
  const controlBgColor = darkMode ? '#0f172a' : '#f8fafc'

  const popupIconCls =
    loadingPopup.accent === 'emerald'
      ? 'bg-emerald-100 text-emerald-600'
      : loadingPopup.accent === 'sky'
      ? 'bg-sky-100 text-sky-600'
      : loadingPopup.accent === 'indigo'
      ? 'bg-indigo-100 text-indigo-600'
      : 'bg-rose-100 text-rose-600'

  const controlStyle: React.CSSProperties = {
    backgroundColor: controlBgColor,
    color: primaryTextColor,
  }

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0f172a' : '#f5f7fb',
        color: primaryTextColor,
      }}
      className="min-h-screen transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <header
          style={{ backgroundColor: surfaceBgColor, color: primaryTextColor }}
          className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-4 sm:p-5 shadow-2xs transition-colors"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-base font-black text-white shadow-xs">
                CD
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{ color: primaryTextColor }}
                    className="text-base sm:text-lg font-black tracking-tight"
                  >
                    CLASS DAMAGE OS
                  </span>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    • LIVE CLASS
                  </span>
                </div>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  ระบบติดตาม & บันทึกกล่องเสียหายแยกหมวด PN • DSV • DHL • EMC • SNP
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                style={controlStyle}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-extrabold"
              >
                <span>{displayName}</span>
                <span style={{ color: mutedTextColor }}>•</span>
                <span>{displayRole}</span>
              </div>

              <button
                type="button"
                disabled={loadingPopup.open}
                onClick={() =>
                  void handleNavigateWithPopup(
                    '/form/center',
                    'กำลังกลับหน้าหลัก...',
                    'กำลังเตรียมหน้า Form Center...',
                    'sky'
                  )
                }
                style={controlStyle}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-70"
              >
                <Home size={14} />
                <span>หน้าหลัก</span>
              </button>

              <button
                type="button"
                disabled={loadingPopup.open}
                onClick={handleLogout}
                style={{
                  backgroundColor: darkMode ? '#450a0a' : '#fef2f2',
                  color: darkMode ? '#fca5a5' : '#b91c1c',
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 dark:border-rose-800/70 px-3.5 py-1.5 text-xs font-bold hover:opacity-90 transition cursor-pointer disabled:opacity-70"
              >
                <LogOut size={14} />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSavedDarkMode(!darkMode)}
                style={controlStyle}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                {darkMode ? (
                  <>
                    <Sun size={14} className="text-amber-400" />
                    <span>โหมดสว่าง</span>
                  </>
                ) : (
                  <>
                    <Moon size={14} className="text-slate-700" />
                    <span>โหมดมืด</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveView('dashboard')}
                style={
                  activeView === 'dashboard'
                    ? { backgroundColor: '#059669', color: '#ffffff' }
                    : controlStyle
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-4 py-1.5 text-xs font-extrabold hover:opacity-90 transition cursor-pointer"
              >
                <LayoutDashboard size={14} />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveView('form')}
                style={
                  activeView === 'form'
                    ? { backgroundColor: '#059669', color: '#ffffff' }
                    : controlStyle
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-4 py-1.5 text-xs font-extrabold hover:opacity-90 transition cursor-pointer"
              >
                <Plus size={14} />
                <span>ทำรายการ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadDamageRows()}
              disabled={loading || loadingPopup.open}
              style={{ backgroundColor: '#0284c7', color: '#ffffff' }}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold hover:opacity-95 shadow-xs transition cursor-pointer disabled:opacity-70"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          </div>
        </header>

        {activeView === 'dashboard' ? (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div
                style={{ backgroundColor: surfaceBgColor }}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                  >
                    TOTAL DAMAGE QTY
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </div>
                <div
                  style={{ color: darkMode ? '#34d399' : '#059669' }}
                  className="mt-2 text-3xl font-black"
                >
                  {stats.totalQty}
                </div>
                <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
                  ยอดรวมกล่องเสียหายทั้งหมด ({stats.totalRecords} รายการ)
                </p>
              </div>

              <div
                style={{ backgroundColor: surfaceBgColor }}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                  >
                    CLASS 1 QTY
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                </div>
                <div
                  style={{ color: darkMode ? '#38bdf8' : '#0284c7' }}
                  className="mt-2 text-3xl font-black"
                >
                  {stats.class1Qty}
                </div>
                <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
                  จำนวนกล่องเสียหายสถานะ Class1
                </p>
              </div>

              <div
                style={{ backgroundColor: surfaceBgColor }}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                  >
                    CLASS 2 QTY
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                </div>
                <div
                  style={{ color: darkMode ? '#fb7185' : '#e11d48' }}
                  className="mt-2 text-3xl font-black"
                >
                  {stats.class2Qty}
                </div>
                <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
                  จำนวนกล่องเสียหายสถานะ Class2
                </p>
              </div>

              <div
                style={{ backgroundColor: surfaceBgColor }}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                  >
                    ACTIVE DOCUMENTS
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                </div>
                <div
                  style={{ color: darkMode ? '#818cf8' : '#4f46e5' }}
                  className="mt-2 text-3xl font-black"
                >
                  {stats.activeDocs}
                </div>
                <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
                  เลขที่เอกสารที่มีรายการบันทึก
                </p>
              </div>

              <div
                style={{ backgroundColor: surfaceBgColor }}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-extrabold uppercase tracking-wider"
                  >
                    ACTIVE TYPES
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                </div>
                <div
                  style={{ color: darkMode ? '#fbbf24' : '#d97706' }}
                  className="mt-2 text-3xl font-black"
                >
                  {stats.activeTypes}
                </div>
                <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
                  ประเภทกล่อง (Type) ที่พบในรายการ
                </p>
              </div>
            </section>

            <section
              style={{ backgroundColor: surfaceBgColor, color: primaryTextColor }}
              className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 sm:p-6 shadow-2xs space-y-4"
            >
              {/* แถวตัวกรองหลัก: ค้นหา, หมวด, Class */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                    style={controlStyle}
                    placeholder="ค้นหาเลขที่เอกสาร, Order, Service Tag, Part Name..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 pl-10 pr-3.5 py-2.5 text-xs sm:text-sm font-medium outline-none focus:border-sky-500 transition"
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="กรองตามหมวด"
                  style={controlStyle}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none focus:border-sky-500 cursor-pointer transition"
                >
                  <option value="ALL">หมวดทั้งหมด (PN, DSV, DHL, EMC, SNP)</option>
                  {CLASS_CATEGORIES.map((code) => (
                    <option key={code} value={code}>
                      หมวด {code}
                    </option>
                  ))}
                </select>

                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="กรองตาม Class"
                  style={controlStyle}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none focus:border-sky-500 cursor-pointer transition"
                >
                  <option value="ALL">Class: ทั้งหมด</option>
                  <option value="Class1">Class1</option>
                  <option value="Class2">Class2</option>
                </select>
              </div>

              {/* แถวตัวกรอง วัน / เดือน / ปี */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={dayFilter}
                  onChange={(e) => setDayFilter(e.target.value)}
                  aria-label="กรองตามวัน"
                  style={controlStyle}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none focus:border-sky-500 cursor-pointer transition"
                >
                  <option value="ALL">วัน: ทั้งหมด</option>
                  {dateOptions.days.map((d) => (
                    <option key={d} value={d}>
                      วันที่ {d}
                    </option>
                  ))}
                </select>

                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  aria-label="กรองตามเดือน"
                  style={controlStyle}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none focus:border-sky-500 cursor-pointer transition"
                >
                  <option value="ALL">เดือน: ทั้งหมด</option>
                  {dateOptions.months.map((m) => (
                    <option key={m} value={m}>
                      {THAI_MONTH_NAMES[m]
                        ? `${m} (${THAI_MONTH_NAMES[m]})`
                        : `เดือน ${m}`}
                    </option>
                  ))}
                </select>

                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  aria-label="กรองตามปี"
                  style={controlStyle}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none focus:border-sky-500 cursor-pointer transition"
                >
                  <option value="ALL">ปี: ทั้งหมด</option>
                  {dateOptions.years.map((y) => (
                    <option key={y} value={y}>
                      ปี {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div
                  style={{ color: secondaryTextColor }}
                  className="flex flex-wrap items-center gap-2 text-xs font-bold"
                >
                  <span>SHOWING DOCUMENTS:</span>
                  <span
                    style={{
                      backgroundColor: darkMode ? '#1e3a8a' : '#dbeafe',
                      color: darkMode ? '#bfdbfe' : '#1e40af',
                    }}
                    className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-extrabold"
                  >
                    {groupedDocuments.length}
                  </span>
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-semibold"
                  >
                    ({filteredRows.length} case id)
                  </span>

                  {hasDateFilter && (
                    <button
                      type="button"
                      onClick={resetDateFilters}
                      style={controlStyle}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-300 dark:border-slate-600 px-2.5 py-0.5 text-[11px] font-bold hover:opacity-90 transition cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      <span>ล้างตัวกรองวันที่</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleExportExcel(filteredRows)}
                  style={{
                    backgroundColor: darkMode ? '#064e3b' : '#ecfdf5',
                    color: darkMode ? '#6ee7b7' : '#047857',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/70 px-3.5 py-2 text-xs font-extrabold hover:opacity-90 transition cursor-pointer"
                >
                  <Download size={14} />
                  <span>Export Excel (.xlsx)</span>
                </button>
              </div>

              {/* ตารางหลัก: แสดงเฉพาะ เลขที่เอกสาร และ จำนวน case id */}
              <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-700/80">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead style={{ backgroundColor: headerBgColor, color: primaryTextColor }}>
                    <tr>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-4 py-3 font-extrabold whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDocSort('doc_no')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>เลขที่เอกสาร (DOC NO.)</span>
                          {renderDocSortIcon('doc_no')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-4 py-3 font-extrabold text-center whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDocSort('case_count')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>จำนวน CASE ID</span>
                          {renderDocSortIcon('case_count')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-4 py-3 font-extrabold text-right whitespace-nowrap"
                      >
                        จัดการ / ดูรายละเอียด
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-700/80">
                    {groupedDocuments.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          style={{ color: mutedTextColor }}
                          className="px-4 py-10 text-center text-xs sm:text-sm font-bold"
                        >
                          ไม่พบข้อมูลเลขที่เอกสารกล่องเสียหาย
                        </td>
                      </tr>
                    ) : (
                      groupedDocuments.map((doc) => (
                        <tr
                          key={doc.doc_no}
                          onClick={() => openDocumentModal(doc.doc_no)}
                          className={`cursor-pointer transition-colors ${
                            darkMode
                              ? 'hover:bg-slate-700/40'
                              : 'hover:bg-sky-50/70'
                          }`}
                        >
                          <td
                            style={{ color: primaryTextColor }}
                            className="px-4 py-3 font-mono text-xs sm:text-sm font-black whitespace-nowrap"
                          >
                            <div className="flex items-center gap-2.5">
                              <span style={{ color: primaryTextColor }}>
                                {doc.doc_no}
                              </span>
                              {doc.category !== '-' && (
                                <span
                                  style={{
                                    backgroundColor: darkMode ? '#e2e8f0' : '#1e293b',
                                    color: darkMode ? '#0f172a' : '#ffffff',
                                  }}
                                  className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                                >
                                  {doc.category}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <span
                              style={{
                                backgroundColor: darkMode ? '#1e3a8a' : '#e0f2fe',
                                color: darkMode ? '#bae6fd' : '#0369a1',
                              }}
                              className="inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-black"
                            >
                              {doc.caseCount} case
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                openDocumentModal(doc.doc_no)
                              }}
                              style={{ backgroundColor: '#0284c7', color: '#ffffff' }}
                              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold hover:opacity-95 shadow-2xs transition cursor-pointer"
                            >
                              <Eye size={14} />
                              <span>ดูรายการข้างใน</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          <section
            style={{ backgroundColor: surfaceBgColor, color: primaryTextColor }}
            className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 sm:p-6 shadow-2xs"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1
                  style={{ color: primaryTextColor }}
                  className="text-lg sm:text-xl font-extrabold"
                >
                  ทำรายการกล่องเสียหาย (Class Damage · 5 ฟอร์ม)
                </h1>
                <p style={{ color: mutedTextColor }} className="text-xs sm:text-sm mt-1">
                  เลือกหมวดหมู่ที่ต้องการบันทึกข้อมูล (PN • DSV • DHL • EMC • SNP)
                </p>
              </div>
              <span
                style={{
                  backgroundColor: darkMode ? '#4c0519' : '#ffe4e6',
                  color: darkMode ? '#fda4af' : '#be123c',
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold"
              >
                <FileText size={14} />
                <span>5 ฟอร์ม</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {formCards.map((item) => (
                <div
                  key={item.href}
                  onClick={() =>
                    void handleNavigateWithPopup(
                      item.href,
                      `กำลังโหลดข้อมูล Class Damage (${item.code})`,
                      'กำลังเตรียมแบบฟอร์มบันทึกข้อมูลกล่องเสียหาย...',
                      'rose',
                      'class_damage'
                    )
                  }
                  style={{ backgroundColor: controlBgColor }}
                  className={`rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 flex flex-col justify-between hover:border-slate-400 transition cursor-pointer group ${
                    loadingPopup.open ? 'pointer-events-none opacity-75' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-rose-100 text-rose-700">
                        <AlertTriangle size={22} />
                      </div>
                      <span
                        style={{
                          backgroundColor: darkMode ? '#334155' : '#e2e8f0',
                          color: primaryTextColor,
                        }}
                        className="text-[11px] font-extrabold tracking-wider px-2.5 py-1 rounded-full"
                      >
                        CLASS · {item.code}
                      </span>
                    </div>
                    <h2
                      style={{ color: primaryTextColor }}
                      className="text-base font-extrabold mb-2"
                    >
                      {item.title}
                    </h2>
                    <p
                      style={{ color: mutedTextColor }}
                      className="text-xs leading-relaxed"
                    >
                      {item.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={loadingPopup.open}
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleNavigateWithPopup(
                        item.href,
                        `กำลังโหลดข้อมูล Class Damage (${item.code})`,
                        'กำลังเตรียมแบบฟอร์มบันทึกข้อมูลกล่องเสียหาย...',
                        'rose',
                        'class_damage'
                      )
                    }}
                    style={{ backgroundColor: '#e11d48', color: '#ffffff' }}
                    className="mt-6 w-full py-2.5 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 transition cursor-pointer disabled:opacity-70"
                  >
                    เปิดแบบฟอร์ม{' '}
                    <ArrowRight
                      size={16}
                      className="group-hover:translate-x-0.5 transition-transform"
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Modal แสดงรายละเอียดรายการข้างในของเลขที่เอกสารที่เลือก */}
      {selectedDocument && (
        <div
          onClick={() => setSelectedDocNo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            style={{ backgroundColor: surfaceBgColor, color: primaryTextColor }}
            className="w-full max-w-6xl max-h-[90vh] flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/80 dark:border-slate-700/80">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{ color: darkMode ? '#38bdf8' : '#0369a1' }}
                    className="font-mono text-base sm:text-lg font-black"
                  >
                    {selectedDocument.doc_no}
                  </span>
                  <span
                    style={{
                      backgroundColor: darkMode ? '#1e3a8a' : '#e0f2fe',
                      color: darkMode ? '#bae6fd' : '#0369a1',
                    }}
                    className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                  >
                    {selectedDocument.items.length} case id
                  </span>
                </div>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  รายละเอียดรายการกล่องเสียหายทั้งหมดภายในเอกสารนี้
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleExportExcel(
                      selectedDocument.items,
                      selectedDocument.doc_no
                    )
                  }
                  style={{
                    backgroundColor: darkMode ? '#064e3b' : '#ecfdf5',
                    color: darkMode ? '#6ee7b7' : '#047857',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/70 px-3.5 py-2 text-xs font-extrabold hover:opacity-90 transition cursor-pointer"
                >
                  <Download size={14} />
                  <span>Export เอกสารนี้ (.xlsx)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedDocNo(null)}
                  style={controlStyle}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:opacity-90 transition cursor-pointer"
                  aria-label="ปิดหน้าต่าง"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative sm:col-span-2">
                <Search
                  size={15}
                  style={{ color: mutedTextColor }}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={detailSearchQuery}
                  onChange={(e) => setDetailSearchQuery(e.target.value)}
                  style={controlStyle}
                  placeholder="ค้นหา Order Number, Service Tag, Part Name, Remark..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 pl-9 pr-3.5 py-2 text-xs sm:text-sm font-medium outline-none focus:border-sky-500 transition"
                />
              </div>

              <select
                value={detailClassFilter}
                onChange={(e) => setDetailClassFilter(e.target.value)}
                aria-label="กรองตาม Class ในเอกสาร"
                style={controlStyle}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs sm:text-sm font-bold outline-none focus:border-sky-500 cursor-pointer transition"
              >
                <option value="ALL">
                  Class: ทั้งหมด ({selectedDocument.items.length})
                </option>
                <option value="Class1">Class1</option>
                <option value="Class2">Class2</option>
              </select>
            </div>

            <div className="flex-1 overflow-auto p-5">
              <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-700/80">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead style={{ backgroundColor: headerBgColor, color: primaryTextColor }}>
                    <tr>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDetailSort('order_number')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>ORDER NUMBER</span>
                          {renderDetailSortIcon('order_number')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDetailSort('service_tag')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>SERVICE TAG</span>
                          {renderDetailSortIcon('service_tag')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDetailSort('part_name')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>PART NAME</span>
                          {renderDetailSortIcon('part_name')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDetailSort('type_carton')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>TYPE</span>
                          {renderDetailSortIcon('type_carton')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold text-center whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDetailSort('qty')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>QTY</span>
                          {renderDetailSortIcon('qty')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => handleDetailSort('status')}
                          style={{ color: primaryTextColor }}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>CLASS</span>
                          {renderDetailSortIcon('status')}
                        </button>
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="px-3.5 py-3 font-extrabold whitespace-nowrap"
                      >
                        REMARK
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-700/80">
                    {filteredDetailItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          style={{ color: mutedTextColor }}
                          className="px-4 py-10 text-center text-xs sm:text-sm font-bold"
                        >
                          ไม่พบรายการที่ค้นหาในเอกสารนี้
                        </td>
                      </tr>
                    ) : (
                      filteredDetailItems.map((row) => {
                        const cls = normalizeClassLabel(row.status, row.remark)
                        return (
                          <tr
                            key={row.id}
                            className={`transition-colors ${
                              darkMode
                                ? 'hover:bg-slate-700/40'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td
                              style={{ color: primaryTextColor }}
                              className="px-3.5 py-2.5 font-mono text-xs font-bold whitespace-nowrap"
                            >
                              {row.order_number || '-'}
                            </td>
                            <td
                              style={{ color: primaryTextColor }}
                              className="px-3.5 py-2.5 font-mono text-xs font-bold uppercase whitespace-nowrap"
                            >
                              {row.service_tag ? row.service_tag.toUpperCase() : '-'}
                            </td>
                            <td
                              style={{ color: primaryTextColor }}
                              className="px-3.5 py-2.5 font-extrabold whitespace-nowrap"
                            >
                              {row.part_name || '-'}
                            </td>
                            <td
                              style={{ color: secondaryTextColor }}
                              className="px-3.5 py-2.5 whitespace-nowrap"
                            >
                              {row.type_carton || '-'}
                            </td>
                            <td
                              style={{ color: primaryTextColor }}
                              className="px-3.5 py-2.5 text-center font-extrabold whitespace-nowrap"
                            >
                              {row.qty ?? 1}
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <span
                                style={{
                                  backgroundColor:
                                    cls === 'Class1' ? '#047857' : '#0369a1',
                                  color: '#ffffff',
                                }}
                                className="inline-flex rounded-full px-3 py-0.5 text-xs font-black tracking-wide shadow-2xs"
                              >
                                {cls}
                              </span>
                            </td>
                            <td
                              style={{ color: secondaryTextColor }}
                              className="px-3.5 py-2.5 whitespace-nowrap"
                            >
                              {formatRemarkDash(row.remark)}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Popup โหลดข้อมูลดีไซน์เดียวกับหน้า Center */}
      {loadingPopup.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-live="polite"
            style={{ backgroundColor: surfaceBgColor, color: primaryTextColor }}
            className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-700 p-6 text-center shadow-2xl transition-colors"
          >
            <div
              className={`w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center ${popupIconCls}`}
            >
              <Loader2 size={28} className="animate-spin" />
            </div>

            <h2
              style={{ color: primaryTextColor }}
              className="text-base font-extrabold"
            >
              {loadingPopup.title}
            </h2>
            <p
              style={{ color: mutedTextColor }}
              className="text-xs mt-1.5 leading-relaxed"
            >
              {loadingPopup.subtitle}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
