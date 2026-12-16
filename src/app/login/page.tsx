'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Box,
  User,
  Lock,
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
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
const MAIN_SESSION_KEY = 'fifo_session_user'
const CENTER_SESSION_KEY = 'form_center_session_user'
const LAST_ACTIVE_KEY = 'fifo_last_active_at'
const SESSION_TIMEOUT_MIN_KEY = 'fifo_session_timeout_minutes'

// กำหนดเวลาไม่ใช้งานให้ออกจากระบบอัตโนมัติ (หน่วย: นาที) สามารถปรับเลขนี้ได้เลย เช่น 15, 30, 60
export const IDLE_TIMEOUT_MINUTES = 30

export function getIdleTimeoutMinutes(): number {
  if (typeof window === 'undefined') return IDLE_TIMEOUT_MINUTES
  const saved = Number(localStorage.getItem(SESSION_TIMEOUT_MIN_KEY))
  return Number.isFinite(saved) && saved > 0 ? saved : IDLE_TIMEOUT_MINUTES
}

export function setIdleTimeoutMinutes(minutes: number): void {
  if (typeof window === 'undefined') return
  const safeMinutes =
    Number.isFinite(minutes) && minutes > 0 ? minutes : IDLE_TIMEOUT_MINUTES
  localStorage.setItem(SESSION_TIMEOUT_MIN_KEY, String(safeMinutes))
  localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()))
}

export function clearLoginSession(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(MAIN_SESSION_KEY)
  localStorage.removeItem(CENTER_SESSION_KEY)
  localStorage.removeItem(LAST_ACTIVE_KEY)
}

export function touchLoginActivity(): void {
  if (typeof window === 'undefined') return
  const hasSession =
    Boolean(localStorage.getItem(MAIN_SESSION_KEY)) ||
    Boolean(localStorage.getItem(CENTER_SESSION_KEY))
  if (hasSession) {
    localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()))
  }
}

export function isSessionExpired(): boolean {
  if (typeof window === 'undefined') return false
  const hasSession =
    Boolean(localStorage.getItem(MAIN_SESSION_KEY)) ||
    Boolean(localStorage.getItem(CENTER_SESSION_KEY))
  if (!hasSession) return false

  const lastActiveRaw = localStorage.getItem(LAST_ACTIVE_KEY)
  if (!lastActiveRaw) {
    localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()))
    return false
  }

  const lastActive = Number(lastActiveRaw)
  if (!Number.isFinite(lastActive)) return false

  const timeoutMs = getIdleTimeoutMinutes() * 60 * 1000
  return Date.now() - lastActive >= timeoutMs
}

