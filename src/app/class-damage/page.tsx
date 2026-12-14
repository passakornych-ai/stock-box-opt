'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Home,
  Layers,
  LogOut,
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
const DOC_PREFIX = 'DM-PN-'

type DamageClassType = '' | 'Class1' | 'Class2'
type DateFilterMode = 'all' | 'day' | 'month' | 'year'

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

function getCompactDateString(date = new Date()): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}${mm}${dd}`
}

function getTodayInputDateString(date = new Date()): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function getTodayInputMonthString(date = new Date()): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  return `${yyyy}-${mm}`
}

function formatDateTimeDisplay(date = new Date()): string {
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

// ดึงวันที่ YYYY-MM-DD จาก created_at หรือจากท้ายเลขที่เอกสาร (เช่น DM-PN-1-20261214)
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

export default function ClassDamagePage() {
  const router = useRouter()

  const docCodeInputRef = useRef<HTMLInputElement | null>(null)
  const damageTypeSelectRef = useRef<HTMLSelectElement | null>(null)
  const orderInputRef = useRef<HTMLInputElement | null>(null)
  const serviceTagInputRef = useRef<HTMLInputElement | null>(null)
  const partNameInputRef = useRef<HTMLInputElement | null>(null)
  const lastAutoSignatureRef = useRef<string>('')

  const [darkMode, setDarkMode] = useState(false)
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null)
  const [activeTab, setActiveTab] = useState<'form' | 'list'>('form')

  const [todaySuffix, setTodaySuffix] = useState('')
  // Step 1: กรอกเลขที่เอกสารก่อน
  const [docCustomCode, setDocCustomCode] = useState('')
  const [docTimestamp, setDocTimestamp] = useState('')

  // Step 2: เลือก Class1 หรือ Class2
  const [damageType, setDamageType] = useState<DamageClassType>('')
  // Step 3 -> Step 4 -> Step 5
  const [orderNumber, setOrderNumber] = useState('')
  const [serviceTag, setServiceTag] = useState('')
  const [partName, setPartName] = useState('')
  const [remark, setRemark] = useState('')

  const [products, setProducts] = useState<ProductOption[]>([])
  const [items, setItems] = useState<DamageItemRow[]>([])
  const [savedRows, setSavedRows] = useState<SavedDamageRow[]>([])
  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({})

  // ตัวกรอง วัน / เดือน / ปี ในแท็บรายการ
  const [filterMode, setFilterMode] = useState<DateFilterMode>('all')
  const [filterDay, setFilterDay] = useState('')
  const [filterMonth, setFilterMonth] = useState('')
  const [filterYear, setFilterYear] = useState('')

  // Modal แก้ไขรายการรอส่ง (ก่อนบันทึก)
  const [editingItem, setEditingItem] = useState<DamageItemRow | null>(null)
  // Modal แก้ไข & ลบรายการที่บันทึกแล้ว (ในฐานข้อมูล)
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
      return cleanedMiddle ? `${DOC_PREFIX}${cleanedMiddle}` : DOC_PREFIX
    }
    return cleanedMiddle
      ? `${DOC_PREFIX}${cleanedMiddle}-${todaySuffix}`
      : `${DOC_PREFIX}-${todaySuffix}`
  }, [docCustomCode, todaySuffix])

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

  // รายชื่อปีที่มีในข้อมูลสำหรับ dropdown กรองรายปี
  const availableYears = useMemo(() => {
    const set = new Set<string>()
    const currentYear = String(new Date().getFullYear())
    set.add(currentYear)
    for (const row of savedRows) {
      const iso = extractRowIsoDate(row)
      if (iso && iso.length >= 4) {
        set.add(iso.slice(0, 4))
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [savedRows])

  // กรอง savedRows ตาม วัน / เดือน / ปี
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

  // จัดกลุ่มรายการที่ผ่านการกรองตาม "เลขที่เอกสาร"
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

    return groups
  }, [filteredSavedRows])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const now = new Date()
    setTodaySuffix(getCompactDateString(now))
    setDocTimestamp(formatDateTimeDisplay(now))
    setFilterDay(getTodayInputDateString(now))
    setFilterMonth(getTodayInputMonthString(now))
    setFilterYear(String(now.getFullYear()))

    try {
      const raw =
        localStorage.getItem(MAIN_SESSION_KEY) ||
        localStorage.getItem(CENTER_SESSION_KEY)
      if (raw) {
        setSessionUser(JSON.parse(raw) as SessionUser)
      }
    } catch {
      setSessionUser(null)
    }

    return unsubscribe
  }, [])

  // ดึงข้อมูลจากตาราง products ตามคอลัมน์ product_id, part_name, type_name, unit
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

  // ดึงรายการที่บันทึกลง class_damage แล้ว (ไม่ต้องรอ Admin ตรวจสอบ)
  const loadSavedDamageRows = async () => {
    const { data, error } = await supabase
      .from('class_damage')
      .select(
        'id, doc_no, order_number, service_tag, part_name, type_carton, qty, remark, status, created_by, created_at'
      )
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
  }, [])

  const toggleDocExpand = (docNo: string) => {
    setExpandedDocs((prev) => ({
      ...prev,
      [docNo]: !prev[docNo],
    }))
  }

  // Export .xlsx แยก 2 ชีท: Class1 และ Class2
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

    const safeFileName = (docNo || 'class-damage').replace(/[^a-zA-Z0-9_-]/g, '_')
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
      orderNumber: (row.order_number || '').trim(),
      serviceTag: (row.service_tag || '').trim().toUpperCase(),
      partName: cleanPart,
      type: (row.type_carton || '').trim() || resolveTypeFromPartName(cleanPart),
      remark: formatRemarkDash(row.remark),
    })
  }

  const handleSaveEditSavedRow = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingSavedRow || updatingSaved) return

    const cleanPart = editingSavedRow.partName.trim()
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
          order_number: editingSavedRow.orderNumber.trim() || null,
          service_tag: editingSavedRow.serviceTag.trim().toUpperCase() || null,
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
        return
      }
      damageTypeSelectRef.current?.focus()
    }
  }

  const handleDamageTypeChange = (nextType: DamageClassType) => {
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

    const nextOrder = (overrides?.orderNumber ?? orderNumber).trim()
    const nextTag = (overrides?.serviceTag ?? serviceTag).trim().toUpperCase()
    const nextPart = (overrides?.partName ?? partName).trim()
    const nextRemark = (overrides?.remark ?? remark).trim()

    if (!nextOrder || !nextTag || !nextPart) {
      return false
    }

    const now = new Date()
    const currentSuffix = getCompactDateString(now)
    const currentDisplay = formatDateTimeDisplay(now)
    setTodaySuffix(currentSuffix)
    setDocTimestamp(currentDisplay)

    const cleanedMiddle = docCustomCode.trim().replace(/\s+/g, '-')
    const resolvedDocNo = `${DOC_PREFIX}${cleanedMiddle}-${currentSuffix}`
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

    setItems((prev) => [newRow, ...prev])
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
      dismissKeyboard(e.currentTarget)
      serviceTagInputRef.current?.focus()
      scrollFieldIntoView(serviceTagInputRef.current)
    }
  }

  const handleServiceTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      dismissKeyboard(e.currentTarget)
      partNameInputRef.current?.focus()
      scrollFieldIntoView(partNameInputRef.current)
    }
  }

  const handlePartNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      dismissKeyboard(e.currentTarget)
      const added = commitCompletedStepRow({ partName })
      if (!added && isClassReady) {
        setFeedback({
          type: 'error',
          message:
            'กรุณากรอกให้ครบ Step 3 (Order_Number), Step 4 (Service_Tag) และ Step 5 (Part Name)',
        })
      }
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
      serviceTag: row.serviceTag.toUpperCase(),
      type: resolveTypeFromPartName(row.partName) || row.type,
    })
  }

  const handleSaveEditItem = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    const cleanPart = editingItem.partName.trim()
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
              orderNumber: editingItem.orderNumber.trim(),
              serviceTag: editingItem.serviceTag.trim().toUpperCase(),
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
      const nowIso = new Date().toISOString()
      const savedDocList = Array.from(new Set(items.map((r) => r.docNo)))
      const payload = items.map((row) => {
        const cleanRemark = formatRemarkDash(row.remark)
        return {
          id: row.id || generateUuidV4(),
          doc_no: row.docNo,
          order_number: row.orderNumber || null,
          service_tag: row.serviceTag ? row.serviceTag.toUpperCase() : null,
          part_name: row.partName,
          type_carton: row.type || resolveTypeFromPartName(row.partName) || null,
          qty: 1,
          remark: cleanRemark,
          status: row.damageType,
          created_by: sessionUser?.username || 'system',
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

      const now = new Date()
      setTodaySuffix(getCompactDateString(now))
      setDocTimestamp(formatDateTimeDisplay(now))

      setFeedback({
        type: 'success',
        message: `บันทึกข้อมูล Class Damage สำเร็จทั้งหมด ${items.length} รายการ (ไม่ต้องรอ Admin ตรวจสอบ)`,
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

  const handleLogout = () => {
    localStorage.removeItem(MAIN_SESSION_KEY)
    localStorage.removeItem(CENTER_SESSION_KEY)
    router.replace('/login')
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

  // ส่วน "รายการที่บันทึกแล้ว" แสดงเป็นเลขที่เอกสาร กรองวัน/เดือน/ปี มีปุ่มแก้ไข/ลบ และปุ่ม Export .xlsx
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
                    รายการที่บันทึกแล้ว (ไม่ต้องรอ Admin ตรวจสอบ)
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
                  กดที่ "เลขที่เอกสาร" เพื่อดูข้างใน · Export .xlsx แยก 2 ชีท (Class1, Class2)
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

          {/* แถบตัวกรอง วัน / เดือน / ปี */}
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
              ไม่พบรายการตามช่วง วัน/เดือน/ปี ที่เลือก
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
                                Order_Number
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                Service_Tag
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                Part Name
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                Type
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold text-center whitespace-nowrap">
                                QTY
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                Remark
                              </th>
                              <th className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                                สถานะ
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
                                  <td className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                                    {row.order_number || '-'}
                                  </td>
                                  <td className="px-3.5 py-2.5 font-semibold uppercase whitespace-nowrap">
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
                  รายการรอส่ง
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
                กดบันทึกรายการแล้วใช้งานต่อได้ทันที (ไม่ต้องรอ Admin ตรวจสอบ) · Service Tag ตัวพิมพ์ใหญ่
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
            ยังไม่มีรายการรอส่ง — กรอก 1. เลขที่เอกสาร แล้วเลือก 2. Class และกรอก 3. Order_Number → 4. Service_Tag → 5. Part Name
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
                      <td className="px-3.5 py-3 font-semibold whitespace-nowrap">
                        {row.orderNumber || '-'}
                      </td>
                      <td className="px-3.5 py-3 font-semibold uppercase whitespace-nowrap">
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
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      {/* Modal แก้ไขรายการรอส่ง (ก่อนบันทึก) */}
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
                    Order_Number
                  </label>
                  <input
                    type="text"
                    value={editingItem.orderNumber}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, orderNumber: e.target.value })
                    }
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Service_Tag (ตัวพิมพ์ใหญ่)
                  </label>
                  <input
                    type="text"
                    value={editingItem.serviceTag}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        serviceTag: e.target.value.toUpperCase(),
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

      {/* Modal แก้ไขรายการที่บันทึกแล้วในฐานข้อมูล */}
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
                    Order_Number
                  </label>
                  <input
                    type="text"
                    value={editingSavedRow.orderNumber}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        orderNumber: e.target.value,
                      })
                    }
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Service_Tag (ตัวพิมพ์ใหญ่)
                  </label>
                  <input
                    type="text"
                    value={editingSavedRow.serviceTag}
                    onChange={(e) =>
                      setEditingSavedRow({
                        ...editingSavedRow,
                        serviceTag: e.target.value.toUpperCase(),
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

      {/* Modal ยืนยันการลบรายการที่บันทึกแล้ว */}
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

      {/* Header & Navigation */}
      <header
        className={`sticky top-0 z-30 border-b transition-colors ${
          darkMode
            ? 'bg-slate-900/95 border-slate-800 backdrop-blur-xs'
            : 'bg-white/95 border-slate-200/80 backdrop-blur-xs shadow-2xs'
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-sm font-black text-white shadow-sm">
                SB
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-black tracking-tight">
                    CLASS DAMAGE OS
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-600 dark:text-rose-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    DAMAGE LOG
                  </span>
                </div>
                <p
                  className={`text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  ระบบบันทึกกล่องเสียหายแยกประเภท Class 1 / Class 2
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {sessionUser && (
                <span
                  className={`hidden sm:inline-flex items-center rounded-xl border px-3 py-1.5 text-xs font-bold ${
                    darkMode
                      ? 'border-slate-700 bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {sessionUser.display_name || sessionUser.username} ·{' '}
                  {String(sessionUser.role || 'USER').toUpperCase()}
                </span>
              )}

              <button
                type="button"
                onClick={() => router.push('/center')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Home size={14} />
                <span>หน้าหลัก</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
              >
                <LogOut size={14} />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSavedDarkMode(!darkMode)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {darkMode ? <Sun size={14} /> : <Moon size={14} />}
                <span>{darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
              </button>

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
                    ? 'border-rose-500/50 bg-slate-800 text-slate-100 hover:bg-slate-700'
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
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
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
                setTodaySuffix(getCompactDateString(now))
                setDocTimestamp(formatDateTimeDisplay(now))
                void loadMasterProducts()
                void loadSavedDamageRows()
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>รีเฟรช ({partNameOptions.length})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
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
                      บันทึกกล่องเสียหาย (Class Damage)
                    </h1>

                    {/* Step 1: ต้องกรอกเลขที่เอกสารก่อน */}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-purple-700 dark:text-purple-300">
                        1. เลขที่เอกสาร *:
                      </span>
                      <div className="inline-flex items-center rounded-xl border-2 border-purple-500 bg-purple-50/70 px-2.5 py-1 font-mono text-xs font-extrabold text-purple-900 dark:bg-purple-950/50 dark:text-purple-200">
                        <span>{DOC_PREFIX}</span>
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
                  CLASS DAMAGE
                </span>
              </div>

              <div className="mt-6 space-y-5">
                {/* Step 2: เลือก Class */}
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
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <label
                        htmlFor="damage-type-select"
                        className="block text-xs font-extrabold"
                      >
                        2. Class (ประเภทความเสียหาย){' '}
                        <span className="text-rose-500">*</span>
                      </label>
                      <p
                        className={`mt-0.5 text-[11px] ${
                          darkMode ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {!isDocReady
                          ? 'กรุณากรอก 1. เลขที่เอกสาร ก่อนจึงจะเลือก Class ได้'
                          : isClassReady
                          ? `เลือก ${damageType} แล้ว → กรอก 3. Order_Number → 4. Service_Tag → 5. Part Name ระบบจะเพิ่มเข้ารายการรอส่ง (1 QTY) อัตโนมัติ`
                          : 'เลือก Class1 หรือ Class2 เพื่อทำ Step 3, 4, 5 ตามลำดับ'}
                      </p>
                    </div>

                    <select
                      ref={damageTypeSelectRef}
                      id="damage-type-select"
                      disabled={!isDocReady}
                      value={damageType}
                      onChange={(e) =>
                        handleDamageTypeChange(e.target.value as DamageClassType)
                      }
                      className={`w-full sm:w-56 rounded-xl border px-3.5 py-2.5 text-sm font-extrabold outline-none transition ${
                        !isDocReady
                          ? darkMode
                            ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          : darkMode
                          ? 'bg-slate-900 border-slate-700 text-slate-100 focus:border-emerald-500 cursor-pointer'
                          : 'bg-white border-slate-300 text-slate-800 focus:border-emerald-500 cursor-pointer'
                      }`}
                    >
                      <option value="">-- เลือก Class --</option>
                      <option value="Class1">Class1</option>
                      <option value="Class2">Class2</option>
                    </select>
                  </div>
                </div>

                {/* Step 3 และ Step 4 */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="damage-order-number"
                      className="block text-xs font-extrabold mb-1.5"
                    >
                      3. Order_Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={orderInputRef}
                      id="damage-order-number"
                      type="text"
                      disabled={!isClassReady}
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
                      onKeyDown={handleOrderKeyDown}
                      placeholder={
                        isClassReady
                          ? 'ระบุ Order Number แล้วกด Enter'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      className={`${inputClass(!isClassReady)} scroll-mt-28`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="damage-service-tag"
                      className="block text-xs font-extrabold mb-1.5"
                    >
                      4. Service_Tag (ตัวพิมพ์ใหญ่){' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={serviceTagInputRef}
                      id="damage-service-tag"
                      type="text"
                      disabled={!isClassReady}
                      value={serviceTag}
                      onChange={(e) => setServiceTag(e.target.value.toUpperCase())}
                      onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
                      onKeyDown={handleServiceTagKeyDown}
                      placeholder={
                        isClassReady
                          ? 'ระบุ Service Tag (ตัวใหญ่) แล้วกด Enter'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      className={`${inputClass(!isClassReady, true)} scroll-mt-28`}
                    />
                  </div>
                </div>

                {/* Step 5: Part Name */}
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

                {/* Remark เต็มแถว */}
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

                {/* ปุ่มบันทึกรายการทั้งหมด */}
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

            {/* ส่วน "รายการรอส่ง" ด้านล่าง */}
            {renderPendingListSection(false)}
          </>
        ) : (
          renderPendingListSection(true)
        )}
      </main>
    </div>
  )
}