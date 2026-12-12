'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Package,
  AlertTriangle,
  ArrowRight,
  Layers,
  Moon,
  Sun,
  RotateCw,
  LogOut,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()
const FORM_CENTER_SESSION_KEY = 'form_center_session_user'

export default function MainCenterHubPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [damageCount, setDamageCount] = useState(0)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadSummary = async () => {
    setRefreshing(true)
    const [{ count: dmgCount }] = await Promise.all([
      supabase.from('class_damage').select('*', { count: 'exact', head: true }),
      supabase.from('stock_box').select('stock_box_id', { count: 'exact', head: true }),
    ])
    setDamageCount(dmgCount || 0)
    setRefreshing(false)
  }

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const rawCenter = localStorage.getItem(FORM_CENTER_SESSION_KEY)
    const rawMain = localStorage.getItem('fifo_session_user')
    const rawSession = rawCenter || rawMain

    if (!rawSession) {
      router.replace('/form/center/login')
      return unsubscribe
    }

    try {
      setUser(JSON.parse(rawSession))
    } catch {
      localStorage.removeItem(FORM_CENTER_SESSION_KEY)
      router.replace('/form/center/login')
      return unsubscribe
    }

    loadSummary()
    return unsubscribe
  }, [router])

  const handleLogout = () => {
    localStorage.removeItem(FORM_CENTER_SESSION_KEY)
    router.replace('/form/center/login')
  }

  const surfaceCls = darkMode
    ? 'bg-slate-800/95 border-slate-700/80 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-800 shadow-[0_8px_30px_rgb(15,23,42,0.04)]'

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* แถบเครื่องมือ Center หลัก */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSavedDarkMode(!darkMode)}
              className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
              {darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
            </button>

            <button
              type="button"
              onClick={loadSummary}
              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCw size={14} className={refreshing ? 'animate-spin' : ''} /> รีเฟรช
            </button>
          </div>

          {user && (
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-xl border font-semibold ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {user.username} • {user.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold inline-flex items-center gap-1 transition cursor-pointer"
              >
                <LogOut size={13} /> ออกจากระบบ
              </button>
            </div>
          )}
        </div>

        {/* ส่วนหัว Center หลัก */}
        <div className={`rounded-3xl border p-6 ${surfaceCls}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 mb-2">
                <Layers size={13} /> CENTER HUB
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                ศูนย์กลางเลือกหมวดรายการ (Center)
              </h1>
              <p
                className={`text-xs sm:text-sm mt-1 ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                เลือกปุ่มหมวดหมู่ที่ต้องการใช้งาน: <strong>Stock Box</strong> หรือ{' '}
                <strong>Class Damage</strong>
              </p>
            </div>
          </div>

          {/* ปุ่มเลือกหลัก: Stock Box กับ Class Damage */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
            {/* ปุ่ม Stock Box -> /center/form/center */}
            <div
              onClick={() => router.push('/center/form/center')}
              className={`rounded-2xl border p-6 flex flex-col justify-between transition cursor-pointer group ${
                darkMode
                  ? 'bg-slate-900/70 border-slate-700 hover:border-emerald-500'
                  : 'bg-slate-50/70 border-slate-200 hover:border-emerald-500 hover:shadow-md'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                    <Package size={24} />
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-700">
                    STOCK BOX
                  </span>
                </div>

                <h2 className="text-lg font-extrabold">Stock Box</h2>
                <p
                  className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                    darkMode ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  เข้าสู่หน้า Form Center สำหรับจัดการรายการกล่อง: รับเข้าคลัง (Receive),
                  เบิกใช้กล่อง (Issue) และย้ายตำแหน่ง (Move)
                </p>
              </div>

              <button
                type="button"
                className="mt-6 w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                ไปที่ Stock Box (/center/form/center)
                <ArrowRight
                  size={16}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </button>
            </div>

            {/* ปุ่ม Class Damage -> /center/class-damage */}
            <div
              onClick={() => router.push('/center/class-damage')}
              className={`rounded-2xl border p-6 flex flex-col justify-between transition cursor-pointer group ${
                darkMode
                  ? 'bg-slate-900/70 border-slate-700 hover:border-rose-500'
                  : 'bg-slate-50/70 border-slate-200 hover:border-rose-500 hover:shadow-md'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
                    <AlertTriangle size={24} />
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-700">
                    CLASS DAMAGE ({damageCount})
                  </span>
                </div>

                <h2 className="text-lg font-extrabold">Class Damage</h2>
                <p
                  className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                    darkMode ? 'text-slate-400' : 'text-slate-600'
                  }`}
                >
                  บันทึกข้อมูลกล่องเสียหาย ระบุ Order_Number, Service_Tag, Part Name,
                  Type Carton, QTY และ Remark
                </p>
              </div>

              <button
                type="button"
                className="mt-6 w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                ไปที่ Class Damage (/center/class-damage)
                <ArrowRight
                  size={16}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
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
