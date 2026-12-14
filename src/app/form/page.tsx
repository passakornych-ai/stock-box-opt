'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Package,
  Layers,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()

type MainMode = 'BOX' | 'CLASS'

export default function FormHubPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [activeMode, setActiveMode] = useState<MainMode>('BOX')

  const loadPendingCount = async () => {
    setLoading(true)
    const { count } = await supabase
      .from('pending_transactions')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'PENDING')
    setPendingCount(count || 0)
    setLoading(false)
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
    loadPendingCount()

    return unsubscribe
  }, [router])

  const boxForms = [
    {
      title: '1. รับกล่องเข้าคลัง (Receive)',
      desc: 'บันทึกรับกล่องเปล่าเข้าคลัง แยกกล่องรับเข้าคลัง / กล่องนอกรายการ พร้อมสร้างเลขที่เอกสารอัตโนมัติ',
      href: '/receive',
      icon: ArrowDownToLine,
      badge: 'RECEIVE',
      accent: 'sky',
    },
    {
      title: '2. เบิกใช้กล่อง (Issue)',
      desc: 'เบิกใช้กล่องตามระบบ FIFO พร้อม Order Number, Service Tag และผู้ปฏิบัติงาน',
      href: '/issue',
      icon: ArrowUpFromLine,
      badge: 'ISSUE',
      accent: 'amber',
    },
    {
      title: '3. ย้ายตำแหน่ง (Move)',
      desc: 'ย้ายตำแหน่งจัดเก็บกล่องระหว่าง Location ต้นทางไปยัง Location ปลายทาง',
      href: '/move',
      icon: ArrowLeftRight,
      badge: 'MOVE',
      accent: 'indigo',
    },
  ]

  const classForms = [
    {
      title: '1. บันทึกกล่องเสียหาย (Class Damage)',
      desc: 'บันทึกข้อมูลกล่องเสียหาย ระบุ Order_Number, Service_Tag, Part Name, Type Carton, QTY และ Remark',
      href: '/class-damage',
      icon: AlertTriangle,
      badge: 'CLASS DAMAGE',
      accent: 'rose',
    },
  ]

  const activeCards = activeMode === 'BOX' ? boxForms : classForms

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#f5f7fb] text-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadPendingCount}
          refreshing={loading}
        />

        <div
          className={`rounded-2xl border p-5 sm:p-6 mb-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="mb-5">
            <h1 className="text-lg sm:text-xl font-extrabold">แบบฟอร์มทำรายการ (Form Center)</h1>
            <p className={`text-xs sm:text-sm mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              เลือกหมวดหมู่รายการที่ต้องการบันทึกข้อมูลเข้าสู่ระบบ
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setActiveMode('BOX')}
              className={`p-5 rounded-2xl border text-left transition cursor-pointer flex items-center justify-between gap-4 ${
                activeMode === 'BOX'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:bg-slate-700/70'
                  : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    activeMode === 'BOX'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  <Package size={24} />
                </div>
                <div>
                  <div className="text-base sm:text-lg font-extrabold">1. ทำรายการกล่อง</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      activeMode === 'BOX'
                        ? 'text-emerald-100'
                        : darkMode
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    แบบฟอร์มรับเข้าคลัง • เบิกใช้กล่อง • ย้ายตำแหน่ง (3 แบบฟอร์ม)
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                  activeMode === 'BOX'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                3 ฟอร์ม
              </span>
            </button>

            
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
