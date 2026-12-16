'use client'

import React, { useCallback, useEffect, useState } from 'react'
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

type FormAccent = 'sky' | 'amber' | 'indigo'

interface BoxFormCardItem {
  title: string
  desc: string
  href: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  badge: string
  accent: FormAccent
}

export default function FormHubPage() {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const loadPendingCount = useCallback(async () => {
    setLoading(true)
    try {
      const { count } = await supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING')
      setPendingCount(count || 0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    try {
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      router.push('/login')
      return unsubscribe
    }

    void loadPendingCount()
    return unsubscribe
  }, [router, loadPendingCount])

  const boxForms: BoxFormCardItem[] = [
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

  const primaryTextColor = darkMode ? '#f1f5f9' : '#0f172a'
  const mutedTextColor = darkMode ? '#94a3b8' : '#64748b'

  const softCardStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#1e293b' : '#ffffff',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(148, 163, 184, 0.24)',
    boxShadow: darkMode
      ? '0 10px 28px -12px rgba(2, 6, 23, 0.65), 0 1px 0 0 rgba(255, 255, 255, 0.04) inset'
      : '0 10px 28px -14px rgba(15, 23, 42, 0.10), 0 2px 6px -2px rgba(15, 23, 42, 0.04)',
  }

  const softSubCardStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? 'none'
      : '0 2px 10px -6px rgba(15, 23, 42, 0.08)',
  }

  return (
    <div
      style={{
        backgroundColor: darkMode ? '#0b1120' : '#f3f6fb',
        backgroundImage: darkMode
          ? 'radial-gradient(at 15% 0%, rgba(14, 165, 233, 0.11) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(16, 185, 129, 0.08) 0px, transparent 48%)'
          : 'radial-gradient(at 15% 0%, rgba(186, 230, 253, 0.45) 0px, transparent 50%), radial-gradient(at 88% 8%, rgba(209, 250, 229, 0.38) 0px, transparent 48%)',
        color: primaryTextColor,
      }}
      className="min-h-screen transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadPendingCount}
          refreshing={loading}
        />

        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 transition-all"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {boxForms.map((item) => {
              const Icon = item.icon

              const iconBoxCls =
                item.accent === 'sky'
                  ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                  : item.accent === 'amber'
                  ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
                  : 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400'

              const badgeStyle: React.CSSProperties =
                item.accent === 'sky'
                  ? {
                      backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                      color: darkMode ? '#7dd3fc' : '#0369a1',
                    }
                  : item.accent === 'amber'
                  ? {
                      backgroundColor: darkMode ? '#451a03' : '#fef3c7',
                      color: darkMode ? '#fcd34d' : '#b45309',
                    }
                  : {
                      backgroundColor: darkMode ? '#1e1b4b' : '#e0e7ff',
                      color: darkMode ? '#a5b4fc' : '#4338ca',
                    }

              const btnStyle: React.CSSProperties =
                item.accent === 'sky'
                  ? {
                      background:
                        'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 16px -6px rgba(2, 132, 199, 0.45)',
                    }
                  : item.accent === 'amber'
                  ? {
                      background:
                        'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 16px -6px rgba(217, 119, 6, 0.45)',
                    }
                  : {
                      background:
                        'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 16px -6px rgba(79, 70, 229, 0.45)',
                    }

              const hoverBorderCls =
                item.accent === 'sky'
                  ? 'hover:border-sky-400/80'
                  : item.accent === 'amber'
                  ? 'hover:border-amber-400/80'
                  : 'hover:border-indigo-400/80'

              return (
                <div
                  key={item.href}
                  onClick={() => router.push(item.href)}
                  style={softSubCardStyle}
                  className={`rounded-3xl border p-6 flex flex-col justify-between hover:-translate-y-0.5 ${hoverBorderCls} transition-all cursor-pointer group`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center ${iconBoxCls}`}
                      >
                        <Icon size={22} />
                      </div>
                      <span
                        style={badgeStyle}
                        className="text-[11px] font-extrabold tracking-wider px-2.5 py-1 rounded-full"
                      >
                        {item.badge}
                      </span>
                    </div>
                    <h2
                      style={{ color: primaryTextColor }}
                      className="text-base font-extrabold mb-2"
                    >
                      {item.title}
                    </h2>
                    <p
                      style={{ color: mutedTextColor }}
                      className="text-xs leading-relaxed"
                    >
                      {item.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push(item.href)
                    }}
                    style={btnStyle}
                    className="mt-6 w-full py-2.5 px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
                  >
                    <span>เปิดแบบฟอร์ม</span>
                    <ArrowRight
                      size={16}
                      className="group-hover:translate-x-0.5 transition-transform"
                    />
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
