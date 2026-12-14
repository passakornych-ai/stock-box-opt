'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ArrowRight,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()

export default function FormHubPage() {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {boxForms.map((item) => {
            const Icon = item.icon
            const iconColor =
              item.accent === 'sky'
                ? 'bg-sky-100 text-sky-700'
                : item.accent === 'amber'
                ? 'bg-amber-100 text-amber-700'
                : 'bg-indigo-100 text-indigo-700'
            const btnColor =
              item.accent === 'sky'
                ? 'bg-sky-600 hover:bg-sky-700'
                : item.accent === 'amber'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-indigo-600 hover:bg-indigo-700'

            return (
              <div
                key={item.href}
                onClick={() => router.push(item.href)}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition cursor-pointer group ${
                  darkMode
                    ? 'bg-slate-800/90 border-slate-700/80 hover:border-slate-500'
                    : 'bg-white border-slate-200/80 shadow-2xs hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconColor}`}
                    >
                      <Icon size={22} />
                    </div>
                    <span className="text-[11px] font-extrabold tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                      {item.badge}
                    </span>
                  </div>
                  <h2 className="text-base font-extrabold mb-2">{item.title}</h2>
                  <p
                    className={`text-xs leading-relaxed ${
                      darkMode ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {item.desc}
                  </p>
                </div>

                <button
                  type="button"
                  className={`mt-6 w-full py-2.5 px-4 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer ${btnColor}`}
                >
                  เปิดแบบฟอร์ม{' '}
                  <ArrowRight
                    size={16}
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}