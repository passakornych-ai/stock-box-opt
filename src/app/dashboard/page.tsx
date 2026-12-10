'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import { Copy, Check, Download, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()

type SortKey = 'part_name' | 'type_carton' | 'lot_no' | 'location_name' | 'qty_balance'

const getRowTypeCarton = (r: StockBoxRow) =>
  String((r as any).type_carton || (r as any).type_cartons || '-')

export default function DashboardPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [rows, setRows] = useState<StockBoxRow[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [searchColumn, setSearchColumn] = useState<
    'ALL' | 'part_name' | 'type_carton' | 'lot_no' | 'location_name'
  >('ALL')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'READY' | 'LOW' | 'EMPTY'>('ALL')
  const [searchText, setSearchText] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('lot_no')
  const [sortAsc, setSortAsc] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const loadDashboard = async () => {
    setLoading(true)
    const [{ data: stockData }, { count }] = await Promise.all([
      supabase.from('stock_box_fifo').select('*').order('lot_no', { ascending: true }),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])

    if (stockData) setRows(stockData as StockBoxRow[])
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
    loadDashboard()

    return unsubscribe
  }, [router])

  const typeOptions = useMemo(() => {
    const set = new Set<string>()
    rows.forEach((r) => {
      const t = getRowTypeCarton(r)
      if (t && t !== '-') set.add(t)
    })
    return Array.from(set).sort()
  }, [rows])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(key)
      setSortAsc(true)
    }
  }

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown size={13} className="opacity-45" />
    return sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />
  }

  const displayedRows = useMemo(() => {
    const filtered = rows.filter((r) => {
      const qty = Number(r.qty_balance) || 0
      const rowType = getRowTypeCarton(r)
      if (typeFilter !== 'ALL' && rowType !== typeFilter) return false
      if (statusFilter === 'READY' && qty <= 3) return false
      if (statusFilter === 'LOW' && (qty <= 0 || qty > 3)) return false
      if (statusFilter === 'EMPTY' && qty > 0) return false

      if (!searchText.trim()) return true
      const q = searchText.toLowerCase()

      if (searchColumn !== 'ALL') {
        if (searchColumn === 'type_carton') {
          return rowType.toLowerCase().includes(q)
        }
        return String((r as any)[searchColumn] ?? '')
          .toLowerCase()
          .includes(q)
      }

      return (
        (r.part_name || '').toLowerCase().includes(q) ||
        rowType.toLowerCase().includes(q) ||
        (r.lot_no || '').toLowerCase().includes(q) ||
        (r.location_name || '').toLowerCase().includes(q)
      )
    })

    return [...filtered].sort((a, b) => {
      if (sortKey === 'qty_balance') {
        const numA = Number(a.qty_balance) || 0
        const numB = Number(b.qty_balance) || 0
        return sortAsc ? numA - numB : numB - numA
      }

      const strA =
        sortKey === 'type_carton'
          ? getRowTypeCarton(a).toLowerCase()
          : String((a as any)[sortKey] ?? '').toLowerCase()
      const strB =
        sortKey === 'type_carton'
          ? getRowTypeCarton(b).toLowerCase()
          : String((b as any)[sortKey] ?? '').toLowerCase()

      if (strA < strB) return sortAsc ? -1 : 1
      if (strA > strB) return sortAsc ? 1 : -1
      return 0
    })
  }, [rows, typeFilter, statusFilter, searchText, searchColumn, sortKey, sortAsc])

  const totalBoxes = rows.length
  const totalQtyBalance = rows.reduce((sum, r) => sum + (Number(r.qty_balance) || 0), 0)
  const outOfListQty = rows
    .filter((r) => {
      const t = getRowTypeCarton(r)
      return !t || t === '-'
    })
    .reduce((sum, r) => sum + (Number(r.qty_balance) || 0), 0)
  const activeLocations = new Set(
    rows
      .filter((r) => (Number(r.qty_balance) || 0) > 0 && r.location_name)
      .map((r) => r.location_name)
  ).size

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(key)
    setTimeout(() => setCopiedId(null), 1200)
  }

  const handleExportExcel = () => {
    const exportDate = new Date().toISOString().slice(0, 10)
    const ws = XLSX.utils.json_to_sheet(
      displayedRows.map((r) => ({
        CARTON_PART_NO: r.part_name,
        TYPE_CARTONS: getRowTypeCarton(r),
        LOT_FIFO: r.lot_no || '-',
        LOCATION: r.location_name || '-',
        QTY_BALANCE: Number(r.qty_balance) || 0,
        STATUS:
          (Number(r.qty_balance) || 0) <= 0
            ? 'หมดสต๊อก'
            : (Number(r.qty_balance) || 0) <= 3
            ? 'ใกล้หมด'
            : 'พร้อมใช้',
      }))
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Stock_FIFO')
    XLSX.writeFile(wb, `Stock_Box_FIFO_${exportDate}.xlsx`)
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

  const thBtnCls =
    'inline-flex items-center gap-1.5 font-bold uppercase text-xs tracking-wide cursor-pointer hover:text-sky-600 transition'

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
          onRefresh={loadDashboard}
          refreshing={loading}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
              <span>TOTAL BOXES</span>
              <span className="w-2 h-2 rounded-full bg-sky-500" />
            </div>
            <div className="text-3xl font-extrabold mb-1">{totalBoxes.toLocaleString()}</div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              จำนวนรายการกล่องในระบบ
            </div>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
              <span>TOTAL QTY BALANCE</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <div className="text-3xl font-extrabold text-emerald-600 mb-1">
              {totalQtyBalance.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ยอดรวมจำนวนกล่องในระบบ
            </div>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
              <span>OUT OF LIST QTY</span>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            </div>
            <div className="text-3xl font-extrabold text-rose-600 mb-1">
              {outOfListQty.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              จำนวนกล่องนอกรายการ
            </div>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
              <span>ACTIVE LOCATIONS</span>
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
            </div>
            <div className="text-3xl font-extrabold text-indigo-600 mb-1">
              {activeLocations.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ช่องจัดเก็บที่มีสต๊อกอยู่
            </div>
          </div>

          <div
            onClick={() => user?.role === 'admin' && router.push('/approvals')}
            className={`${cardCls} ${
              user?.role === 'admin' ? 'cursor-pointer hover:border-amber-400' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
              <span>PENDING APPROVAL</span>
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            </div>
            <div className="text-3xl font-extrabold text-amber-600 mb-1">
              {pendingCount.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              รออนุมัติเข้าระบบ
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
            value={searchColumn}
            onChange={(e) => setSearchColumn(e.target.value as any)}
            className={`${fieldCls} font-semibold`}
          >
            <option value="ALL">ALL COLUMNS</option>
            <option value="part_name">CARTON PART NO.</option>
            <option value="type_carton">TYPE_CARTONS</option>
            <option value="lot_no">LOT (FIFO)</option>
            <option value="location_name">LOCATION</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={`${fieldCls} font-semibold`}
          >
            <option value="ALL">Type: ทั้งหมด</option>
            {typeOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="พิมพ์คำค้นหาตามคอลัมน์ที่เลือก..."
            className={`${fieldCls} flex-1 min-w-[200px]`}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className={`${fieldCls} font-semibold`}
          >
            <option value="ALL">สถานะ: ทั้งหมด</option>
            <option value="READY">พร้อมใช้</option>
            <option value="LOW">ใกล้หมด (≤ 3)</option>
            <option value="EMPTY">หมดสต๊อก (0)</option>
          </select>

          <div className="flex items-center gap-3 ml-auto">
            <span className="text-xs font-bold text-slate-400">
              SHOWING:{' '}
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-700">
                {displayedRows.length}
              </span>
            </span>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download size={16} /> Export Excel
            </button>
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
                className={`border-b ${
                  darkMode
                    ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                    : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                }`}
              >
                <th className="py-3.5 px-4">
                  <button type="button" onClick={() => handleSort('part_name')} className={thBtnCls}>
                    CARTON PART NO. {renderSortIcon('part_name')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('type_carton')}
                    className={thBtnCls}
                  >
                    TYPE_CARTONS {renderSortIcon('type_carton')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button type="button" onClick={() => handleSort('lot_no')} className={thBtnCls}>
                    LOT (FIFO) {renderSortIcon('lot_no')}
                  </button>
                </th>
                <th className="py-3.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('location_name')}
                    className={thBtnCls}
                  >
                    LOCATION {renderSortIcon('location_name')}
                  </button>
                </th>
                <th className="py-3.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('qty_balance')}
                    className={`${thBtnCls} justify-end w-full`}
                  >
                    QTY {renderSortIcon('qty_balance')}
                  </button>
                </th>
                <th className="py-3.5 px-4 text-center">STATUS</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
              }`}
            >
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    ไม่พบรายการสต๊อกตามเงื่อนไขที่ค้นหา
                  </td>
                </tr>
              ) : (
                displayedRows.map((row, idx) => {
                  const qty = Number(row.qty_balance) || 0
                  const rowKey = `${row.part_name}-${row.lot_no}-${row.location_name}-${idx}`
                  return (
                    <tr
                      key={rowKey}
                      className={darkMode ? 'hover:bg-slate-700/35' : 'hover:bg-slate-50/80'}
                    >
                      <td className="py-3.5 px-4 font-bold">
                        <div className="flex items-center gap-2">
                          <span>{row.part_name}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(rowKey, row.part_name)}
                            className={`px-2 py-0.5 text-xs font-normal border rounded-md inline-flex items-center gap-1 cursor-pointer ${
                              darkMode
                                ? 'border-slate-600 text-slate-300 hover:bg-slate-700'
                                : 'border-slate-200 text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            {copiedId === rowKey ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                            Copy
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">{getRowTypeCarton(row)}</td>
                      <td className="py-3.5 px-4 font-mono text-xs">{row.lot_no || '-'}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700">
                          {row.location_name || '-'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold">
                        {qty.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            qty <= 0
                              ? 'bg-rose-100 text-rose-700'
                              : qty <= 3
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {qty <= 0 ? 'หมดสต๊อก' : qty <= 3 ? 'ใกล้หมด' : 'พร้อมใช้'}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
