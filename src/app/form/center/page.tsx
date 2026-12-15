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
  LogOut,
  Moon,
  Package,
  RefreshCw,
  Sun,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { RouteLoadingPopup, useRouteNavigationPopup } from '@/components/RouteLoadingPopup'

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
  const {
    isNavigating,
    popupLabel,
    popupSublabel,
    startNavigation,
    setIsNavigating,
  } = useRouteNavigationPopup()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [activeMode, setActiveMode] = useState<MainMode>('BOX')

  const refreshStatus = async () => {
    setLoading(true)
    try {
      await supabase
        .from('pending_transactions')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PENDING')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw =
      localStorage.getItem('fifo_session_user') ||
      localStorage.getItem('form_center_session_user')
    if (!raw) {
      startNavigation('/login', (target) => router.push(target), {
        label: 'กำลังเข้าสู่ระบบ...',
        sublabel: 'กำลังพาไปยังหน้าเข้าสู่ระบบ',
      })
      return unsubscribe
    }
    setUser(JSON.parse(raw) as SessionUser)
    void refreshStatus()
    return unsubscribe
  }, [router, startNavigation])

  const handleLogout = () => {
    localStorage.removeItem('fifo_session_user')
    localStorage.removeItem('form_center_session_user')
    startNavigation('/login', (target) => router.push(target), {
      label: 'กำลังออกจากระบบ...',
      sublabel: 'กำลังกลับไปยังหน้าเข้าสู่ระบบ',
    })
  }

  const boxForms: FormCardItem[] = [
    {
      title: '1. รับกล่องเข้าคลัง (Receive)',
      desc: 'บันทึกรับกล่องเปล่าเข้าคลัง แยกกล่องรับเข้าคลัง / กล่องนอกรายการ พร้อมสร้างเลขที่เอกสารอัตโนมัติ',
      href: '/receive',
      icon: ArrowDownToLine,
      badge: 'RECEIVE',
      accent: 'sky',
    },
    {
      title: '2. เบิกใช้กล่อง (Issue)',
      desc: 'เบิกใช้กล่องตามระบบ FIFO พร้อม Order Number, Service Tag และผู้ปฏิบัติงาน',
      href: '/issue',
      icon: ArrowUpFromLine,
      badge: 'ISSUE',
      accent: 'amber',
    },
    {
      title: '3. ย้ายตำแหน่ง (Move)',
      desc: 'ย้ายตำแหน่งจัดเก็บกล่องระหว่าง Location ต้นทางไปยัง Location ปลายทาง',
      href: '/move',
      icon: ArrowLeftRight,
      badge: 'MOVE',
      accent: 'indigo',
    },
  ]

  const classForms: FormCardItem[] = CLASS_CATEGORIES.map((code, index) => ({
    title: `${index + 1}. บันทึกกล่องเสียหาย (${code})`,
    desc: `เลขที่เอกสาร DM-${code}-YYYYMMDD · ระบุ Order_Number, Service_Tag, Part Name, Type และ Remark`,
    href: `/form/center/class-damage/${code}`,
    icon: AlertTriangle,
    badge: `CLASS · ${code}`,
    accent: 'rose',
  }))

  const activeCards: FormCardItem[] = activeMode === 'BOX' ? boxForms : classForms

  const displayName = resolveDisplayName(user)
  const displayRole = resolveDisplayRole(user)

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <RouteLoadingPopup
        visible={isNavigating}
        label={popupLabel}
        sublabel={popupSublabel}
        onCancel={() => setIsNavigating(false)}
      />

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
              disabled={loading || isNavigating}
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
              disabled={isNavigating}
              onClick={handleLogout}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-70 ${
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
                onClick={() =>
                  startNavigation(item.href, (target) => router.push(target), {
                    label: 'กำลังเปิดแบบฟอร์ม...',
                    sublabel: `กำลังเปิด ${item.title}`,
                  })
                }
                className={`rounded-2xl border p-6 flex flex-col justify-between transition cursor-pointer group ${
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
                  disabled={isNavigating}
                  onClick={(e) => {
                    e.stopPropagation()
                    startNavigation(item.href, (target) => router.push(target), {
                      label: 'กำลังเปิดแบบฟอร์ม...',
                      sublabel: `กำลังเปิด ${item.title}`,
                    })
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
    </div>
  )
}
