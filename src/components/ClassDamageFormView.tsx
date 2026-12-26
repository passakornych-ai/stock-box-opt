'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  Loader2,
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
const ALLOWED_ORDER_PREFIXES = ['3810', '0107'] as const
const DEFAULT_TYPE_OPTIONS = [
  'Monitor',
  'Notebook',
  'Server',
  'CPU',
  'ไม่พบข้อมูล',
  'EMC Storage',
  'Desktop',
  'AIO',
] as const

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

interface EditingDocNoModalState {
  oldDocNo: string
  newDocNo: string
  rowCount: number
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

interface ValidationPopupState {
  open: boolean
  title: string
  message: string
  targetField: 'order' | 'service_tag' | 'part_name'
}

interface MissingPartModalState {
  open: boolean
  partName: string
  typeCarton: string
  unit: string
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
  return value.replace(/\s+/g, ' ').trim().toUpperCase()
}

function normalizeOrderKey(value?: string | null): string {
  return (value || '').replace(/\D+/g, '').trim()
}

function sanitizeDigitsOnly(value: string, maxLen = 20): string {
  return value.replace(/\D+/g, '').slice(0, maxLen)
}

function sanitizeServiceTag(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

function sanitizePartName(value: string): string {
  return value.toUpperCase()
}

function sanitizeDocNo(value: string): string {
  return value.replace(/\s+/g, '-').toUpperCase()
}

function formatOrderLast10(value?: string | null): string {
  const clean = (value || '').trim()
  if (!clean) return '-'
  return clean.length > 10 ? clean.slice(-10) : clean
}

function hasAllowedOrderPrefix(value: string): boolean {
  const digits = value.replace(/\D+/g, '')
  return ALLOWED_ORDER_PREFIXES.some((prefix) => digits.startsWith(prefix))
}

function isValidOrderNumberLength(value: string): boolean {
  const digits = value.replace(/\D+/g, '')
  return digits.length === 16 || digits.length === 20
}

function isValidOrderNumber(value: string): boolean {
  const digits = value.replace(/\D+/g, '')
  return hasAllowedOrderPrefix(digits) && isValidOrderNumberLength(digits)
}

function isValidServiceTagLength(value: string): boolean {
  return value.trim().length === 7
}

function normalizeUserRole(role?: string | null): SessionUser['role'] | null {
  const clean = (role || '').trim().toLowerCase()
  if (clean === 'admin') return 'admin'
  if (clean === 'user') return 'user'
  return null
}

function isAdminRole(role?: string | null): boolean {
  return normalizeUserRole(role) === 'admin'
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
      return (row.part_name || '').trim().toUpperCase()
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
  backHref?: string
  backLabel?: string
}

export default function ClassDamageFormView({
  category,
  backHref = '/form/center',
  backLabel = 'กลับหน้า Form Center',
}: ClassDamageFormViewProps) {
  const router = useRouter()

  const docPrefix = `DM-${category}-`
  const draftStorageKey = `class_damage_pending_draft_v1_${category}`

  const docCodeInputRef = useRef<HTMLInputElement | null>(null)
  const orderInputRef = useRef<HTMLInputElement | null>(null)
  const serviceTagInputRef = useRef<HTMLInputElement | null>(null)
  const partNameInputRef = useRef<HTMLInputElement | null>(null)
  const newPartNameInputRef = useRef<HTMLInputElement | null>(null)
  const typeDropdownRef = useRef<HTMLDivElement | null>(null)
  const lastAutoSignatureRef = useRef<string>('')
  const draftHydratedRef = useRef<boolean>(false)

  const [darkMode, setDarkMode] = useState(false)
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null)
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
  const [editingDocModal, setEditingDocModal] = useState<EditingDocNoModalState | null>(null)
  const [updatingDocNo, setUpdatingDocNo] = useState(false)
  const [deletingSavedRow, setDeletingSavedRow] = useState<SavedDamageRow | null>(null)
  const [updatingSaved, setUpdatingSaved] = useState(false)
  const [deletingSaved, setDeletingSaved] = useState(false)

  const [validationPopup, setValidationPopup] = useState<ValidationPopupState | null>(null)
  const [missingPartPrompt, setMissingPartPrompt] = useState<string | null>(null)
  const [addPartModal, setAddPartModal] = useState<MissingPartModalState | null>(null)
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false)
  const [customTypeMode, setCustomTypeMode] = useState(false)
  const [savingProduct, setSavingProduct] = useState(false)
  const [postSaveLoadingPopup, setPostSaveLoadingPopup] = useState<{
    open: boolean
    title: string
    subtitle: string
  }>({
    open: false,
    title: '',
    subtitle: '',
  })

  const [submitting, setSubmitting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const isAdmin = useMemo(() => isAdminRole(sessionUser?.role), [sessionUser?.role])
  const isDocReady = docCustomCode.trim().length > 0
  const isClassReady = isDocReady && (damageType === 'Class1' || damageType === 'Class2')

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

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? '0 4px 12px -6px rgba(2, 6, 23, 0.6)'
      : '0 4px 12px -6px rgba(15, 23, 42, 0.08)',
  }

  const softSurfaceStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(203, 213, 225, 0.85)',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

