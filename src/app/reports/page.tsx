'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import { Copy, Check, Download, ArrowUpDown } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, PendingTransaction } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()

interface DocSummaryRow {
  doc_no: string
  tx_type: 'RECEIVE' | 'ISSUE' | 'MOVE'
  created_at: string
  created_by: string
  item_count: number
  total_qty: number
  status: string
}

export default function ReportsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [rawRows, setRawRows] = useState<PendingTransaction[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [todayStr, setTodayStr] = useState('')

  const [typeFilter, setTypeFilter] = useState<'ALL' | 'RECEIVE' | 'ISSUE' | 'MOVE'>('ALL')
  const [searchText, setSearchText] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [sortAsc, setSortAsc] = useState(false)
  const [copiedDoc, setCopiedDoc] = useState<string | null>(null)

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
      const existing = map.get(row.doc_no)
      if (!existing) {
        map.set(row.doc_no, {
          doc_no: row.doc_no,
          tx_type: row.tx_type,
          created_at: row.created_at,
          created_by: row.created_by,
          item_count: 1,
          total_qty: Number(row.qty) || 0,
          status: row.status,
        })
      } else {
        existing.item_count += 1
        existing.total_qty += Number(row.qty) || 0
      }
    }
    return Array.from(map.values())
  }, [rawRows])

  const filteredDocs = useMemo(() => {
    const list = docSummaries.filter((d) => {
      if (typeFilter !== 'ALL' && d.tx_type !== typeFilter) return false
      if (dateFilter && !(d.created_at || '').startsWith(dateFilter)) return false
      if (!searchText.trim()) return true
      const q = searchText.toLowerCase()
      return (
        d.doc_no.toLowerCase().includes(q) ||
        d.created_by.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const tA = new Date(a.created_at || 0).getTime()
      const tB = new Date(b.created_at || 0).getTime()
      return sortAsc ? tA - tB : tB - tA
    })
  }, [docSummaries, typeFilter, dateFilter, searchText, sortAsc])

  const totalDocs = docSummaries.length
  const totalItemsAllDocs = docSummaries.reduce((s, d) => s + d.item_count, 0)
  const todayDocs = todayStr
    ? docSummaries.filter((d) => (d.created_at || '').startsWith(todayStr)).length
    : 0

  const handleCopy = (docNo: string) => {
    navigator.clipboard.writeText(docNo)
    setCopiedDoc(docNo)
    setTimeout(() => setCopiedDoc(null), 1200)
  }

  const handleExportExcel = () => {
    const allowedDocs = new Set(filteredDocs.map((d) => d.doc_no))
    const detailRows = rawRows.filter((r) => allowedDocs.has(r.doc_no))

    const ws = XLSX.utils.json_to_sheet(
      detailRows.map((r) => ({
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
        STATUS: r.status,
        CREATED_BY: r.created_by,
        CREATED_AT: r.created_at,
      }))
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Report_Receive_Issue_Move')
    const fileDate = todayStr || new Date().toISOString().slice(0, 10)
    XLSX.writeFile(wb, `Report_StockBox_${fileDate}.xlsx`)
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

        {/* กรอบสีส้ม รูปที่ 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 mb-2">TOTAL DOCUMENTS</div>
            <div className="text-3xl font-extrabold text-sky-600 mb-1">{totalDocs}</div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              จำนวนเอกสาร เบิก,ใช้,ย้าย ทั้งหมด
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
          className={`p-4 sm:p-5 rounded-2xl border mb-5 flex flex-wrap items-center gap-3 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className={`${fieldCls} font-semibold`}
          >
            <option value="ALL">ประเภท: ทั้งหมด (เบิก,ใช้,ย้าย)</option>
            <option value="RECEIVE">รับเข้าคลัง</option>
            <option value="ISSUE">เบิกใช้</option>
            <option value="MOVE">ย้ายตำแหน่ง</option>
          </select>

          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="ค้นหาเลขที่เอกสาร หรือผู้สร้าง..."
            className={`${fieldCls} flex-1 min-w-[200px]`}
          />

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className={fieldCls}
          />

          <div className="flex items-center gap-3 ml-auto">
            <span className="text-xs font-bold text-slate-400">
              SHOWING:{' '}
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-700">
                {filteredDocs.length}
              </span>
            </span>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download size={16} /> Export .xlsx
            </button>
          </div>
        </div>

        {/* กรอบสีเขียว รูปที่ 2: แสดงจำนวนที่ทำรายการในเลขที่เอกสาร */}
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
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
              }`}
            >
              {filteredDocs.map((doc) => (
                <tr
                  key={doc.doc_no}
                  className={darkMode ? 'hover:bg-slate-700/35' : 'hover:bg-slate-50/80'}
                >
                  <td className="py-3.5 px-4 font-mono text-xs font-bold">
                    <div className="flex items-center gap-2">
                      <span>{doc.doc_no}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(doc.doc_no)}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}