'use client'

import React, { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Loader2, X } from 'lucide-react'
import { getSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

interface RouteLoadingPopupProps {
  visible: boolean
  label?: string
  sublabel?: string
  onCancel?: () => void
  maxDurationMs?: number
}

export function RouteLoadingPopup({
  visible,
  label = 'กำลังเปิดหน้า...',
  sublabel = 'กรุณารอสักครู่',
  onCancel,
  maxDurationMs = 6000,
}: RouteLoadingPopupProps) {
  const pathname = usePathname()
  const [darkMode, setDarkMode] = useState(false)
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)
    return unsubscribe
  }, [])

  useEffect(() => {
    setTimedOut(false)
    if (!visible) return

    const timer = window.setTimeout(() => {
      setTimedOut(true)
    }, maxDurationMs)

    return () => window.clearTimeout(timer)
  }, [visible, pathname, maxDurationMs])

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
          {timedOut ? 'การเปลี่ยนหน้าใช้เวลานานกว่าปกติ สามารถกดปิดหน้าต่างได้' : sublabel}
        </p>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-sky-600" />
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={`mt-5 inline-flex items-center justify-center gap-1 rounded-full border px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
              darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <X size={13} />
            <span>ปิดหน้าต่าง</span>
          </button>
        )}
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

  useEffect(() => {
    if (!isNavigating) return
    const fallbackTimer = window.setTimeout(() => {
      setIsNavigating(false)
    }, 8000)
    return () => window.clearTimeout(fallbackTimer)
  }, [isNavigating])

  const startNavigation = (
    href: string,
    pushFn: (target: string) => void,
    options?: { label?: string; sublabel?: string }
  ) => {
    if (!href) return
    if (href === pathname) {
      setIsNavigating(false)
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
