'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Box,
  Lock,
  User,
  Eye,
  EyeOff,
  Moon,
  Sun,
  ShieldCheck,
  UserCheck,
  Loader2,
  ArrowRight,
  Clock,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, UserRole } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()
export const FORM_CENTER_SESSION_KEY = 'form_center_session_user'
const FORM_CENTER_LAST_ACTIVE_KEY = 'form_center_last_active_at'
const FORM_CENTER_TIMEOUT_MIN_KEY = 'form_center_session_timeout_minutes'

// กำหนดเวลาไม่ใช้งานให้ออกจากระบบอัตโนมัติ (หน่วย: นาที) สามารถปรับเลขนี้ได้เลย เช่น 15, 30, 60
export const FORM_CENTER_IDLE_TIMEOUT_MINUTES = 30

export function getFormCenterIdleTimeoutMinutes(): number {
  if (typeof window === 'undefined') return FORM_CENTER_IDLE_TIMEOUT_MINUTES
  const saved = Number(localStorage.getItem(FORM_CENTER_TIMEOUT_MIN_KEY))
  return Number.isFinite(saved) && saved > 0 ? saved : FORM_CENTER_IDLE_TIMEOUT_MINUTES
}

export function setFormCenterIdleTimeoutMinutes(minutes: number): void {
  if (typeof window === 'undefined') return
  const safeMinutes =
    Number.isFinite(minutes) && minutes > 0 ? minutes : FORM_CENTER_IDLE_TIMEOUT_MINUTES
  localStorage.setItem(FORM_CENTER_TIMEOUT_MIN_KEY, String(safeMinutes))
  localStorage.setItem(FORM_CENTER_LAST_ACTIVE_KEY, String(Date.now()))
}

export function clearFormCenterSession(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(FORM_CENTER_SESSION_KEY)
  localStorage.removeItem(FORM_CENTER_LAST_ACTIVE_KEY)
}

export function touchFormCenterActivity(): void {
  if (typeof window === 'undefined') return
  if (localStorage.getItem(FORM_CENTER_SESSION_KEY)) {
    localStorage.setItem(FORM_CENTER_LAST_ACTIVE_KEY, String(Date.now()))
  }
}

export function isFormCenterSessionExpired(): boolean {
  if (typeof window === 'undefined') return false
  if (!localStorage.getItem(FORM_CENTER_SESSION_KEY)) return false

  const lastActiveRaw = localStorage.getItem(FORM_CENTER_LAST_ACTIVE_KEY)
  if (!lastActiveRaw) {
    localStorage.setItem(FORM_CENTER_LAST_ACTIVE_KEY, String(Date.now()))
    return false
  }

  const lastActive = Number(lastActiveRaw)
  if (!Number.isFinite(lastActive)) return false

  const timeoutMs = getFormCenterIdleTimeoutMinutes() * 60 * 1000
  return Date.now() - lastActive >= timeoutMs
}

const normalizeRole = (rawRole: unknown): UserRole => {
  const upper = String(rawRole || 'USER').trim().toUpperCase()
  return (upper === 'ADMIN' ? 'ADMIN' : 'USER') as UserRole
}