  const getFieldStyle = (locked = false): React.CSSProperties => ({
    backgroundColor: locked
      ? darkMode
        ? 'rgba(15, 23, 42, 0.5)'
        : '#f1f5f9'
      : darkMode
      ? '#0f172a'
      : '#f8fafc',
    color: locked ? mutedTextColor : primaryTextColor,
    borderColor: locked
      ? darkMode
        ? 'rgba(148, 163, 184, 0.1)'
        : 'rgba(203, 213, 225, 0.6)'
      : darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow:
      !locked && !darkMode
        ? '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset'
        : 'none',
  })

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        typeDropdownRef.current &&
        !typeDropdownRef.current.contains(event.target as Node)
      ) {
        setTypeDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const focusAndResetField = useCallback(
    (target: 'order' | 'service_tag' | 'part_name') => {
      window.setTimeout(() => {
        if (target === 'order') {
          setOrderNumber('')
          orderInputRef.current?.focus()
          scrollFieldIntoView(orderInputRef.current)
        } else if (target === 'service_tag') {
          setServiceTag('')
          serviceTagInputRef.current?.focus()
          scrollFieldIntoView(serviceTagInputRef.current)
        } else {
          partNameInputRef.current?.focus()
          scrollFieldIntoView(partNameInputRef.current)
        }
      }, 60)
    },
    []
  )

  const openValidationPopup = useCallback(
    (title: string, message: string, targetField: 'order' | 'service_tag' | 'part_name') => {
      dismissKeyboard()
      setFeedback({ type: 'error', message })
      setValidationPopup({ open: true, title, message, targetField })
    },
    []
  )

  const closeValidationPopup = useCallback(() => {
    const target = validationPopup?.targetField
    setValidationPopup(null)
    if (target) {
      focusAndResetField(target)
    }
  }, [focusAndResetField, validationPopup?.targetField])

  const findDuplicateOrderLocation = useCallback(
    (
      orderVal: string,
      options?: { excludePendingId?: string; excludeSavedId?: string }
    ): { source: 'pending' | 'saved'; docNo: string } | null => {
      const targetKey = normalizeOrderKey(orderVal)
      if (!targetKey) return null

      const pendingMatch = items.find(
        (row) =>
          row.id !== options?.excludePendingId &&
          normalizeOrderKey(row.orderNumber) === targetKey
      )
      if (pendingMatch) {
        return { source: 'pending', docNo: pendingMatch.docNo }
      }

      const savedMatch = savedRows.find(
        (row) =>
          row.id !== options?.excludeSavedId &&
          normalizeOrderKey(row.order_number) === targetKey
      )
      if (savedMatch) {
        return { source: 'saved', docNo: (savedMatch.doc_no || '-').trim() || '-' }
      }

      return null
    },
    [items, savedRows]
  )

  const checkOrderExistsInDatabase = useCallback(
    async (orderVal: string, excludeId?: string): Promise<string | null> => {
      const targetKey = normalizeOrderKey(orderVal)
      if (!targetKey) return null

      const { data, error } = await supabase
        .from('class_damage')
        .select('id, doc_no, order_number')
        .eq('order_number', targetKey)
        .limit(5)

      if (error || !Array.isArray(data)) return null

      const matched = data.find((row) => row.id !== excludeId)
      if (!matched) return null
      return (matched.doc_no as string | null)?.trim() || '-'
    },
    []
  )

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

  const typeOptions = useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []

    for (const fallback of DEFAULT_TYPE_OPTIONS) {
      const key = normalizeLookupKey(fallback)
      if (!seen.has(key)) {
        seen.add(key)
        list.push(fallback)
      }
    }

    for (const p of products) {
      const clean = p.type_name.trim()
      const key = normalizeLookupKey(clean)
      if (clean && !seen.has(key)) {
        seen.add(key)
        list.push(clean)
      }
    }

    return list
  }, [products])

  const partNameOptions = useMemo(() => {
    const seen = new Set<string>()
    const list: string[] = []
    for (const p of products) {
      const clean = sanitizePartName(p.part_name).trim()
      const key = normalizeLookupKey(clean)
      if (clean && !seen.has(key)) {
        seen.add(key)
        list.push(clean)
      }
    }
    return list
  }, [products])

  const resolveTypeFromPartName = useCallback(
    (name: string): string => {
      const key = normalizeLookupKey(name)
      if (!key) return ''
      return typeMapByPart.get(key) || ''
    },
    [typeMapByPart]
  )

  const isPartInMaster = useCallback(
    (name: string): boolean => {
      const key = normalizeLookupKey(name)
      if (!key) return false
      return partNameOptions.some((opt) => normalizeLookupKey(opt) === key)
    },
    [partNameOptions]
  )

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
      const qtyVal = row.qty ?? 1
      current.totalQty += qtyVal
      const cls = normalizeClassLabel(row.status, row.remark)
      if (cls === 'Class1') {
        current.class1Count += qtyVal
      } else {
        current.class2Count += qtyVal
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

    let loadedLocalSession: SessionUser | null = null
    try {
      const rawSession =
        localStorage.getItem(MAIN_SESSION_KEY) ||
        localStorage.getItem(CENTER_SESSION_KEY)
      if (rawSession) {
        loadedLocalSession = JSON.parse(rawSession) as SessionUser
        setSessionUser(loadedLocalSession)
      }
    } catch {
      setSessionUser(null)
    }

    void (async () => {
      try {
        const { data } = await supabase.auth.getUser()
        const authUser = data?.user
        if (authUser) {
          const rawRole =
            (authUser.app_metadata?.role as string | undefined) ||
            (authUser.user_metadata?.role as string | undefined)
          const normalizedRole = normalizeUserRole(rawRole)
          if (normalizedRole) {
            const fallbackDisplayName =
              (authUser.user_metadata?.display_name as string | undefined) ||
              (authUser.user_metadata?.full_name as string | undefined) ||
              authUser.email ||
              'user'
            setSessionUser((prev) => {
              const base: SessionUser = prev ??
                loadedLocalSession ?? {
                  username: authUser.email || 'user',
                  display_name: fallbackDisplayName,
                  role: normalizedRole,
                }
              return {
                ...base,
                display_name: base.display_name || fallbackDisplayName,
                role: normalizedRole,
              }
            })
          }
        }
      } catch {
        // Keep localStorage session fallback
      }
    })()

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
          setItems(
            parsed.items.map((row) => ({
              ...row,
              partName: sanitizePartName(row.partName || ''),
            }))
          )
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
          setServiceTag(sanitizeServiceTag(parsed.serviceTag))
        }
        if (typeof parsed.partName === 'string') {
          setPartName(sanitizePartName(parsed.partName))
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
        partName: sanitizePartName(partName),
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

  const loadMasterProducts = useCallback(async () => {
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
          const cleanPart =
            typeof row.part_name === 'string'
              ? sanitizePartName(row.part_name).trim()
              : ''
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
  }, [])

  const loadSavedDamageRows = useCallback(async () => {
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
  }, [docPrefix])

  useEffect(() => {
    void loadMasterProducts()
    void loadSavedDamageRows()
  }, [loadMasterProducts, loadSavedDamageRows])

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
      return <ArrowUp size={13} style={{ color: '#0284c7' }} className="shrink-0" />
    }
    return <ArrowDown size={13} style={{ color: '#0284c7' }} className="shrink-0" />
  }

  const toggleDocExpand = (docNo: string) => {
    setExpandedDocs((prev) => ({
      ...prev,
      [docNo]: !prev[docNo],
    }))
  }

  const handleOpenEditDocModal = (
    e: React.MouseEvent,
    docNo: string,
    rowCount: number
  ) => {
    e.stopPropagation()
    if (!isAdmin) return
    setEditingDocModal({
      oldDocNo: docNo,
      newDocNo: docNo,
      rowCount,
    })
  }

  const handleSaveDocNoUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingDocModal || updatingDocNo || !isAdmin) return

    const oldDocNo = editingDocModal.oldDocNo.trim()
    const newDocNo = sanitizeDocNo(editingDocModal.newDocNo)

    if (!newDocNo) {
      setFeedback({
        type: 'error',
        message: 'กรุณากรอกเลขที่เอกสารใหม่ก่อนบันทึก',
      })
      return
    }

    if (oldDocNo === newDocNo) {
      setEditingDocModal(null)
      return
    }

    setUpdatingDocNo(true)
    try {
      const { error } = await supabase
        .from('class_damage')
        .update({ doc_no: newDocNo })
        .eq('doc_no', oldDocNo)

      if (error) {
        setFeedback({
          type: 'error',
          message: `แก้ไขเลขที่เอกสารไม่สำเร็จ: ${error.message}`,
        })
        return
      }

      setEditingDocModal(null)
      setExpandedDocs((prev) => {
        const next = { ...prev }
        const wasOpen = next[oldDocNo]
        delete next[oldDocNo]
        next[newDocNo] = wasOpen ?? true
        return next
      })
      await loadSavedDamageRows()
      setFeedback({
        type: 'success',
        message: `อัปเดตเลขที่เอกสารจาก "${oldDocNo}" เป็น "${newDocNo}" สำเร็จแล้ว`,
      })
    } finally {
      setUpdatingDocNo(false)
    }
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
      'part name': sanitizePartName(r.part_name || '').trim(),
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
    const cleanPart = sanitizePartName(row.part_name || '').trim()
    setEditingSavedRow({
      id: row.id,
      docNo: (row.doc_no || '-').trim(),
      damageType: classLabel,
      orderNumber: sanitizeDigitsOnly(row.order_number || '', 20),
      serviceTag: sanitizeServiceTag(row.service_tag || ''),
      partName: cleanPart,
      type: (row.type_carton || '').trim() || resolveTypeFromPartName(cleanPart),
      remark: formatRemarkDash(row.remark),
    })
  }

  const handleSaveEditSavedRow = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSavedRow || updatingSaved) return

    const cleanOrder = sanitizeDigitsOnly(editingSavedRow.orderNumber, 20)
    const cleanTag = sanitizeServiceTag(editingSavedRow.serviceTag)
    const cleanPart = sanitizePartName(editingSavedRow.partName).trim()

    if (!isValidOrderNumber(cleanOrder)) {
      setFeedback({
        type: 'error',
        message:
          'Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น และยาว 16 หรือ 20 หลัก',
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

        const dupLocal = findDuplicateOrderLocation(cleanOrder, {
      excludeSavedId: editingSavedRow.id,
    })

    if (dupLocal) {
      openValidationPopup(
        'Order_Number ซ้ำกัน',
        dupLocal.source === 'pending'
          ? `Order_Number "${cleanOrder}" ซ้ำกับรายการรอส่ง (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`
          : `Order_Number "${cleanOrder}" ซ้ำกับรายการที่บันทึกแล้ว (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`,
        'order'
      )
      return
    }

    const dbDupDoc = await checkOrderExistsInDatabase(cleanOrder, editingSavedRow.id)
    if (dbDupDoc) {
      openValidationPopup(
        'Order_Number ซ้ำในระบบ',
        `Order_Number "${cleanOrder}" มีอยู่ในฐานข้อมูลแล้ว (เอกสาร ${dbDupDoc}) ห้ามซ้ำกันโดยเด็ดขาด`,
        'order'
      )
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
        message: 'กรุณากรอกเลขที่เอกสารก่อนเลือก Class',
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
        message: 'กรุณากรอกเลขที่เอกสารก่อน',
      })
      return false
    }

    if (!isClassReady || !damageType) {
      setFeedback({
        type: 'error',
        message: 'กรุณาเลือก Class1 หรือ Class2 ก่อน',
      })
      return false
    }

    const nextOrder = sanitizeDigitsOnly(overrides?.orderNumber ?? orderNumber, 20)
    const nextTag = sanitizeServiceTag(overrides?.serviceTag ?? serviceTag)
    const nextPart = sanitizePartName(overrides?.partName ?? partName).trim()
    const nextRemark = (overrides?.remark ?? remark).trim()

    if (!hasAllowedOrderPrefix(nextOrder)) {
      openValidationPopup(
        'Order_Number ไม่ถูกต้อง',
        'Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น กรุณายิงใหม่อีกครั้ง',
        'order'
      )
      return false
    }

    if (!isValidOrderNumberLength(nextOrder)) {
      openValidationPopup(
        'ความยาว Order_Number ไม่ถูกต้อง',
        'Order_Number ต้องเป็นตัวเลขเท่านั้น และยาว 16 หรือ 20 หลัก กรุณายิงใหม่อีกครั้ง',
        'order'
      )
      return false
    }

    const dupLocal = findDuplicateOrderLocation(nextOrder)
    if (dupLocal) {
      openValidationPopup(
        'Order_Number ซ้ำกัน',
        dupLocal.source === 'pending'
          ? `Order_Number "${nextOrder}" มีอยู่ในรายการรอส่งแล้ว (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`
          : `Order_Number "${nextOrder}" เคยบันทึกในระบบแล้ว (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`,
        'order'
      )
      return false
    }

    if (!isValidServiceTagLength(nextTag)) {
      openValidationPopup(
        'Service_Tag ไม่ถูกต้อง',
        'Service_Tag ต้องมี 7 หลักเท่านั้น (ขาดหรือเกินไม่ได้) กรุณายิงใหม่อีกครั้ง',
        'service_tag'
      )
      return false
    }

    if (!nextPart) {
      return false
    }

    if (!isPartInMaster(nextPart)) {
      dismissKeyboard(partNameInputRef.current)
      setMissingPartPrompt(nextPart)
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

    void checkOrderExistsInDatabase(nextOrder).then((dbDoc) => {
      if (dbDoc) {
        openValidationPopup(
          'Order_Number ซ้ำในฐานข้อมูล',
          `Order_Number "${nextOrder}" มีอยู่ในฐานข้อมูลแล้ว (เอกสาร ${dbDoc}) กรุณาลบรายการซ้ำออกก่อนบันทึก`,
          'order'
        )
      }
    })

    window.setTimeout(() => {
      lastAutoSignatureRef.current = ''
      orderInputRef.current?.focus()
      scrollFieldIntoView(orderInputRef.current)
    }, 50)

    return true
  }

  const handleSaveNewProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addPartModal || savingProduct) return

    const cleanPart = sanitizePartName(addPartModal.partName).trim()
    const cleanType = addPartModal.typeCarton.trim()
    const cleanUnit = addPartModal.unit.trim() || 'กล่อง'

    if (!cleanPart) {
      setFeedback({ type: 'error', message: 'กรุณากรอก part_name ก่อนบันทึก' })
      return
    }
    if (!cleanType) {
      setFeedback({ type: 'error', message: 'กรุณาเลือกหรือกรอก type_carton ก่อนบันทึก' })
      return
    }

    setSavingProduct(true)
    try {
      const productId = generateUuidV4().slice(0, 8)
      const { error } = await supabase.from('products').insert({
        product_id: productId,
        part_name: cleanPart,
        type_name: cleanType,
        unit: cleanUnit,
      })

      if (error) {
        setFeedback({
          type: 'error',
          message: `เพิ่มข้อมูลใน products ไม่สำเร็จ: ${error.message}`,
        })
        return
      }

      setProducts((prev) => {
        const filtered = prev.filter(
          (p) => normalizeLookupKey(p.part_name) !== normalizeLookupKey(cleanPart)
        )
        return [
          {
            product_id: productId,
            part_name: cleanPart,
            type_name: cleanType,
            unit: cleanUnit,
          },
          ...filtered,
        ]
      })

      setTypeDropdownOpen(false)
      setCustomTypeMode(false)
      setAddPartModal(null)
      setPartName(cleanPart)
      setPostSaveLoadingPopup({
        open: true,
        title: 'กำลังโหลดข้อมูล Part Name',
        subtitle: `บันทึก "${cleanPart}" ลงฐานข้อมูลแล้ว กำลังกลับไปที่ Step 5...`,
      })

      await loadMasterProducts()

      window.setTimeout(() => {
        setPostSaveLoadingPopup({ open: false, title: '', subtitle: '' })
        setFeedback({
          type: 'success',
          message: `เพิ่ม "${cleanPart}" (${cleanType} · ${cleanUnit}) สำเร็จแล้ว กด Enter เพื่อเพิ่มเข้า "รายการรอส่ง"`,
        })
        partNameInputRef.current?.focus()
        scrollFieldIntoView(partNameInputRef.current)
      }, 450)
    } finally {
      setSavingProduct(false)
    }
  }

  const handlePartNameChange = (val: string) => {
    const upperVal = sanitizePartName(val)
    setPartName(upperVal)
    if (isClassReady && orderNumber.trim() && serviceTag.trim() && upperVal.trim()) {
      const matchedKey = normalizeLookupKey(upperVal)
      const isExactOption = partNameOptions.some(
        (opt) => normalizeLookupKey(opt) === matchedKey
      )
      if (isExactOption) {
        dismissKeyboard(partNameInputRef.current)
        commitCompletedStepRow({ partName: upperVal })
      }
    }
  }

  const handleOrderKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const cleanOrder = sanitizeDigitsOnly(orderNumber, 20)
      if (!hasAllowedOrderPrefix(cleanOrder)) {
        openValidationPopup(
          'Order_Number ไม่ถูกต้อง',
          'Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น กรุณายิงใหม่อีกครั้ง',
          'order'
        )
        return
      }
      if (!isValidOrderNumberLength(cleanOrder)) {
        openValidationPopup(
          'ความยาว Order_Number ไม่ถูกต้อง',
          'Order_Number ต้องเป็นตัวเลขเท่านั้น และยาว 16 หรือ 20 หลัก กรุณายิงใหม่อีกครั้ง',
          'order'
        )
        return
      }
      const dupLocal = findDuplicateOrderLocation(cleanOrder)
      if (dupLocal) {
        openValidationPopup(
          'Order_Number ซ้ำกัน',
          dupLocal.source === 'pending'
            ? `Order_Number "${cleanOrder}" ซ้ำกับรายการรอส่ง (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`
            : `Order_Number "${cleanOrder}" ซ้ำกับรายการที่บันทึกแล้ว (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`,
          'order'
        )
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
      const cleanTag = sanitizeServiceTag(serviceTag)
      if (!isValidServiceTagLength(cleanTag)) {
        openValidationPopup(
          'Service_Tag ไม่ถูกต้อง',
          'Service_Tag ต้องมี 7 หลักเท่านั้น (ขาดหรือเกินไม่ได้) กรุณายิงใหม่อีกครั้ง',
          'service_tag'
        )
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
    const cleanPart = sanitizePartName(row.partName).trim()
    setEditingItem({
      ...row,
      orderNumber: sanitizeDigitsOnly(row.orderNumber, 20),
      serviceTag: sanitizeServiceTag(row.serviceTag),
      partName: cleanPart,
      type: resolveTypeFromPartName(cleanPart) || row.type,
    })
  }

  const handleSaveEditItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    const cleanOrder = sanitizeDigitsOnly(editingItem.orderNumber, 20)
    const cleanTag = sanitizeServiceTag(editingItem.serviceTag)
    const cleanPart = sanitizePartName(editingItem.partName).trim()

    if (!isValidOrderNumber(cleanOrder)) {
      setFeedback({
        type: 'error',
        message:
          'Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น และยาว 16 หรือ 20 หลัก',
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

    const dupLocal = findDuplicateOrderLocation(cleanOrder, {
      excludePendingId: editingItem.id,
    })
    if (dupLocal) {
      openValidationPopup(
        'Order_Number ซ้ำกัน',
        dupLocal.source === 'pending'
          ? `Order_Number "${cleanOrder}" ซ้ำกับรายการอื่นในรายการรอส่ง (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`
          : `Order_Number "${cleanOrder}" ซ้ำกับรายการที่บันทึกแล้ว (เอกสาร ${dupLocal.docNo}) ห้ามซ้ำกันโดยเด็ดขาด`,
        'order'
      )
      return
    }

    const dbDupDoc = await checkOrderExistsInDatabase(cleanOrder)
    if (dbDupDoc) {
      openValidationPopup(
        'Order_Number ซ้ำในระบบ',
        `Order_Number "${cleanOrder}" มีอยู่ในฐานข้อมูลแล้ว (เอกสาร ${dbDupDoc}) ห้ามซ้ำกันโดยเด็ดขาด`,
        'order'
      )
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
      const seenPending = new Set<string>()
      const duplicatePendingOrders: string[] = []
      for (const row of items) {
        const key = normalizeOrderKey(row.orderNumber)
        if (!key) continue
        if (seenPending.has(key)) {
          duplicatePendingOrders.push(key)
        } else {
          seenPending.add(key)
        }
      }

      if (duplicatePendingOrders.length > 0) {
        const uniqueDups = Array.from(new Set(duplicatePendingOrders))
        openValidationPopup(
          'พบ Order_Number ซ้ำในรายการรอส่ง',
          `ห้ามบันทึกซ้ำโดยเด็ดขาด กรุณาลบรายการซ้ำออกก่อน: ${uniqueDups.join(', ')}`,
          'order'
        )
        setSubmitting(false)
        return
      }

      const orderKeys = Array.from(seenPending)
      if (orderKeys.length > 0) {
        const { data: existingRows, error: checkError } = await supabase
          .from('class_damage')
          .select('order_number, doc_no')
          .in('order_number', orderKeys)

        if (!checkError && Array.isArray(existingRows) && existingRows.length > 0) {
          const conflicts = existingRows.map(
            (r) => `${r.order_number} (${r.doc_no || '-'})`
          )
          openValidationPopup(
            'พบ Order_Number ซ้ำในฐานข้อมูล',
            `ไม่สามารถบันทึกได้เนื่องจากมี Order_Number ซ้ำในระบบ: ${conflicts.join(', ')}`,
            'order'
          )
          setSubmitting(false)
          return
        }
      }

      const now = new Date()
      const nowIso = now.toISOString()
      const savedDocList = Array.from(new Set(items.map((r) => r.docNo)))
      const payload = items.map((row) => {
        const cleanRemark = formatRemarkDash(row.remark)
        const cleanPart = sanitizePartName(row.partName).trim()
        return {
          id: row.id || generateUuidV4(),
          doc_no: row.docNo,
          order_number: sanitizeDigitsOnly(row.orderNumber, 20) || null,
          service_tag: sanitizeServiceTag(row.serviceTag) || null,
          part_name: cleanPart,
          type_carton: row.type || resolveTypeFromPartName(cleanPart) || null,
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

  const renderClassSelectorBox = () => {
    const options: Array<{ value: DamageClassType; label: string }> = [
      { value: '', label: '-- เลือก Class --' },
      { value: 'Class1', label: 'Class1' },
      { value: 'Class2', label: 'Class2' },
    ]

    return (
      <div
        style={
          !isDocReady
            ? {
                ...softSurfaceStyle,
                opacity: 0.78,
              }
            : isClassReady
            ? {
                backgroundColor: darkMode
                  ? 'rgba(16, 185, 129, 0.1)'
                  : 'rgba(236, 253, 245, 0.75)',
                borderColor: darkMode
                  ? 'rgba(52, 211, 153, 0.35)'
                  : 'rgba(167, 243, 208, 0.95)',
              }
            : {
                backgroundColor: darkMode
                  ? 'rgba(245, 158, 11, 0.1)'
                  : 'rgba(255, 251, 235, 0.85)',
                borderColor: darkMode
                  ? 'rgba(251, 191, 36, 0.35)'
                  : 'rgba(253, 230, 138, 0.95)',
              }
        }
        className="rounded-2xl border p-4 transition-all"
      >
        <div className="mb-3">
          <div style={{ color: primaryTextColor }} className="block text-xs font-extrabold">
            2. Class (ประเภทความเสียหาย) <span className="text-rose-500">*</span>
          </div>
          <p style={{ color: mutedTextColor }} className="mt-0.5 text-[11px]">
            {!isDocReady
              ? 'กรุณากรอก เลขที่เอกสาร ก่อนจึงจะเลือก Class ได้'
              : isClassReady
              ? `เลือก ${damageType} แล้ว · Order_Number ขึ้นต้น 3810 หรือ 0107 (16/20 หลัก) · Service_Tag (7 หลัก)`
              : 'เลือก Class1 หรือ Class2 เพื่อทำ Step 3, 4, 5 ตามลำดับ'}
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="2. Class ประเภทความเสียหาย"
          style={softSurfaceStyle}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl border p-2"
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
                style={
                  !isDocReady
                    ? {
                        color: mutedTextColor,
                        opacity: 0.6,
                      }
                    : selected
                    ? opt.value === ''
                      ? {
                          backgroundColor: darkMode ? '#1e293b' : '#e2e8f0',
                          color: primaryTextColor,
                          boxShadow: '0 0 0 2px rgba(148, 163, 184, 0.5)',
                        }
                      : {
                          background:
                            'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          color: '#ffffff',
                          boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                        }
                    : {
                        backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                        color: secondaryTextColor,
                      }
                }
                className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-extrabold transition ${
                  !isDocReady
                    ? 'cursor-not-allowed'
                    : 'hover:-translate-y-0.5 cursor-pointer'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  style={
                    selected
                      ? opt.value === ''
                        ? {
                            backgroundColor: '#475569',
                            borderColor: '#475569',
                            color: '#ffffff',
                          }
                        : {
                            backgroundColor: '#ffffff',
                            borderColor: '#ffffff',
                            color: '#047857',
                          }
                      : {
                          borderColor: darkMode ? '#475569' : '#cbd5e1',
                        }
                  }
                  className="flex h-4 w-4 items-center justify-center rounded-full border"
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
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-7 transition-all"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200/70 pb-4 dark:border-slate-700/70 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                style={{
                  backgroundColor: darkMode
                    ? 'rgba(16, 185, 129, 0.18)'
                    : '#d1fae5',
                  color: darkMode ? '#6ee7b7' : '#047857',
                }}
                className="flex h-10 w-10 items-center justify-center rounded-2xl"
              >
                <CheckCircle2 size={18} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    style={{ color: primaryTextColor }}
                    className="text-base sm:text-lg font-extrabold tracking-tight"
                  >
                    รายการที่บันทึกแล้ว · {category}
                  </h2>
                  <span
                    style={softSurfaceStyle}
                    className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-extrabold"
                  >
                    {groupedSavedDocs.length} เอกสาร · {filteredSavedRows.length} รายการ
                  </span>
                  <span
                    style={{
                      backgroundColor: darkMode
                        ? 'rgba(16, 185, 129, 0.18)'
                        : '#d1fae5',
                      color: darkMode ? '#6ee7b7' : '#047857',
                    }}
                    className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                  >
                    รวม {savedTotalQty} QTY
                  </span>
                </div>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  กดที่ &quot;เลขที่เอกสาร&quot; เพื่อดูข้างใน · กดหัวคอลัมน์เพื่อเรียงลำดับ · Export .xlsx แยก 2 ชีท (Class1, Class2)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('form')}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>กลับไปทำรายการ</span>
            </button>
          </div>

          <div
            style={softSurfaceStyle}
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                style={{ color: secondaryTextColor }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold mr-1"
              >
                <Calendar size={14} style={{ color: '#0284c7' }} />
                <span>กรองตาม:</span>
              </span>

              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'day', label: 'รายวัน' },
                  { id: 'month', label: 'รายเดือน' },
                  { id: 'year', label: 'รายปี' },
                ] as Array<{ id: DateFilterMode; label: string }>
              ).map((opt) => {
                const active = filterMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilterMode(opt.id)}
                    style={
                      active
                        ? {
                            background:
                              'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                            color: '#ffffff',
                            boxShadow: '0 4px 12px -4px rgba(2, 132, 199, 0.45)',
                          }
                        : softPillStyle
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      active ? '' : 'border hover:-translate-y-0.5'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filterMode === 'day' && (
                <input
                  type="date"
                  value={filterDay}
                  onChange={(e) => setFilterDay(e.target.value)}
                  aria-label="เลือกวันที่"
                  style={getFieldStyle(false)}
                  className="rounded-xl border px-3 py-1.5 text-xs font-bold outline-none focus:border-sky-400"
                />
              )}

              {filterMode === 'month' && (
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  aria-label="เลือกเดือน"
                  style={getFieldStyle(false)}
                  className="rounded-xl border px-3 py-1.5 text-xs font-bold outline-none focus:border-sky-400"
                />
              )}

              {filterMode === 'year' && (
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  aria-label="เลือกปี"
                  style={getFieldStyle(false)}
                  className="rounded-xl border px-3 py-1.5 text-xs font-bold outline-none focus:border-sky-400 cursor-pointer"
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
                  style={{
                    backgroundColor: darkMode
                      ? 'rgba(14, 165, 233, 0.16)'
                      : '#e0f2fe',
                    color: darkMode ? '#7dd3fc' : '#0369a1',
                    borderColor: darkMode
                      ? 'rgba(56, 189, 248, 0.3)'
                      : 'rgba(186, 230, 253, 0.9)',
                  }}
                  className="rounded-xl border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer"
                >
                  รีเซ็ตการเรียง
                </button>
              )}

              {filterMode !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  style={softPillStyle}
                  className="rounded-xl border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>

          {groupedSavedDocs.length === 0 ? (
            <div
              style={{
                ...softSurfaceStyle,
                color: mutedTextColor,
              }}
              className="mt-4 rounded-2xl border border-dashed py-10 px-4 text-center text-xs sm:text-sm font-bold"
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
                    style={softSurfaceStyle}
                    className="rounded-2xl border overflow-hidden transition-all"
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
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-slate-100/80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {isOpen ? (
                          <ChevronDown size={17} className="text-rose-500 shrink-0" />
                        ) : (
                          <ChevronRight
                            size={17}
                            style={{ color: mutedTextColor }}
                            className="shrink-0"
                          />
                        )}
                        <span
                          style={{ color: mutedTextColor }}
                          className="text-xs font-extrabold"
                        >
                          เลขที่เอกสาร:
                        </span>
                        <span
                          style={{ color: darkMode ? '#d8b4fe' : '#7e22ce' }}
                          className="font-mono text-sm font-black"
                        >
                          {group.docNo}
                        </span>
                        <span
                          style={softPillStyle}
                          className="rounded-full border px-2.5 py-0.5 text-xs font-extrabold"
                        >
                          {group.rows.length} รายการ
                        </span>
                        <span
                          style={{
                            backgroundColor: darkMode
                              ? 'rgba(16, 185, 129, 0.18)'
                              : '#d1fae5',
                            color: darkMode ? '#6ee7b7' : '#047857',
                          }}
                          className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                        >
                          Class1: {group.class1Count}
                        </span>
                        <span
                          style={{
                            backgroundColor: darkMode
                              ? 'rgba(14, 165, 233, 0.18)'
                              : '#e0f2fe',
                            color: darkMode ? '#7dd3fc' : '#0369a1',
                          }}
                          className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                        >
                          Class2: {group.class2Count}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) =>
                              handleOpenEditDocModal(e, group.docNo, group.rows.length)
                            }
                            style={{
                              backgroundColor: darkMode
                                ? 'rgba(245, 158, 11, 0.18)'
                                : '#fef3c7',
                              color: darkMode ? '#fcd34d' : '#b45309',
                              borderColor: darkMode
                                ? 'rgba(251, 191, 36, 0.35)'
                                : 'rgba(253, 230, 138, 0.95)',
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
                          >
                            <Pencil size={12} />
                            <span>แก้ไขเลขที่เอกสาร</span>
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          style={{
                            backgroundColor: darkMode
                              ? 'rgba(16, 185, 129, 0.18)'
                              : '#d1fae5',
                            color: darkMode ? '#6ee7b7' : '#047857',
                          }}
                          className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                        >
                          {group.totalQty} QTY
                        </span>

                        {isOpen && (
                          <button
                            type="button"
                            onClick={(e) =>
                              handleExportGroupXlsx(e, group.docNo, group.rows)
                            }
                            style={{
                              background:
                                'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                              color: '#ffffff',
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold shadow-2xs hover:-translate-y-0.5 transition cursor-pointer"
                          >
                            <Download size={13} />
                            <span>Export .xlsx</span>
                          </button>
                        )}

                        <span
                          style={{ color: darkMode ? '#7dd3fc' : '#0284c7' }}
                          className="text-xs font-extrabold"
                        >
                          {isOpen ? 'ซ่อน' : 'กดดูข้างใน'}
                        </span>
                      </div>
                    </div>

                    {isOpen && (
                      <div
                        style={{
                          borderColor: darkMode
                            ? 'rgba(148, 163, 184, 0.14)'
                            : 'rgba(203, 213, 225, 0.75)',
                        }}
                        className="overflow-x-auto border-t"
                      >
                        <table className="w-full text-left text-xs sm:text-sm">
                          <thead style={tableHeaderStyle}>
                            <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                              <th className="px-3.5 py-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('order_number')}
                                  className="inline-flex items-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>Order_Number</span>
                                  {renderSortIcon('order_number')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('service_tag')}
                                  className="inline-flex items-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>Service_Tag</span>
                                  {renderSortIcon('service_tag')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('part_name')}
                                  className="inline-flex items-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>Part Name</span>
                                  {renderSortIcon('part_name')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('type_carton')}
                                  className="inline-flex items-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>Type</span>
                                  {renderSortIcon('type_carton')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('qty')}
                                  className="inline-flex items-center justify-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>QTY</span>
                                  {renderSortIcon('qty')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('remark')}
                                  className="inline-flex items-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>Remark</span>
                                  {renderSortIcon('remark')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSort('status')}
                                  className="inline-flex items-center gap-1.5 font-extrabold hover:opacity-80 cursor-pointer"
                                >
                                  <span>สถานะ</span>
                                  {renderSortIcon('status')}
                                </button>
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold text-center whitespace-nowrap">
                                จัดการ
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
                            {group.rows.map((row) => {
                              const classLabel = normalizeClassLabel(
                                row.status,
                                row.remark
                              )
                              const remarkDisplay = formatRemarkDash(row.remark)
                              return (
                                <tr
                                  key={row.id}
                                  style={{
                                    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                                  }}
                                  className={`group transition-colors ${
                                    darkMode
                                      ? 'hover:bg-slate-800/70'
                                      : 'hover:bg-sky-50/40'
                                  }`}
                                >
                                  <td
                                    title={row.order_number || '-'}
                                    className="px-3.5 py-2.5 font-mono font-semibold whitespace-nowrap"
                                  >
                                    {formatOrderLast10(row.order_number)}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-mono font-bold uppercase whitespace-nowrap">
                                    {row.service_tag
                                      ? row.service_tag.toUpperCase()
                                      : '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-mono font-extrabold uppercase whitespace-nowrap">
                                    {sanitizePartName(row.part_name || '') || '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                    {row.type_carton || '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 text-center font-black tabular-nums whitespace-nowrap">
                                    {row.qty ?? 1}
                                  </td>
                                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                                    {remarkDisplay}
                                  </td>
                                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                                    <span
                                      style={
                                        classLabel === 'Class1'
                                          ? {
                                              backgroundColor: darkMode
                                                ? 'rgba(16, 185, 129, 0.18)'
                                                : '#d1fae5',
                                              color: darkMode ? '#6ee7b7' : '#047857',
                                            }
                                          : {
                                              backgroundColor: darkMode
                                                ? 'rgba(14, 165, 233, 0.18)'
                                                : '#e0f2fe',
                                              color: darkMode ? '#7dd3fc' : '#0369a1',
                                            }
                                      }
                                      className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                                    >
                                      {classLabel}
                                    </span>
                                  </td>
                                  <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                                    <div className="inline-flex items-center justify-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditSavedRow(row)}
                                        aria-label="แก้ไขรายการ"
                                        title="แก้ไขรายการ"
                                        className="inline-flex items-center justify-center rounded-xl p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 cursor-pointer"
                                      >
                                        <Pencil size={15} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDeletingSavedRow(row)}
                                        aria-label="ลบรายการ"
                                        title="ลบรายการ"
                                        className="inline-flex items-center justify-center rounded-xl p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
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
        style={softCardStyle}
        className="rounded-3xl border p-5 sm:p-7 transition-all"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/70 pb-4 dark:border-slate-700/70 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              style={{
                backgroundColor: darkMode
                  ? 'rgba(244, 63, 94, 0.18)'
                  : '#ffe4e6',
                color: darkMode ? '#fda4af' : '#be123c',
              }}
              className="flex h-10 w-10 items-center justify-center rounded-2xl"
            >
              <Layers size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  style={{ color: primaryTextColor }}
                  className="text-base sm:text-lg font-extrabold tracking-tight"
                >
                  รายการรอส่ง · {category}
                </h2>
                <span
                  style={softSurfaceStyle}
                  className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-extrabold"
                >
                  {items.length} รายการ
                </span>
                <span
                  style={{
                    backgroundColor: darkMode
                      ? 'rgba(16, 185, 129, 0.18)'
                      : '#d1fae5',
                    color: darkMode ? '#6ee7b7' : '#047857',
                  }}
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                >
                  รวม {totalQty} QTY
                </span>
              </div>
              <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                กดที่ &quot;เลขที่เอกสาร&quot; เพื่อแก้ไข · กดหัวคอลัมน์เพื่อเรียงลำดับ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => void handleSaveAll()}
                disabled={submitting}
                style={{
                  background:
                    'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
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
            style={{
              ...softSurfaceStyle,
              color: mutedTextColor,
            }}
            className="mt-4 rounded-2xl border border-dashed py-10 px-4 text-center text-xs sm:text-sm font-bold"
          >
            ยังไม่มีรายการรอส่ง ({category}) — กรอก เลขที่เอกสาร แล้วเลือก Class และกรอก Order_Number → Service_Tag → Part Name
          </div>
        ) : (
          <div
            style={{
              borderColor: darkMode
                ? 'rgba(148, 163, 184, 0.16)'
                : 'rgba(203, 213, 225, 0.75)',
            }}
            className="mt-4 overflow-x-auto rounded-2xl border"
          >
            <table className="w-full text-left text-xs sm:text-sm">
              <thead style={tableHeaderStyle}>
                <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                  <th className="px-3.5 py-3 whitespace-nowrap">Order_Number</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Service_Tag</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Part Name</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Type</th>
                  <th className="px-3.5 py-3 text-center whitespace-nowrap">QTY</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Remark</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Class</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">เลขที่เอกสาร</th>
                  <th className="px-3.5 py-3 font-extrabold text-center whitespace-nowrap">
                    จัดการ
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
                {items.map((row) => {
                  const displayType =
                    row.type || resolveTypeFromPartName(row.partName) || '-'
                  return (
                    <tr
                      key={row.id}
                      style={{
                        backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                      }}
                      className={`group transition-colors ${
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-sky-50/40'
                      }`}
                    >
                      <td
                        title={row.orderNumber || '-'}
                        className="px-3.5 py-3 font-mono font-semibold whitespace-nowrap"
                      >
                        {formatOrderLast10(row.orderNumber)}
                      </td>
                      <td className="px-3.5 py-3 font-mono font-bold uppercase whitespace-nowrap">
                        {row.serviceTag ? row.serviceTag.toUpperCase() : '-'}
                      </td>
                      <td className="px-3.5 py-3 font-mono font-extrabold uppercase whitespace-nowrap">
                        {sanitizePartName(row.partName)}
                      </td>
                      <td className="px-3.5 py-3 font-semibold whitespace-nowrap">
                        {displayType}
                      </td>
                      <td className="px-3.5 py-3 text-center font-black tabular-nums whitespace-nowrap">
                        {row.qty}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        {formatRemarkDash(row.remark)}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span
                          style={{
                            backgroundColor: darkMode
                              ? 'rgba(244, 63, 94, 0.18)'
                              : '#ffe4e6',
                            color: darkMode ? '#fda4af' : '#be123c',
                          }}
                          className="inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                        >
                          {row.damageType}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 font-mono text-xs font-extrabold whitespace-nowrap">
                        {row.docNo}
                      </td>
                      <td className="px-3.5 py-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditItem(row)}
                            aria-label="แก้ไขรายการ"
                            title="แก้ไขรายการ"
                            className="inline-flex items-center justify-center rounded-xl p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50 cursor-pointer"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(row.id)}
                            aria-label="ลบรายการ"
                            title="ลบรายการ"
                            className="inline-flex items-center justify-center rounded-xl p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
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
        transform:
          orientationAngle !== 0
            ? `rotate(${-orientationAngle}deg)`
            : undefined,
        transformOrigin: 'center center',
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(14, 165, 233, 0.11) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(244, 63, 94, 0.08) 0px, transparent 48%)'
          : 'radial-gradient(at 15% 0%, rgba(186, 230, 253, 0.45) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(254, 205, 211, 0.35) 0px, transparent 48%)',
        color: primaryTextColor,
      }}
      className="min-h-screen transition-colors"
    >
      {/* Popup แก้ไขเลขที่เอกสารทั้งกลุ่ม (เฉพาะ Admin) */}
      {editingDocModal && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขเลขที่เอกสาร"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-md rounded-3xl border p-6 transition-all"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5 dark:border-slate-700/70">
              <div>
                <h3 className="text-base font-extrabold">แก้ไขเลขที่เอกสาร (Admin)</h3>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  อัปเดตทุกรายการในเอกสารนี้ ({editingDocModal.rowCount} รายการ)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDocModal(null)}
                aria-label="ปิดหน้าต่างแก้ไขเลขที่เอกสาร"
                style={{ color: mutedTextColor }}
                className="rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDocNoUpdate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  เลขที่เอกสารเดิม
                </label>
                <div
                  style={softSurfaceStyle}
                  className="rounded-xl border px-3.5 py-2.5 font-mono text-xs font-bold opacity-80"
                >
                  {editingDocModal.oldDocNo}
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold mb-1">
                  เลขที่เอกสารใหม่ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingDocModal.newDocNo}
                  onChange={(e) =>
                    setEditingDocModal({
                      ...editingDocModal,
                      newDocNo: sanitizeDocNo(e.target.value),
                    })
                  }
                  style={getFieldStyle(false)}
                  className="w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm font-extrabold uppercase outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={updatingDocNo}
                  onClick={() => setEditingDocModal(null)}
                  style={softPillStyle}
                  className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={updatingDocNo}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Save size={14} />
                  <span>{updatingDocNo ? 'กำลังบันทึก...' : 'บันทึกเลขที่เอกสาร'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup แจ้งเตือน Order_Number ซ้ำ / ไม่ถูกต้อง / Service_Tag ไม่ถูกต้อง */}
      {validationPopup?.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={validationPopup.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-sm rounded-3xl border p-6 text-center transition-all"
          >
            <div
              style={{
                backgroundColor: darkMode
                  ? 'rgba(244, 63, 94, 0.18)'
                  : '#ffe4e6',
                color: darkMode ? '#fda4af' : '#be123c',
              }}
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
            >
              <AlertTriangle size={28} />
            </div>
            <h3 className="text-base font-extrabold">{validationPopup.title}</h3>
            <p
              style={{ color: mutedTextColor }}
              className="mt-1.5 text-xs sm:text-sm leading-relaxed"
            >
              {validationPopup.message}
            </p>
            <button
              type="button"
              onClick={closeValidationPopup}
              style={{
                background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
                color: '#ffffff',
                boxShadow: '0 8px 20px -8px rgba(225, 29, 72, 0.5)',
              }}
              className="mt-5 w-full rounded-2xl py-2.5 px-4 text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
            >
              ตกลง ยิงใหม่
            </button>
          </div>
        </div>
      )}

      {/* Popup แจ้งเตือนไม่พบ Part Name ในระบบ */}
      {missingPartPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ไม่พบ Part Name ในระบบ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-md rounded-3xl border p-6 transition-all"
          >
            <div className="flex items-start gap-3">
              <div
                style={{
                  backgroundColor: darkMode
                    ? 'rgba(245, 158, 11, 0.18)'
                    : '#fef3c7',
                  color: darkMode ? '#fcd34d' : '#b45309',
                }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
              >
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-base font-extrabold">
                  ไม่พบ Part Name ในระบบ
                </h3>
                <p
                  style={{ color: mutedTextColor }}
                  className="mt-1 text-xs sm:text-sm leading-relaxed"
                >
                  ไม่พบ{' '}
                  <span className="font-mono font-extrabold text-sky-600 dark:text-sky-400">
                    {sanitizePartName(missingPartPrompt)}
                  </span>{' '}
                  ในตาราง <code>products</code> ต้องการเพิ่มข้อมูลใหม่หรือไม่?
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setMissingPartPrompt(null)
                  focusAndResetField('part_name')
                }}
                style={softPillStyle}
                className="rounded-2xl border px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  const presetPart = sanitizePartName(missingPartPrompt)
                  setMissingPartPrompt(null)
                  setTypeDropdownOpen(false)
                  setCustomTypeMode(false)
                  setAddPartModal({
                    open: true,
                    partName: presetPart,
                    typeCarton: '',
                    unit: 'กล่อง',
                  })
                  window.setTimeout(() => {
                    newPartNameInputRef.current?.focus()
                  }, 50)
                }}
                style={{
                  background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                  color: '#ffffff',
                  boxShadow: '0 6px 14px -6px rgba(2, 132, 199, 0.5)',
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
              >
                <Plus size={14} />
                <span>เพิ่มข้อมูล</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup เพิ่มข้อมูล Part Name ลงตาราง products */}
      {addPartModal?.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="เพิ่มข้อมูล Part Name"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-md rounded-3xl border p-6 transition-all"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5 dark:border-slate-700/70">
              <div>
                <h3 className="text-base font-extrabold">เพิ่มข้อมูลสินค้า (products)</h3>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  บันทึกลงฐานข้อมูลทันที แล้วกลับไปที่ Step 5 (Part Name)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTypeDropdownOpen(false)
                  setCustomTypeMode(false)
                  setAddPartModal(null)
                  focusAndResetField('part_name')
                }}
                aria-label="ปิดหน้าต่างเพิ่มข้อมูล"
                style={{ color: mutedTextColor }}
                className="rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveNewProduct} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-extrabold mb-1">
                  part_name <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={newPartNameInputRef}
                  type="text"
                  required
                  value={addPartModal.partName}
                  onChange={(e) =>
                    setAddPartModal({
                      ...addPartModal,
                      partName: sanitizePartName(e.target.value),
                    })
                  }
                  placeholder="เช่น E2526H"
                  style={getFieldStyle(false)}
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400"
                />
              </div>

              <div ref={typeDropdownRef} className="relative">
                <label className="block text-xs font-extrabold mb-1.5">
                  type_carton <span className="text-rose-500">*</span>
                </label>

                <button
                  type="button"
                  onClick={() => setTypeDropdownOpen((prev) => !prev)}
                  style={{
                    ...getFieldStyle(false),
                    borderColor: typeDropdownOpen
                      ? '#38bdf8'
                      : getFieldStyle(false).borderColor,
                  }}
                  className="w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none transition cursor-pointer"
                >
                  <span
                    className={
                      addPartModal.typeCarton || customTypeMode ? '' : 'opacity-50'
                    }
                  >
                    {customTypeMode
                      ? 'อื่นๆ (พิมพ์เอง)'
                      : addPartModal.typeCarton || '-'}
                  </span>
                  <ChevronDown
                    size={16}
                    style={{
                      color: typeDropdownOpen ? '#0ea5e9' : mutedTextColor,
                      transform: typeDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                    className="transition-transform duration-150 shrink-0"
                  />
                </button>

                {typeDropdownOpen && (
                  <div
                    style={{
                      backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                      borderColor: darkMode
                        ? 'rgba(148, 163, 184, 0.25)'
                        : 'rgba(203, 213, 225, 0.9)',
                      boxShadow: darkMode
                        ? '0 14px 32px -8px rgba(2, 6, 23, 0.75)'
                        : '0 14px 32px -8px rgba(15, 23, 42, 0.14)',
                    }}
                    className="absolute left-0 right-0 z-50 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border py-1.5"
                  >
                    {[...typeOptions]
                      .sort((a, b) => a.localeCompare(b, 'th'))
                      .map((typeName) => {
                        const selected =
                          !customTypeMode && addPartModal.typeCarton === typeName
                        return (
                          <button
                            key={typeName}
                            type="button"
                            onClick={() => {
                              setCustomTypeMode(false)
                              setAddPartModal({
                                ...addPartModal,
                                typeCarton: typeName,
                              })
                              setTypeDropdownOpen(false)
                            }}
                            style={
                              selected
                                ? {
                                    backgroundColor: darkMode
                                      ? 'rgba(14, 165, 233, 0.18)'
                                      : '#e0f2fe',
                                    color: darkMode ? '#7dd3fc' : '#0369a1',
                                  }
                                : { color: primaryTextColor }
                            }
                            className={`w-full px-3.5 py-2.5 text-left text-sm font-medium transition cursor-pointer ${
                              darkMode
                                ? 'hover:bg-slate-800'
                                : 'hover:bg-slate-100/80'
                            }`}
                          >
                            {typeName}
                          </button>
                        )
                      })}

                    <button
                      type="button"
                      onClick={() => {
                        setCustomTypeMode(true)
                        setAddPartModal({
                          ...addPartModal,
                          typeCarton: '',
                        })
                        setTypeDropdownOpen(false)
                      }}
                      style={
                        customTypeMode
                          ? {
                              backgroundColor: darkMode
                                ? 'rgba(14, 165, 233, 0.18)'
                                : '#e0f2fe',
                              color: darkMode ? '#7dd3fc' : '#0369a1',
                            }
                          : { color: primaryTextColor }
                      }
                      className={`w-full px-3.5 py-2.5 text-left text-sm font-medium border-t transition cursor-pointer ${
                        darkMode
                          ? 'border-slate-700/70 hover:bg-slate-800'
                          : 'border-slate-200/70 hover:bg-slate-100/80'
                      }`}
                    >
                      อื่นๆ (พิมพ์เอง)
                    </button>
                  </div>
                )}

                {customTypeMode && (
                  <input
                    type="text"
                    required
                    value={addPartModal.typeCarton}
                    onChange={(e) =>
                      setAddPartModal({
                        ...addPartModal,
                        typeCarton: e.target.value,
                      })
                    }
                    placeholder="พิมพ์ type_carton ใหม่"
                    style={getFieldStyle(false)}
                    className="mt-2 w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-extrabold mb-1">
                  unit <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={addPartModal.unit}
                  onChange={(e) =>
                    setAddPartModal({ ...addPartModal, unit: e.target.value })
                  }
                  placeholder="เช่น กล่อง"
                  style={getFieldStyle(false)}
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingProduct}
                  onClick={() => {
                    setTypeDropdownOpen(false)
                    setCustomTypeMode(false)
                    setAddPartModal(null)
                    focusAndResetField('part_name')
                  }}
                  style={softPillStyle}
                  className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Save size={14} />
                  <span>{savingProduct ? 'กำลังบันทึก...' : 'บันทึก'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup โหลดหลังบันทึก Part Name */}
      {postSaveLoadingPopup.open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-sm rounded-3xl border p-6 text-center transition-all"
          >
            <div
              style={{
                backgroundColor: darkMode
                  ? 'rgba(14, 165, 233, 0.18)'
                  : '#e0f2fe',
                color: darkMode ? '#7dd3fc' : '#0284c7',
              }}
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
            >
              <Loader2 size={28} className="animate-spin" />
            </div>
            <h3 className="text-base font-extrabold">{postSaveLoadingPopup.title}</h3>
            <p style={{ color: mutedTextColor }} className="mt-1.5 text-xs">
              {postSaveLoadingPopup.subtitle}
            </p>
          </div>
        </div>
      )}

      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขรายการรอส่ง"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-lg rounded-3xl border p-6 transition-all"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5 dark:border-slate-700/70">
              <h3 className="text-base font-extrabold">แก้ไขรายการรอส่ง</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
                style={{ color: mutedTextColor }}
                className="rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEditItem(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">Class *</label>
                  <select
                    value={editingItem.damageType}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        damageType: e.target.value as 'Class1' | 'Class2',
                      })
                    }
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
                  >
                    <option value="Class1">Class1</option>
                    <option value="Class2">Class2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Order_Number ( 3810 / 0107 ) *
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
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Service_Tag (7 หลัก) *
                  </label>
                  <input
                    type="text"
                    value={editingItem.serviceTag}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        serviceTag: sanitizeServiceTag(e.target.value),
                      })
                    }
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400"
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
                      const nextVal = sanitizePartName(e.target.value)
                      const syncedType = resolveTypeFromPartName(nextVal)
                      setEditingItem({
                        ...editingItem,
                        partName: nextVal,
                        type: syncedType || editingItem.type,
                      })
                    }}
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Type
                  </label>
                  <input
                    type="text"
                    value={editingItem.type}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, type: e.target.value })
                    }
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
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
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  style={softPillStyle}
                  className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  style={{
                    background:
                      'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                  }}
                  className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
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
            style={softCardStyle}
            className="w-full max-w-lg rounded-3xl border p-6 transition-all"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3.5 dark:border-slate-700/70">
              <div>
                <h3 className="text-base font-extrabold">
                  แก้ไขรายการที่บันทึกแล้ว
                </h3>
                <p
                  style={{ color: darkMode ? '#d8b4fe' : '#7e22ce' }}
                  className="text-xs font-mono font-bold mt-0.5"
                >
                  {editingSavedRow.docNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSavedRow(null)}
                aria-label="ปิดหน้าต่างแก้ไข"
                style={{ color: mutedTextColor }}
                className="rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEditSavedRow(e)} className="mt-4 space-y-4">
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
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
                  >
                    <option value="Class1">Class1</option>
                    <option value="Class2">Class2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Order_Number (3810 / 0107 · 16 หรือ 20 หลัก)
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
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Service_Tag (7 หลัก)
                  </label>
                  <input
                    type="text"
                    value={editingSavedRow.serviceTag}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        serviceTag: sanitizeServiceTag(e.target.value),
                      })
                    }
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400"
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
                      const nextVal = sanitizePartName(e.target.value)
                      const syncedType = resolveTypeFromPartName(nextVal)
                      setEditingSavedRow({
                        ...editingSavedRow,
                        partName: nextVal,
                        type: syncedType || editingSavedRow.type,
                      })
                    }}
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400"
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
                      setEditingSavedRow({
                        ...editingSavedRow,
                        type: e.target.value,
                      })
                    }
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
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
                    style={getFieldStyle(false)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSavedRow(null)}
                  style={softPillStyle}
                  className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={updatingSaved}
                  style={{
                    background:
                      'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                  }}
                  className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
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
            style={softCardStyle}
            className="w-full max-w-md rounded-3xl border p-6 transition-all"
          >
            <h3 className="text-base font-extrabold text-rose-600 dark:text-rose-400">
              ยืนยันการลบรายการ
            </h3>
            <p
              style={{ color: secondaryTextColor }}
              className="mt-2 text-xs sm:text-sm"
            >
              ต้องการลบรายการ{' '}
              <span className="font-mono font-extrabold uppercase">
                {sanitizePartName(deletingSavedRow.part_name || '') || '-'}
              </span>{' '}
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
                style={softPillStyle}
                className="rounded-2xl border px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deletingSaved}
                onClick={() => void handleConfirmDeleteSavedRow()}
                style={{
                  background:
                    'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
                  color: '#ffffff',
                  boxShadow: '0 6px 14px -6px rgba(225, 29, 72, 0.5)',
                }}
                className="rounded-2xl px-4 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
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
            onClick={() => router.push(backHref)}
            style={softPillStyle}
            className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>{backLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setSavedDarkMode(!darkMode)}
            aria-label={
              darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'
            }
            title={darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
            style={{
              ...softPillStyle,
              color: darkMode ? '#fbbf24' : secondaryTextColor,
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border hover:-translate-y-0.5 transition cursor-pointer"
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
              style={
                activeTab === 'list'
                  ? {
                      background:
                        'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 14px -6px rgba(225, 29, 72, 0.45)',
                    }
                  : softPillStyle
              }
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'list' ? '' : 'hover:-translate-y-0.5'
              }`}
            >
              <Layers size={14} />
              <span>รายการ</span>
              {items.length > 0 && (
                <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[11px] font-black">
                  {items.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('form')}
              style={
                activeTab === 'form'
                  ? {
                      background:
                        'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.45)',
                    }
                  : softPillStyle
              }
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'form' ? '' : 'hover:-translate-y-0.5'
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
            style={{
              background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
              color: '#ffffff',
              boxShadow: '0 6px 14px -6px rgba(2, 132, 199, 0.45)',
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>รีเฟรช ({partNameOptions.length})</span>
          </button>
        </div>

        {feedback && (
          <div
            role="alert"
            style={
              feedback.type === 'success'
                ? {
                    backgroundColor: darkMode
                      ? 'rgba(16, 185, 129, 0.16)'
                      : '#ecfdf5',
                    color: darkMode ? '#6ee7b7' : '#065f46',
                    borderColor: darkMode
                      ? 'rgba(52, 211, 153, 0.3)'
                      : 'rgba(167, 243, 208, 0.9)',
                  }
                : {
                    backgroundColor: darkMode
                      ? 'rgba(244, 63, 94, 0.16)'
                      : '#fff1f2',
                    color: darkMode ? '#fda4af' : '#9f1239',
                    borderColor: darkMode
                      ? 'rgba(251, 113, 133, 0.3)'
                      : 'rgba(254, 205, 211, 0.9)',
                  }
            }
            className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold"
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
              style={softCardStyle}
              className="rounded-3xl border p-6 sm:p-8 transition-all"
            >
              <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-slate-700/70 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div
                    style={{
                      backgroundColor: darkMode
                        ? 'rgba(244, 63, 94, 0.18)'
                        : '#ffe4e6',
                      color: darkMode ? '#fda4af' : '#be123c',
                    }}
                    className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                  >
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h1
                      style={{ color: primaryTextColor }}
                      className="text-lg sm:text-xl font-extrabold tracking-tight"
                    >
                      บันทึกกล่องเสียหาย (Class Damage · {category})
                    </h1>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        style={{ color: darkMode ? '#d8b4fe' : '#7e22ce' }}
                        className="font-extrabold"
                      >
                        เลขที่เอกสาร *:
                      </span>
                      <div
                        style={{
                          backgroundColor: darkMode
                            ? 'rgba(126, 34, 206, 0.18)'
                            : '#faf5ff',
                          borderColor: darkMode
                            ? 'rgba(192, 132, 252, 0.65)'
                            : '#a855f7',
                          color: darkMode ? '#e9d5ff' : '#581c87',
                        }}
                        className="inline-flex items-center rounded-xl border-2 px-2.5 py-1 font-mono text-xs font-extrabold"
                      >
                        <span>{docPrefix}</span>
                        <input
                          ref={docCodeInputRef}
                          type="text"
                          value={docCustomCode}
                          onChange={(e) => handleDocCodeChange(e.target.value)}
                          onKeyDown={handleDocCodeKeyDown}
                          placeholder="กรอกเอง"
                          aria-label="Step 1 กรอกเลขที่เอกสาร"
                          style={{ color: darkMode ? '#f3e8ff' : '#6b21a8' }}
                          className="w-24 bg-transparent px-1 text-center font-mono text-xs font-extrabold outline-none"
                        />
                        <span>-{todaySuffix || 'YYYYMMDD'}</span>
                      </div>
                      <span style={{ color: mutedTextColor }} className="text-[11px]">
                        {docTimestamp} · {fullDocNumber}
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    backgroundColor: darkMode
                      ? 'rgba(244, 63, 94, 0.18)'
                      : '#ffe4e6',
                    color: darkMode ? '#fda4af' : '#be123c',
                  }}
                  className="inline-flex self-start items-center rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide"
                >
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
                        style={{
                          color: isValidOrderNumber(orderNumber)
                            ? darkMode
                              ? '#6ee7b7'
                              : '#059669'
                            : mutedTextColor,
                        }}
                        className="text-[11px] font-mono font-bold"
                      >
                        3810/0107 · {orderNumber.length} หลัก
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
                          ? '3810 หรือ 0107 แล้วกด Enter'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      style={getFieldStyle(!isClassReady)}
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold outline-none focus:border-sky-400 transition scroll-mt-28"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="damage-service-tag"
                        className="block text-xs font-extrabold"
                      >
                        4. Service_Tag <span className="text-rose-500">*</span>
                      </label>
                      <span
                        style={{
                          color: isValidServiceTagLength(serviceTag)
                            ? darkMode
                              ? '#6ee7b7'
                              : '#059669'
                            : mutedTextColor,
                        }}
                        className="text-[11px] font-mono font-bold"
                      >
                        {serviceTag.length}/7 หลัก
                      </span>
                    </div>
                    <input
                      ref={serviceTagInputRef}
                      id="damage-service-tag"
                      type="text"
                      disabled={!isClassReady}
                      value={serviceTag}
                      onChange={(e) => {
                        setServiceTag(sanitizeServiceTag(e.target.value))
                        if (feedback?.type === 'error') setFeedback(null)
                      }}
                      onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
                      onKeyDown={handleServiceTagKeyDown}
                      placeholder={
                        isClassReady
                          ? 'SERVICE TAG 7 หลัก แล้วกด ENTER'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      style={getFieldStyle(!isClassReady)}
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400 transition scroll-mt-28"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="damage-part-name"
                    className="block text-xs font-extrabold mb-1.5"
                  >
                    5. Part Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={partNameInputRef}
                    id="damage-part-name"
                    type="text"
                    enterKeyHint="done"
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
                    style={getFieldStyle(!isClassReady)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono font-bold uppercase outline-none focus:border-sky-400 transition scroll-mt-28"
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
                    style={getFieldStyle(!isClassReady)}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium outline-none focus:border-sky-400 transition"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveAll()}
                    disabled={items.length === 0 || submitting}
                    style={
                      items.length > 0 && !submitting
                        ? {
                            background:
                              'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            color: '#ffffff',
                            boxShadow: '0 8px 20px -8px rgba(5, 150, 105, 0.55)',
                          }
                        : {
                            backgroundColor: darkMode
                              ? 'rgba(16, 185, 129, 0.12)'
                              : '#d1fae5',
                            color: darkMode
                              ? 'rgba(110, 231, 183, 0.55)'
                              : 'rgba(4, 120, 87, 0.5)',
                          }
                    }
                    className={`w-full rounded-2xl py-3 px-4 text-sm font-extrabold inline-flex items-center justify-center gap-2 transition ${
                      items.length > 0 && !submitting
                        ? 'hover:-translate-y-0.5 cursor-pointer'
                        : 'cursor-not-allowed'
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
