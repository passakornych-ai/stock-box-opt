'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Boxes,
  ClipboardList,
  Home,
  Layers,
  LogOut,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  Sun,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'

const supabase = createClient()
const MAIN_SESSION_KEY = 'fifo_session_user'
const CENTER_SESSION_KEY = 'form_center_session_user'

export default function FormCenterPage() {
  const router = useRouter()

  const [darkMode, setDarkMode] = useState(false)
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null)
  const [partCount, setPartCount] = useState<number>(0)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    try {
      const raw =
        localStorage.getItem(MAIN_SESSION_KEY) ||
        localStorage.getItem(CENTER_SESSION_KEY)
      if (raw) {
        setSessionUser(JSON.parse(raw) as SessionUser)
      }
    } catch {
      setSessionUser(null)
    }

    return unsubscribe
  }, [])

  const loadMasterCount = async () => {
    setRefreshing(true)
    try {
      const { count } = await supabase
        .from('products')
        .select('part_name', { count: 'exact', head: true })

      if (typeof count === 'number') {
        setPartCount(count)
      }
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    void loadMasterCount()
  }, [])

  const handleLogout = () => {
    localStorage.removeItem(MAIN_SESSION_KEY)
    localStorage.removeItem(CENTER_SESSION_KEY)
    router.replace('/login')
  }

  const displayName =
    sessionUser?.display_name || sessionUser?.username || 'Staff (Rod)'
  const displayRole = String(sessionUser?.role || 'USER').toUpperCase()

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#f4f6fa] text-slate-800'
      }`}
    >
      {/* Header & Navigation */}
      <header
        className={`sticky top-0 z-30 border-b transition-colors ${
          darkMode
            ? 'bg-slate-900/95 border-slate-800 backdrop-blur-xs'
            : 'bg-white/95 border-slate-200/80 backdrop-blur-xs shadow-2xs'
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-sm font-black text-white shadow-sm">
                SB
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-black tracking-tight">
                    STOCK BOX OS
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    LIVE FIFO
                  </span>
                </div>
                <p
                  className={`text-xs ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  ระบบจัดการคลังสินค้า & สต็อกกล่องเปล่าแบบเรียลไทม์
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`hidden sm:inline-flex items-center rounded-xl border px-3 py-1.5 text-xs font-bold ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {displayName} · {displayRole}
              </span>

              <button
                type="button"
                onClick={() => router.push('/center')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Home size={14} />
                <span>หน้าหลัก</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
              >
                <LogOut size={14} />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSavedDarkMode(!darkMode)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {darkMode ? <Sun size={14} /> : <Moon size={14} />}
                <span>{darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
              </button>

              <button
                type="button"
                onClick={() => router.push('/stock')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Boxes size={14} />
                <span>สต็อกคงเหลือ</span>
              </button>

              <button
                type="button"
                onClick={() => router.push('/form')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition cursor-pointer"
              >
                <Plus size={14} />
                <span>ทำรายการ</span>
              </button>

              <button
                type="button"
                onClick={() => router.push('/logs')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <ClipboardList size={14} />
                <span>รายการ เบิก,ใช่,ย้าย</span>
              </button>

              <button
                type="button"
                onClick={() => router.push('/locations')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MapPin size={14} />
                <span>ผัง Location</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadMasterCount()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-extrabold text-white transition cursor-pointer"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>รีเฟรช ({partCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Form Center Banner & Category */}
        <section
          className={`rounded-3xl border p-6 sm:p-7 transition-colors ${
            darkMode
              ? 'bg-slate-900/95 border-slate-800 shadow-xl'
              : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
          }`}
        >
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight">
              แบบฟอร์มทำรายการ (Form Center)
            </h1>
            <p
              className={`mt-1 text-xs sm:text-sm ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              เลือกหมวดหมู่รายการที่ต้องการบันทึกข้อมูลเข้าสู่ระบบ
            </p>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-emerald-600 px-5 py-4 text-white shadow-md shadow-emerald-600/20">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Layers size={20} />
                </div>
                <div>
                  <div className="text-sm sm:text-base font-black">
                    1. ทำรายการกล่อง
                  </div>
                  <p className="text-xs text-emerald-50/90">
                    แบบฟอร์มรับเข้าคลัง · เบิกใช้กล่อง · ย้ายตำแหน่ง (3 แบบฟอร์ม)
                  </p>
                </div>
              </div>

              <span className="shrink-0 rounded-xl bg-black/15 px-3 py-1 text-xs font-extrabold">
                3 ฟอร์ม
              </span>
            </div>
          </div>
        </section>

        {/* 3 Form Cards */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* 1. Receive */}
          <div
            className={`flex flex-col justify-between rounded-3xl border p-6 transition-colors ${
              darkMode
                ? 'bg-slate-900/95 border-slate-800 shadow-xl'
                : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-300">
                  <ArrowDownToLine size={20} />
                </div>
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-black tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  RECEIVE
                </span>
              </div>

              <h2 className="mt-4 text-base font-black">
                1. รับกล่องเข้าคลัง (Receive)
              </h2>
              <p
                className={`mt-1.5 text-xs leading-relaxed ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                บันทึกรับกล่องเปล่าเข้าคลัง แยกกล่องรับเข้าคลัง / กล่องนอกรายการ
                พร้อมสร้างเลขที่เอกสารอัตโนมัติ
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push('/receive')}
              className="mt-6 w-full rounded-xl bg-sky-600 hover:bg-sky-700 py-2.5 px-4 text-xs sm:text-sm font-extrabold text-white shadow-sm transition cursor-pointer"
            >
              เปิดแบบฟอร์ม →
            </button>
          </div>

          {/* 2. Issue */}
          <div
            className={`flex flex-col justify-between rounded-3xl border p-6 transition-colors ${
              darkMode
                ? 'bg-slate-900/95 border-slate-800 shadow-xl'
                : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  <ArrowUpFromLine size={20} />
                </div>
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-black tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  ISSUE
                </span>
              </div>

              <h2 className="mt-4 text-base font-black">
                2. เบิกใช้กล่อง (Issue)
              </h2>
              <p
                className={`mt-1.5 text-xs leading-relaxed ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                เบิกใช้กล่องตามระบบ FIFO พร้อม Order Number, Service Tag และผู้ปฏิบัติงาน
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push('/issue')}
              className="mt-6 w-full rounded-xl bg-amber-500 hover:bg-amber-600 py-2.5 px-4 text-xs sm:text-sm font-extrabold text-white shadow-sm transition cursor-pointer"
            >
              เปิดแบบฟอร์ม →
            </button>
          </div>

          {/* 3. Move */}
          <div
            className={`flex flex-col justify-between rounded-3xl border p-6 transition-colors ${
              darkMode
                ? 'bg-slate-900/95 border-slate-800 shadow-xl'
                : 'bg-white border-slate-200/80 shadow-[0_12px_35px_rgb(15,23,42,0.05)]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                  <ArrowLeftRight size={20} />
                </div>
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-black tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  MOVE
                </span>
              </div>

              <h2 className="mt-4 text-base font-black">
                3. ย้ายตำแหน่ง (Move)
              </h2>
              <p
                className={`mt-1.5 text-xs leading-relaxed ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                ย้ายตำแหน่งจัดเก็บกล่องระหว่าง Location ต้นทางไปยัง Location ปลายทาง
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push('/move')}
              className="mt-6 w-full rounded-xl bg-violet-600 hover:bg-violet-700 py-2.5 px-4 text-xs sm:text-sm font-extrabold text-white shadow-sm transition cursor-pointer"
            >
              เปิดแบบฟอร์ม →
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}