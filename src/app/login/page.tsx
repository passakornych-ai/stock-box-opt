'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { Package, User, Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const router = useRouter()
  const supabase = createClient()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')

    const { data, error } = await supabase
      .from('app_users')
      .select('username, display_name, role, is_active')
      .ilike('username', username.trim())
      .eq('password', password.trim())
      .maybeSingle()

    if (error) {
      setErrorMsg(`เชื่อมต่อฐานข้อมูลผิดพลาด: ${error.message}`)
      setLoading(false)
      return
    }

    if (!data) {
      setErrorMsg('ไม่พบชื่อผู้ใช้นี้ หรือรหัสผ่านไม่ถูกต้อง')
      setLoading(false)
      return
    }

    if (!data.is_active) {
      setErrorMsg('บัญชีนี้ถูกปิดการใช้งาน กรุณาติดต่อ Admin')
      setLoading(false)
      return
    }

    localStorage.setItem('fifo_session_user', JSON.stringify(data))
    router.push('/dashboard')
  }

  const fillDemo = (u: string, p: string) => {
    setUsername(u)
    setPassword(p)
    setErrorMsg('')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-8">
        {/* โลโก้และชื่อระบบ */}
        <div className="flex flex-col items-center mb-7">
          <div className="w-16 h-16 rounded-2xl bg-sky-600 text-white flex items-center justify-center shadow-md mb-3">
            <Package size={32} />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            STOCK BOX <span className="text-sky-600">OS</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 font-medium">
            ระบบจัดการสต๊อกกล่องเปล่า FIFO
          </p>
        </div>

        {/* แจ้งเตือนข้อผิดพลาด */}
        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
          {/* ช่อง Username */}
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              ชื่อผู้ใช้งาน (Username)
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3.5 text-slate-500" size={19} />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="กรอกชื่อผู้ใช้ เช่น Man หรือ Rod"
                className="w-full pl-11 pr-4 py-3 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-semibold text-base placeholder:text-slate-400 placeholder:font-normal outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-500/15 transition"
              />
            </div>
          </div>

          {/* ช่อง Password พร้อมปุ่มเปิด-ปิดตา */}
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-1.5">
              รหัสผ่าน (Password)
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 text-slate-500" size={19} />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                className="w-full pl-11 pr-12 py-3 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-semibold text-base placeholder:text-slate-400 placeholder:font-normal outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-500/15 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 active:scale-[0.99] text-white font-bold text-base shadow-md transition disabled:opacity-50"
          >
            {loading ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบ'}
          </button>
        </form>

        {/* ปุ่มเลือกบัญชีทดสอบด่วน */}
        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-500 text-center mb-2.5">
            คลิกเพื่อกรอกบัญชีทดสอบอัตโนมัติ
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fillDemo('Man', '1234')}
              className="py-2 px-3 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <ShieldCheck size={15} /> Admin (Man)
            </button>
            <button
              type="button"
              onClick={() => fillDemo('Rod', '1111')}
              className="py-2 px-3 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <User size={15} /> Staff (Rod)
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}