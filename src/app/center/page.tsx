'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Box,
  AlertTriangle,
  ClipboardCheck,
  ArrowRight,
  Moon,
  Sun,
  RotateCw,
  LogOut,
  Loader2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
const CENTER_SESSION_KEY = 'form_center_session_user'
const MAIN_SESSION_KEY = 'fifo_session_user'

type PopupAccent = 'emerald' | 'sky' | 'amber'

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

export default function CenterHubPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loadingPopup, setLoadingPopup] = useState<LoadingPopupState>({
    open: false,
    title: '',
    subtitle: '',
    accent: 'emerald',
  })

  const resetLoadingPopup = () => {
    setLoadingPopup((prev) => (prev.open ? { ...prev, open: false } : prev))
  }

  const checkData = useCallback(async () => {
    setRefreshing(true)
    try {
      await supabase
        .from('stock_box')
        .select('stock_box_id', { count: 'exact', head: true })
    } finally {
      setRefreshing(false)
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

    const raw =
      localStorage.getItem(CENTER_SESSION_KEY) ||
      localStorage.getItem(MAIN_SESSION_KEY)
    if (!raw) {
      router.replace('/login')
      return () => {
        window.removeEventListener('pageshow', handlePageShow)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        unsubscribe()
      }
    }

    try {
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      localStorage.removeItem(CENTER_SESSION_KEY)
      router.replace('/login')
      return () => {
        window.removeEventListener('pageshow', handlePageShow)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        unsubscribe()
      }
    }

    void checkData()
    return () => {
      window.removeEventListener('pageshow', handlePageShow)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      unsubscribe()
    }
  }, [router, checkData])

  const handleLogout = () => {
    resetLoadingPopup()
    localStorage.removeItem(CENTER_SESSION_KEY)
    localStorage.removeItem(MAIN_SESSION_KEY)
    router.replace('/login')
  }

  const handleNavigateWithPopup = async (
    targetHref: string,
    title: string,
    subtitle: string,
    accent: PopupAccent,
    prefetchTable: 'stock_box' | 'class_damage' | 'stock_check_headers'
  ) => {
    if (loadingPopup.open) return
    setLoadingPopup({ open: true, title, subtitle, accent })

    try {
      await Promise.all([
        supabase.from(prefetchTable).select('*', { count: 'exact', head: true }),
        new Promise((resolve) => setTimeout(resolve, 250)),
      ])
    } catch {
      // หากเช็กข้อมูลไม่สำเร็จ ยังสามารถนำทางไปยังหน้าปลายทางได้ตามปกติ
    }

    router.push(targetHref)
    setTimeout(() => {
      resetLoadingPopup()
    }, 1500)
  }

  const displayName = resolveDisplayName(user)
  const displayRole = resolveDisplayRole(user)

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

  const solidOverlayCardStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.9)',
    boxShadow: darkMode
      ? '0 24px 60px -12px rgba(2, 6, 23, 0.85)'
      : '0 24px 60px -12px rgba(15, 23, 42, 0.22)',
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

  const popupIconCls =
    loadingPopup.accent === 'sky'
      ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
      : loadingPopup.accent === 'amber'
      ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
      : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'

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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* แถบเครื่องมือด้านบน */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSavedDarkMode(!darkMode)}
              style={softPillStyle}
              className="px-3.5 py-1.5 rounded-full border font-bold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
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
              onClick={() => void checkData()}
              disabled={refreshing || loadingPopup.open}
              style={{
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                color: '#ffffff',
                boxShadow: '0 6px 16px -6px rgba(2, 132, 199, 0.45)',
              }}
              className="px-4 py-1.5 rounded-full font-bold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-70"
            >
              <RotateCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-2">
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

        {/* Center หลัก */}
        <div
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 transition-all"
        >
          <h1
            style={{ color: primaryTextColor }}
            className="text-lg sm:text-xl font-extrabold"
          >
            หน้าหลัก
          </h1>
          <p
            style={{ color: mutedTextColor }}
            className="text-xs sm:text-sm mt-1 mb-5"
          >
            เลือกหมวดหมู่ที่ต้องการเข้าใช้งาน ระหว่าง Stock Box, Class Damage และ Check Stock
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              disabled={loadingPopup.open}
              onClick={() =>
                void handleNavigateWithPopup(
                  '/dashboard',
                  'กำลังโหลดข้อมูล Stock Box',
                  'กำลังเตรียมข้อมูลสต็อกสินค้า Dashboard ...',
                  'emerald',
                  'stock_box'
                )
              }
              style={softSubCardStyle}
              className="text-left rounded-3xl border p-5 hover:-translate-y-0.5 hover:border-emerald-400/80 transition-all cursor-pointer disabled:opacity-70 flex flex-col justify-between gap-4 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Box size={22} />
                  </div>
                  <div>
                    <div
                      style={{ color: primaryTextColor }}
                      className="text-base font-extrabold"
                    >
                      Stock Box
                    </div>
                    <p
                      style={{ color: mutedTextColor }}
                      className="text-xs mt-1 leading-relaxed"
                    >
                      เข้าสู่หน้าสต็อก Dashboard สำหรับดูยอดคงเหลือและจัดการคลังกล่อง
                    </p>
                  </div>
                </div>
                <span
                  style={{
                    backgroundColor: darkMode ? '#064e3b' : '#d1fae5',
                    color: darkMode ? '#6ee7b7' : '#047857',
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0"
                >
                  STOCK BOX
                </span>
              </div>

              <div
                style={{ color: darkMode ? '#34d399' : '#059669' }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold"
              >
                <span>ไปยัง Stock Box</span>
                <ArrowRight
                  size={15}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </div>
            </button>

            <button
              type="button"
              disabled={loadingPopup.open}
              onClick={() =>
                void handleNavigateWithPopup(
                  '/class-damage',
                  'กำลังโหลดข้อมูล Class Damage',
                  'กำลังเตรียมแบบฟอร์มบันทึกข้อมูลกล่องเสียหาย...',
                  'sky',
                  'class_damage'
                )
              }
              style={softSubCardStyle}
              className="text-left rounded-3xl border p-5 hover:-translate-y-0.5 hover:border-sky-400/80 transition-all cursor-pointer disabled:opacity-70 flex flex-col justify-between gap-4 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <div
                      style={{ color: primaryTextColor }}
                      className="text-base font-extrabold"
                    >
                      Class Damage
                    </div>
                    <p
                      style={{ color: mutedTextColor }}
                      className="text-xs mt-1 leading-relaxed"
                    >
                      บันทึกข้อมูลกล่องเสียหาย (Order_Number, Service_Tag, Part Name, Type Carton, QTY)
                    </p>
                  </div>
                </div>
                <span
                  style={{
                    backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                    color: darkMode ? '#7dd3fc' : '#0369a1',
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0"
                >
                  DAMAGE
                </span>
              </div>

              <div
                style={{ color: darkMode ? '#38bdf8' : '#0284c7' }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold"
              >
                <span>ไปยัง Class Damage</span>
                <ArrowRight
                  size={15}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </div>
            </button>

            <button
              type="button"
              disabled={loadingPopup.open}
              onClick={() =>
                void handleNavigateWithPopup(
                  '/check-stock',
                  'กำลังโหลดข้อมูล Check Stock',
                  'กำลังเตรียมแบบฟอร์มตรวจนับสต๊อก EMC / SNP...',
                  'amber',
                  'stock_check_headers'
                )
              }
              style={softSubCardStyle}
              className="text-left rounded-3xl border p-5 hover:-translate-y-0.5 hover:border-amber-400/80 transition-all cursor-pointer disabled:opacity-70 flex flex-col justify-between gap-4 group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <ClipboardCheck size={22} />
                  </div>
                  <div>
                    <div
                      style={{ color: primaryTextColor }}
                      className="text-base font-extrabold"
                    >
                      Check Stock
                    </div>
                    <p
                      style={{ color: mutedTextColor }}
                      className="text-xs mt-1 leading-relaxed"
                    >
                      ตรวจนับสต๊อก EMC / SNP ตาม Order_Number (3810 / 0107) พร้อม Dashboard สรุปผล
                    </p>
                  </div>
                </div>
                <span
                  style={{
                    backgroundColor: darkMode ? '#451a03' : '#fef3c7',
                    color: darkMode ? '#fcd34d' : '#b45309',
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0"
                >
                  CHECK STOCK
                </span>
              </div>

              <div
                style={{ color: darkMode ? '#fbbf24' : '#d97706' }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold"
              >
                <span>ไปยัง Check Stock</span>
                <ArrowRight
                  size={15}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Popup โหลดข้อมูลเมื่อกดปุ่ม Stock Box, Class Damage หรือ Check Stock */}
      {loadingPopup.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-live="polite"
            style={solidOverlayCardStyle}
            className="w-full max-w-sm rounded-3xl border p-6 text-center transition-colors"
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
