'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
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

interface ProductOption {
  product_id: string
  part_name: string
  type_carton: string
  product_type: string
}

interface DamageItemRow {
  id: string
  docNo: string
  damageType: Exclude<DamageClassType, ''>
  orderNumber: string
  serviceTag: string
  partName: string
  typeCarton: string
  qty: number
  remark: string
  createdAt: string
}

function getCompactDateString(date = new Date()): string {
  const yyyy = String(date.getFullYear())
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}${mm}${dd}`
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

function pickStringField(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = row[key]
    if (typeof val === 'string' && val.trim()) {
      return val.trim()
    }
  }
  return ''
}

function normalizeToken(val: string): string {
  return val.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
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
  const [docCustomCode, setDocCustomCode] = useState('')
  const [docTimestamp, setDocTimestamp] = useState('')

  const [damageType, setDamageType] = useState<DamageClassType>('')
  const [orderNumber, setOrderNumber] = useState('')
  const [serviceTag, setServiceTag] = useState('')
  const [partName, setPartName] = useState('')
  const [remark, setRemark] = useState('')

  const [products, setProducts] = useState<ProductOption[]>([])
  const [masterDebugInfo, setMasterDebugInfo] = useState<string>('')
  const [items, setItems] = useState<DamageItemRow[]>([])
  const [editingItem, setEditingItem] = useState<DamageItemRow | null>(null)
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

  const partNameOptions = useMemo(() => {
    const setNames = new Set<string>()
    products.forEach((p) => {
      if (p.part_name?.trim()) setNames.add(p.part_name.trim())
    })
    return Array.from(setNames)
  }, [products])

  const cartonTypeOptions = useMemo(() => {
    const setTypes = new Set<string>()
    products.forEach((p) => {
      if (p.type_carton?.trim()) setTypes.add(p.type_carton.trim())
    })
    return Array.from(setTypes)
  }, [products])

  const resolveCartonFromPartName = (name: string): string => {
    const rawTarget = name.trim().toLowerCase()
    if (!rawTarget) return ''

    // 1. ตรงตัวเป๊ะ (case-insensitive)
    const exactMatch = products.find(
      (p) => p.part_name && p.part_name.trim().toLowerCase() === rawTarget
    )
    if (exactMatch?.type_carton?.trim()) return exactMatch.type_carton.trim()
    if (exactMatch?.product_type?.trim() && exactMatch.product_type !== 'ไม่พบข้อมูล') {
      return exactMatch.product_type.trim()
    }

    // 2. เทียบแบบตัดขีด/ช่องว่าง เช่น DELL-P2426H กับ P2426H
    const normTarget = normalizeToken(name)
    if (normTarget.length >= 4) {
      const partialMatch = products.find((p) => {
        const normPart = normalizeToken(p.part_name || '')
        if (!normPart || normPart.length < 4) return false
        return normTarget.includes(normPart) || normPart.includes(normTarget)
      })
      if (partialMatch?.type_carton?.trim()) return partialMatch.type_carton.trim()
      if (partialMatch?.product_type?.trim() && partialMatch.product_type !== 'ไม่พบข้อมูล') {
        return partialMatch.product_type.trim()
      }
    }

    return ''
  }

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const now = new Date()
    setTodaySuffix(getCompactDateString(now))
    setDocTimestamp(formatDateTimeDisplay(now))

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

  const loadMasterProducts = async () => {
    setRefreshing(true)
    try {
      const mergedByPart = new Map<string, ProductOption>()
      const cartonByProductId = new Map<string, string>()
      const cartonByPartName = new Map<string, string>()
      const cartonByProductType = new Map<string, string>()

      // ดึงจากทุกตารางที่เกี่ยวข้องพร้อมกัน
      const [
        resProducts,
        resStockBox,
        resReceiveDetail,
        resIssueDetail,
        resTypesCartons,
        resTypes,
      ] = await Promise.all([
        supabase.from('products').select('*').limit(1000),
        supabase.from('stock_box').select('*').limit(1000),
        supabase.from('stock_receive_detail').select('*').limit(1000),
        supabase.from('stock_issue_detail').select('*').limit(1000),
        supabase.from('types_cartons').select('*').limit(1000),
        supabase.from('types').select('*').limit(1000),
      ])

      const collectCartonMapping = (rows: unknown[] | null | undefined) => {
        if (!Array.isArray(rows)) return
        for (const item of rows) {
          const raw = item as Record<string, unknown>
          const pId = pickStringField(raw, ['ProductID', 'product_id', 'productId'])
          const pName = pickStringField(raw, ['Part_Name', 'part_name', 'part'])
          const pType = pickStringField(raw, ['Product_Type', 'product_type', 'Category'])
          const cType = pickStringField(raw, [
            'Type_Carton',
            'type_carton',
            'carton_type',
            'Carton_Type',
            'Carton',
            'carton',
            'Type',
            'type',
            'Name',
            'name',
          ])

          if (pId && cType && !cartonByProductId.has(pId.toLowerCase())) {
            cartonByProductId.set(pId.toLowerCase(), cType)
          }
          if (pName && cType && !cartonByPartName.has(pName.toLowerCase())) {
            cartonByPartName.set(pName.toLowerCase(), cType)
          }
          if (pType && cType && !cartonByProductType.has(pType.toLowerCase())) {
            cartonByProductType.set(pType.toLowerCase(), cType)
          }
        }
      }

      collectCartonMapping(resTypesCartons.data)
      collectCartonMapping(resTypes.data)
      collectCartonMapping(resStockBox.data)
      collectCartonMapping(resReceiveDetail.data)
      collectCartonMapping(resIssueDetail.data)

      // รวมรายการจากตาราง products
      if (Array.isArray(resProducts.data)) {
        for (const item of resProducts.data) {
          const raw = item as Record<string, unknown>
          const pId = pickStringField(raw, ['ProductID', 'product_id', 'productId', 'id'])
          const pName = pickStringField(raw, ['Part_Name', 'part_name', 'part', 'name'])
          const pType = pickStringField(raw, ['Type', 'type', 'category'])
          const directCarton = pickStringField(raw, [
            'Type_Carton',
            'type_carton',
            'carton_type',
            'Carton_Type',
          ])

          const resolvedCarton =
            directCarton ||
            (pName ? cartonByPartName.get(pName.toLowerCase()) : '') ||
            (pId ? cartonByProductId.get(pId.toLowerCase()) : '') ||
            (pType ? cartonByProductType.get(pType.toLowerCase()) : '') ||
            (pType && pType !== 'ไม่พบข้อมูล' ? pType : '')

          if (pName) {
            const key = pName.toLowerCase()
            const existing = mergedByPart.get(key)
            mergedByPart.set(key, {
              product_id: pId || existing?.product_id || '',
              part_name: pName,
              type_carton: resolvedCarton || existing?.type_carton || '',
              product_type: pType || existing?.product_type || '',
            })
          }
        }
      }

      // เผื่อกรณี products ติด RLS แต่ stock_box / stock_receive_detail อ่านได้
      const fallbackRows = [
        ...(Array.isArray(resStockBox.data) ? resStockBox.data : []),
        ...(Array.isArray(resReceiveDetail.data) ? resReceiveDetail.data : []),
        ...(Array.isArray(resIssueDetail.data) ? resIssueDetail.data : []),
      ]
      for (const item of fallbackRows) {
        const raw = item as Record<string, unknown>
        const pId = pickStringField(raw, ['ProductID', 'product_id', 'productId'])
        const pName = pickStringField(raw, ['Part_Name', 'part_name', 'part'])
        const cType = pickStringField(raw, [
          'Type_Carton',
          'type_carton',
          'carton_type',
          'Carton_Type',
          'Type',
          'type',
        ])
        if (pName) {
          const key = pName.toLowerCase()
          const existing = mergedByPart.get(key)
          if (!existing || (!existing.type_carton && cType)) {
            mergedByPart.set(key, {
              product_id: pId || existing?.product_id || '',
              part_name: pName,
              type_carton: cType || existing?.type_carton || '',
              product_type: existing?.product_type || '',
            })
          }
        }
      }

      const finalList = Array.from(mergedByPart.values())
      setProducts(finalList)

      const pCount = Array.isArray(resProducts.data) ? resProducts.data.length : 0
      const sbCount = Array.isArray(resStockBox.data) ? resStockBox.data.length : 0
      const tcCount = Array.isArray(resTypesCartons.data) ? resTypesCartons.data.length : 0
      setMasterDebugInfo(
        `Master: products(${pCount}) · stock_box(${sbCount}) · types_cartons(${tcCount})`
      )
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void loadMasterProducts()
  }, [])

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
    const matchedCarton = resolveCartonFromPartName(nextPart)

    const signature = `${resolvedDocNo}|${damageType}|${nextOrder}|${nextTag}|${nextPart}`
    if (lastAutoSignatureRef.current === signature) {
      return false
    }
    lastAutoSignatureRef.current = signature

    const newRow: DamageItemRow = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      docNo: resolvedDocNo,
      damageType,
      orderNumber: nextOrder,
      serviceTag: nextTag,
      partName: nextPart,
      typeCarton: matchedCarton,
      qty: 1,
      remark: nextRemark,
      createdAt: currentDisplay,
    }

    setItems((prev) => [newRow, ...prev])
    setOrderNumber('')
    setServiceTag('')
    setPartName('')
    setRemark('')
    setFeedback({
      type: 'success',
      message: `เพิ่ม ${newRow.damageType} (${newRow.partName}) เข้า "รายการรอส่ง" (1 QTY) แล้ว — พร้อมกรอกรายการถัดไป`,
    })

    window.setTimeout(() => {
      lastAutoSignatureRef.current = ''
      orderInputRef.current?.focus()
    }, 50)

    return true
  }

  const handlePartNameChange = (val: string) => {
    setPartName(val)
    if (isClassReady && orderNumber.trim() && serviceTag.trim() && val.trim()) {
      const isExactOption = partNameOptions.some(
        (opt) => opt.toLowerCase() === val.trim().toLowerCase()
      )
      if (isExactOption) {
        commitCompletedStepRow({ partName: val })
      }
    }
  }

  const handleOrderKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      serviceTagInputRef.current?.focus()
    }
  }

  const handleServiceTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      partNameInputRef.current?.focus()
    }
  }

  const handlePartNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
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

    const syncedCarton =
      resolveCartonFromPartName(cleanPart) || editingItem.typeCarton.trim()

    setItems((prev) =>
      prev.map((row) =>
        row.id === editingItem.id
          ? {
              ...editingItem,
              orderNumber: editingItem.orderNumber.trim(),
              serviceTag: editingItem.serviceTag.trim().toUpperCase(),
              partName: cleanPart,
              typeCarton: syncedCarton,
              remark: editingItem.remark.trim(),
              qty: 1,
            }
          : row
      )
    )
    setEditingItem(null)
    setFeedback({
      type: 'success',
      message: 'อัปเดตรายการในรายการรอส่งเรียบร้อยแล้ว',
    })
  }

  const handleSaveAll = async () => {
    if (items.length === 0 || submitting) return
    setSubmitting(true)
    setFeedback(null)

    try {
      const payload = items.map((row) => ({
        doc_no: row.docNo,
        damage_type: row.damageType,
        order_number: row.orderNumber || null,
        service_tag: row.serviceTag ? row.serviceTag.toUpperCase() : null,
        part_name: row.partName,
        type_carton: row.typeCarton || resolveCartonFromPartName(row.partName) || null,
        qty: 1,
        remark: row.remark || null,
        created_by: sessionUser?.username || 'system',
      }))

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
        message: `บันทึกข้อมูล Class Damage สำเร็จทั้งหมด ${items.length} รายการ`,
      })
      setItems([])
      setDocCustomCode('')
      setDamageType('')
      setOrderNumber('')
      setServiceTag('')
      setPartName('')
      setRemark('')
      lastAutoSignatureRef.current = ''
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

  const renderPendingListSection = (standaloneView = false) => (
    <section
      className={`rounded-3xl border p-6 sm:p-8 transition-colors ${
        standaloneView
          ? darkMode
            ? 'bg-slate-900/95 border-slate-800 shadow-xl'
            : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
          : darkMode
          ? 'bg-slate-900/95 border-rose-500/70 shadow-xl'
          : 'bg-white border-2 border-rose-500 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-lg font-black">
            รายการรอส่ง ({items.length} รายการ · รวม {totalQty} QTY)
          </h2>
          <p
            className={`text-xs mt-0.5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            กรอก Step 1 → 2 → 3 → 4 → 5 ครบแล้วเพิ่มเข้ารายการรอส่งอัตโนมัติ
            {masterDebugInfo ? ` · ${masterDebugInfo}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {standaloneView && (
            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ArrowLeft size={14} />
              <span>กลับไปทำรายการ</span>
            </button>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={() => void handleSaveAll()}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white transition cursor-pointer"
            >
              <Save size={14} />
              <span>บันทึกรายการทั้งหมด ({items.length})</span>
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div
          className={`rounded-2xl border border-dashed py-10 text-center text-xs sm:text-sm font-bold ${
            darkMode
              ? 'border-slate-800 text-slate-400'
              : 'border-slate-200 text-slate-500'
          }`}
        >
          ยังไม่มีรายการรอส่ง — กรอก Step 1 เลขที่เอกสารก่อน แล้วทำ Step 2, 3, 4, 5 ตามลำดับ
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead
              className={
                darkMode
                  ? 'bg-slate-800/90 text-slate-300'
                  : 'bg-slate-50 text-slate-700'
              }
            >
              <tr>
                <th className="px-3.5 py-3 font-extrabold">1. เลขที่เอกสาร</th>
                <th className="px-3.5 py-3 font-extrabold">2. Class</th>
                <th className="px-3.5 py-3 font-extrabold">3. Order_Number</th>
                <th className="px-3.5 py-3 font-extrabold">4. Service_Tag</th>
                <th className="px-3.5 py-3 font-extrabold">5. Part Name</th>
                <th className="px-3.5 py-3 font-extrabold">Type Carton</th>
                <th className="px-3.5 py-3 font-extrabold text-center">QTY</th>
                <th className="px-3.5 py-3 font-extrabold">Remark</th>
                <th className="px-3.5 py-3 font-extrabold text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
              {items.map((row) => {
                const displayCarton =
                  row.typeCarton || resolveCartonFromPartName(row.partName) || '-'
                return (
                  <tr key={row.id}>
                    <td className="px-3.5 py-3 font-mono text-xs font-bold">
                      {row.docNo}
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="inline-flex rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-extrabold text-rose-600 dark:text-rose-300">
                        {row.damageType}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 font-semibold">
                      {row.orderNumber || '-'}
                    </td>
                    <td className="px-3.5 py-3 font-semibold uppercase">
                      {row.serviceTag ? row.serviceTag.toUpperCase() : '-'}
                    </td>
                    <td className="px-3.5 py-3 font-bold">{row.partName}</td>
                    <td className="px-3.5 py-3 font-semibold">{displayCarton}</td>
                    <td className="px-3.5 py-3 text-center font-extrabold">
                      {row.qty}
                    </td>
                    <td className="px-3.5 py-3">{row.remark || '-'}</td>
                    <td className="px-3.5 py-3 text-center">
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

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      {/* Modal แก้ไขรายการรอส่ง */}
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
                      const syncedCarton = resolveCartonFromPartName(nextVal)
                      setEditingItem({
                        ...editingItem,
                        partName: nextVal,
                        typeCarton: syncedCarton || editingItem.typeCarton,
                      })
                    }}
                    className={inputClass(false)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-extrabold mb-1">
                    Type Carton (จาก Part Name)
                  </label>
                  <input
                    type="text"
                    list="damage-type-carton-list"
                    value={editingItem.typeCarton}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, typeCarton: e.target.value })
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
                onClick={() => setActiveTab('list')}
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
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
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
                        2. Class (ประเภทความเสียหาย) <span className="text-rose-500">*</span>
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
                      onKeyDown={handleOrderKeyDown}
                      placeholder={
                        isClassReady
                          ? 'ระบุ Order Number แล้วกด Enter'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      className={inputClass(!isClassReady)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="damage-service-tag"
                      className="block text-xs font-extrabold mb-1.5"
                    >
                      4. Service_Tag (ตัวพิมพ์ใหญ่) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      ref={serviceTagInputRef}
                      id="damage-service-tag"
                      type="text"
                      disabled={!isClassReady}
                      value={serviceTag}
                      onChange={(e) => setServiceTag(e.target.value.toUpperCase())}
                      onKeyDown={handleServiceTagKeyDown}
                      placeholder={
                        isClassReady
                          ? 'ระบุ Service Tag (ตัวใหญ่) แล้วกด Enter'
                          : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                      }
                      className={inputClass(!isClassReady, true)}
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
                    onKeyDown={handlePartNameKeyDown}
                    placeholder={
                      isClassReady
                        ? 'เลือกหรือพิมพ์ Part Name แล้วกด Enter...'
                        : 'กรอกเลขที่เอกสารและเลือก Class ก่อน...'
                    }
                    className={inputClass(!isClassReady)}
                  />
                  <datalist id="damage-part-name-list">
                    {partNameOptions.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                  <datalist id="damage-type-carton-list">
                    {cartonTypeOptions.map((cType) => (
                      <option key={cType} value={cType} />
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

            {renderPendingListSection(false)}
          </>
        ) : (
          renderPendingListSection(true)
        )}
      </main>
    </div>
  )
}