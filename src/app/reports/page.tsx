'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  Copy,
  Check,
  Download,
  ArrowUpDown,
  Eye,
  X,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, PendingTransaction } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()

type TxTabType = 'RECEIVE' | 'ISSUE' | 'MOVE'
type StatusFilterType = 'ALL' | 'APPROVED' | 'PENDING' | 'REJECTED'

interface DocSummaryRow {
  doc_no: string
  tx_type: TxTabType
  created_at: string
  created_by: string
  item_count: number
  total_qty: number
  items: PendingTransaction[]
}

export default function ReportsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [rawRows, setRawRows] = useState<PendingTransaction[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [todayStr, setTodayStr] = useState('')

  const [activeTab, setActiveTab] = useState<TxTabType>('RECEIVE')
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>('ALL')
  const [searchText, setSearchText] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [sortAsc, setSortAsc] = useState(false)
  const [copiedDoc, setCopiedDoc] = useState<string | null>(null)
  const [selectedDoc, setSelectedDoc] = useState<DocSummaryRow | null>(null)

  const loadReports = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('pending_transactions')
      .select('*')
      .order('created_at', { ascending: false })

    const list = (data || []) as PendingTransaction[]
    setRawRows(list)
    setPendingCount(list.filter((r) => r.status === 'PENDING').length)
    setLoading(false)
  }

  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10))
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    setUser(JSON.parse(raw))
    loadReports()

    return unsubscribe
  }, [router])

  const docSummaries = useMemo<DocSummaryRow[]>(() => {
    const map = new Map<string, DocSummaryRow>()
    for (const row of rawRows) {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) continue

      const existing = map.get(row.doc_no)
      if (!existing) {
        map.set(row.doc_no, {
          doc_no: row.doc_no,
          tx_type: row.tx_type,
          created_at: row.created_at,
          created_by: row.created_by,
          item_count: 1,
          total_qty: Number(row.qty) || 0,
          items: [row],
        })
      } else {
        existing.item_count += 1
        existing.total_qty += Number(row.qty) || 0
        existing.items.push(row)
      }
    }
    return Array.from(map.values())
  }, [rawRows, statusFilter])

  const tabCounts = useMemo(() => {
    return {
      RECEIVE: docSummaries.filter((d) => d.tx_type === 'RECEIVE').length,
      ISSUE: docSummaries.filter((d) => d.tx_type === 'ISSUE').length,
      MOVE: docSummaries.filter((d) => d.tx_type === 'MOVE').length,
    }
  }, [docSummaries])

  const filteredDocs = useMemo(() => {
    const list = docSummaries.filter((d) => {
      if (d.tx_type !== activeTab) return false
      if (dateFilter && !(d.created_at || '').startsWith(dateFilter)) return false
      if (!searchText.trim()) return true
      const q = searchText.toLowerCase()
      return (
        d.doc_no.toLowerCase().includes(q) ||
        d.created_by.toLowerCase().includes(q) ||
        d.items.some(
          (it) =>
            (it.part_name || '').toLowerCase().includes(q) ||
            (it.lot_no || '').toLowerCase().includes(q) ||
            (it.order_number || '').toLowerCase().includes(q) ||
            (it.service_tag || '').toLowerCase().includes(q)
        )
      )
    })

    return [...list].sort((a, b) => {
      const tA = new Date(a.created_at || 0).getTime()
      const tB = new Date(b.created_at || 0).getTime()
      return sortAsc ? tA - tB : tB - tA
    })
  }, [docSummaries, activeTab, dateFilter, searchText, sortAsc])

  const totalDocs = docSummaries.length
  const totalItemsAllDocs = docSummaries.reduce((s, d) => s + d.item_count, 0)
  const todayDocs = todayStr
    ? docSummaries.filter((d) => (d.created_at || '').startsWith(todayStr)).length
    : 0

  const handleCopy = (e: React.MouseEvent, docNo: string) => {
    e.stopPropagation()
    navigator.clipboard.writeText(docNo)
    setCopiedDoc(docNo)
    setTimeout(() => setCopiedDoc(null), 1200)
  }

  const exportRowsToExcel = (rowsToExport: PendingTransaction[], filePrefix: string) => {
    const exportDate = new Date().toISOString().slice(0, 10)
    const statusSuffix = statusFilter === 'ALL' ? '' : `_${statusFilter}`
    const ws = XLSX.utils.json_to_sheet(
      rowsToExport.map((r) => ({
        DOC_NO: r.doc_no,
        TX_TYPE: r.tx_type,
        PART_NAME: r.part_name,
        TYPE_CARTON: r.type_carton || '-',
        LOT_NO: r.lot_no || '-',
        FROM_LOCATION: r.location_name || '-',
        TO_LOCATION: r.new_location_name || '-',
        QTY: r.qty,
        ORDER_NUMBER: r.order_number || '-',
        SERVICE_TAG: r.service_tag || '-',
        TYPE_SUB: r.sub_type || '-',
        REMARK: r.remark || '-',
        STATUS: r.status,
        CREATED_BY: r.created_by,
        CREATED_AT: r.created_at,
      }))
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, activeTab)
    XLSX.writeFile(wb, `${filePrefix}${statusSuffix}_${exportDate}.xlsx`)
  }

  const handleExportTabExcel = () => {
    const detailRows = filteredDocs.flatMap((d) => d.items)
    exportRowsToExcel(detailRows, `Report_${activeTab}`)
  }

  const cardCls = `p-5 rounded-2xl border transition ${
    darkMode
      ? 'bg-slate-800/90 border-slate-700/80'
      : 'bg-white border-slate-200/80 shadow-2xs'
  }`

  const fieldCls = `px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-sky-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-sky-500'
  }`

  const tabItems: { key: TxTabType; label: string; icon: any; activeCls: string }[] = [
    {
      key: 'RECEIVE',
      label: 'รับเข้าคลัง',
      icon: ArrowDownToLine,
      activeCls: 'bg-sky-600 text-white border-sky-600 shadow-2xs',
    },
    {
      key: 'ISSUE',
      label: 'เบิกใช้',
      icon: ArrowUpFromLine,
      activeCls: 'bg-amber-600 text-white border-amber-600 shadow-2xs',
    },
    {
      key: 'MOVE',
      label: 'ย้ายตำแหน่ง',
      icon: ArrowLeftRight,
      activeCls: 'bg-indigo-600 text-white border-indigo-600 shadow-2xs',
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
          onRefresh={loadReports}
          refreshing={loading}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 mb-2">TOTAL DOCUMENTS</div>
            <div className="text-3xl font-extrabold text-sky-600 mb-1">{totalDocs}</div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              จำนวนเอกสาร เบิก,ใช้,ย้าย ตามตัวกรอง
            </div>
          </div>

          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 mb-2">TOTAL ITEMS IN DOCS</div>
            <div className="text-3xl font-extrabold text-emerald-600 mb-1">
              {totalItemsAllDocs}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ยอดรวมจำนวนรายการที่ทำในเอกสาร
            </div>
          </div>

          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 mb-2">TODAY RECORDS</div>
            <div className="text-3xl font-extrabold text-indigo-600 mb-1">{todayDocs}</div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              เอกสารที่ทำรายการวันนี้
            </div>
          </div>
        </div>

        <div
          className={`p-4 sm:p-5 rounded-2xl border mb-5 space-y-3.5 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilterType)}
              className={`${fieldCls} font-semibold`}
            >
              <option value="ALL">สถานะ: ทั้งหมด</option>
              <option value="APPROVED">อนุมัติแล้ว</option>
              <option value="PENDING">รออนุมัติ</option>
              <option value="REJECTED">ปฏิเสธแล้ว</option>
            </select>

            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาเลขที่เอกสาร, ผู้สร้าง, Part, Lot..."
              className={`${fieldCls} flex-1 min-w-[220px]`}
            />

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={fieldCls}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {tabItems.map((t) => {
                const Icon = t.icon
                const isActive = activeTab === t.key
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 transition cursor-pointer ${
                      isActive
                        ? t.activeCls
                        : darkMode
                        ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon size={15} />
                    <span>{t.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : darkMode
                          ? 'bg-slate-700 text-slate-200'
                          : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {tabCounts[t.key]}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <span className="text-xs font-bold text-slate-400">
                SHOWING:{' '}
                <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-700">
                  {filteredDocs.length}
                </span>
              </span>
              <button
                type="button"
                onClick={handleExportTabExcel}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download size={16} /> Export .xlsx
              </button>
            </div>
          </div>
        </div>

        <div
          className={`rounded-2xl border overflow-x-auto ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr
                className={`border-b text-xs font-bold uppercase ${
                  darkMode
                    ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                    : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                }`}
              >
                <th className="py-3.5 px-4">เลขที่เอกสาร</th>
                <th className="py-3.5 px-4">ประเภท</th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => setSortAsc((p) => !p)}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-sky-600"
                  >
                    วันที่ทำรายการ <ArrowUpDown size={13} />
                  </button>
                </th>
                <th className="py-3.5 px-4">ผู้สร้าง</th>
                <th className="py-3.5 px-4 text-right">จำนวนรายการ</th>
                <th className="py-3.5 px-4 text-center">รายละเอียด</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
              }`}
            >
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    ไม่พบชุดเอกสารตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr
                    key={doc.doc_no}
                    onClick={() => setSelectedDoc(doc)}
                    className={`cursor-pointer transition ${
                      darkMode ? 'hover:bg-slate-700/45' : 'hover:bg-sky-50/50'
                    }`}
                  >
                    <td className="py-3.5 px-4 font-mono text-xs font-bold">
                      <div className="flex items-center gap-2">
                        <span>{doc.doc_no}</span>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, doc.doc_no)}
                          className={`px-2 py-0.5 text-xs font-sans border rounded-md inline-flex items-center gap-1 cursor-pointer ${
                            darkMode
                              ? 'border-slate-600 text-slate-300 hover:bg-slate-700'
                              : 'border-slate-200 text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {copiedDoc === doc.doc_no ? (
                            <Check size={12} className="text-emerald-600" />
                          ) : (
                            <Copy size={12} />
                          )}
                          Copy
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                          doc.tx_type === 'RECEIVE'
                            ? 'bg-sky-100 text-sky-700'
                            : doc.tx_type === 'ISSUE'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {doc.tx_type === 'RECEIVE'
                          ? 'รับเข้าคลัง'
                          : doc.tx_type === 'ISSUE'
                          ? 'เบิกใช้'
                          : 'ย้ายตำแหน่ง'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">
                      {doc.created_at
                        ? new Date(doc.created_at).toLocaleString('th-TH', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })
                        : '-'}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold">{doc.created_by}</td>
                    <td className="py-3.5 px-4 text-right font-extrabold">
                      {doc.item_count} รายการ
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedDoc(doc)
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          darkMode
                            ? 'bg-slate-700 border-slate-600 text-slate-100 hover:bg-slate-600'
                            : 'bg-white border-slate-200 text-sky-700 hover:bg-sky-50'
                        }`}
                      >
                        <Eye size={13} /> ดูข้างใน ({doc.item_count})
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            className={`w-full max-w-4xl rounded-2xl border p-6 shadow-2xl max-h-[90vh] flex flex-col ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-200/70 dark:border-slate-700">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold font-mono">{selectedDoc.doc_no}</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-700">
                    ทั้งหมด {selectedDoc.item_count} รายการ • รวม {selectedDoc.total_qty} กล่อง
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  ผู้สร้าง: {selectedDoc.created_by} •{' '}
                  {selectedDoc.created_at
                    ? new Date(selectedDoc.created_at).toLocaleString('th-TH')
                    : '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr
                    className={`border-b text-xs font-bold uppercase ${
                      darkMode
                        ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                        : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                    }`}
                  >
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">PART</th>
                    <th className="py-2.5 px-3">LOT</th>
                    <th className="py-2.5 px-3">LOCATION</th>
                    {selectedDoc.tx_type === 'ISSUE' && (
                      <th className="py-2.5 px-3">ORDER / TAG</th>
                    )}
                    <th className="py-2.5 px-3">TYPE / REMARK</th>
                    <th className="py-2.5 px-3 text-right">QTY</th>
                    <th className="py-2.5 px-3 text-center">สถานะ</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y ${
                    darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
                  }`}
                >
                  {selectedDoc.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-semibold text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold">{item.part_name}</td>
                      <td className="py-2.5 px-3 font-mono text-xs">{item.lot_no || '-'}</td>
                      <td className="py-2.5 px-3 text-xs">
                        {selectedDoc.tx_type === 'MOVE'
                          ? `${item.location_name || '-'} → ${item.new_location_name || '-'}`
                          : selectedDoc.tx_type === 'RECEIVE'
                          ? item.new_location_name || item.location_name || '-'
                          : item.location_name || '-'}
                      </td>
                      {selectedDoc.tx_type === 'ISSUE' && (
                        <td className="py-2.5 px-3 text-xs">
                          <div>Order: {item.order_number || '-'}</div>
                          <div className="text-slate-400">Tag: {item.service_tag || '-'}</div>
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-xs">
                        {item.sub_type || '-'}
                        {item.remark ? ` • ${item.remark}` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold">{item.qty}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            item.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : item.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {item.status === 'APPROVED'
                            ? 'อนุมัติแล้ว'
                            : item.status === 'REJECTED'
                            ? 'ปฏิเสธแล้ว'
                            : 'รออนุมัติ'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-700 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => exportRowsToExcel(selectedDoc.items, selectedDoc.doc_no)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={15} /> Export เอกสารนี้ (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => setSelectedDoc(null)}
                className={`px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer ${
                  darkMode
                    ? 'bg-slate-700 border-slate-600 text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
