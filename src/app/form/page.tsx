'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Box,
  Layers,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ChevronRight,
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

export default function FormsHomePage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [activeCategory, setActiveCategory] = useState<'BOX' | 'CLASS'>('BOX')
  const [refreshing, setRefreshing] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const checkSession = async () => {
    setRefreshing(true)
    await supabase.from('pending_transactions').select('id', { count: 'exact', head: true })
    setRefreshing(false)
  }

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    setUser(JSON.parse(raw))
    checkSession()

    return unsubscribe
  }, [router])

  const handleLogout = () => {
    localStorage.removeItem('fifo_session_user')
    router.push('/login')
  }

  const handleSelectClass = () => {
    setToast({ msg: 'หมวด CLASS กำลังเปิดใช้งานในหน้าทำรายการหลักครับ', type: 'success' })
    router.push('/class')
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
        {/* แถบเครื่องมือย่อยด้านบนสุด (ไม่มีกรอบ Header ใหญ่ในกรอบสีแดง) */}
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
              onClick={() => router.push('/stock')}
              className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Box size={14} /> สต๊อกคงเหลือ
            </button>

            <button
              type="button"
              onClick={checkSession}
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
                className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold inline-flex items-center gap-1 transition cursor-pointer"
              >
                <LogOut size={13} /> ออก
              </button>
            </div>
          )}
        </div>

        {/* การ์ดเลือกหมวดหมู่ Form Center */}
        <div className={`rounded-3xl border p-5 sm:p-6 ${surfaceCls}`}>
          <h1 className="text-lg sm:text-xl font-extrabold">แบบฟอร์มทำรายการ (Form Center)</h1>
          <p className={`text-xs sm:text-sm mt-1 mb-5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            เลือกหมวดหมู่รายการที่ต้องการบันทึกข้อมูลเข้าสู่ระบบ
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setActiveCategory('BOX')}
              className={`text-left rounded-2xl p-4 sm:p-5 border transition flex items-start justify-between gap-3 cursor-pointer ${
                activeCategory === 'BOX'
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-md'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:border-slate-500'
                  : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2.5 rounded-xl ${
                    activeCategory === 'BOX'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  <Box size={20} />
                </div>
                <div>
                  <div className="font-extrabold text-sm sm:text-base">1. ทำรายการกล่อง</div>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      activeCategory === 'BOX'
                        ? 'text-emerald-50/90'
                        : darkMode
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    แบบฟอร์มรับเข้าคลัง • เบิกใช้กล่อง • ย้ายตำแหน่ง (3 แบบฟอร์ม)
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  activeCategory === 'BOX'
                    ? 'bg-white text-emerald-700'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                3 ฟอร์ม
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveCategory('CLASS')
                handleSelectClass()
              }}
              className={`text-left rounded-2xl p-4 sm:p-5 border transition flex items-start justify-between gap-3 cursor-pointer ${
                activeCategory === 'CLASS'
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-md'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:border-slate-500'
                  : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2.5 rounded-xl ${
                    activeCategory === 'CLASS'
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  <Layers size={20} />
                </div>
                <div>
                  <div className="font-extrabold text-sm sm:text-base">2. ทำรายการ CLASS</div>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      activeCategory === 'CLASS'
                        ? 'text-emerald-50/90'
                        : darkMode
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    สำหรับบันทึกและจัดการข้อมูลหมวด CLASS
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  activeCategory === 'CLASS'
                    ? 'bg-white text-emerald-700'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                CLASS
              </span>
            </button>
          </div>
        </div>

        {/* การ์ด 3 แบบฟอร์ม */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={`rounded-3xl border p-5 flex flex-col justify-between ${surfaceCls}`}>
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="p-2.5 rounded-2xl bg-sky-100 text-sky-700">
                  <ArrowDownToLine size={20} />
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-extrabold">
                  RECEIVE
                </span>
              </div>
              <h2 className="font-extrabold text-base">1. รับกล่องเข้าคลัง (Receive)</h2>
              <p className={`text-xs mt-1.5 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                บันทึกรับกล่องเปล่าเข้าคลัง แยกกล่องรับเข้าคลัง / กล่องนอกรายการ พร้อมสร้างเลขที่เอกสารอัตโนมัติ
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/receive')}
              className="mt-5 w-full py-2.5 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              เปิดแบบฟอร์ม <ChevronRight size={16} />
            </button>
          </div>

          <div className={`rounded-3xl border p-5 flex flex-col justify-between ${surfaceCls}`}>
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-700">
                  <ArrowUpFromLine size={20} />
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-extrabold">
                  ISSUE
                </span>
              </div>
              <h2 className="font-extrabold text-base">2. เบิกใช้กล่อง (Issue)</h2>
              <p className={`text-xs mt-1.5 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                เบิกใช้กล่องตามระบบ FIFO พร้อม Order Number, Service Tag และผู้ปฏิบัติงาน
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/issue')}
              className="mt-5 w-full py-2.5 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              เปิดแบบฟอร์ม <ChevronRight size={16} />
            </button>
          </div>

          <div className={`rounded-3xl border p-5 flex flex-col justify-between ${surfaceCls}`}>
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="p-2.5 rounded-2xl bg-violet-100 text-violet-700">
                  <ArrowLeftRight size={20} />
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-extrabold">
                  MOVE
                </span>
              </div>
              <h2 className="font-extrabold text-base">3. ย้ายตำแหน่ง (Move)</h2>
              <p className={`text-xs mt-1.5 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                ย้ายตำแหน่งจัดเก็บกล่องระหว่าง Location ต้นทางไปยัง Location ปลายทาง
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/move')}
              className="mt-5 w-full py-2.5 px-4 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              เปิดแบบฟอร์ม <ChevronRight size={16} />
            </button>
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
