'use client'
import { useEffect, useState } from 'react'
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
  const safeMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : IDLE_TIMEOUT_MINUTES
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
      setErrorMsg(`ออกจากระบบอัตโนมัติเนื่องจากไม่มีการใช้งานเกิน ${activeTimeoutMinutes} นาที`)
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
    events.forEach((evt) => window.addEventListener(evt, onActivity, { passive: true }))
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
        setErrorMsg(`ไม่สามารถเชื่อมต่อฐานข้อมูลเพื่อตรวจสอบสิทธิ์ได้ (${error.message})`)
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

  return (
    <div
      className={`min-h-screen flex items-center justify-center px-4 py-8 transition-colors ${
        darkMode
          ? 'bg-slate-950 text-slate-100'
          : 'bg-linear-to-br from-slate-100 via-[#f4f7fb] to-emerald-50/60 text-slate-800'
      }`}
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
            className={`w-full max-w-xs rounded-3xl border p-6 text-center transition-colors ${
              darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-100 shadow-2xl'
                : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
            }`}
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <Loader2 size={28} className="animate-spin" />
            </div>
            <h2 className="text-base font-black">กำลังเข้าสู่ระบบ</h2>
            <p
              className={`mt-1.5 text-xs font-medium ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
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
        className={`fixed top-4 right-4 z-20 px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
          darkMode
            ? 'bg-slate-900/90 border-slate-700 text-amber-300 hover:bg-slate-800'
            : 'bg-white/95 border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs'
        }`}
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        <span>{darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
      </button>

      <div className="w-full max-w-md">
        <div
          className={`rounded-3xl border p-6 sm:p-8 transition-colors ${
            darkMode
              ? 'bg-slate-900/95 border-slate-800 shadow-[0_24px_60px_rgba(0,0,0,0.55)]'
              : 'bg-white border-slate-200/80 shadow-[0_20px_50px_rgba(15,23,42,0.08)]'
          }`}
        >
          {/* ส่วนหัวแบรนด์ */}
          <div className="flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-linear-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20 mb-4">
              <Box size={30} strokeWidth={2.2} />
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide bg-emerald-100 text-emerald-700 mb-2">
              FIFO INVENTORY
            </div>

            <h1 className="text-2xl font-black tracking-tight">
              STOCK BOX <span className="text-emerald-600">OS</span>
            </h1>
            <p
              className={`text-xs sm:text-sm mt-1 ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              ระบบจัดการสต็อกกล่องเปล่าแบบ Lot / FIFO
            </p>

            <div
              className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                darkMode
                  ? 'bg-slate-800 text-slate-300'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Clock size={12} />
              <span>ออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน {activeTimeoutMinutes} นาที</span>
            </div>
          </div>

          {/* ข้อความแจ้งเตือน */}
          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
            >
              {errorMsg}
            </div>
          )}

          {/* แบบฟอร์มเข้าสู่ระบบ */}
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className={`block text-xs font-extrabold mb-1.5 ${
                  darkMode ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                ชื่อผู้ใช้งาน (Username)
              </label>
              <div className="relative">
                <span
                  className={`pointer-events-none absolute inset-y-0 left-3.5 flex items-center ${
                    darkMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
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
                  className={`w-full pl-10 pr-4 py-2.5 rounded-2xl border text-sm font-semibold outline-none transition ${
                    darkMode
                      ? 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                      : 'bg-slate-50/60 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className={`block text-xs font-extrabold mb-1.5 ${
                  darkMode ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                รหัสผ่าน (Password / PIN)
              </label>
              <div className="relative">
                <span
                  className={`pointer-events-none absolute inset-y-0 left-3.5 flex items-center ${
                    darkMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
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
                  className={`w-full pl-10 pr-11 py-2.5 rounded-2xl border text-sm font-semibold outline-none transition ${
                    darkMode
                      ? 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                      : 'bg-slate-50/60 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className={`absolute inset-y-0 right-3 flex items-center px-1 transition cursor-pointer ${
                    darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-70 text-white text-sm font-extrabold shadow-lg shadow-emerald-600/20 inline-flex items-center justify-center gap-2 transition cursor-pointer"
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
            className={`mt-6 pt-5 border-t ${
              darkMode ? 'border-slate-800' : 'border-slate-200/80'
            }`}
          >
            <p
              className={`text-[11px] font-bold text-center mb-3 ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              คลิกเพื่อกรอกบัญชีทดสอบอัตโนมัติ
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemoAccount('Man', '1234')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  darkMode
                    ? 'bg-purple-950/40 border-purple-800/70 text-purple-300 hover:bg-purple-900/50'
                    : 'bg-purple-50/70 border-purple-200 text-purple-700 hover:bg-purple-100/80'
                }`}
              >
                <ShieldCheck size={15} />
                <span>Admin (Man)</span>
              </button>

              <button
                type="button"
                onClick={() => fillDemoAccount('Rod', '1111')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  darkMode
                    ? 'bg-sky-950/40 border-sky-800/70 text-sky-300 hover:bg-sky-900/50'
                    : 'bg-sky-50/70 border-sky-200 text-sky-700 hover:bg-sky-100/80'
                }`}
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
