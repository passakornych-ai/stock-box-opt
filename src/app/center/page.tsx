'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Box,
  AlertTriangle,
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

interface LoadingPopupState {
  open: boolean
  title: string
  subtitle: string
  accent: 'emerald' | 'rose'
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

  const checkData = async () => {
    setRefreshing(true)
    await supabase.from('stock_box').select('stock_box_id', { count: 'exact', head: true })
    setRefreshing(false)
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
      localStorage.getItem(CENTER_SESSION_KEY) || localStorage.getItem(MAIN_SESSION_KEY)
    if (!raw) {
      router.replace('/form/center/login')
      return () => {
        window.removeEventListener('pageshow', handlePageShow)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        unsubscribe()
      }
    }

    try {
      setUser(JSON.parse(raw))
    } catch {
      localStorage.removeItem(CENTER_SESSION_KEY)
      router.replace('/form/center/login')
      return () => {
        window.removeEventListener('pageshow', handlePageShow)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        unsubscribe()
      }
    }

    checkData()
    return () => {
      window.removeEventListener('pageshow', handlePageShow)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      unsubscribe()
    }
  }, [router])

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
    accent: 'emerald' | 'rose',
    prefetchTable: 'stock_box' | 'class_damage'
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

  const surfaceCls = darkMode
    ? 'bg-slate-800/95 border-slate-700/80 text-slate-100'
    : 'bg-white border-slate-200/80 text-slate-800 shadow-[0_8px_30px_rgb(15,23,42,0.04)]'

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* แถบเครื่องมือด้านบน */}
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
              onClick={checkData}
              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCw size={14} className={refreshing ? 'animate-spin' : ''} /> รีเฟรช
            </button>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-2">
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

        {/* Center หลัก */}
        <div className={`rounded-3xl border p-5 sm:p-6 ${surfaceCls}`}>
          <h1 className="text-lg sm:text-xl font-extrabold">Center หลัก</h1>
          <p
            className={`text-xs sm:text-sm mt-1 mb-5 ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            เลือกหมวดหมู่ที่ต้องการเข้าใช้งานระหว่าง Stock Box และ Class Damage
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              disabled={loadingPopup.open}
              onClick={() =>
                handleNavigateWithPopup(
                  '/dashboard',
                  'กำลังโหลดข้อมูล Stock Box',
                  'กำลังเตรียมข้อมูลสต็อกสินค้า (Dashboard / FIFO)...',
                  'emerald',
                  'stock_box'
                )
              }
              className={`text-left rounded-2xl p-5 border transition cursor-pointer disabled:opacity-70 flex flex-col justify-between gap-4 ${
                darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-100 hover:border-emerald-500'
                  : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Box size={22} />
                  </div>
                  <div>
                    <div className="text-base font-extrabold">Stock Box</div>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        darkMode ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      เข้าสู่หน้าสต็อกสินค้า (Dashboard / FIFO) สำหรับดูยอดคงเหลือและจัดการคลังกล่อง
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 shrink-0">
                  STOCK BOX
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                ไปยัง Stock Box <ArrowRight size={15} />
              </div>
            </button>

            <button
              type="button"
              disabled={loadingPopup.open}
              onClick={() =>
                handleNavigateWithPopup(
                  '/class-damage',
                  'กำลังโหลดข้อมูล Class Damage',
                  'กำลังเตรียมแบบฟอร์มบันทึกข้อมูลกล่องเสียหาย...',
                  'rose',
                  'class_damage'
                )
              }
              className={`text-left rounded-2xl p-5 border transition cursor-pointer disabled:opacity-70 flex flex-col justify-between gap-4 ${
                darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-100 hover:border-rose-500'
                  : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-rose-400 hover:bg-rose-50/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <div className="text-base font-extrabold">Class Damage</div>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        darkMode ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      บันทึกข้อมูลกล่องเสียหาย (Order_Number, Service_Tag, Part Name, Type Carton, QTY)
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 shrink-0">
                  DAMAGE
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 dark:text-rose-400">
                ไปยัง Class Damage <ArrowRight size={15} />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Popup โหลดข้อมูลเมื่อกดปุ่ม Stock Box หรือ Class Damage */}
      {loadingPopup.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-live="polite"
            className={`w-full max-w-sm rounded-3xl border p-6 text-center transition-colors ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100 shadow-2xl'
                : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
            }`}
          >
            <div
              className={`w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center ${
                loadingPopup.accent === 'rose'
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-emerald-100 text-emerald-600'
              }`}
            >
              <Loader2 size={28} className="animate-spin" />
            </div>

            <h2 className="text-base font-extrabold">{loadingPopup.title}</h2>
            <p
              className={`text-xs mt-1.5 leading-relaxed ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {loadingPopup.subtitle}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
