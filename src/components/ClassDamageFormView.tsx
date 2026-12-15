'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Layers,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
const MAIN_SESSION_KEY = 'fifo_session_user'
const CENTER_SESSION_KEY = 'form_center_session_user'

export type ClassDamageCategory = 'PN' | 'DSV' | 'DHL' | 'EMC' | 'SNP'

type DamageClassType = '' | 'Class1' | 'Class2'
type DateFilterMode = 'all' | 'day' | 'month' | 'year'
type SortColumn =
  | 'order_number'
  | 'service_tag'
  | 'part_name'
  | 'type_carton'
  | 'qty'
  | 'remark'
  | 'status'
type SortDirection = 'none' | 'asc' | 'desc'

interface ProductRow {
  product_id?: string | null
  part_name?: string | null
  type_name?: string | null
  unit?: string | null
}

interface ProductOption {
  product_id: string
  part_name: string
  type_name: string
  unit: string
}

interface DamageItemRow {
  id: string
  docNo: string
  damageType: Exclude<DamageClassType, ''>
  orderNumber: string
  serviceTag: string
  partName: string
  type: string
  qty: number
  remark: string
  createdAt: string
}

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

interface EditingSavedDamageRow {
  id: string
  docNo: string
  damageType: 'Class1' | 'Class2'
  orderNumber: string
  serviceTag: string
  partName: string
  type: string
  remark: string
}

interface StoredClassDamageDraft {
  items: DamageItemRow[]
  docCustomCode: string
  damageType: DamageClassType
  orderNumber: string
  serviceTag: string
  partName: string
  remark: string
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0
    const v = ch === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function getCompactDateString(date: Date): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}${mm}${dd}`
}

function getTodayInputDateString(date: Date): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function getTodayInputMonthString(date: Date): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  return `${yyyy}-${mm}`
}

function formatDateTimeDisplay(date: Date): string {
  return date.toLocaleString('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function normalizeLookupKey(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase()
}

function sanitizeDigitsOnly(value: string, maxLen = 20): string {
  return value.replace(/\D+/g, '').slice(0, maxLen)
}

function sanitizeServiceTag7(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase().slice(0, 7)
}

function isValidOrderNumberLength(value: string): boolean {
  const digits = value.replace(/\D+/g, '')
  return digits.length === 16 || digits.length === 20
}

function isValidServiceTagLength(value: string): boolean {
  return value.trim().length === 7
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

function extractRowIsoDate(row: SavedDamageRow): string {
  if (row.created_at) {
    const parsed = new Date(row.created_at)
    if (!Number.isNaN(parsed.getTime())) {
      const yyyy = String(parsed.getFullYear())
      const mm = String(parsed.getMonth() + 1).padStart(2, '0')
      const dd = String(parsed.getDate()).padStart(2, '0')
      return `${yyyy}-${mm}-${dd}`
    }
  }
  const docNo = (row.doc_no || '').trim()
  const match = docNo.match(/(\d{4})(\d{2})(\d{2})$/)
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`
  }
  return ''
}

function getRowSortValue(row: SavedDamageRow, col: SortColumn): string | number {
  switch (col) {
    case 'order_number':
      return (row.order_number || '').trim().toLowerCase()
    case 'service_tag':
      return (row.service_tag || '').trim().toUpperCase()
    case 'part_name':
      return (row.part_name || '').trim().toLowerCase()
    case 'type_carton':
      return (row.type_carton || '').trim().toLowerCase()
    case 'qty':
      return row.qty ?? 1
    case 'remark':
      return formatRemarkDash(row.remark).toLowerCase()
    case 'status':
      return normalizeClassLabel(row.status, row.remark)
    default:
      return ''
  }
}

function compareSortValues(
  a: string | number,
  b: string | number,
  direction: Exclude<SortDirection, 'none'>
): number {
  let result = 0
  if (typeof a === 'number' && typeof b === 'number') {
    result = a - b
  } else {
    result = String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  }
  return direction === 'asc' ? result : -result
}

function lockPortraitOrientation(): void {
  if (typeof window === 'undefined') return
  const orient = window.screen?.orientation as
    | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
    | undefined
  if (!orient || typeof orient.lock !== 'function') return

  void orient.lock('portrait-primary').catch(() => {
    void orient.lock?.('portrait').catch(() => {
      // Ignore when browser or non-fullscreen context blocks orientation lock
    })
  })
}

function getScreenAngle(): number {
  if (typeof window === 'undefined') return 0
  const screenAngle = window.screen?.orientation?.angle
  if (typeof screenAngle === 'number') return screenAngle
  const legacyOrientation = (window as unknown as { orientation?: number }).orientation
  if (typeof legacyOrientation === 'number') return legacyOrientation
  return 0
}

function dismissKeyboard(el?: HTMLElement | null) {
  if (el && typeof el.blur === 'function') {
    el.blur()
  }
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
}

function scrollFieldIntoView(el?: HTMLElement | null) {
  if (!el || typeof window === 'undefined') return
  window.setTimeout(() => {
    el.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
  }, 250)
}

export interface ClassDamageFormViewProps {
  category: ClassDamageCategory
}

