'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  ClipboardCheck,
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
type MainMode = 'BOX' | 'CLASS' | 'CHECK'
type CardAccent = 'sky' | 'amber' | 'indigo' | 'emerald'

interface FormCardItem {
  title: string
  desc: string
  href: string
  icon: LucideIcon
  badge: string
  accent: CardAccent
  loadingTitle: string
  loadingSubtitle: string
  prefetchTable: 'stock_box' | 'class_damage' | 'stock_check_headers'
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
      router.push('/form/center/login')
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
    router.push('/form/center/login')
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
    accent: 'sky',
    loadingTitle: `กำลังโหลดข้อมูล Class Damage (${code})`,
    loadingSubtitle: 'กำลังเตรียมแบบฟอร์มบันทึกข้อมูลกล่องเสียหาย...',
    prefetchTable: 'class_damage',
  }))

  const checkForms: FormCardItem[] = [
    {
      title: '1. ตรวจนับสต๊อก (Check Stock)',
      desc: 'ตรวจนับ EMC / SNP',
      href: '/form/center/check-stock',
      icon: ClipboardCheck,
      badge: 'CHECK STOCK',
      accent: 'emerald',
      loadingTitle: 'กำลังโหลดหน้า Check Stock',
      loadingSubtitle: 'กำลังเตรียมระบบตรวจนับสต๊อก EMC / SNP...',
      prefetchTable: 'stock_check_headers',
    },
  ]

  const activeCards: FormCardItem[] =
    activeMode === 'BOX' ? boxForms : activeMode === 'CLASS' ? classForms : checkForms

  const displayName = resolveDisplayName(user)
  const displayRole = resolveDisplayRole(user)

  const getPopupIconStyle = (accent: CardAccent): React.CSSProperties => {
    if (accent === 'amber') {
      return {
        backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
        color: darkMode ? '#fcd34d' : '#d97706',
      }
    }
    if (accent === 'indigo') {
      return {
        backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : '#e0e7ff',
        color: darkMode ? '#a5b4fc' : '#4f46e5',
      }
    }
    if (accent === 'emerald') {
      return {
        backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.18)' : '#d1fae5',
        color: darkMode ? '#6ee7b7' : '#059669',
      }
    }
    return {
      backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.18)' : '#e0f2fe',
      color: darkMode ? '#7dd3fc' : '#0284c7',
    }
  }

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(14, 165, 233, 0.12) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(16, 185, 129, 0.08) 0px, transparent 48%)'
          : 'radial-gradient(at 15% 0%, rgba(186, 230, 253, 0.45) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(167, 243, 208, 0.35) 0px, transparent 48%)',
        color: primaryTextColor,
      }}
      className="min-h-screen transition-colors"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSavedDarkMode(!darkMode)}
              style={softPillStyle}
              className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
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
              style={{
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                color: '#ffffff',
                boxShadow: '0 8px 20px -8px rgba(2, 132, 199, 0.5)',
              }}
              className="inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-70"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              style={softPillStyle}
              className="inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs sm:text-sm font-extrabold"
            >
              <span>{displayName}</span>
              <span style={{ color: mutedTextColor }}>•</span>
              <span>{displayRole}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              style={{
                backgroundColor: darkMode
                  ? 'rgba(14, 165, 233, 0.14)'
                  : '#f0f9ff',
                borderColor: darkMode
                  ? 'rgba(56, 189, 248, 0.32)'
                  : 'rgba(186, 230, 253, 0.95)',
                color: darkMode ? '#7dd3fc' : '#0369a1',
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
            >
              <LogOut size={15} />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </header>

        <div style={softCardStyle} className="rounded-3xl border p-5 sm:p-7 transition-all">
          <div className="mb-5">
            <h1
              style={{ color: primaryTextColor }}
              className="text-lg sm:text-xl font-extrabold tracking-tight"
            >
              แบบฟอร์มทำรายการ (Form Center)
            </h1>
            <p style={{ color: mutedTextColor }} className="text-xs sm:text-sm mt-1">
              เลือกหมวดหมู่รายการที่ต้องการบันทึกข้อมูลเข้าสู่ระบบ (โหมดเฉพาะ App)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setActiveMode('BOX')}
              style={
                activeMode === 'BOX'
                  ? {
                      background:
                        'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: '#ffffff',
                      borderColor: 'transparent',
                      boxShadow: '0 12px 24px -8px rgba(5, 150, 105, 0.5)',
                    }
                  : {
                      backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                      color: primaryTextColor,
                      borderColor: darkMode
                        ? 'rgba(148, 163, 184, 0.16)'
                        : 'rgba(203, 213, 225, 0.85)',
                    }
              }
              className="p-5 rounded-2xl border text-left hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5">
                <div
                  style={
                    activeMode === 'BOX'
                      ? {
                          backgroundColor: 'rgba(255, 255, 255, 0.2)',
                          color: '#ffffff',
                        }
                      : {
                          backgroundColor: darkMode
                            ? 'rgba(16, 185, 129, 0.16)'
                            : '#d1fae5',
                          color: darkMode ? '#6ee7b7' : '#047857',
                        }
                  }
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                >
                  <Package size={22} />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold">
                    1. ทำรายการกล่อง
                  </div>
                  <div
                    style={{
                      color:
                        activeMode === 'BOX'
                          ? 'rgba(255, 255, 255, 0.88)'
                          : mutedTextColor,
                    }}
                    className="text-xs mt-0.5"
                  >
                    รับเข้า • เบิกใช้ • ย้ายตำแหน่ง
                  </div>
                </div>
              </div>
              <span
                style={
                  activeMode === 'BOX'
                    ? {
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        color: '#ffffff',
                      }
                    : {
                        backgroundColor: darkMode
                          ? 'rgba(16, 185, 129, 0.16)'
                          : '#d1fae5',
                        color: darkMode ? '#6ee7b7' : '#047857',
                      }
                }
                className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0"
              >
                3 ฟอร์ม
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMode('CLASS')}
              style={
                activeMode === 'CLASS'
                  ? {
                      background:
                        'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                      color: '#ffffff',
                      borderColor: 'transparent',
                      boxShadow: '0 12px 24px -8px rgba(2, 132, 199, 0.5)',
                    }
                  : {
                      backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                      color: primaryTextColor,
                      borderColor: darkMode
                        ? 'rgba(148, 163, 184, 0.16)'
                        : 'rgba(203, 213, 225, 0.85)',
                    }
              }
              className="p-5 rounded-2xl border text-left hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5">
                <div
                  style={
                    activeMode === 'CLASS'
                      ? {
                          backgroundColor: 'rgba(255, 255, 255, 0.2)',
                          color: '#ffffff',
                        }
                      : {
                          backgroundColor: darkMode
                            ? 'rgba(14, 165, 233, 0.16)'
                            : '#e0f2fe',
                          color: darkMode ? '#7dd3fc' : '#0369a1',
                        }
                  }
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                >
                  <Layers size={22} />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold">
                    2. ทำรายการ CLASS
                  </div>
                  <div
                    style={{
                      color:
                        activeMode === 'CLASS'
                          ? 'rgba(255, 255, 255, 0.88)'
                          : mutedTextColor,
                    }}
                    className="text-xs mt-0.5"
                  >
                    PN • DSV • DHL • EMC • SNP
                  </div>
                </div>
              </div>
              <span
                style={
                  activeMode === 'CLASS'
                    ? {
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        color: '#ffffff',
                      }
                    : {
                        backgroundColor: darkMode
                          ? 'rgba(148, 163, 184, 0.16)'
                          : '#e2e8f0',
                        color: secondaryTextColor,
                      }
                }
                className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0"
              >
                {classForms.length} ฟอร์ม
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMode('CHECK')}
              style={
                activeMode === 'CHECK'
                  ? {
                      background:
                        'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                      color: '#ffffff',
                      borderColor: 'transparent',
                      boxShadow: '0 12px 24px -8px rgba(217, 119, 6, 0.5)',
                    }
                  : {
                      backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                      color: primaryTextColor,
                      borderColor: darkMode
                        ? 'rgba(148, 163, 184, 0.16)'
                        : 'rgba(203, 213, 225, 0.85)',
                    }
              }
              className="p-5 rounded-2xl border text-left hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5">
                <div
                  style={
                    activeMode === 'CHECK'
                      ? {
                          backgroundColor: 'rgba(255, 255, 255, 0.2)',
                          color: '#ffffff',
                        }
                      : {
                          backgroundColor: darkMode
                            ? 'rgba(245, 158, 11, 0.16)'
                            : '#fef3c7',
                          color: darkMode ? '#fcd34d' : '#b45309',
                        }
                  }
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                >
                  <ClipboardCheck size={22} />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-extrabold">
                    3. Check Stock
                  </div>
                  <div
                    style={{
                      color:
                        activeMode === 'CHECK'
                          ? 'rgba(255, 255, 255, 0.88)'
                          : mutedTextColor,
                    }}
                    className="text-xs mt-0.5"
                  >
                    ตรวจนับ EMC / SNP
                  </div>
                </div>
              </div>
              <span
                style={
                  activeMode === 'CHECK'
                    ? {
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        color: '#ffffff',
                      }
                    : {
                        backgroundColor: darkMode
                          ? 'rgba(245, 158, 11, 0.16)'
                          : '#fef3c7',
                        color: darkMode ? '#fcd34d' : '#b45309',
                      }
                }
                className="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0"
              >
                {checkForms.length} ฟอร์ม
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {activeCards.map((item) => {
            const Icon = item.icon

            const iconStyle: React.CSSProperties =
              item.accent === 'amber'
                ? {
                    backgroundColor: darkMode
                      ? 'rgba(245, 158, 11, 0.18)'
                      : '#fef3c7',
                    color: darkMode ? '#fcd34d' : '#b45309',
                  }
                : item.accent === 'indigo'
                ? {
                    backgroundColor: darkMode
                      ? 'rgba(99, 102, 241, 0.18)'
                      : '#e0e7ff',
                    color: darkMode ? '#a5b4fc' : '#4338ca',
                  }
                : item.accent === 'emerald'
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
                    color: darkMode ? '#7dd3fc' : '#0284c7',
                  }

            const btnStyle: React.CSSProperties =
              item.accent === 'amber'
                ? {
                    background:
                      'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    color: '#ffffff',
                    boxShadow: '0 8px 20px -8px rgba(217, 119, 6, 0.5)',
                  }
                : item.accent === 'indigo'
                ? {
                    background:
                      'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                    color: '#ffffff',
                    boxShadow: '0 8px 20px -8px rgba(79, 70, 229, 0.5)',
                  }
                : item.accent === 'emerald'
                ? {
                    background:
                      'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 8px 20px -8px rgba(5, 150, 105, 0.5)',
                  }
                : {
                    background:
                      'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                    color: '#ffffff',
                    boxShadow: '0 8px 20px -8px rgba(2, 132, 199, 0.5)',
                  }

            return (
              <div
                key={item.href}
                onClick={() => void handleOpenFormWithPopup(item)}
                style={softCardStyle}
                className={`rounded-3xl border p-6 flex flex-col justify-between hover:-translate-y-0.5 transition cursor-pointer group ${
                  loadingPopup.open ? 'pointer-events-none opacity-75' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div
                      style={iconStyle}
                      className="w-11 h-11 rounded-2xl flex items-center justify-center"
                    >
                      <Icon size={22} />
                    </div>
                    <span
                      style={{
                        backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
                        color: secondaryTextColor,
                      }}
                      className="text-[11px] font-extrabold tracking-wider px-3 py-1 rounded-full"
                    >
                      {item.badge}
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
                    void handleOpenFormWithPopup(item)
                  }}
                  style={btnStyle}
                  className="mt-6 w-full py-2.5 px-4 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70"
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
            style={softCardStyle}
            className="w-full max-w-sm rounded-3xl border p-6 text-center transition-all"
          >
            <div
              style={getPopupIconStyle(loadingPopup.accent)}
              className="w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center"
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
