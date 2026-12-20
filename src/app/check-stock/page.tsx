'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  Moon,
  RefreshCw,
  Save,
  Sun,
  Trash2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type CheckCategory = 'EMC' | 'SNP'
type ActiveTab = 'WORK' | 'DASHBOARD'

interface PendingCheckItem {
  id: string
  category: CheckCategory
  order_number: string
  order_prefix: '3810' | '0107'
  digit_count: number
  created_at: string
}

interface CheckHeaderRow {
  id: string
  doc_no: string
  check_date: string
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED'
  total_items: number
  emc_count: number
  snp_count: number
  created_by: string
  created_at: string
}

const VALID_PREFIXES = ['3810', '0107'] as const

const formatDateCompact = (d = new Date()) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}${m}${day}`
}

const formatDateIso = (d = new Date()) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const detectOrderPrefix = (value: string): '3810' | '0107' | null => {
  const trimmed = value.trim()
  if (trimmed.startsWith('3810')) return '3810'
  if (trimmed.startsWith('0107')) return '0107'
  return null
}

export default function CheckStockPage() {
  const router = useRouter()
  const orderInputRef = useRef<HTMLInputElement>(null)

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [activeTab, setActiveTab] = useState<ActiveTab>('WORK')

  const [docNo] = useState(() => `ST-EMC-SNP-${formatDateCompact()}`)
  const [checkDate] = useState(() => formatDateIso())

  // Step 1 & Step 2
  const [category, setCategory] = useState<CheckCategory | ''>('')
  const [orderNumber, setOrderNumber] = useState('')
  const [orderError, setOrderError] = useState<string | null>(null)

  // รายการรอส่ง
  const [pendingItems, setPendingItems] = useState<PendingCheckItem[]>([])
  const [submitting, setSubmitting] = useState(false)

  // Dashboard state
  const [headers, setHeaders] = useState<CheckHeaderRow[]>([])
  const [loadingDash, setLoadingDash] = useState(false)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true)
    try {
      const { data, error } = await supabase
        .from('stock_check_headers')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)

      if (!error && data) {
        setHeaders(data as CheckHeaderRow[])
      }
    } finally {
      setLoadingDash(false)
    }
  }, [])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsub = subscribeDarkMode(setDarkMode)

    const raw =
      localStorage.getItem('form_center_session_user') ||
      localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsub
    }
    try {
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      router.push('/login')
      return unsub
    }

    void loadDashboard()
    return unsub
  }, [router, loadDashboard])

  const digitCount = orderNumber.trim().length
  const matchedPrefix = detectOrderPrefix(orderNumber)

  const emcPendingCount = useMemo(
    () => pendingItems.filter((i) => i.category === 'EMC').length,
    [pendingItems]
  )
  const snpPendingCount = useMemo(
    () => pendingItems.filter((i) => i.category === 'SNP').length,
    [pendingItems]
  )

  const dashSummary = useMemo(() => {
    return headers.reduce(
      (acc, h) => {
        acc.docs += 1
        acc.total += Number(h.total_items || 0)
        acc.emc += Number(h.emc_count || 0)
        acc.snp += Number(h.snp_count || 0)
        return acc
      },
      { docs: 0, total: 0, emc: 0, snp: 0 }
    )
  }, [headers])

  const handleSelectCategory = (nextCat: CheckCategory) => {
    setCategory(nextCat)
    setOrderError(null)
    requestAnimationFrame(() => orderInputRef.current?.focus())
  }

  const handleCommitStep2 = useCallback(() => {
    if (!category) {
      setToast({ msg: 'กรุณาเลือก Step 1: EMC หรือ SNP ก่อน', type: 'error' })
      return
    }

    const cleanOrder = orderNumber.trim().toUpperCase()
    if (!cleanOrder) {
      setOrderError('กรุณากรอกหรือยิงบาร์โค้ด Order_Number')
      return
    }

    const prefix = detectOrderPrefix(cleanOrder)
    if (!prefix) {
      setOrderError('Order_Number ต้องขึ้นต้นด้วย 3810 หรือ 0107 เท่านั้น')
      return
    }

    const isDuplicate = pendingItems.some(
      (item) => item.order_number.toUpperCase() === cleanOrder
    )
    if (isDuplicate) {
      setOrderError(`Order_Number "${cleanOrder}" มีอยู่ในรายการรอส่งแล้ว`)
      return
    }

    const newItem: PendingCheckItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      order_number: cleanOrder,
      order_prefix: prefix,
      digit_count: cleanOrder.length,
      created_at: new Date().toISOString(),
    }

    setPendingItems((prev) => [newItem, ...prev])
    setOrderNumber('')
    setOrderError(null)

    requestAnimationFrame(() => orderInputRef.current?.focus())
  }, [category, orderNumber, pendingItems])

  const handleRemovePending = (id: string) => {
    setPendingItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleSubmitAll = async () => {
    if (!user || pendingItems.length === 0) return
    setSubmitting(true)

    try {
      const emcCount = pendingItems.filter((i) => i.category === 'EMC').length
      const snpCount = pendingItems.filter((i) => i.category === 'SNP').length

      const { data: headerData, error: headerErr } = await supabase
        .from('stock_check_headers')
        .upsert(
          {
            doc_no: docNo,
            check_date: checkDate,
            status: 'SUBMITTED',
            total_items: pendingItems.length,
            emc_count: emcCount,
            snp_count: snpCount,
            created_by: user.username || 'user',
            submitted_at: new Date().toISOString(),
          },
          { onConflict: 'doc_no' }
        )
        .select('id')
        .single()

      if (headerErr || !headerData) {
        throw new Error(headerErr?.message || 'ไม่สามารถสร้างหัวเอกสารได้')
      }

      const payloadItems = pendingItems.map((item) => ({
        header_id: headerData.id,
        doc_no: docNo,
        category: item.category,
        order_number: item.order_number,
        order_prefix: item.order_prefix,
        digit_count: item.digit_count,
        scan_status: 'SUBMITTED',
        created_by: user.username || 'user',
      }))

      const { error: itemsErr } = await supabase
        .from('stock_check_items')
        .upsert(payloadItems, { onConflict: 'doc_no,order_number' })

      if (itemsErr) {
        throw new Error(itemsErr.message)
      }

      setToast({
        msg: `บันทึกรายการทั้งหมด (${pendingItems.length} รายการ) ใน ${docNo} เรียบร้อยแล้ว`,
        type: 'success',
      })
      setPendingItems([])
      await loadDashboard()
      requestAnimationFrame(() => orderInputRef.current?.focus())
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ'
      setToast({ msg: `เกิดข้อผิดพลาด: ${message}`, type: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  // ===== ธีมกลางชุดเดียวกับ /center และ /reports =====
  const primaryTextColor = darkMode ? '#f1f5f9' : '#0f172a'
  const secondaryTextColor = darkMode ? '#cbd5e1' : '#334155'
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

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.18)'
      : 'rgba(203, 213, 225, 0.85)',
    boxShadow: darkMode
      ? 'none'
      : '0 2px 8px -4px rgba(15, 23, 42, 0.06)',
  }

  const softInputStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: orderError
      ? '#f43f5e'
      : darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: darkMode
      ? 'none'
      : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
  }

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

  const tableBorderStyle: React.CSSProperties = {
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.16)'
      : 'rgba(203, 213, 225, 0.75)',
  }

  const dividerStyle: React.CSSProperties = {
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.12)'
      : 'rgba(226, 232, 240, 0.85)',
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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Top bar */}
        <header
          style={softCardStyle}
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-5 py-4 transition-all"
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push('/center')}
              style={softPillStyle}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold hover:-translate-y-0.5 transition cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>กลับ Center</span>
            </button>
            <div>
              <h1
                style={{ color: primaryTextColor }}
                className="text-base sm:text-lg font-extrabold flex items-center gap-2"
              >
                <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center">
                  <ClipboardCheck size={17} />
                </span>
                <span>Check Stock</span>
              </h1>
              <p
                style={{ color: mutedTextColor }}
                className="text-[11px] font-mono mt-0.5"
              >
                เลขที่เอกสาร:{' '}
                <strong style={{ color: darkMode ? '#7dd3fc' : '#0284c7' }}>
                  {docNo}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSavedDarkMode(!darkMode)}
              style={softPillStyle}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
            >
              {darkMode ? (
                <>
                  <Sun size={14} className="text-amber-400" />
                  <span>โหมดสว่าง</span>
                </>
              ) : (
                <>
                  <Moon size={14} className="text-slate-600" />
                  <span>โหมดมืด</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void loadDashboard()}
              style={{
                background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                color: '#ffffff',
                boxShadow: '0 6px 16px -6px rgba(2, 132, 199, 0.45)',
              }}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
            >
              <RefreshCw size={14} className={loadingDash ? 'animate-spin' : ''} />
              <span>รีเฟรช</span>
            </button>
          </div>
        </header>

        {/* 2 แท็บ: Dashboard | ทำรายการ */}
        <div
          style={softCardStyle}
          className="inline-flex rounded-2xl border p-1.5 gap-1.5"
        >
          <button
            type="button"
            onClick={() => setActiveTab('DASHBOARD')}
            style={
              activeTab === 'DASHBOARD'
                ? {
                    background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(2, 132, 199, 0.5)',
                  }
                : { color: secondaryTextColor }
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer"
          >
            <LayoutDashboard size={15} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('WORK')
              requestAnimationFrame(() => orderInputRef.current?.focus())
            }}
            style={
              activeTab === 'WORK'
                ? {
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#ffffff',
                    boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                  }
                : { color: secondaryTextColor }
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer"
          >
            <ClipboardCheck size={15} />
            <span>ทำรายการ</span>
          </button>
        </div>

        {activeTab === 'DASHBOARD' ? (
          <section className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  เอกสารทั้งหมด
                </p>
                <p
                  style={{ color: primaryTextColor }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.docs}
                </p>
              </div>
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  ยอดตรวจนับรวม
                </p>
                <p
                  style={{ color: darkMode ? '#34d399' : '#059669' }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.total}
                </p>
              </div>
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  EMC
                </p>
                <p
                  style={{ color: darkMode ? '#7dd3fc' : '#0284c7' }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.emc}
                </p>
              </div>
              <div style={softCardStyle} className="rounded-3xl border p-4">
                <p style={{ color: mutedTextColor }} className="text-xs font-bold">
                  SNP
                </p>
                <p
                  style={{ color: darkMode ? '#fcd34d' : '#d97706' }}
                  className="text-2xl font-black mt-1"
                >
                  {dashSummary.snp}
                </p>
              </div>
            </div>

            <div
              style={softCardStyle}
              className="rounded-3xl border p-5 overflow-hidden"
            >
              <div
                style={tableBorderStyle}
                className="overflow-x-auto rounded-2xl border"
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                  <thead style={tableHeaderStyle}>
                    <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4">
                        เลขที่เอกสาร
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4">
                        วันที่
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 text-right"
                      >
                        EMC
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 text-right"
                      >
                        SNP
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 text-right"
                      >
                        รวม
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3.5 px-4">
                        ผู้สร้าง
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 text-center"
                      >
                        สถานะ
                      </th>
                    </tr>
                  </thead>
                  <tbody style={dividerStyle} className="divide-y">
                    {headers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          style={{ color: mutedTextColor }}
                          className="py-10 text-center font-bold"
                        >
                          {loadingDash ? 'กำลังโหลด...' : 'ยังไม่มีประวัติ Check Stock'}
                        </td>
                      </tr>
                    ) : (
                      headers.map((h) => (
                        <tr
                          key={h.id}
                          className={
                            darkMode
                              ? 'hover:bg-slate-800/70 transition-colors'
                              : 'hover:bg-sky-50/50 transition-colors'
                          }
                        >
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-3 px-4 font-mono font-extrabold"
                          >
                            {h.doc_no}
                          </td>
                          <td
                            style={{ color: mutedTextColor }}
                            className="py-3 px-4 font-mono text-xs font-semibold"
                          >
                            {h.check_date}
                          </td>
                          <td
                            style={{ color: darkMode ? '#7dd3fc' : '#0284c7' }}
                            className="py-3 px-4 text-right font-mono font-bold"
                          >
                            {h.emc_count}
                          </td>
                          <td
                            style={{ color: darkMode ? '#fcd34d' : '#d97706' }}
                            className="py-3 px-4 text-right font-mono font-bold"
                          >
                            {h.snp_count}
                          </td>
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-3 px-4 text-right font-mono font-black"
                          >
                            {h.total_items}
                          </td>
                          <td
                            style={{ color: secondaryTextColor }}
                            className="py-3 px-4 font-bold"
                          >
                            {h.created_by}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              style={{
                                backgroundColor: darkMode ? '#064e3b' : '#d1fae5',
                                color: darkMode ? '#6ee7b7' : '#047857',
                              }}
                              className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                            >
                              {h.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          <section className="space-y-5">
            {/* การ์ดฟอร์ม Step-by-Step สไตล์ Class Damage · PN */}
            <div
              style={softCardStyle}
              className="rounded-3xl border p-5 sm:p-6 space-y-5"
            >
              <div
                style={dividerStyle}
                className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b"
              >
                <div>
                  <h2
                    style={{ color: primaryTextColor }}
                    className="text-lg font-extrabold"
                  >
                    ตรวจนับสต๊อก (Check Stock · EMC / SNP)
                  </h2>
                  <p
                    style={{ color: mutedTextColor }}
                    className="text-xs mt-1 flex flex-wrap items-center gap-2"
                  >
                    <span>เลขที่เอกสารอัตโนมัติ:</span>
                    <span
                      style={{
                        backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : '#eef2ff',
                        color: darkMode ? '#a5b4fc' : '#4338ca',
                        borderColor: darkMode
                          ? 'rgba(129, 140, 248, 0.35)'
                          : 'rgba(165, 180, 252, 0.9)',
                      }}
                      className="inline-flex items-center rounded-full border px-3 py-0.5 font-mono font-extrabold"
                    >
                      {docNo}
                    </span>
                  </p>
                </div>
                <span
                  style={{
                    backgroundColor: darkMode ? '#451a03' : '#fef3c7',
                    color: darkMode ? '#fcd34d' : '#b45309',
                  }}
                  className="px-3 py-1 rounded-full text-[11px] font-extrabold"
                >
                  CHECK STOCK · AUTO DOC
                </span>
              </div>

              {/* Step 1 */}
              <div
                style={softSubCardStyle}
                className="rounded-2xl border p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <label
                    style={{ color: primaryTextColor }}
                    className="text-xs sm:text-sm font-extrabold"
                  >
                    1. เลือกหมวดตรวจนับ <span className="text-rose-500">*</span>
                  </label>
                  <span
                    style={{ color: mutedTextColor }}
                    className="text-[11px] font-semibold"
                  >
                    {category ? `เลือกแล้ว: ${category}` : 'กรุณาเลือก EMC หรือ SNP'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(['EMC', 'SNP'] as const).map((opt) => {
                    const active = category === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectCategory(opt)}
                        style={
                          active
                            ? {
                                background:
                                  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                color: '#ffffff',
                                borderColor: 'transparent',
                                boxShadow: '0 6px 14px -6px rgba(5, 150, 105, 0.5)',
                              }
                            : softPillStyle
                        }
                        className="py-3 rounded-2xl border text-sm font-black tracking-wide hover:-translate-y-0.5 transition cursor-pointer flex items-center justify-center gap-2"
                      >
                        {active && <CheckCircle2 size={16} />}
                        <span>{opt}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Step 2 */}
              <div
                style={softSubCardStyle}
                className="rounded-2xl border p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="order-number-input"
                    style={{ color: primaryTextColor }}
                    className="text-xs sm:text-sm font-extrabold"
                  >
                    2. Order_Number <span className="text-rose-500">*</span>
                  </label>
                  <span
                    style={{ color: mutedTextColor }}
                    className="font-mono text-xs font-extrabold"
                  >
                    {VALID_PREFIXES.join('/')} · {digitCount} หลัก
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={orderInputRef}
                    id="order-number-input"
                    type="text"
                    disabled={!category}
                    value={orderNumber}
                    onChange={(e) => {
                      setOrderNumber(e.target.value.toUpperCase())
                      if (orderError) setOrderError(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleCommitStep2()
                      }
                    }}
                    placeholder={
                      category
                        ? `ยิงบาร์โค้ดหรือกรอก Order_Number (${category}) แล้วกด Enter...`
                        : 'เลือก Step 1 (EMC / SNP) ก่อน...'
                    }
                    autoComplete="off"
                    style={softInputStyle}
                    className="flex-1 rounded-2xl border px-4 py-3 font-mono text-sm font-bold outline-none focus:border-sky-400 transition disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={!category || !orderNumber.trim()}
                    onClick={handleCommitStep2}
                    style={{
                      background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
                      color: '#ffffff',
                      boxShadow: '0 6px 16px -6px rgba(2, 132, 199, 0.45)',
                    }}
                    className="px-5 py-3 rounded-2xl text-xs sm:text-sm font-extrabold hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-45"
                  >
                    เพิ่มเข้ารอส่ง (Enter)
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  {orderError ? (
                    <span
                      style={{ color: darkMode ? '#fda4af' : '#e11d48' }}
                      className="font-bold"
                    >
                      {orderError}
                    </span>
                  ) : (
                    <span style={{ color: mutedTextColor }}>
                      {matchedPrefix
                        ? `ตรวจพบ Prefix: ${matchedPrefix}`
                        : 'รองรับ Prefix 3810 หรือ 0107'}
                    </span>
                  )}
                </div>
              </div>

              {/* ปุ่มบันทึกรายการทั้งหมด */}
              <button
                type="button"
                disabled={pendingItems.length === 0 || submitting}
                onClick={() => void handleSubmitAll()}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow: '0 8px 20px -8px rgba(5, 150, 105, 0.5)',
                }}
                className="w-full py-3.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-45"
              >
                <Save size={17} />
                <span>
                  {submitting
                    ? 'กำลังบันทึก...'
                    : `บันทึกรายการทั้งหมด (${pendingItems.length} รายการ · EMC ${emcPendingCount} / SNP ${snpPendingCount})`}
                </span>
              </button>
            </div>

            {/* รายการรอส่ง */}
            <div
              style={softCardStyle}
              className="rounded-3xl border p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h3
                    style={{ color: primaryTextColor }}
                    className="text-base font-extrabold"
                  >
                    รายการรอส่ง
                  </h3>
                  <span
                    style={{
                      backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                      color: darkMode ? '#7dd3fc' : '#0369a1',
                    }}
                    className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                  >
                    {pendingItems.length} รายการ
                  </span>
                </div>
                {pendingItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPendingItems([])}
                    style={{ color: darkMode ? '#fda4af' : '#e11d48' }}
                    className="text-xs font-extrabold hover:underline cursor-pointer"
                  >
                    ล้างรายการรอส่ง
                  </button>
                )}
              </div>

              <div
                style={tableBorderStyle}
                className="overflow-x-auto rounded-2xl border"
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                  <thead style={tableHeaderStyle}>
                    <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        #
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        หมวด
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        Order_Number
                      </th>
                      <th style={{ color: primaryTextColor }} className="py-3 px-4">
                        Prefix
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="py-3 px-4 text-right"
                      >
                        จำนวนหลัก
                      </th>
                      <th
                        style={{ color: primaryTextColor }}
                        className="py-3 px-4 text-center"
                      >
                        ลบ
                      </th>
                    </tr>
                  </thead>
                  <tbody style={dividerStyle} className="divide-y">
                    {pendingItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          style={{ color: mutedTextColor }}
                          className="py-9 text-center font-bold"
                        >
                          ยังไม่มีรายการรอส่ง — เลือก Step 1 (EMC/SNP) แล้วกรอกหรือยิงบาร์โค้ด Order_Number
                        </td>
                      </tr>
                    ) : (
                      pendingItems.map((item, idx) => (
                        <tr
                          key={item.id}
                          className={
                            darkMode
                              ? 'hover:bg-slate-800/70 transition-colors'
                              : 'hover:bg-sky-50/50 transition-colors'
                          }
                        >
                          <td
                            style={{ color: mutedTextColor }}
                            className="py-2.5 px-4 font-bold"
                          >
                            {pendingItems.length - idx}
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              style={
                                item.category === 'EMC'
                                  ? {
                                      backgroundColor: darkMode
                                        ? 'rgba(14, 165, 233, 0.18)'
                                        : '#e0f2fe',
                                      color: darkMode ? '#7dd3fc' : '#0369a1',
                                    }
                                  : {
                                      backgroundColor: darkMode
                                        ? 'rgba(245, 158, 11, 0.18)'
                                        : '#fef3c7',
                                      color: darkMode ? '#fcd34d' : '#b45309',
                                    }
                              }
                              className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                            >
                              {item.category}
                            </span>
                          </td>
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-2.5 px-4 font-mono font-extrabold"
                          >
                            {item.order_number}
                          </td>
                          <td
                            style={{ color: mutedTextColor }}
                            className="py-2.5 px-4 font-mono text-xs font-semibold"
                          >
                            {item.order_prefix}
                          </td>
                          <td
                            style={{ color: primaryTextColor }}
                            className="py-2.5 px-4 text-right font-mono font-bold"
                          >
                            {item.digit_count}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemovePending(item.id)}
                              aria-label="ลบรายการ"
                              style={{
                                backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                                color: darkMode ? '#fda4af' : '#be123c',
                                borderColor: darkMode
                                  ? 'rgba(244, 63, 94, 0.28)'
                                  : 'rgba(254, 205, 211, 0.9)',
                              }}
                              className="p-1.5 rounded-xl border hover:-translate-y-0.5 transition cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}
