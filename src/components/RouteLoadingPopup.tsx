'use client'

import React, { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { getSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

interface RouteLoadingPopupProps {
  visible: boolean
  label?: string
  sublabel?: string
}

export function RouteLoadingPopup({
  visible,
  label = 'กำลังเปิดหน้า...',
  sublabel = 'กรุณารอสักครู่',
}: RouteLoadingPopupProps) {
  const pathname = usePathname()
  const [darkMode, setDarkMode] = useState(false)

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)
    return unsubscribe
  }, [])

  // ซ่อน popup อัตโนมัติเมื่อ route เปลี่ยนสำเร็จหรือกลับมาหน้าเดิม
  useEffect(() => {
    void pathname
  }, [pathname])

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-live="assertive"
      aria-label={label}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4"
    >
      <div
        className={`w-full max-w-xs rounded-3xl border px-6 py-7 text-center transition-all ${
          darkMode
            ? 'bg-slate-900 border-slate-700/90 text-slate-100 shadow-2xl'
            : 'bg-white border-slate-200/90 text-slate-800 shadow-2xl'
        }`}
      >
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <Loader2 size={28} className="animate-spin" />
        </div>

        <div className="text-sm sm:text-base font-black tracking-tight">
          {label}
        </div>
        <p
          className={`mt-1 text-xs ${
            darkMode ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {sublabel}
        </p>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-sky-600" />
        </div>
      </div>
    </div>
  )
}

export function useRouteNavigationPopup() {
  const pathname = usePathname()
  const [isNavigating, setIsNavigating] = useState(false)
  const [popupLabel, setPopupLabel] = useState('กำลังเปิดหน้า...')
  const [popupSublabel, setPopupSublabel] = useState('กรุณารอสักครู่')

  useEffect(() => {
    setIsNavigating(false)
  }, [pathname])

  const startNavigation = (
    href: string,
    pushFn: (target: string) => void,
    options?: { label?: string; sublabel?: string }
  ) => {
    if (!href) return
    if (href === pathname) {
      pushFn(href)
      return
    }
    setPopupLabel(options?.label || 'กำลังเปิดหน้า...')
    setPopupSublabel(options?.sublabel || 'กำลังโหลดข้อมูลแบบฟอร์มและระบบ')
    setIsNavigating(true)
    pushFn(href)
  }

  return {
    isNavigating,
    popupLabel,
    popupSublabel,
    startNavigation,
    setIsNavigating,
  }
}