export default function FormCenterLoginPage() {
  const router = useRouter()

  const [darkMode, setDarkMode] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingPopupText, setLoadingPopupText] = useState('')
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'error',
  })

  const activeTimeoutMinutes = getFormCenterIdleTimeoutMinutes()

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
      ? '0 14px 36px -14px rgba(2, 6, 23, 0.72), 0 1px 0 0 rgba(255, 255, 255, 0.04) inset'
      : '0 14px 36px -14px rgba(15, 23, 42, 0.12), 0 2px 8px -2px rgba(15, 23, 42, 0.04)',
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
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(203, 213, 225, 0.85)',
  }

  const inputFieldStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: !darkMode
      ? '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset'
      : 'none',
  }

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const existing = localStorage.getItem(FORM_CENTER_SESSION_KEY)
    if (existing) {
      if (isFormCenterSessionExpired()) {
        clearFormCenterSession()
        setToast({
          msg: `ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานเกิน ${activeTimeoutMinutes} นาที`,
          type: 'error',
        })
      } else {
        touchFormCenterActivity()
        router.replace('/form/center')
      }
    }

    return unsubscribe
  }, [router, activeTimeoutMinutes])

  useEffect(() => {
    const checkIdle = () => {
      if (isFormCenterSessionExpired()) {
        clearFormCenterSession()
        setLoading(false)
        setLoadingPopupText('')
        setToast({
          msg: `ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานเกิน ${getFormCenterIdleTimeoutMinutes()} นาที`,
          type: 'error',
        })
      }
    }

    const onActivity = () => {
      if (isFormCenterSessionExpired()) {
        checkIdle()
      } else {
        touchFormCenterActivity()
      }
    }

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ]
    events.forEach((evt) =>
      window.addEventListener(evt, onActivity, { passive: true })
    )
    document.addEventListener('visibilitychange', onActivity)

    const intervalId = window.setInterval(checkIdle, 10000)

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, onActivity))
      document.removeEventListener('visibilitychange', onActivity)
      window.clearInterval(intervalId)
    }
  }, [])

  const fillDemoAccount = (demoUsername: string, demoPassword: string) => {
    setToast((prev) => ({ ...prev, msg: '' }))
    setUsername(demoUsername)
    setPassword(demoPassword)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    const cleanUser = username.trim()
    const cleanPass = password.trim()

    if (!cleanUser || !cleanPass) {
      setToast({ msg: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน', type: 'error' })
      return
    }

    setLoading(true)
    setLoadingPopupText('กำลังตรวจสอบข้อมูลผู้ใช้งาน...')
    setToast((prev) => ({ ...prev, msg: '' }))

    try {
      const { data, error } = await supabase
        .from('app_users')
        .select('*')
        .ilike('username', cleanUser)
        .limit(1)
        .maybeSingle()

      if (error) {
        setLoading(false)
        setLoadingPopupText('')
        setToast({
          msg: `เชื่อมต่อระบบยืนยันตัวตนไม่สำเร็จ: ${error.message}`,
          type: 'error',
        })
        return
      }

      if (!data) {
        setLoading(false)
        setLoadingPopupText('')
        setToast({ msg: 'ไม่พบชื่อผู้ใช้นี้ในระบบ', type: 'error' })
        return
      }

      if (data.is_active === false) {
        setLoading(false)
        setLoadingPopupText('')
        setToast({ msg: 'บัญชีผู้ใช้งานนี้ถูกปิดใช้งานชั่วคราว', type: 'error' })
        return
      }

      const storedPass = String(
        data?.password ?? data?.pin ?? data?.passcode ?? ''
      ).trim()
      if (!storedPass || storedPass !== cleanPass) {
        setLoading(false)
        setLoadingPopupText('')
        setToast({ msg: 'รหัสผ่านไม่ถูกต้อง', type: 'error' })
        return
      }

      setLoadingPopupText('เข้าสู่ระบบสำเร็จ กำลังเปิดหน้า Form Center...')

      const resolvedUsername = String(data.username || cleanUser)
      const sessionPayload: SessionUser = {
        username: resolvedUsername,
        display_name: String(data.display_name || data.name || resolvedUsername),
        role: normalizeRole(data.role),
      }

      localStorage.setItem(FORM_CENTER_SESSION_KEY, JSON.stringify(sessionPayload))
      localStorage.setItem(FORM_CENTER_LAST_ACTIVE_KEY, String(Date.now()))

      router.replace('/form/center')
    } catch {
      setLoading(false)
      setLoadingPopupText('')
      setToast({ msg: 'เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ', type: 'error' })
    }
  }

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(16, 185, 129, 0.12) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(14, 165, 233, 0.09) 0px, transparent 48%)'
          : 'radial-gradient(at 15% 0%, rgba(167, 243, 208, 0.45) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(186, 230, 253, 0.4) 0px, transparent 48%)',
        color: primaryTextColor,
      }}
      className="min-h-screen flex items-center justify-center px-4 py-8 transition-colors"
    >
      {/* Popup หน้าโหลดระหว่างเข้าสู่ระบบ */}
      {loading && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="กำลังเข้าสู่ระบบ Form Center"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-xs rounded-3xl border p-6 text-center transition-all"
          >
            <div
              style={{
                backgroundColor: darkMode
                  ? 'rgba(16, 185, 129, 0.18)'
                  : '#d1fae5',
                color: darkMode ? '#6ee7b7' : '#059669',
              }}
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
            >
              <Loader2 size={28} className="animate-spin" />
            </div>
            <h2 className="text-base font-extrabold">กำลังเข้าสู่ระบบ</h2>
            <p style={{ color: mutedTextColor }} className="mt-1.5 text-xs font-medium">
              {loadingPopupText || 'กรุณารอสักครู่...'}
            </p>
          </div>
        </div>
      )}

      {/* ปุ่มสลับโหมดมืด/สว่างมุมขวาบน */}
      <button
        type="button"
        onClick={() => setSavedDarkMode(!darkMode)}
        title={darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
        style={{
          ...softPillStyle,
          color: darkMode ? '#fbbf24' : secondaryTextColor,
        }}
        className="fixed top-4 right-4 z-20 px-3.5 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
      </button>

      <div className="w-full max-w-md">
        <div style={softCardStyle} className="rounded-3xl border p-6 sm:p-8 transition-all">
          {/* ส่วนหัวแบรนด์ */}
          <div className="flex flex-col items-center text-center">
            <div
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #0d9488 100%)',
                boxShadow: '0 10px 24px -8px rgba(13, 148, 136, 0.55)',
              }}
              className="w-16 h-16 rounded-2xl text-white flex items-center justify-center mb-4"
            >
              <Box size={30} strokeWidth={2.2} />
            </div>

            <div
              style={{
                backgroundColor: darkMode
                  ? 'rgba(16, 185, 129, 0.16)'
                  : '#d1fae5',
                color: darkMode ? '#6ee7b7' : '#047857',
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide mb-2"
            >
              <ShieldCheck size={13} />
              <span>FORM CENTER APP LOGIN</span>
            </div>

            <h1
              style={{ color: primaryTextColor }}
              className="text-2xl font-extrabold tracking-tight"
            >
              STOCK BOX{' '}
              <span style={{ color: darkMode ? '#34d399' : '#059669' }}>OS</span>
            </h1>
            <p style={{ color: mutedTextColor }} className="text-xs sm:text-sm mt-1">
              เข้าสู่ระบบหน้าทำรายการ (App) สำหรับอุปกรณ์ที่ติดตั้งแอป
            </p>

            <div
              style={softSurfaceStyle}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold"
            >
              <Clock size={12} style={{ color: '#0284c7' }} />
              <span>ออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน {activeTimeoutMinutes} นาที</span>
            </div>
          </div>

          {/* แบบฟอร์มเข้าสู่ระบบ */}
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="fc-login-username"
                style={{ color: secondaryTextColor }}
                className="block text-xs font-extrabold mb-1.5"
              >
                ชื่อผู้ใช้ (Username)
              </label>
              <div className="relative">
                <span
                  style={{ color: mutedTextColor }}
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center"
                >
                  <User size={17} />
                </span>
                <input
                  id="fc-login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ใช้"
                  autoComplete="username"
                  style={inputFieldStyle}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border text-sm font-semibold outline-none focus:border-sky-400 transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="fc-login-password"
                style={{ color: secondaryTextColor }}
                className="block text-xs font-extrabold mb-1.5"
              >
                รหัสผ่าน / PIN
              </label>
              <div className="relative">
                <span
                  style={{ color: mutedTextColor }}
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center"
                >
                  <Lock size={17} />
                </span>
                <input
                  id="fc-login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านหรือ PIN"
                  autoComplete="current-password"
                  style={inputFieldStyle}
                  className="w-full pl-10 pr-11 py-2.5 rounded-2xl border text-sm font-semibold outline-none focus:border-sky-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  style={{ color: mutedTextColor }}
                  className="absolute inset-y-0 right-3 flex items-center px-1 hover:opacity-80 transition cursor-pointer"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                boxShadow: '0 10px 22px -8px rgba(5, 150, 105, 0.55)',
              }}
              className="w-full mt-2 py-3 px-4 rounded-2xl active:scale-[0.99] disabled:opacity-70 text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>กำลังตรวจสอบสิทธิ์...</span>
                </>
              ) : (
                <>
                  <span>เข้าสู่ระบบ Form Center</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          {/* บัญชีทดสอบด่วน */}
          <div className="mt-6 pt-5 border-t border-slate-200/70 dark:border-slate-700/70">
            <p
              style={{ color: mutedTextColor }}
              className="text-[11px] font-bold text-center mb-3"
            >
              คลิกเพื่อกรอกบัญชีทดสอบอัตโนมัติ
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemoAccount('Man', '1234')}
                style={{
                  backgroundColor: darkMode
                    ? 'rgba(147, 51, 234, 0.14)'
                    : '#faf5ff',
                  borderColor: darkMode
                    ? 'rgba(192, 132, 252, 0.32)'
                    : 'rgba(233, 213, 255, 0.95)',
                  color: darkMode ? '#d8b4fe' : '#7e22ce',
                }}
                className="py-2.5 px-3 rounded-2xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <ShieldCheck size={15} />
                <span>Admin (Man)</span>
              </button>

              <button
                type="button"
                onClick={() => fillDemoAccount('Rod', '1111')}
                style={{
                  backgroundColor: darkMode
                    ? 'rgba(14, 165, 233, 0.14)'
                    : '#f0f9ff',
                  borderColor: darkMode
                    ? 'rgba(56, 189, 248, 0.32)'
                    : 'rgba(186, 230, 253, 0.95)',
                  color: darkMode ? '#7dd3fc' : '#0369a1',
                }}
                className="py-2.5 px-3 rounded-2xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
              >
                <UserCheck size={15} />
                <span>Staff (Rod)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}