export default function ClassDamageFormView({ category }: ClassDamageFormViewProps) {
  const router = useRouter()

  const docPrefix = `DM-${category}-`
  const draftStorageKey = `class_damage_pending_draft_v1_${category}`

  const docCodeInputRef = useRef<HTMLInputElement | null>(null)
  const orderInputRef = useRef<HTMLInputElement | null>(null)
  const serviceTagInputRef = useRef<HTMLInputElement | null>(null)
  const partNameInputRef = useRef<HTMLInputElement | null>(null)
  const lastAutoSignatureRef = useRef<string>('')
  const draftHydratedRef = useRef<boolean>(false)

  const [darkMode, setDarkMode] = useState(false)
  const [, setSessionUser] = useState<SessionUser | null>(null)
  const [activeTab, setActiveTab] = useState<'form' | 'list'>('form')
  const [orientationAngle, setOrientationAngle] = useState(0)

  const [todaySuffix, setTodaySuffix] = useState('')
  const [docCustomCode, setDocCustomCode] = useState('')
  const [docTimestamp, setDocTimestamp] = useState('')

  const [damageType, setDamageType] = useState<DamageClassType>('')
  const [orderNumber, setOrderNumber] = useState('')
  const [serviceTag, setServiceTag] = useState('')
  const [partName, setPartName] = useState('')
  const [remark, setRemark] = useState('')

  const [products, setProducts] = useState<ProductOption[]>([])
  const [items, setItems] = useState<DamageItemRow[]>([])
  const [savedRows, setSavedRows] = useState<SavedDamageRow[]>([])
  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({})

  const [sortColumn, setSortColumn] = useState<SortColumn | null>(null)
  const [sortDirection, setSortDirection] = useState<SortDirection>('none')

  const [filterMode, setFilterMode] = useState<DateFilterMode>('all')
  const [filterDay, setFilterDay] = useState('')
  const [filterMonth, setFilterMonth] = useState('')
  const [filterYear, setFilterYear] = useState('')
  const [clientYear, setClientYear] = useState('')

  const [editingItem, setEditingItem] = useState<DamageItemRow | null>(null)
  const [editingSavedRow, setEditingSavedRow] = useState<EditingSavedDamageRow | null>(null)
  const [deletingSavedRow, setDeletingSavedRow] = useState<SavedDamageRow | null>(null)
  const [updatingSaved, setUpdatingSaved] = useState(false)
  const [deletingSaved, setDeletingSaved] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const isDocReady = docCustomCode.trim().length > 0
  const isClassReady = isDocReady && (damageType === 'Class1' || damageType === 'Class2')

  const fullDocNumber = useMemo(() => {
    const cleanedMiddle = docCustomCode.trim().replace(/\s+/g, '-')
    if (!todaySuffix) {
      return cleanedMiddle ? `${docPrefix}${cleanedMiddle}` : docPrefix
    }
    return cleanedMiddle
      ? `${docPrefix}${cleanedMiddle}-${todaySuffix}`
      : `${docPrefix}-${todaySuffix}`
  }, [docCustomCode, todaySuffix, docPrefix])

  const typeMapByPart = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of products) {
      const key = normalizeLookupKey(p.part_name)
      if (key && p.type_name.trim()) {
        map.set(key, p.type_name.trim())
      }
    }
    return map
  }, [products])

  const partNameOptions = useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const p of products) {
      const clean = p.part_name.trim()
      const key = normalizeLookupKey(clean)
      if (clean && !seen.has(key)) {
        seen.add(key)
        list.push(clean)
      }
    }
    return list
  }, [products])

  const resolveTypeFromPartName = (name: string): string => {
    const key = normalizeLookupKey(name)
    if (!key) return ''
    return typeMapByPart.get(key) || ''
  }

  const availableYears = useMemo(() => {
    const set = new Set<string>()
    if (clientYear) {
      set.add(clientYear)
    }
    for (const row of savedRows) {
      const iso = extractRowIsoDate(row)
      if (iso && iso.length >= 4) {
        set.add(iso.slice(0, 4))
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [savedRows, clientYear])

  const filteredSavedRows = useMemo(() => {
    if (filterMode === 'all') return savedRows
    return savedRows.filter((row) => {
      const iso = extractRowIsoDate(row)
      if (!iso) return false
      if (filterMode === 'day') {
        return !filterDay || iso === filterDay
      }
      if (filterMode === 'month') {
        return !filterMonth || iso.startsWith(filterMonth)
      }
      if (filterMode === 'year') {
        return !filterYear || iso.startsWith(`${filterYear}-`)
      }
      return true
    })
  }, [savedRows, filterMode, filterDay, filterMonth, filterYear])

  const groupedSavedDocs = useMemo(() => {
    const groups: Array<{
      docNo: string
      rows: SavedDamageRow[]
      totalQty: number
      class1Count: number
      class2Count: number
    }> = []
    const map = new Map<
      string,
      {
        docNo: string
        rows: SavedDamageRow[]
        totalQty: number
        class1Count: number
        class2Count: number
      }
    >()

    for (const row of filteredSavedRows) {
      const key = (row.doc_no || '-').trim() || '-'
      let current = map.get(key)
      if (!current) {
        current = {
          docNo: key,
          rows: [],
          totalQty: 0,
          class1Count: 0,
          class2Count: 0,
        }
        map.set(key, current)
        groups.push(current)
      }
      current.rows.push(row)
      current.totalQty += row.qty ?? 1
      const cls = normalizeClassLabel(row.status, row.remark)
      if (cls === 'Class1') {
        current.class1Count += 1
      } else {
        current.class2Count += 1
      }
    }

    if (!sortColumn || sortDirection === 'none') {
      return groups
    }

    return groups.map((group) => {
      const sortedRows = [...group.rows].sort((a, b) =>
        compareSortValues(
          getRowSortValue(a, sortColumn),
          getRowSortValue(b, sortColumn),
          sortDirection
        )
      )
      return {
        ...group,
        rows: sortedRows,
      }
    })
  }, [filteredSavedRows, sortColumn, sortDirection])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const syncOrientation = () => {
      lockPortraitOrientation()
      setOrientationAngle(getScreenAngle())
    }

    syncOrientation()
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncOrientation()
      }
    }

    window.addEventListener('orientationchange', syncOrientation)
    window.addEventListener('resize', syncOrientation)
    window.addEventListener('focus', syncOrientation)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.screen?.orientation?.addEventListener?.('change', syncOrientation)

    const now = new Date()
    const yr = String(now.getFullYear())
    setTodaySuffix(getCompactDateString(now))
    setDocTimestamp(formatDateTimeDisplay(now))
    setFilterDay(getTodayInputDateString(now))
    setFilterMonth(getTodayInputMonthString(now))
    setFilterYear(yr)
    setClientYear(yr)

    try {
      const rawSession =
        localStorage.getItem(MAIN_SESSION_KEY) ||
        localStorage.getItem(CENTER_SESSION_KEY)
      if (rawSession) {
        setSessionUser(JSON.parse(rawSession) as SessionUser)
      }
    } catch {
      setSessionUser(null)
    }

    draftHydratedRef.current = false
    setItems([])
    setDocCustomCode('')
    setDamageType('')
    setOrderNumber('')
    setServiceTag('')
    setPartName('')
    setRemark('')

    try {
      const rawDraft = localStorage.getItem(draftStorageKey)
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft) as Partial<StoredClassDamageDraft>
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
          setItems(parsed.items)
        }
        if (typeof parsed.docCustomCode === 'string' && parsed.docCustomCode) {
          setDocCustomCode(parsed.docCustomCode)
        }
        if (
          parsed.damageType === 'Class1' ||
          parsed.damageType === 'Class2' ||
          parsed.damageType === ''
        ) {
          setDamageType(parsed.damageType)
        }
        if (typeof parsed.orderNumber === 'string') {
          setOrderNumber(sanitizeDigitsOnly(parsed.orderNumber, 20))
        }
        if (typeof parsed.serviceTag === 'string') {
          setServiceTag(sanitizeServiceTag7(parsed.serviceTag))
        }
        if (typeof parsed.partName === 'string') {
          setPartName(parsed.partName)
        }
        if (typeof parsed.remark === 'string') {
          setRemark(parsed.remark)
        }
      }
    } catch {
      // Ignore invalid localStorage draft
    } finally {
      draftHydratedRef.current = true
    }

    return () => {
      unsubscribe()
      window.removeEventListener('orientationchange', syncOrientation)
      window.removeEventListener('resize', syncOrientation)
      window.removeEventListener('focus', syncOrientation)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.screen?.orientation?.removeEventListener?.('change', syncOrientation)
    }
  }, [draftStorageKey])

  useEffect(() => {
    if (!draftHydratedRef.current) return
    try {
      const hasAnyData =
        items.length > 0 ||
        Boolean(docCustomCode.trim()) ||
        Boolean(damageType) ||
        Boolean(orderNumber.trim()) ||
        Boolean(serviceTag.trim()) ||
        Boolean(partName.trim()) ||
        Boolean(remark.trim())

      if (!hasAnyData) {
        localStorage.removeItem(draftStorageKey)
        return
      }

      const payload: StoredClassDamageDraft = {
        items,
        docCustomCode,
        damageType,
        orderNumber,
        serviceTag,
        partName,
        remark,
      }
      localStorage.setItem(draftStorageKey, JSON.stringify(payload))
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftStorageKey,
    items,
    docCustomCode,
    damageType,
    orderNumber,
    serviceTag,
    partName,
    remark,
  ])

  const loadMasterProducts = async () => {
    setRefreshing(true)
    try {
      const { data, error } = await supabase
        .from('products')
        .select('product_id, part_name, type_name, unit')
        .limit(2000)

      if (error) {
        setFeedback({
          type: 'error',
          message: `ดึงข้อมูลตาราง products ไม่สำเร็จ: ${error.message}`,
        })
        return
      }

      const merged = new Map<string, ProductOption>()
      if (Array.isArray(data)) {
        for (const row of data as ProductRow[]) {
          const cleanPart = typeof row.part_name === 'string' ? row.part_name.trim() : ''
          const cleanType = typeof row.type_name === 'string' ? row.type_name.trim() : ''
          const cleanId = typeof row.product_id === 'string' ? row.product_id.trim() : ''
          const cleanUnit = typeof row.unit === 'string' ? row.unit.trim() : ''
          const key = normalizeLookupKey(cleanPart)
          if (key) {
            const prev = merged.get(key)
            merged.set(key, {
              product_id: cleanId || prev?.product_id || '',
              part_name: cleanPart,
              type_name: cleanType || prev?.type_name || '',
              unit: cleanUnit || prev?.unit || '',
            })
          }
        }
      }

      setProducts(Array.from(merged.values()))
    } finally {
      setRefreshing(false)
    }
  }

  const loadSavedDamageRows = async () => {
    const { data, error } = await supabase
      .from('class_damage')
      .select(
        'id, doc_no, order_number, service_tag, part_name, type_carton, qty, remark, status, created_by, created_at'
      )
      .ilike('doc_no', `${docPrefix}%`)
      .order('created_at', { ascending: false })
      .limit(500)

    if (!error && Array.isArray(data)) {
      const rows = data as SavedDamageRow[]
      setSavedRows(rows)
      setExpandedDocs((prev) => {
        if (Object.keys(prev).length > 0) return prev
        const firstDoc = rows[0]?.doc_no?.trim()
        return firstDoc ? { [firstDoc]: true } : {}
      })
    }
  }

  useEffect(() => {
    void loadMasterProducts()
    void loadSavedDamageRows()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  const handleToggleSort = (col: SortColumn) => {
    if (sortColumn !== col) {
      setSortColumn(col)
      setSortDirection('asc')
      return
    }
    if (sortDirection === 'asc') {
      setSortDirection('desc')
    } else if (sortDirection === 'desc') {
      setSortColumn(null)
      setSortDirection('none')
    } else {
      setSortDirection('asc')
    }
  }

  const renderSortIcon = (col: SortColumn) => {
    if (sortColumn !== col || sortDirection === 'none') {
      return <ArrowUpDown size={13} className="opacity-45 shrink-0" />
    }
    if (sortDirection === 'asc') {
      return <ArrowUp size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
    }
    return <ArrowDown size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
  }

  const toggleDocExpand = (docNo: string) => {
    setExpandedDocs((prev) => ({
      ...prev,
      [docNo]: !prev[docNo],
    }))
  }

  const handleExportGroupXlsx = (
    e: React.MouseEvent,
    docNo: string,
    rows: SavedDamageRow[]
  ) => {
    e.stopPropagation()

    const headers = ['order number', 'service tag', 'part name', 'type', 'remark']

    const mapToSheetRow = (r: SavedDamageRow) => ({
      'order number': (r.order_number || '').trim(),
      'service tag': (r.service_tag || '').trim().toUpperCase(),
      'part name': (r.part_name || '').trim(),
      type: (r.type_carton || '').trim(),
      remark: formatRemarkDash(r.remark),
    })

    const class1Rows = rows
      .filter((r) => normalizeClassLabel(r.status, r.remark) === 'Class1')
      .map(mapToSheetRow)

    const class2Rows = rows
      .filter((r) => normalizeClassLabel(r.status, r.remark) === 'Class2')
      .map(mapToSheetRow)

    const wsClass1 =
      class1Rows.length > 0
        ? XLSX.utils.json_to_sheet(class1Rows, { header: headers })
        : XLSX.utils.aoa_to_sheet([headers])

    const wsClass2 =
      class2Rows.length > 0
        ? XLSX.utils.json_to_sheet(class2Rows, { header: headers })
        : XLSX.utils.aoa_to_sheet([headers])

    const colWidths = [
      { wch: 24 },
      { wch: 18 },
      { wch: 28 },
      { wch: 16 },
      { wch: 24 },
    ]
    wsClass1['!cols'] = colWidths
    wsClass2['!cols'] = colWidths

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, wsClass1, 'Class1')
    XLSX.utils.book_append_sheet(wb, wsClass2, 'Class2')

    const safeFileName = (docNo || `class-damage-${category}`).replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    )
    XLSX.writeFile(wb, `${safeFileName}.xlsx`)

    setFeedback({
      type: 'success',
      message: `ส่งออกไฟล์ ${safeFileName}.xlsx สำเร็จ (Sheet: Class1 = ${class1Rows.length} รายการ, Class2 = ${class2Rows.length} รายการ)`,
    })
  }

  const handleOpenEditSavedRow = (row: SavedDamageRow) => {
    const classLabel = normalizeClassLabel(row.status, row.remark)
    const cleanPart = (row.part_name || '').trim()
    setEditingSavedRow({
      id: row.id,
      docNo: (row.doc_no || '-').trim(),
      damageType: classLabel,
      orderNumber: sanitizeDigitsOnly(row.order_number || '', 20),
      serviceTag: sanitizeServiceTag7(row.service_tag || ''),
      partName: cleanPart,
      type: (row.type_carton || '').trim() || resolveTypeFromPartName(cleanPart),
      remark: formatRemarkDash(row.remark),
    })
  }

  const handleSaveEditSavedRow = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSavedRow || updatingSaved) return

    const cleanOrder = sanitizeDigitsOnly(editingSavedRow.orderNumber, 20)
    const cleanTag = sanitizeServiceTag7(editingSavedRow.serviceTag)
    const cleanPart = editingSavedRow.partName.trim()

    if (!isValidOrderNumberLength(cleanOrder)) {
      setFeedback({
        type: 'error',
        message: 'Order_Number ต้องเป็นตัวเลขเท่านั้น และยาว 16 หลัก หรือ 20 หลักเท่านั้น',
      })
      return
    }

    if (!isValidServiceTagLength(cleanTag)) {
      setFeedback({
        type: 'error',
        message: 'Service_Tag ต้องกำหนดให้ยาว 7 หลักเท่านั้น',
      })
      return
    }

    if (!cleanPart) {
      setFeedback({
        type: 'error',
        message: 'กรุณาระบุ Part Name ก่อนบันทึกการแก้ไข',
      })
      return
    }

    setUpdatingSaved(true)
    try {
      const syncedType =
        resolveTypeFromPartName(cleanPart) || editingSavedRow.type.trim() || null
      const cleanRemark = formatRemarkDash(editingSavedRow.remark)

      const { error } = await supabase
        .from('class_damage')
        .update({
          order_number: cleanOrder,
          service_tag: cleanTag,
          part_name: cleanPart,
          type_carton: syncedType,
          remark: cleanRemark,
          status: editingSavedRow.damageType,
        })
        .eq('id', editingSavedRow.id)

      if (error) {
        setFeedback({
          type: 'error',
          message: `แก้ไขรายการไม่สำเร็จ: ${error.message}`,
        })
        return
      }

      setEditingSavedRow(null)
      dismissKeyboard()
      await loadSavedDamageRows()
      setFeedback({
        type: 'success',
        message: 'แก้ไขรายการในฐานข้อมูลเรียบร้อยแล้ว',
      })
    } finally {
      setUpdatingSaved(false)
    }
  }

  const handleConfirmDeleteSavedRow = async () => {
    if (!deletingSavedRow || deletingSaved) return
    setDeletingSaved(true)
    try {
      const { error } = await supabase
        .from('class_damage')
        .delete()
        .eq('id', deletingSavedRow.id)

      if (error) {
        setFeedback({
          type: 'error',
          message: `ลบรายการไม่สำเร็จ: ${error.message}`,
        })
        return
      }

      setDeletingSavedRow(null)
      await loadSavedDamageRows()
      setFeedback({
        type: 'success',
        message: 'ลบรายการออกจากฐานข้อมูลเรียบร้อยแล้ว',
      })
    } finally {
      setDeletingSaved(false)
    }
  }

  const handleDocCodeChange = (val: string) => {
    setDocCustomCode(val)
    setFeedback(null)
    if (!val.trim()) {
      setDamageType('')
      setOrderNumber('')
      setServiceTag('')
      setPartName('')
      setRemark('')
    }
  }

  const handleDocCodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      dismissKeyboard(e.currentTarget)
      if (!docCustomCode.trim()) {
        setFeedback({
          type: 'error',
          message: 'Step 1: กรุณากรอกเลขที่เอกสารก่อน',
        })
      }
    }
  }

  const handleDamageTypeSelect = (nextType: DamageClassType) => {
    if (!isDocReady) {
      setFeedback({
        type: 'error',
        message: 'Step 1: กรุณากรอกเลขที่เอกสารก่อนเลือก Class',
      })
      return
    }

    setDamageType(nextType)
    setFeedback(null)
    lastAutoSignatureRef.current = ''

    if (!nextType) {
      setOrderNumber('')
      setServiceTag('')
      setPartName('')
      setRemark('')
      return
    }

    window.setTimeout(() => {
      orderInputRef.current?.focus()
      scrollFieldIntoView(orderInputRef.current)
    }, 30)
  }

  const commitCompletedStepRow = (overrides?: {
    orderNumber?: string
    serviceTag?: string
    partName?: string
    remark?: string
  }) => {
    if (!isDocReady) {
      setFeedback({
        type: 'error',
        message: 'Step 1: กรุณากรอกเลขที่เอกสารก่อน',
      })
      return false
    }

    if (!isClassReady || !damageType) {
      setFeedback({
        type: 'error',
        message: 'Step 2: กรุณาเลือก Class1 หรือ Class2 ก่อน',
      })
      return false
    }

    const nextOrder = sanitizeDigitsOnly(overrides?.orderNumber ?? orderNumber, 20)
    const nextTag = sanitizeServiceTag7(overrides?.serviceTag ?? serviceTag)
    const nextPart = (overrides?.partName ?? partName).trim()
    const nextRemark = (overrides?.remark ?? remark).trim()

    if (!isValidOrderNumberLength(nextOrder)) {
      setFeedback({
        type: 'error',
        message: '3. Order_Number ต้องเป็นตัวเลขเท่านั้น และยาว 16 หลัก หรือ 20 หลักเท่านั้น',
      })
      return false
    }

    if (!isValidServiceTagLength(nextTag)) {
      setFeedback({
        type: 'error',
        message: '4. Service_Tag ต้องกำหนดให้ยาว 7 หลักเท่านั้น',
      })
      return false
    }

    if (!nextPart) {
      return false
    }

    const now = new Date()
    const currentSuffix = getCompactDateString(now)
    const currentDisplay = formatDateTimeDisplay(now)
    setTodaySuffix(currentSuffix)
    setDocTimestamp(currentDisplay)

    const cleanedMiddle = docCustomCode.trim().replace(/\s+/g, '-')
    const resolvedDocNo = `${docPrefix}${cleanedMiddle}-${currentSuffix}`
    const matchedType = resolveTypeFromPartName(nextPart)

    const signature = `${resolvedDocNo}|${damageType}|${nextOrder}|${nextTag}|${normalizeLookupKey(nextPart)}`
    if (lastAutoSignatureRef.current === signature) {
      return false
    }
    lastAutoSignatureRef.current = signature

    const newRow: DamageItemRow = {
      id: generateUuidV4(),
      docNo: resolvedDocNo,
      damageType,
      orderNumber: nextOrder,
      serviceTag: nextTag,
      partName: nextPart,
      type: matchedType,
      qty: 1,
      remark: nextRemark || '-',
      createdAt: currentDisplay,
    }

    setItems((prev) => {
      const nextItems = [newRow, ...prev]
      try {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            items: nextItems,
            docCustomCode,
            damageType,
            orderNumber: '',
            serviceTag: '',
            partName: '',
            remark: '',
          } satisfies StoredClassDamageDraft)
        )
      } catch {
        // Ignore storage errors
      }
      return nextItems
    })

    setOrderNumber('')
    setServiceTag('')
    setPartName('')
    setRemark('')
    dismissKeyboard(partNameInputRef.current)
    setFeedback({
      type: 'success',
      message: `เพิ่ม ${newRow.damageType} (${newRow.partName} · Type: ${matchedType || '-'}) เข้า "รายการรอส่ง" (1 QTY) แล้ว`,
    })

    window.setTimeout(() => {
      lastAutoSignatureRef.current = ''
      orderInputRef.current?.focus()
      scrollFieldIntoView(orderInputRef.current)
    }, 50)

    return true
  }

  const handlePartNameChange = (val: string) => {
    setPartName(val)
    if (isClassReady && orderNumber.trim() && serviceTag.trim() && val.trim()) {
      const matchedKey = normalizeLookupKey(val)
      const isExactOption = partNameOptions.some(
        (opt) => normalizeLookupKey(opt) === matchedKey
      )
      if (isExactOption) {
        dismissKeyboard(partNameInputRef.current)
        commitCompletedStepRow({ partName: val })
      }
    }
  }

  const handleOrderKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const cleanOrder = sanitizeDigitsOnly(orderNumber, 20)
      if (!isValidOrderNumberLength(cleanOrder)) {
        setFeedback({
          type: 'error',
          message:
            '3. Order_Number ต้องเป็นตัวเลขเท่านั้น และยาว 16 หลัก หรือ 20 หลักเท่านั้น',
        })
        return
      }
      setFeedback(null)
      dismissKeyboard(e.currentTarget)
      serviceTagInputRef.current?.focus()
      scrollFieldIntoView(serviceTagInputRef.current)
    }
  }

  const handleServiceTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const cleanTag = sanitizeServiceTag7(serviceTag)
      if (!isValidServiceTagLength(cleanTag)) {
        setFeedback({
          type: 'error',
          message: '4. Service_Tag ต้องกำหนดให้ยาว 7 หลักเท่านั้น',
        })
        return
      }
      setFeedback(null)
      dismissKeyboard(e.currentTarget)
      partNameInputRef.current?.focus()
      scrollFieldIntoView(partNameInputRef.current)
    }
  }

  const handlePartNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      dismissKeyboard(e.currentTarget)
      commitCompletedStepRow({ partName })
    }
  }

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((row) => row.id !== id))
    if (editingItem?.id === id) {
      setEditingItem(null)
    }
  }

  const handleOpenEditItem = (row: DamageItemRow) => {
    setEditingItem({
      ...row,
      orderNumber: sanitizeDigitsOnly(row.orderNumber, 20),
      serviceTag: sanitizeServiceTag7(row.serviceTag),
      type: resolveTypeFromPartName(row.partName) || row.type,
    })
  }

  const handleSaveEditItem = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    const cleanOrder = sanitizeDigitsOnly(editingItem.orderNumber, 20)
    const cleanTag = sanitizeServiceTag7(editingItem.serviceTag)
    const cleanPart = editingItem.partName.trim()

    if (!isValidOrderNumberLength(cleanOrder)) {
      setFeedback({
        type: 'error',
        message: 'Order_Number ต้องเป็นตัวเลขเท่านั้น และยาว 16 หลัก หรือ 20 หลักเท่านั้น',
      })
      return
    }

    if (!isValidServiceTagLength(cleanTag)) {
      setFeedback({
        type: 'error',
        message: 'Service_Tag ต้องกำหนดให้ยาว 7 หลักเท่านั้น',
      })
      return
    }

    if (!cleanPart) {
      setFeedback({
        type: 'error',
        message: 'กรุณาระบุ Part Name ก่อนบันทึกการแก้ไข',
      })
      return
    }

    const syncedType = resolveTypeFromPartName(cleanPart) || editingItem.type.trim()

    setItems((prev) =>
      prev.map((row) =>
        row.id === editingItem.id
          ? {
              ...editingItem,
              orderNumber: cleanOrder,
              serviceTag: cleanTag,
              partName: cleanPart,
              type: syncedType,
              remark: editingItem.remark.trim() || '-',
              qty: 1,
            }
          : row
      )
    )
    setEditingItem(null)
    dismissKeyboard()
    setFeedback({
      type: 'success',
      message: 'อัปเดตรายการในรายการรอส่งเรียบร้อยแล้ว',
    })
  }

  const handleSaveAll = async () => {
    if (items.length === 0 || submitting) return
    setSubmitting(true)
    setFeedback(null)
    dismissKeyboard()

    try {
      const now = new Date()
      const nowIso = now.toISOString()
      const savedDocList = Array.from(new Set(items.map((r) => r.docNo)))
      const payload = items.map((row) => {
        const cleanRemark = formatRemarkDash(row.remark)
        return {
          id: row.id || generateUuidV4(),
          doc_no: row.docNo,
          order_number: sanitizeDigitsOnly(row.orderNumber, 20) || null,
          service_tag: sanitizeServiceTag7(row.serviceTag) || null,
          part_name: row.partName,
          type_carton: row.type || resolveTypeFromPartName(row.partName) || null,
          qty: 1,
          remark: cleanRemark,
          status: row.damageType,
          created_by: 'system',
          created_at: nowIso,
        }
      })

      const { error } = await supabase.from('class_damage').insert(payload)

      if (error) {
        setFeedback({
          type: 'error',
          message: `บันทึกลงฐานข้อมูลไม่สำเร็จ: ${error.message}`,
        })
        setSubmitting(false)
        return
      }

      try {
        localStorage.removeItem(draftStorageKey)
      } catch {
        // Ignore storage errors
      }

      setTodaySuffix(getCompactDateString(now))
      setDocTimestamp(formatDateTimeDisplay(now))

      setFeedback({
        type: 'success',
        message: `บันทึกข้อมูล Class Damage (${category}) สำเร็จทั้งหมด ${items.length} รายการ (ไม่ต้องรอ Admin ตรวจสอบ)`,
      })
      setItems([])
      setDocCustomCode('')
      setDamageType('')
      setOrderNumber('')
      setServiceTag('')
      setPartName('')
      setRemark('')
      lastAutoSignatureRef.current = ''
      setFilterMode('all')
      setExpandedDocs((prev) => {
        const next = { ...prev }
        for (const d of savedDocList) {
          next[d] = true
        }
        return next
      })
      await loadSavedDamageRows()
      setActiveTab('list')
    } catch {
      setFeedback({
        type: 'error',
        message: 'เกิดข้อผิดพลาดระหว่างบันทึกรายการ',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const totalQty = useMemo(() => items.length, [items])

  const inputClass = (locked = false, uppercase = false) =>
    `w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition ${
      uppercase ? 'uppercase' : ''
    } ${
      locked
        ? darkMode
          ? 'bg-slate-900/50 border-slate-800 text-slate-500 cursor-not-allowed'
          : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
        : darkMode
        ? 'bg-slate-900/80 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
        : 'bg-slate-50/80 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
    }`

  const renderClassSelectorBox = () => {
    const options: Array<{ value: DamageClassType; label: string }> = [
      { value: '', label: '-- เลือก Class --' },
      { value: 'Class1', label: 'Class1' },
      { value: 'Class2', label: 'Class2' },
    ]

    return (
      <div
        className={`rounded-2xl border p-4 ${
          !isDocReady
            ? darkMode
              ? 'border-slate-800 bg-slate-900/40 opacity-75'
              : 'border-slate-200 bg-slate-50/80 opacity-75'
            : isClassReady
            ? darkMode
              ? 'border-emerald-700/60 bg-emerald-950/20'
              : 'border-emerald-200 bg-emerald-50/40'
            : darkMode
            ? 'border-amber-700/60 bg-amber-950/20'
            : 'border-amber-200 bg-amber-50/50'
        }`}
      >
        <div className="mb-3">
          <div className="block text-xs font-extrabold">
            2. Class (ประเภทความเสียหาย) <span className="text-rose-500">*</span>
          </div>
          <p
            className={`mt-0.5 text-[11px] ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {!isDocReady
              ? 'กรุณากรอก 1. เลขที่เอกสาร ก่อนจึงจะเลือก Class ได้'
              : isClassReady
              ? `เลือก ${damageType} แล้ว · Order_Number เฉพาะตัวเลข (16 หรือ 20 หลัก) · Service_Tag (7 หลัก)`
              : 'เลือก Class1 หรือ Class2 เพื่อทำ Step 3, 4, 5 ตามลำดับ'}
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="2. Class ประเภทความเสียหาย"
          className={`grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl border p-2 ${
            darkMode
              ? 'border-slate-800 bg-slate-950/60'
              : 'border-slate-200/90 bg-white'
          }`}
        >
          {options.map((opt) => {
            const selected = damageType === opt.value
            return (
              <button
                key={opt.value || 'empty'}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!isDocReady}
                onClick={() => handleDamageTypeSelect(opt.value)}
                className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-extrabold transition ${
                  !isDocReady
                    ? 'text-slate-400 cursor-not-allowed opacity-60'
                    : selected
                    ? opt.value === ''
                      ? darkMode
                        ? 'bg-slate-800 text-slate-100 ring-2 ring-slate-500 cursor-pointer'
                        : 'bg-slate-100 text-slate-800 ring-2 ring-slate-400 cursor-pointer'
                      : 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/30 cursor-pointer'
                    : darkMode
                    ? 'bg-slate-900/70 text-slate-300 hover:bg-slate-800 cursor-pointer'
                    : 'bg-slate-50/70 text-slate-700 hover:bg-slate-100 cursor-pointer'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                    selected
                      ? opt.value === ''
                        ? 'border-slate-600 bg-slate-600 text-white'
                        : 'border-white bg-white text-emerald-700'
                      : darkMode
                      ? 'border-slate-600'
                      : 'border-slate-300'
                  }`}
                >
                  {selected && <Check size={11} strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const renderPendingListSection = (standaloneView = false) => {
    if (standaloneView) {
      const savedTotalQty = filteredSavedRows.reduce((acc, r) => acc + (r.qty || 1), 0)
      return (
        <section
          className={`rounded-3xl border p-5 sm:p-7 transition-colors ${
            darkMode
              ? 'bg-slate-900/95 border-slate-800 shadow-xl'
              : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
          }`}
        >
          <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-black tracking-tight">
                    รายการที่บันทึกแล้ว · {category} (ไม่ต้องรอ Admin ตรวจสอบ)
                  </h2>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                      darkMode
                        ? 'bg-slate-800 text-slate-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {groupedSavedDocs.length} เอกสาร · {filteredSavedRows.length} รายการ
                  </span>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    รวม {savedTotalQty} QTY
                  </span>
                </div>
                <p
                  className={`text-xs mt-0.5 ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  กดที่ "เลขที่เอกสาร" เพื่อดูข้างใน · กดหัวคอลัมน์เพื่อเรียงลำดับ · Export .xlsx แยก 2 ชีท (Class1, Class2)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>กลับไปทำรายการ</span>
            </button>
          </div>

          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
              darkMode
                ? 'border-slate-800 bg-slate-950/50'
                : 'border-slate-200/80 bg-slate-50/80'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 mr-1">
                <Calendar size={14} className="text-sky-600 dark:text-sky-400" />
                <span>กรองตาม:</span>
              </span>

              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'day', label: 'รายวัน' },
                  { id: 'month', label: 'รายเดือน' },
                  { id: 'year', label: 'รายปี' },
                ] as Array<{ id: DateFilterMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterMode(opt.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                    filterMode === opt.id
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : darkMode
                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filterMode === 'day' && (
                <input
                  type="date"
                  value={filterDay}
                  onChange={(e) => setFilterDay(e.target.value)}
                  aria-label="เลือกวันที่"
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold outline-none ${
                    darkMode
                      ? 'border-slate-700 bg-slate-900 text-slate-100'
                      : 'border-slate-200 bg-white text-slate-800'
                  }`}
                />
              )}

              {filterMode === 'month' && (
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  aria-label="เลือกเดือน"
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold outline-none ${
                    darkMode
                      ? 'border-slate-700 bg-slate-900 text-slate-100'
                      : 'border-slate-200 bg-white text-slate-800'
                  }`}
                />
              )}

              {filterMode === 'year' && (
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  aria-label="เลือกปี"
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold outline-none cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-900 text-slate-100'
                      : 'border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      ปี {yr}
                    </option>
                  ))}
                </select>
              )}

              {sortColumn && sortDirection !== 'none' && (
                <button
                  type="button"
                  onClick={() => {
                    setSortColumn(null)
                    setSortDirection('none')
                  }}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    darkMode
                      ? 'border-sky-800 bg-sky-950/60 text-sky-300 hover:bg-sky-900/60'
                      : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100'
                  }`}
                >
                  รีเซ็ตการเรียง
                </button>
              )}

              {filterMode !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>

          {groupedSavedDocs.length === 0 ? (
            <div
              className={`mt-4 rounded-2xl border border-dashed py-10 px-4 text-center text-xs sm:text-sm font-bold ${
                darkMode
                  ? 'border-slate-800 bg-slate-950/40 text-slate-400'
                  : 'border-slate-200 bg-slate-50/60 text-slate-500'
              }`}
            >
              ไม่พบรายการของ {category} ตามช่วง วัน/เดือน/ปี ที่เลือก
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {groupedSavedDocs.map((group) => {
                const isOpen = !!expandedDocs[group.docNo]
                return (
                  <div
                    key={group.docNo}
                    className={`rounded-2xl border overflow-hidden transition-colors ${
                      darkMode
                        ? 'border-slate-800 bg-slate-950/40'
                        : 'border-slate-200/90 bg-slate-50/50'
                    }`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleDocExpand(group.docNo)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          toggleDocExpand(group.docNo)
                        }
                      }}
                      className={`w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition cursor-pointer ${
                        darkMode
                          ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-100'
                          : 'bg-slate-50 hover:bg-slate-100/90 text-slate-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        {isOpen ? (
                          <ChevronDown size={17} className="text-rose-500 shrink-0" />
                        ) : (
                          <ChevronRight size={17} className="text-slate-400 shrink-0" />
                        )}
                        <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                          เลขที่เอกสาร:
                        </span>
                        <span className="font-mono text-sm font-black text-purple-700 dark:text-purple-300">
                          {group.docNo}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                            darkMode
                              ? 'bg-slate-900 text-slate-200'
                              : 'bg-white text-slate-700 border border-slate-200/80'
                          }`}
                        >
                          {group.rows.length} รายการ
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                          {group.totalQty} QTY
                        </span>

                        {isOpen && (
                          <button
                            type="button"
                            onClick={(e) =>
                              handleExportGroupXlsx(e, group.docNo, group.rows)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-extrabold text-white shadow-2xs transition cursor-pointer"
                          >
                            <Download size={13} />
                            <span>Export .xlsx</span>
                          </button>
                        )}

                        <span className="text-xs font-extrabold text-sky-600 dark:text-sky-400">
                          {isOpen ? 'ซ่อน' : 'กดดูข้างใน'}
                        </span>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="overflow-x-auto border-t border-slate-200/80 dark:border-slate-800">
                        <table className="w-full text-left text-xs sm:text-sm">
                          <thead
                            className={
                              darkMode
                                ? 'bg-slate-900 text-slate-300'
                                : 'bg-white text-slate-700'
                            }
                          >
                            <tr>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('order_number')}
                                  className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>Order_Number</span>
                                  {renderSortIcon('order_number')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('service_tag')}
                                  className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>Service_Tag</span>
                                  {renderSortIcon('service_tag')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('part_name')}
                                  className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>Part Name</span>
                                  {renderSortIcon('part_name')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('type_carton')}
                                  className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>Type</span>
                                  {renderSortIcon('type_carton')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('qty')}
                                  className="inline-flex items-center justify-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>QTY</span>
                                  {renderSortIcon('qty')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('remark')}
                                  className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>Remark</span>
                                  {renderSortIcon('remark')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('status')}
                                  className="inline-flex items-center gap-1.5 hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
                                >
                                  <span>สถานะ</span>
                                  {renderSortIcon('status')}
                                </button>
                              </th>
                              <th
                                className={`sticky right-0 z-10 px-3.5 py-2.5 font-extrabold text-center whitespace-nowrap border-l ${
                                  darkMode
                                    ? 'bg-slate-900 text-slate-200 border-slate-800 shadow-[-8px_0_12px_-6px_rgba(2,6,23,0.75)]'
                                    : 'bg-white text-slate-700 border-slate-200/80 shadow-[-8px_0_12px_-6px_rgba(15,23,42,0.08)]'
                                }`}
                              >
                                จัดการ
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                            {group.rows.map((row) => {
                              const classLabel = normalizeClassLabel(row.status, row.remark)
                              const remarkDisplay = formatRemarkDash(row.remark)
                              return (
                                <tr
                                  key={row.id}
                                  className={`group ${
                                    darkMode
                                      ? 'bg-slate-900/70 hover:bg-slate-800/50 transition-colors'
                                      : 'bg-white hover:bg-slate-50/80 transition-colors'
                                  }`}
                                >
                                  <td className="px-3.5 py-2.5 font-mono font-semibold whitespace-nowrap">
                                    {row.order_number || '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-mono font-semibold uppercase whitespace-nowrap">
                                    {row.service_tag ? row.service_tag.toUpperCase() : '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-bold whitespace-nowrap">
                                    {row.part_name || '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                    {row.type_carton || '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-center font-extrabold whitespace-nowrap">
                                    {row.qty ?? 1}
                                  </td>
                                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                                    {remarkDisplay}
                                  </td>
                                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                                    <span
                                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                                        classLabel === 'Class1'
                                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                          : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                      }`}
                                    >
                                      {classLabel}
                                    </span>
                                  </td>
                                  <td
                                    className={`sticky right-0 z-10 px-3.5 py-2.5 text-center whitespace-nowrap border-l transition-colors ${
                                      darkMode
                                        ? 'bg-slate-900 group-hover:bg-slate-800 border-slate-800 shadow-[-8px_0_12px_-6px_rgba(2,6,23,0.75)]'
                                        : 'bg-white group-hover:bg-slate-50 border-slate-200/80 shadow-[-8px_0_12px_-6px_rgba(15,23,42,0.08)]'
                                    }`}
                                  >
                                    <div className="inline-flex items-center justify-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditSavedRow(row)}
                                        aria-label="แก้ไขรายการ"
                                        title="แก้ไขรายการ"
                                        className="inline-flex items-center justify-center rounded-lg p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 cursor-pointer"
                                      >
                                        <Pencil size={15} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeletingSavedRow(row)}
                                        aria-label="ลบรายการ"
                                        title="ลบรายการ"
                                        className="inline-flex items-center justify-center rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
                                      >
                                        <Trash2 size={15} />
                                      </button>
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
          )}
        </section>
      )
    }

    return (
      <section
        className={`rounded-3xl border p-5 sm:p-7 transition-colors ${
          darkMode
            ? 'bg-slate-900/95 border-slate-800 shadow-xl'
            : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
        }`}
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
              <Layers size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight">
                  รายการรอส่ง · {category}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                    darkMode
                      ? 'bg-slate-800 text-slate-200'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {items.length} รายการ
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  รวม {totalQty} QTY
                </span>
              </div>
              <p
                className={`text-xs mt-0.5 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                เก็บงานค้างให้อัตโนมัติแม้ปิดหรือออกจากแอป · กดบันทึกรายการแล้วใช้งานต่อได้ทันที
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => void handleSaveAll()}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition cursor-pointer"
              >
                <Save size={14} />
                <span>
                  {submitting
                    ? 'กำลังบันทึก...'
                    : `บันทึกรายการทั้งหมด (${items.length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {items.length === 0 ? (
          <div
            className={`mt-4 rounded-2xl border border-dashed py-10 px-4 text-center text-xs sm:text-sm font-bold ${
              darkMode
                ? 'border-slate-800 bg-slate-950/40 text-slate-400'
                : 'border-slate-200 bg-slate-50/60 text-slate-500'
            }`}
          >
            ยังไม่มีรายการรอส่ง ({category}) — กรอก 1. เลขที่เอกสาร แล้วเลือก 2. Class และกรอก 3. Order_Number (16 หรือ 20 หลัก) → 4. Service_Tag (7 หลัก) → 5. Part Name
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead
                className={
                  darkMode
                    ? 'bg-slate-800/95 text-slate-300'
                    : 'bg-slate-50 text-slate-700'
                }
              >
                <tr>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    1. เลขที่เอกสาร
                  </th>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    2. Class
                  </th>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    3. Order_Number
                  </th>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    4. Service_Tag
                  </th>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    5. Part Name
                  </th>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    Type
                  </th>
                  <th className="px-3.5 py-3 font-extrabold text-center whitespace-nowrap">
                    QTY
                  </th>
                  <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                    Remark
                  </th>
                  <th
                    className={`sticky right-0 z-10 px-3.5 py-3 font-extrabold text-center whitespace-nowrap border-l ${
                      darkMode
                        ? 'bg-slate-800 text-slate-200 border-slate-700 shadow-[-8px_0_12px_-6px_rgba(2,6,23,0.75)]'
                        : 'bg-slate-50 text-slate-700 border-slate-200/80 shadow-[-8px_0_12px_-6px_rgba(15,23,42,0.08)]'
                    }`}
                  >
                    จัดการ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {items.map((row) => {
                  const displayType =
                    row.type || resolveTypeFromPartName(row.partName) || '-'
                  return (
                    <tr
                      key={row.id}
                      className={`group ${
                        darkMode
                          ? 'bg-slate-900/95 hover:bg-slate-800/60 transition-colors'
                          : 'bg-white hover:bg-slate-50/90 transition-colors'
                      }`}
                    >
                      <td className="px-3.5 py-3 font-mono text-xs font-bold whitespace-nowrap">
                        {row.docNo}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span className="inline-flex rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-extrabold text-rose-600 dark:text-rose-300">
                          {row.damageType}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 font-mono font-semibold whitespace-nowrap">
                        {row.orderNumber || '-'}
                      </td>
                      <td className="px-3.5 py-3 font-mono font-semibold uppercase whitespace-nowrap">
                        {row.serviceTag ? row.serviceTag.toUpperCase() : '-'}
                      </td>
                      <td className="px-3.5 py-3 font-bold whitespace-nowrap">
                        {row.partName}
                      </td>
                      <td className="px-3.5 py-3 font-semibold whitespace-nowrap">
                        {displayType}
                      </td>
                      <td className="px-3.5 py-3 text-center font-extrabold whitespace-nowrap">
                        {row.qty}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {formatRemarkDash(row.remark)}
                      </td>
                      <td
                        className={`sticky right-0 z-10 px-3.5 py-3 text-center whitespace-nowrap border-l transition-colors ${
                          darkMode
                            ? 'bg-slate-900 group-hover:bg-slate-800 border-slate-800 shadow-[-8px_0_12px_-6px_rgba(2,6,23,0.75)]'
                            : 'bg-white group-hover:bg-slate-50 border-slate-200/80 shadow-[-8px_0_12px_-6px_rgba(15,23,42,0.08)]'
                        }`}
                      >
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditItem(row)}
                            aria-label="แก้ไขรายการ"
                            title="แก้ไขรายการ"
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 cursor-pointer"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(row.id)}
                            aria-label="ลบรายการ"
                            title="ลบรายการ"
                            className="inline-flex items-center justify-center rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  return (
    <div
      style={{
        transform: orientationAngle !== 0 ? `rotate(${-orientationAngle}deg)` : undefined,
        transformOrigin: 'center center',
      }}
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขรายการรอส่ง"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            className={`w-full max-w-lg rounded-3xl border p-6 transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-100 shadow-2xl'
                : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
              <h3 className="text-base font-black">แก้ไขรายการรอส่ง</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEditItem} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">Class</label>
                  <select
                    value={editingItem.damageType}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        damageType: e.target.value as 'Class1' | 'Class2',
                      })
                    }
                    className={inputClass(false)}
                  >
                    <option value="Class1">Class1</option>
                    <option value="Class2">Class2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Order_Number (ตัวเลข 16 หรือ 20 หลัก)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={20}
                    value={editingItem.orderNumber}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        orderNumber: sanitizeDigitsOnly(e.target.value, 20),
                      })
                    }
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Service_Tag (7 หลัก ตัวพิมพ์ใหญ่)
                  </label>
                  <input
                    type="text"
                    maxLength={7}
                    value={editingItem.serviceTag}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        serviceTag: sanitizeServiceTag7(e.target.value),
                      })
                    }
                    className={inputClass(false, true)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Part Name *
                  </label>
                  <input
                    type="text"
                    list="damage-part-name-list"
                    value={editingItem.partName}
                    onChange={(e) => {
                      const nextVal = e.target.value
                      const syncedType = resolveTypeFromPartName(nextVal)
                      setEditingItem({
                        ...editingItem,
                        partName: nextVal,
                        type: syncedType || editingItem.type,
                      })
                    }}
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Type (จาก type_name)
                  </label>
                  <input
                    type="text"
                    value={editingItem.type}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, type: e.target.value })
                    }
                    className={inputClass(false)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">Remark</label>
                  <input
                    type="text"
                    value={editingItem.remark}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, remark: e.target.value })
                    }
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingSavedRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขรายการที่บันทึกแล้ว"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            className={`w-full max-w-lg rounded-3xl border p-6 transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-100 shadow-2xl'
                : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black">แก้ไขรายการที่บันทึกแล้ว</h3>
                <p className="text-xs font-mono text-purple-600 dark:text-purple-300 mt-0.5">
                  {editingSavedRow.docNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSavedRow(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEditSavedRow} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    สถานะ (Class)
                  </label>
                  <select
                    value={editingSavedRow.damageType}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        damageType: e.target.value as 'Class1' | 'Class2',
                      })
                    }
                    className={inputClass(false)}
                  >
                    <option value="Class1">Class1</option>
                    <option value="Class2">Class2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Order_Number (ตัวเลข 16 หรือ 20 หลัก)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={20}
                    value={editingSavedRow.orderNumber}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        orderNumber: sanitizeDigitsOnly(e.target.value, 20),
                      })
                    }
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Service_Tag (7 หลัก ตัวพิมพ์ใหญ่)
                  </label>
                  <input
                    type="text"
                    maxLength={7}
                    value={editingSavedRow.serviceTag}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        serviceTag: sanitizeServiceTag7(e.target.value),
                      })
                    }
                    className={inputClass(false, true)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Part Name *
                  </label>
                  <input
                    type="text"
                    list="damage-part-name-list"
                    value={editingSavedRow.partName}
                    onChange={(e) => {
                      const nextVal = e.target.value
                      const syncedType = resolveTypeFromPartName(nextVal)
                      setEditingSavedRow({
                        ...editingSavedRow,
                        partName: nextVal,
                        type: syncedType || editingSavedRow.type,
                      })
                    }}
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">Type</label>
                  <input
                    type="text"
                    value={editingSavedRow.type}
                    onChange={(e) =>
                      setEditingSavedRow({ ...editingSavedRow, type: e.target.value })
                    }
                    className={inputClass(false)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">Remark</label>
                  <input
                    type="text"
                    value={editingSavedRow.remark}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        remark: e.target.value,
                      })
                    }
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSavedRow(null)}
                  className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={updatingSaved}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-60"
                >
                  {updatingSaved ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingSavedRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ยืนยันการลบรายการ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            className={`w-full max-w-md rounded-3xl border p-6 transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-100 shadow-2xl'
                : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
            }`}
          >
            <h3 className="text-base font-black text-rose-600 dark:text-rose-400">
              ยืนยันการลบรายการ
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              ต้องการลบรายการ{' '}
              <span className="font-extrabold">{deletingSavedRow.part_name || '-'}</span>{' '}
              (Service Tag:{' '}
              <span className="font-mono font-bold">
                {(deletingSavedRow.service_tag || '-').toUpperCase()}
              </span>
              ) ออกจากระบบใช่หรือไม่?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingSavedRow(null)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deletingSaved}
                onClick={() => void handleConfirmDeleteSavedRow()}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-60"
              >
                {deletingSaved ? 'กำลังลบ...' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push('/form/center')}
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              darkMode
                ? 'border-slate-700 bg-slate-900/90 text-slate-100 hover:bg-slate-800 shadow-xs'
                : 'border-slate-200/90 bg-white text-slate-800 hover:bg-slate-50 shadow-2xs'
            }`}
          >
            <ArrowLeft size={16} />
            <span>กลับหน้า Form Center</span>
          </button>

          <button
            type="button"
            onClick={() => setSavedDarkMode(!darkMode)}
            aria-label={darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            title={darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition cursor-pointer ${
              darkMode
                ? 'border-slate-700 bg-slate-900/90 text-amber-300 hover:bg-slate-800 shadow-xs'
                : 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 shadow-2xs'
            }`}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void loadSavedDamageRows()
                setActiveTab('list')
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'list'
                  ? 'border-rose-500 bg-rose-600 text-white shadow-xs'
                  : darkMode
                  ? 'border-rose-500/50 bg-slate-900 text-slate-100 hover:bg-slate-800'
                  : 'border-rose-400 bg-white text-slate-800 hover:bg-rose-50/60'
              }`}
            >
              <Layers size={14} />
              <span>รายการ</span>
              {items.length > 0 && (
                <span className="rounded-full bg-rose-500/20 px-1.5 py-0.2 text-[11px] font-black">
                  {items.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'form'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Plus size={14} />
              <span>ทำรายการ</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const now = new Date()
              const yr = String(now.getFullYear())
              setTodaySuffix(getCompactDateString(now))
              setDocTimestamp(formatDateTimeDisplay(now))
              setClientYear(yr)
              void loadMasterProducts()
              void loadSavedDamageRows()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>รีเฟรช ({partNameOptions.length})</span>
          </button>
        </div>

        {feedback && (
          <div
            role="alert"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 size={17} className="shrink-0" />
              ) : (
                <XCircle size={17} className="shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-black opacity-70 hover:opacity-100 cursor-pointer"
            >
              ปิด
            </button>
          </div>
        )}

        {activeTab === 'form' ? (
          <>
            <section
              className={`rounded-3xl border p-6 sm:p-8 transition-colors ${
                darkMode
                  ? 'bg-slate-900/95 border-slate-800 shadow-xl'
                  : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
              }`}
            >
              <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h1 className="text-lg sm:text-xl font-black tracking-tight">
                      บันทึกกล่องเสียหาย (Class Damage · {category})
                    </h1>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-purple-700 dark:text-purple-300">
                        1. เลขที่เอกสาร *:
                      </span>
                      <div className="inline-flex items-center rounded-xl border-2 border-purple-500 bg-purple-50/70 px-2.5 py-1 font-mono text-xs font-extrabold text-purple-900 dark:bg-purple-950/50 dark:text-purple-200">
                        <span>{docPrefix}</span>
                        <input
                          ref={docCodeInputRef}
                          type="text"
                          value={docCustomCode}
                          onChange={(e) => handleDocCodeChange(e.target.value)}
                          onKeyDown={handleDocCodeKeyDown}
                          placeholder="กรอกเอง"
                          aria-label="Step 1 กรอกเลขที่เอกสาร"
                          className="w-24 bg-transparent px-1 text-center font-mono text-xs font-extrabold text-purple-700 placeholder:text-purple-400 outline-none dark:text-purple-300"
                        />
                        <span>-{todaySuffix || 'YYYYMMDD'}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {docTimestamp} · {fullDocNumber}
                      </span>
                    </div>
                  </div>
                </div>

                <span className="inline-flex self-start items-center rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-extrabold tracking-wide text-rose-600 dark:text-rose-300">
                  CLASS DAMAGE · {category}
                </span>
              </div>

              <div className="mt-6 space-y-5">
                {renderClassSelectorBox()}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="damage-order-number"
                        className="block text-xs font-extrabold"
                      >
                        3. Order_Number <span className="text-rose-500">*</span>
                      </label>
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          isValidOrderNumberLength(orderNumber)
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        ตัวเลข {orderNumber.length} หลัก (16 หรือ 20)
                      </span>
                    </div>
                    <input
                      ref={orderInputRef}
                      id="damage-order-number"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={20}
                      disabled={!isClassReady}
                      value={orderNumber}
                      onChange={(e) => {
                        setOrderNumber(sanitizeDigitsOnly(e.target.value, 20))
                        if (feedback?.type === 'error') setFeedback(null)
                      }}
                      onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
                      onKeyDown={handleOrderKeyDown}
                      placeholder={
                        isClassReady
                          ? 'ตัวเลข 16 หรือ 20 หลัก แล้วกด Enter'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      className={`${inputClass(!isClassReady)} font-mono scroll-mt-28`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="damage-service-tag"
                        className="block text-xs font-extrabold"
                      >
                        4. Service_Tag (ตัวพิมพ์ใหญ่){' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          isValidServiceTagLength(serviceTag)
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {serviceTag.length}/7 หลัก
                      </span>
                    </div>
                    <input
                      ref={serviceTagInputRef}
                      id="damage-service-tag"
                      type="text"
                      maxLength={7}
                      disabled={!isClassReady}
                      value={serviceTag}
                      onChange={(e) => {
                        setServiceTag(sanitizeServiceTag7(e.target.value))
                        if (feedback?.type === 'error') setFeedback(null)
                      }}
                      onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
                      onKeyDown={handleServiceTagKeyDown}
                      placeholder={
                        isClassReady
                          ? 'SERVICE TAG 7 หลัก แล้วกด ENTER'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      className={`${inputClass(!isClassReady, true)} font-mono scroll-mt-28`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="damage-part-name"
                    className="block text-xs font-extrabold mb-1.5"
                  >
                    5. Part Name (จบ Step แล้วเพิ่มเข้ารายการรอส่งอัตโนมัติ){' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={partNameInputRef}
                    id="damage-part-name"
                    type="text"
                    list="damage-part-name-list"
                    disabled={!isClassReady}
                    value={partName}
                    onChange={(e) => handlePartNameChange(e.target.value)}
                    onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
                    onKeyDown={handlePartNameKeyDown}
                    placeholder={
                      isClassReady
                        ? 'เลือกหรือพิมพ์ Part Name แล้วกด Enter...'
                        : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                    }
                    className={`${inputClass(!isClassReady)} scroll-mt-28`}
                  />
                  <datalist id="damage-part-name-list">
                    {partNameOptions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label
                    htmlFor="damage-remark"
                    className="block text-xs font-extrabold mb-1.5"
                  >
                    Remark (สาเหตุความเสียหาย / หมายเหตุ)
                  </label>
                  <input
                    id="damage-remark"
                    type="text"
                    disabled={!isClassReady}
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    placeholder={
                      isClassReady
                        ? 'เช่น กล่องฉีกขาด, เปียกน้ำ, บุบเสียหาย (ถ้ามี)'
                        : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                    }
                    className={inputClass(!isClassReady)}
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveAll()}
                    disabled={items.length === 0 || submitting}
                    className={`w-full rounded-2xl py-3 px-4 text-sm font-extrabold inline-flex items-center justify-center gap-2 transition ${
                      items.length > 0 && !submitting
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 cursor-pointer'
                        : darkMode
                        ? 'bg-emerald-950/40 text-emerald-500/60 cursor-not-allowed'
                        : 'bg-emerald-100/80 text-emerald-700/50 cursor-not-allowed'
                    }`}
                  >
                    <Save size={16} />
                    <span>
                      {submitting
                        ? 'กำลังบันทึกรายการ...'
                        : `บันทึกรายการทั้งหมด (${items.length} รายการ · รวม ${totalQty} QTY)`}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {renderPendingListSection(false)}
          </>
        ) : (
          renderPendingListSection(true)
        )}
      </main>
    </div>
  )
}