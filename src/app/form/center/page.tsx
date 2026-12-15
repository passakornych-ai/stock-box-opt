'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  Layers,
  Loader2,
  LogOut,
  Moon,
  Package,
  RefreshCw,
  Sun,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
type MainMode = 'BOX' | 'CLASS'
type CardAccent = 'sky' | 'amber' | 'indigo' | 'rose'

interface FormCardItem {
  title: string
  desc: string
  href: string
  icon: LucideIcon
  badge: string
  accent: CardAccent
  loadingTitle: string
  loadingSubtitle: string
  prefetchTable: 'stock_box' | 'class_damage'
}

interface LoadingPopupState {
  open: boolean
  title: string
  subtitle: string
  accent: CardAccent
}

const CLASS_CATEGORIES = ['PN', 'DSV', 'DHL', 'EMC', 'SNP'] as const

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

export default function FormCenterPage() {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [activeMode, setActiveMode] = useState<MainMode>('BOX')
  const [loadingPopup, setLoadingPopup] = useState<LoadingPopupState>({
    open: false,
    title: '',
    subtitle: '',
    accent: 'sky',
  })

  const resetLoadingPopup = () => {
    setLoadingPopup((prev) => (prev.open ? { ...prev, open: false } : prev))
  }

  const refreshStatus = async () => {
    setLoading(true)
    await supabase
      .from('pending_transactions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'PENDING')
    setLoading(false)
  }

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

    const raw =
      localStorage.getItem('fifo_session_user') ||
      localStorage.getItem('form_center_session_user')
    if (!raw) {
      router.push('/login')
      return () => {
        window.removeEventListener('pageshow', handlePageShow)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        unsubscribe()
      }
    }
    setUser(JSON.parse(raw) as SessionUser)
    void refreshStatus()

    return () => {
      window.removeEventListener('pageshow', handlePageShow)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      unsubscribe()
    }
  }, [router])

  const handleLogout = () => {
    resetLoadingPopup()
    localStorage.removeItem('fifo_session_user')
    localStorage.removeItem('form_center_session_user')
    router.push('/login')
  }

  const handleOpenFormWithPopup = async (item: FormCardItem) => {
    if (loadingPopup.open) return
    setLoadingPopup({
      open: true,
      title: item.loadingTitle,
      subtitle: item.loadingSubtitle,
      accent: item.accent,
    })

    try {
      await Promise.all([
        supabase.from(item.prefetchTable).select('*', { count: 'exact', head: true }),
        new Promise((resolve) => setTimeout(resolve, 250)),
      ])
    } catch {
      // หากเช็กข้อมูลไม่สำเร็จ ยังสามารถนำทางไปยังหน้าแบบฟอร์มได้ตามปกติ
    }

    router.push(item.href)
    setTimeout(() => {
      resetLoadingPopup()
    }, 1500)
  }

  const boxForms: FormCardItem[] = [
    {
      title: '1. รับกล่องเข้าคลัง (Receive)',
      desc: 'บันทึกรับกล่องเปล่าเข้าคลัง แยกกล่องรับเข้าคลัง / กล่องนอกรายการ พร้อมสร้างเลขที่เอกสารอัตโนมัติ',
      href: '/form/center/receive',
      icon: ArrowDownToLine,
      badge: 'RECEIVE',
      accent: 'sky',
      loadingTitle: 'กำลังโหลดแบบฟอร์ม Receive',
      loadingSubtitle: 'กำลังเตรียมแบบฟอร์มรับกล่องเปล่าเข้าคลัง...',
      prefetchTable: 'stock_box',
    },
    {
      title: '2. เบิกใช้กล่อง (Issue)',
      desc: 'เบิกใช้กล่องตามระบบ FIFO พร้อม Order Number, Service Tag และผู้ปฏิบัติงาน',
      href: '/form/center/issue',
      icon: ArrowUpFromLine,
      badge: 'ISSUE',
      accent: 'amber',
      loadingTitle: 'กำลังโหลดแบบฟอร์ม Issue',
      loadingSubtitle: 'กำลังเตรียมข้อมูลสต็อกสำหรับเบิกใช้กล่อง (FIFO)...',
      prefetchTable: 'stock_box',
    },
    {
      title: '3. ย้ายตำแหน่ง (Move)',
      desc: 'ย้ายตำแหน่งจัดเก็บกล่องระหว่าง Location ต้นทางไปยัง Location ปลายทาง',
      href: '/form/center/move',
      icon: ArrowLeftRight,
      badge: 'MOVE',
      accent: 'indigo',
      loadingTitle: 'กำลังโหลดแบบฟอร์ม Move',
      loadingSubtitle: 'กำลังเตรียมข้อมูลตำแหน่งจัดเก็บกล่องในคลัง...',
      prefetchTable: 'stock_box',
    },
  ]

  const classForms: FormCardItem[] = CLASS_CATEGORIES.map((code, index) => ({
    title: `${index + 1}. บันทึกกล่องเสียหาย (${code})`,
    desc: `เลขที่เอกสาร DM-${code}-YYYYMMDD · ระบุ Order_Number, Service_Tag, Part Name, Type และ Remark`,
    href: `/form/center/class-damage/${code}`,
    icon: AlertTriangle,
    badge: `CLASS · ${code}`,
    accent: 'rose',
    loadingTitle: `กำลังโหลดข้อมูล Class Damage (${code})`,
    loadingSubtitle: 'กำลังเตรียมแบบฟอร์มบันทึกข้อมูลกล่องเสียหาย...',
    prefetchTable: 'class_damage',
  }))

  const activeCards: FormCardItem[] = activeMode === 'BOX' ? boxForms : classForms

  const displayName = resolveDisplayName(user)
  const displayRole = resolveDisplayRole(user)

  const popupIconCls =
    loadingPopup.accent === 'rose'
      ? 'bg-rose-100 text-rose-600'
      : loadingPopup.accent === 'amber'
      ? 'bg-amber-100 text-amber-600'
      : loadingPopup.accent === 'indigo'
      ? 'bg-indigo-100 text-indigo-600'
      : 'bg-sky-100 text-sky-600'

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5">
        <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSavedDarkMode(!darkMode)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-white border-slate-200/90 text-slate-700 hover:bg-slate-50 shadow-2xs'
              }`}
            >
              {darkMode ? (
                <>
                  <Sun size={15} className="text-amber-400" />
                  <span>โหมดสว่าง</span>
                </>
              ) : (
                <>
                  <Moon size={15} className="text-slate-600" />
                  <span>โหมดมืด</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void refreshStatus()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-full bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-70"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs sm:text-sm font-extrabold ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-white border-slate-200/90 text-slate-700 shadow-2xs'
              }`}
            >
              <span>{displayName}</span>
              <span className="text-slate-400">•</span>
              <span>{displayRole}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                darkMode
                  ? 'bg-rose-950/60 border-rose-800/70 text-rose-300 hover:bg-rose-900/60'
                  : 'bg-rose-50/90 border-rose-200/80 text-rose-600 hover:bg-rose-100'
              }`}
            >
              <LogOut size={15} />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </header>

        <div
          className={`rounded-2xl border p-5 sm:p-6 mb-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="mb-5">
            <h1 className="text-lg sm:text-xl font-extrabold">
              แบบฟอร์มทำรายการ (Form Center)
            </h1>
            <p
              className={`text-xs sm:text-sm mt-1 ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              เลือกหมวดหมู่รายการที่ต้องการบันทึกข้อมูลเข้าสู่ระบบ (โหมดเฉพาะ App)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setActiveMode('BOX')}
              className={`p-5 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-4 ${
                activeMode === 'BOX'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:bg-slate-700/70'
                  : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    activeMode === 'BOX'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  <Package size={24} />
                </div>
                <div>
                  <div className="text-base sm:text-lg font-extrabold">
                    1. ทำรายการกล่อง
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      activeMode === 'BOX'
                        ? 'text-emerald-100'
                        : darkMode
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    แบบฟอร์มรับเข้าคลัง • เบิกใช้กล่อง • ย้ายตำแหน่ง (3 แบบฟอร์ม)
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                  activeMode === 'BOX'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                3 ฟอร์ม
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMode('CLASS')}
              className={`p-5 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-4 ${
                activeMode === 'CLASS'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-md'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:bg-slate-700/70'
                  : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    activeMode === 'CLASS'
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  <Layers size={24} />
                </div>
                <div>
                  <div className="text-base sm:text-lg font-extrabold">
                    2. ทำรายการ CLASS
                  </div>
                  <div
                    className={`text-xs mt-0.5 ${
                      activeMode === 'CLASS'
                        ? 'text-sky-100'
                        : darkMode
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    PN • DSV • DHL • EMC • SNP (5 แบบฟอร์ม)
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                  activeMode === 'CLASS'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {classForms.length} ฟอร์ม
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {activeCards.map((item) => {
            const Icon = item.icon
            const iconColor =
              item.accent === 'sky'
                ? 'bg-sky-100 text-sky-700'
                : item.accent === 'amber'
                ? 'bg-amber-100 text-amber-700'
                : item.accent === 'rose'
                ? 'bg-rose-100 text-rose-700'
                : 'bg-indigo-100 text-indigo-700'
            const btnColor =
              item.accent === 'sky'
                ? 'bg-sky-600 hover:bg-sky-700'
                : item.accent === 'amber'
                ? 'bg-amber-600 hover:bg-amber-700'
                : item.accent === 'rose'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-indigo-600 hover:bg-indigo-700'

            return (
              <div
                key={item.href}
                onClick={() => void handleOpenFormWithPopup(item)}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition cursor-pointer group ${
                  loadingPopup.open ? 'pointer-events-none opacity-75' : ''
                } ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80 hover:border-slate-500'
                    : 'bg-white border-slate-200/80 shadow-2xs hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconColor}`}
                    >
                      <Icon size={22} />
                    </div>
                    <span className="text-[11px] font-extrabold tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                      {item.badge}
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
                    void handleOpenFormWithPopup(item)
                  }}
                  className={`mt-6 w-full py-2.5 px-4 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70 ${btnColor}`}
                >
                  เปิดแบบฟอร์ม{' '}
                  <ArrowRight
                    size={16}
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Popup โหลดข้อมูลเมื่อกดเปิดแบบฟอร์ม */}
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
