'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lock, User, LogIn, Moon, Sun, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, UserRole } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()
export const FORM_CENTER_SESSION_KEY = 'form_center_session_user'

const normalizeRole = (rawRole: unknown): UserRole => {
  const upper = String(rawRole || 'USER').trim().toUpperCase()
  return (upper === 'ADMIN' ? 'ADMIN' : 'USER') as UserRole
}

export default function FormCenterLoginPage() {
  const router = useRouter()

  const [darkMode, setDarkMode] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'error',
  })

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const existing = localStorage.getItem(FORM_CENTER_SESSION_KEY)
    if (existing) {
      router.replace('/form/center')
    }

    return unsubscribe
  }, [router])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanUser = username.trim()
    const cleanPass = password.trim()

    if (!cleanUser || !cleanPass) {
      setToast({ msg: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน', type: 'error' })
      return
    }

    setLoading(true)

    const { data, error } = await supabase
      .from('app_users')
      .select('*')
      .ilike('username', cleanUser)
      .limit(1)
      .maybeSingle()

    setLoading(false)

    if (error) {
      setToast({ msg: `เชื่อมต่อระบบยืนยันตัวตนไม่สำเร็จ: ${error.message}`, type: 'error' })
      return
    }

    if (!data) {
      setToast({ msg: 'ไม่พบชื่อผู้ใช้นี้ในระบบ', type: 'error' })
      return
    }

    const storedPass = String(data?.password ?? data?.pin ?? data?.passcode ?? '').trim()
    if (storedPass && storedPass !== cleanPass) {
      setToast({ msg: 'รหัสผ่านไม่ถูกต้อง', type: 'error' })
      return
    }

    const resolvedUsername = String(data.username || cleanUser)
    const sessionPayload: SessionUser = {
      username: resolvedUsername,
      display_name: String(data.display_name || data.name || resolvedUsername),
      role: normalizeRole(data.role),
    }

    localStorage.setItem(FORM_CENTER_SESSION_KEY, JSON.stringify(sessionPayload))
    router.replace('/form/center')
  }

  const fieldCls = `w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/80 border-slate-700 text-slate-100 focus:border-emerald-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-emerald-500'
  }`

  return (
    <div
      className={`min-h-screen flex items-center justify-center px-4 py-8 transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl border p-6 sm:p-8 ${
          darkMode
            ? 'bg-slate-800/95 border-slate-700/80 shadow-2xl'
            : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.06)]'
        }`}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
            <ShieldCheck size={14} /> FORM CENTER APP LOGIN
          </div>

          <button
            type="button"
            onClick={() => setSavedDarkMode(!darkMode)}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-slate-200'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
            aria-label="สลับธีม"
          >
            {darkMode ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        <h1 className="text-xl font-extrabold">เข้าสู่ระบบหน้าทำรายการ (App)</h1>
        <p className={`text-xs mt-1 mb-6 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          แยกสิทธิ์เข้าใช้งานเฉพาะหน้า Form Center สำหรับอุปกรณ์ที่ติดตั้งแอป
        </p>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold mb-1.5">ชื่อผู้ใช้ (Username)</label>
            <div className="relative">
              <User
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้"
                autoComplete="username"
                className={fieldCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">รหัสผ่าน / PIN</label>
            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่านหรือ PIN"
                autoComplete="current-password"
                className={fieldCls}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
          >
            <LogIn size={16} />
            {loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ Form Center'}
          </button>
        </form>
      </div>

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}
