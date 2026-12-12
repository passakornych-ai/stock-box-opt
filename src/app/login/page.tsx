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
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
const MAIN_SESSION_KEY = 'fifo_session_user'
const CENTER_SESSION_KEY = 'form_center_session_user'

export default function LoginPage() {
  const router = useRouter()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)
    return unsubscribe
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
    setErrorMsg('')

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .ilike('username', cleanUser)
        .limit(1)
        .maybeSingle()

      if (error) {
        setErrorMsg(`ไม่สามารถเชื่อมต่อฐานข้อมูลเพื่อตรวจสอบสิทธิ์ได้ (${error.message})`)
        setSubmitting(false)
        return
      }

      if (!data) {
        setErrorMsg('ไม่พบชื่อผู้ใช้งานนี้ในระบบ')
        setSubmitting(false)
        return
      }

      const activeFlag =
        typeof data.is_active === 'boolean'
          ? data.is_active
          : typeof data.active === 'boolean'
          ? data.active
          : true

      if (!activeFlag) {
        setErrorMsg('บัญชีผู้ใช้งานนี้ถูกปิดใช้งานชั่วคราว')
        setSubmitting(false)
        return
      }

      const validSecret = String(data.pin_code ?? data.password ?? data.pin ?? '')
      if (!validSecret || validSecret !== cleanPass) {
        setErrorMsg('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง')
        setSubmitting(false)
        return
      }

      const resolvedName = data.full_name || data.display_name || data.username
      const sessionPayload = {
        user_id: data.user_id ?? data.id ?? '',
        username: data.username,
        full_name: resolvedName,
        display_name: resolvedName,
        role: data.role || 'user',
      } as SessionUser

      localStorage.setItem(MAIN_SESSION_KEY, JSON.stringify(sessionPayload))
      localStorage.setItem(CENTER_SESSION_KEY, JSON.stringify(sessionPayload))

      router.replace('/center')
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดระหว่างเข้าสู่ระบบ')
      setSubmitting(false)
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
                  <span>กำลังตรวจสอบสิทธิ์...</span>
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
                onClick={() => fillDemoAccount('Rod', '1234')}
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