export default function LoginPage() {
  const router = useRouter()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [loadingPopupText, setLoadingPopupText] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const activeTimeoutMinutes = getIdleTimeoutMinutes()

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    if (isSessionExpired()) {
      clearLoginSession()
      setErrorMsg(
        `ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานเกิน ${activeTimeoutMinutes} นาที`
      )
    }

    return unsubscribe
  }, [activeTimeoutMinutes])

  useEffect(() => {
    const checkIdle = () => {
      if (isSessionExpired()) {
        clearLoginSession()
        setSubmitting(false)
        setLoadingPopupText('')
        setErrorMsg(
          `ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานเกิน ${getIdleTimeoutMinutes()} นาที`
        )
      }
    }

    const onActivity = () => {
      if (isSessionExpired()) {
        checkIdle()
      } else {
        touchLoginActivity()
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
    setErrorMsg('')
    setUsername(demoUsername)
    setPassword(demoPassword)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return

    const cleanUser = username.trim()
    const cleanPass = password.trim()
    if (!cleanUser || !cleanPass) {
      setErrorMsg('กรุณากรอกชื่อผู้ใช้งานและรหัสผ่านให้ครบถ้วน')
      return
    }

    setSubmitting(true)
    setLoadingPopupText('กำลังตรวจสอบข้อมูลผู้ใช้งาน...')
    setErrorMsg('')

    try {
      const { data, error } = await supabase
        .from('app_users')
        .select('user_id, username, password, display_name, role, is_active')
        .ilike('username', cleanUser)
        .limit(1)
        .maybeSingle()

      if (error) {
        setErrorMsg(
          `ไม่สามารถเชื่อมต่อฐานข้อมูลเพื่อตรวจสอบสิทธิ์ได้ (${error.message})`
        )
        setSubmitting(false)
        setLoadingPopupText('')
        return
      }

      if (!data) {
        setErrorMsg('ไม่พบชื่อผู้ใช้งานนี้ในระบบ')
        setSubmitting(false)
        setLoadingPopupText('')
        return
      }

      if (data.is_active === false) {
        setErrorMsg('บัญชีผู้ใช้งานนี้ถูกปิดใช้งานชั่วคราว')
        setSubmitting(false)
        setLoadingPopupText('')
        return
      }

      const validSecret = String(data.password ?? '')
      if (!validSecret || validSecret !== cleanPass) {
        setErrorMsg('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง')
        setSubmitting(false)
        setLoadingPopupText('')
        return
      }

      setLoadingPopupText('เข้าสู่ระบบสำเร็จ กำลังเปิดหน้าศูนย์ทำงาน...')

      const resolvedName = data.display_name || data.username
      const sessionPayload = {
        user_id: data.user_id,
        username: data.username,
        full_name: resolvedName,
        display_name: resolvedName,
        role: data.role || 'user',
      } as SessionUser

      localStorage.setItem(MAIN_SESSION_KEY, JSON.stringify(sessionPayload))
      localStorage.setItem(CENTER_SESSION_KEY, JSON.stringify(sessionPayload))
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()))

      router.replace('/center')
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ')
      setSubmitting(false)
      setLoadingPopupText('')
    }
  }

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
      ? '0 20px 44px -14px rgba(2, 6, 23, 0.78), 0 1px 0 0 rgba(255, 255, 255, 0.04) inset'
      : '0 18px 40px -14px rgba(15, 23, 42, 0.12), 0 4px 12px -4px rgba(15, 23, 42, 0.05)',
  }

  const softInputStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: darkMode
      ? 'none'
      : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
  }

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(203, 213, 225, 0.8)',
  }

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(14, 165, 233, 0.12) 0px, transparent 52%), radial-gradient(at 88% 12%, rgba(16, 185, 129, 0.10) 0px, transparent 50%)'
          : 'radial-gradient(at 15% 0%, rgba(186, 230, 253, 0.48) 0px, transparent 52%), radial-gradient(at 88% 12%, rgba(209, 250, 229, 0.45) 0px, transparent 50%)',
        color: primaryTextColor,
      }}
      className="min-h-screen flex items-center justify-center px-4 py-8 transition-colors"
    >
      {/* Popup หน้าโหลดระหว่างเข้าสู่ระบบ */}
      {submitting && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="กำลังเข้าสู่ระบบ"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
        >
          <div
            style={softCardStyle}
            className="w-full max-w-xs rounded-3xl border p-6 text-center transition-all"
          >
            <div
              style={{
                backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.16)' : '#d1fae5',
                color: darkMode ? '#34d399' : '#059669',
              }}
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
            >
              <Loader2 size={28} className="animate-spin" />
            </div>
            <h2 style={{ color: primaryTextColor }} className="text-base font-black">
              กำลังเข้าสู่ระบบ
            </h2>
            <p
              style={{ color: mutedTextColor }}
              className="mt-1.5 text-xs font-medium"
            >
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
          ...softCardStyle,
          color: darkMode ? '#fbbf24' : secondaryTextColor,
        }}
        className="fixed top-4 right-4 z-20 px-3.5 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
      </button>

      <div className="w-full max-w-md">
        <div
          style={softCardStyle}
          className="rounded-3xl border p-6 sm:p-8 transition-all"
        >
          {/* ส่วนหัวแบรนด์ */}
          <div className="flex flex-col items-center text-center">
            <div
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #0d9488 100%)',
                boxShadow: '0 10px 24px -6px rgba(16, 185, 129, 0.45)',
              }}
              className="w-16 h-16 rounded-2xl text-white flex items-center justify-center mb-4"
            >
              <Box size={30} strokeWidth={2.2} />
            </div>

            <div
              style={{
                backgroundColor: darkMode ? '#064e3b' : '#d1fae5',
                color: darkMode ? '#6ee7b7' : '#047857',
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide mb-2"
            >
              FIFO INVENTORY
            </div>

            <h1
              style={{ color: primaryTextColor }}
              className="text-2xl font-black tracking-tight"
            >
              STOCK BOX{' '}
              <span style={{ color: darkMode ? '#34d399' : '#059669' }}>
                OS
              </span>
            </h1>
            <p
              style={{ color: mutedTextColor }}
              className="text-xs sm:text-sm mt-1"
            >
              ระบบจัดการสต็อกกล่องเปล่าแบบ Lot / FIFO
            </p>

            <div
              style={softPillStyle}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold"
            >
              <Clock size={12} />
              <span>
                ออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน {activeTimeoutMinutes} นาที
              </span>
            </div>
          </div>

          {/* ข้อความแจ้งเตือน */}
          {errorMsg && (
            <div
              role="alert"
              style={{
                backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                color: darkMode ? '#fda4af' : '#be123c',
                borderColor: darkMode
                  ? 'rgba(244, 63, 94, 0.3)'
                  : 'rgba(254, 205, 211, 0.95)',
              }}
              className="mt-5 rounded-2xl border px-4 py-3 text-xs font-bold"
            >
              {errorMsg}
            </div>
          )}

          {/* แบบฟอร์มเข้าสู่ระบบ */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                style={{ color: secondaryTextColor }}
                className="block text-xs font-extrabold mb-1.5"
              >
                ชื่อผู้ใช้งาน (Username)
              </label>
              <div className="relative">
                <span
                  style={{ color: mutedTextColor }}
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center"
                >
                  <User size={17} />
                </span>
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ใช้งาน"
                  style={softInputStyle}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-semibold outline-none focus:border-emerald-400 transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                style={{ color: secondaryTextColor }}
                className="block text-xs font-extrabold mb-1.5"
              >
                รหัสผ่าน (Password / PIN)
              </label>
              <div className="relative">
                <span
                  style={{ color: mutedTextColor }}
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center"
                >
                  <Lock size={17} />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านหรือ PIN"
                  style={softInputStyle}
                  className="w-full pl-10 pr-11 py-2.5 rounded-2xl border text-xs sm:text-sm font-semibold outline-none focus:border-emerald-400 transition"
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
              disabled={submitting}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                boxShadow: '0 8px 20px -6px rgba(5, 150, 105, 0.5)',
              }}
              className="w-full mt-2 py-3 px-4 rounded-2xl active:scale-[0.99] disabled:opacity-70 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>กำลังเข้าสู่ระบบ...</span>
                </>
              ) : (
                <>
                  <span>เข้าสู่ระบบ</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          {/* บัญชีทดสอบด่วน */}
          <div
            style={{
              borderColor: darkMode
                ? 'rgba(148, 163, 184, 0.16)'
                : 'rgba(203, 213, 225, 0.75)',
            }}
            className="mt-6 pt-5 border-t"
          >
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
                    ? 'rgba(168, 85, 247, 0.14)'
                    : '#faf5ff',
                  color: darkMode ? '#d8b4fe' : '#7e22ce',
                  borderColor: darkMode
                    ? 'rgba(192, 132, 252, 0.28)'
                    : 'rgba(233, 213, 255, 0.95)',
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
                  color: darkMode ? '#7dd3fc' : '#0369a1',
                  borderColor: darkMode
                    ? 'rgba(56, 189, 248, 0.28)'
                    : 'rgba(186, 230, 253, 0.95)',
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
    </div>
  )
}
