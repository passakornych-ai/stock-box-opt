'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Download,
  FileText,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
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

type SortKey =
  | 'doc_no'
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

interface LoadingPopupState {
  open: boolean
  title: string
  subtitle: string
  accent: PopupAccent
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

function detectCategoryFromDocNo(docNo?: string | null): string {
  const upper = (docNo || '').toUpperCase()
  for (const code of CLASS_CATEGORIES) {
    if (upper.includes(`-${code}-`) || upper.startsWith(`DM-${code}`)) {
      return code
    }
  }
  return '-'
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
  const [sortKey, setSortKey] = useState<SortKey | null>(null)
  const [sortDir, setSortDir] = useState<SortDir>('none')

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

    const list = rows.filter((r) => {
      const cat = detectCategoryFromDocNo(r.doc_no)
      if (categoryFilter !== 'ALL' && cat !== categoryFilter) {
        return false
      }

      const cls = normalizeClassLabel(r.status, r.remark)
      if (classFilter !== 'ALL' && cls !== classFilter) {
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

    if (!sortKey || sortDir === 'none') {
      return list
    }

    return [...list].sort((a, b) => {
      let valA: string | number = ''
      let valB: string | number = ''

      switch (sortKey) {
        case 'doc_no':
          valA = (a.doc_no || '').toLowerCase()
          valB = (b.doc_no || '').toLowerCase()
          break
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
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [rows, searchQuery, categoryFilter, classFilter, sortKey, sortDir])

  const handleSort = (col: SortKey) => {
    if (sortKey !== col) {
      setSortKey(col)
      setSortDir('asc')
      return
    }
    if (sortDir === 'asc') {
      setSortDir('desc')
    } else if (sortDir === 'desc') {
      setSortKey(null)
      setSortDir('none')
    } else {
      setSortDir('asc')
    }
  }

  const renderSortIcon = (col: SortKey) => {
    if (sortKey !== col || sortDir === 'none') {
      return <ArrowUpDown size={13} className="opacity-45 shrink-0" />
    }
    if (sortDir === 'asc') {
      return <ArrowUp size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
    }
    return <ArrowDown size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
  }

  const handleExportExcel = () => {
    const exportData = filteredRows.map((r) => ({
      'Doc No': (r.doc_no || '').trim(),
      Category: detectCategoryFromDocNo(r.doc_no),
      'Order Number': (r.order_number || '').trim(),
      'Service Tag': (r.service_tag || '').trim().toUpperCase(),
      'Part Name': (r.part_name || '').trim(),
      Type: (r.type_carton || '').trim(),
      QTY: r.qty ?? 1,
      Class: normalizeClassLabel(r.status, r.remark),
      Remark: formatRemarkDash(r.remark),
    }))

    const ws = XLSX.utils.json_to_sheet(exportData)
    ws['!cols'] = [
      { wch: 24 },
      { wch: 12 },
      { wch: 24 },
      { wch: 14 },
      { wch: 26 },
      { wch: 16 },
      { wch: 8 },
      { wch: 12 },
      { wch: 24 },
    ]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'ClassDamage')
    XLSX.writeFile(wb, 'class-damage-dashboard.xlsx')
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

  const popupIconCls =
    loadingPopup.accent === 'emerald'
      ? 'bg-emerald-100 text-emerald-600'
      : loadingPopup.accent === 'sky'
      ? 'bg-sky-100 text-sky-600'
      : loadingPopup.accent === 'indigo'
      ? 'bg-indigo-100 text-indigo-600'
      : 'bg-rose-100 text-rose-600'

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <header
          className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-base font-black text-white shadow-xs">
                CD
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base sm:text-lg font-black tracking-tight">
                    CLASS DAMAGE OS
                  </span>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    • LIVE CLASS
                  </span>
                </div>
                <p
                  className={`text-xs mt-0.5 ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  ระบบติดตาม & บันทึกกล่องเสียหายแยกหมวด PN • DSV • DHL • EMC • SNP
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${
                  darkMode
                    ? 'bg-slate-900/70 border-slate-700 text-slate-100'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <span>{displayName}</span>
                <span className="text-slate-400">•</span>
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
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-70 ${
                  darkMode
                    ? 'bg-slate-900/70 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Home size={14} />
                <span>หน้าหลัก</span>
              </button>

              <button
                type="button"
                disabled={loadingPopup.open}
                onClick={handleLogout}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-70 ${
                  darkMode
                    ? 'bg-rose-950/60 border-rose-800/70 text-rose-300 hover:bg-rose-900/60'
                    : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                }`}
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
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'bg-slate-900/70 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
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
                onClick={() => setActiveView('dashboard')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  activeView === 'dashboard'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : darkMode
                    ? 'bg-slate-900/70 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <LayoutDashboard size={14} />
                <span>Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveView('form')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  activeView === 'form'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : darkMode
                    ? 'bg-slate-900/70 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Plus size={14} />
                <span>ทำรายการ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadDamageRows()}
              disabled={loading || loadingPopup.open}
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 hover:bg-sky-700 px-4 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-70"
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
                className={`rounded-2xl border p-5 ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80'
                    : 'bg-white border-slate-200/80 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    TOTAL DAMAGE QTY
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                </div>
                <div className="mt-2 text-3xl font-black text-emerald-600 dark:text-emerald-400">
                  {stats.totalQty}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  ยอดรวมกล่องเสียหายทั้งหมด ({stats.totalRecords} รายการ)
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80'
                    : 'bg-white border-slate-200/80 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    CLASS 1 QTY
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                </div>
                <div className="mt-2 text-3xl font-black text-sky-600 dark:text-sky-400">
                  {stats.class1Qty}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  จำนวนกล่องเสียหายสถานะ Class1
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80'
                    : 'bg-white border-slate-200/80 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    CLASS 2 QTY
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                </div>
                <div className="mt-2 text-3xl font-black text-rose-600 dark:text-rose-400">
                  {stats.class2Qty}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  จำนวนกล่องเสียหายสถานะ Class2
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80'
                    : 'bg-white border-slate-200/80 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    ACTIVE DOCUMENTS
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                </div>
                <div className="mt-2 text-3xl font-black text-indigo-600 dark:text-indigo-400">
                  {stats.activeDocs}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  เลขที่เอกสารที่มีรายการบันทึก
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80'
                    : 'bg-white border-slate-200/80 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    ACTIVE TYPES
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                </div>
                <div className="mt-2 text-3xl font-black text-amber-600 dark:text-amber-400">
                  {stats.activeTypes}
                </div>
                <p
                  className={`mt-1 text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  ประเภทกล่อง (Type) ที่พบในรายการ
                </p>
              </div>
            </section>

            <section
              className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
                darkMode
                  ? 'bg-slate-800/90 border-slate-700/80'
                  : 'bg-white border-slate-200/80 shadow-2xs'
              }`}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาเลขที่เอกสาร, Order, Service Tag, Part Name..."
                    className={`w-full rounded-xl border pl-10 pr-3.5 py-2.5 text-xs sm:text-sm font-medium outline-none transition ${
                      darkMode
                        ? 'bg-slate-900/80 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-sky-500'
                        : 'bg-slate-50/70 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-sky-500'
                    }`}
                  />
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="กรองตามหมวด"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none cursor-pointer ${
                    darkMode
                      ? 'bg-slate-900/80 border-slate-700 text-slate-100'
                      : 'bg-slate-50/70 border-slate-200 text-slate-800'
                  }`}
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
                  className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none cursor-pointer ${
                    darkMode
                      ? 'bg-slate-900/80 border-slate-700 text-slate-100'
                      : 'bg-slate-50/70 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="ALL">Class: ทั้งหมด</option>
                  <option value="Class1">Class1</option>
                  <option value="Class2">Class2</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  SHOWING:{' '}
                  <span className="inline-flex items-center justify-center rounded-full bg-sky-500/15 px-2.5 py-0.5 text-sky-700 dark:text-sky-300 font-extrabold">
                    {filteredRows.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                    darkMode
                      ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50'
                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  <Download size={14} />
                  <span>Export Excel</span>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead
                    className={
                      darkMode
                        ? 'bg-slate-900/80 text-slate-300'
                        : 'bg-slate-50 text-slate-600'
                    }
                  >
                    <tr>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('doc_no')}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>DOC NO.</span>
                          {renderSortIcon('doc_no')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('order_number')}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>ORDER NUMBER</span>
                          {renderSortIcon('order_number')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('service_tag')}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>SERVICE TAG</span>
                          {renderSortIcon('service_tag')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('part_name')}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>PART NAME</span>
                          {renderSortIcon('part_name')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('type_carton')}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>TYPE</span>
                          {renderSortIcon('type_carton')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('qty')}
                          className="inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>QTY</span>
                          {renderSortIcon('qty')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('status')}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>CLASS</span>
                          {renderSortIcon('status')}
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-extrabold whitespace-nowrap">
                        REMARK
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-10 text-center text-xs sm:text-sm font-bold text-slate-400"
                        >
                          ไม่พบข้อมูลรายการกล่องเสียหาย
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => {
                        const cls = normalizeClassLabel(row.status, row.remark)
                        return (
                          <tr
                            key={row.id}
                            className={
                              darkMode
                                ? 'hover:bg-slate-700/40 transition-colors'
                                : 'hover:bg-slate-50/80 transition-colors'
                            }
                          >
                            <td className="px-3.5 py-2.5 font-mono text-xs font-extrabold whitespace-nowrap !text-slate-900 dark:!text-white">
                              {row.doc_no || '-'}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-xs font-semibold whitespace-nowrap">
                              {row.order_number || '-'}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-xs font-semibold uppercase whitespace-nowrap">
                              {row.service_tag ? row.service_tag.toUpperCase() : '-'}
                            </td>
                            <td className="px-3.5 py-2.5 font-bold whitespace-nowrap">
                              {row.part_name || '-'}
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              {row.type_carton || '-'}
                            </td>
                            <td className="px-3.5 py-2.5 text-center font-extrabold whitespace-nowrap">
                              {row.qty ?? 1}
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex rounded-full px-3 py-0.5 text-xs font-black tracking-wide shadow-2xs ${
                                  cls === 'Class1'
                                    ? 'bg-emerald-700 text-white dark:bg-emerald-600'
                                    : 'bg-sky-700 text-white dark:bg-sky-600'
                                }`}
                              >
                                {cls}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              {formatRemarkDash(row.remark)}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          <section
            className={`rounded-2xl border p-5 sm:p-6 ${
              darkMode
                ? 'bg-slate-800/90 border-slate-700/80'
                : 'bg-white border-slate-200/80 shadow-2xs'
            }`}
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold">
                  ทำรายการกล่องเสียหาย (Class Damage · 5 ฟอร์ม)
                </h1>
                <p
                  className={`text-xs sm:text-sm mt-1 ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  เลือกหมวดหมู่ที่ต้องการบันทึกข้อมูล (PN • DSV • DHL • EMC • SNP)
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-extrabold text-rose-600 dark:text-rose-300">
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
                  className={`rounded-2xl border p-6 flex flex-col justify-between transition cursor-pointer group ${
                    loadingPopup.open ? 'pointer-events-none opacity-75' : ''
                  } ${
                    darkMode
                      ? 'bg-slate-900/60 border-slate-700/80 hover:border-slate-500'
                      : 'bg-slate-50/40 border-slate-200/90 hover:bg-white hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-rose-100 text-rose-700">
                        <AlertTriangle size={22} />
                      </div>
                      <span className="text-[11px] font-extrabold tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                        CLASS · {item.code}
                      </span>
                    </div>
                    <h2 className="text-base font-extrabold mb-2">{item.title}</h2>
                    <p
                      className={`text-xs leading-relaxed ${
                        darkMode ? 'text-slate-400' : 'text-slate-500'
                      }`}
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
                    className="mt-6 w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70"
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

      {/* Popup โหลดข้อมูลดีไซน์เดียวกับหน้า Center */}
      {loadingPopup.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-live="polite"
            className={`w-full max-w-sm rounded-3xl border p-6 text-center transition-colors ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100 shadow-2xl'
                : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
            }`}
          >
            <div
              className={`w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center ${popupIconCls}`}
            >
              <Loader2 size={28} className="animate-spin" />
            </div>

            <h2 className="text-base font-extrabold">{loadingPopup.title}</h2>
            <p
              className={`text-xs mt-1.5 leading-relaxed ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {loadingPopup.subtitle}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
