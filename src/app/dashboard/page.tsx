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

type SortField = 'part_name' | 'type_carton' | 'lot_no' | 'location_name' | 'qty_balance' | 'status'

export default function DashboardPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [stocks, setStocks] = useState<StockBoxRow[]>([])
  const [outOfListQty, setOutOfListQty] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [searchCol, setSearchCol] = useState('ALL')
  const [searchText, setSearchText] = useState('')
  const [cartonGroupFilter, setCartonGroupFilter] = useState<'ALL' | 'IN_SYSTEM' | 'OUT_OF_LIST'>(
    'ALL'
  )
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [sortField, setSortField] = useState<SortField>('lot_no')
  const [sortAsc, setSortAsc] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    const [{ data: sbData }, { count }, { data: outTx }] = await Promise.all([
      supabase
        .from('stock_box')
        .select('*')
        .order('lot_no', { ascending: true })
        .order('part_name', { ascending: true }),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
      supabase
        .from('pending_transactions')
        .select('qty, sub_type, status')
        .eq('sub_type', 'กล่องนอกรายการ')
        .neq('status', 'REJECTED'),
    ])

    if (sbData) setStocks(sbData as StockBoxRow[])
    setPendingCount(count || 0)

    const sumOut = (outTx || []).reduce((acc: number, row: any) => acc + (Number(row.qty) || 0), 0)
    setOutOfListQty(sumOut)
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
    loadData()

    return unsubscribe
  }, [router])

  const outOfListParts = useMemo(() => {
    return new Set(
      stocks
        .filter((r) => (r.type_carton || '').includes('นอกรายการ'))
        .map((r) => r.part_name)
    )
  }, [stocks])

  const isOutOfListRow = (row: StockBoxRow) => {
    return (
      (row.type_carton || '').includes('นอกรายการ') || outOfListParts.has(row.part_name)
    )
  }

  const stats = useMemo(() => {
    const inSystemRows = stocks.filter((r) => !isOutOfListRow(r))
    const totalBoxes = inSystemRows.length
    const totalQty = inSystemRows.reduce((acc, r) => acc + (r.qty_balance || 0), 0)
    const activeLocations = new Set(
      stocks.filter((r) => r.qty_balance > 0).map((r) => r.location_name)
    ).size
    const outQtyFromStock = stocks
      .filter((r) => isOutOfListRow(r))
      .reduce((acc, r) => acc + (r.qty_balance || 0), 0)

    return {
      totalBoxes,
      totalQty,
      activeLocations,
      outQty: outOfListQty > 0 ? outOfListQty : outQtyFromStock,
    }
  }, [stocks, outOfListQty, outOfListParts])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev)
    } else {
      setSortField(field)
      setSortAsc(true)
    }
  }

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown size={13} className="opacity-45" />
    return sortAsc ? <ArrowUp size={13} /> : <ArrowDown size={13} />
  }

  const filteredRows = useMemo(() => {
    const filtered = stocks.filter((row) => {
      if (cartonGroupFilter === 'IN_SYSTEM' && isOutOfListRow(row)) return false
      if (cartonGroupFilter === 'OUT_OF_LIST' && !isOutOfListRow(row)) return false
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false

      if (!searchText.trim()) return true
      const q = searchText.toLowerCase()
      if (searchCol === 'ALL') {
        return (
          row.part_name.toLowerCase().includes(q) ||
          (row.type_carton || '').toLowerCase().includes(q) ||
          row.lot_no.toLowerCase().includes(q) ||
          row.location_name.toLowerCase().includes(q)
        )
      }
      return String((row as any)[searchCol] || '')
        .toLowerCase()
        .includes(q)
    })

    return [...filtered].sort((a, b) => {
      if (sortField === 'qty_balance') {
        const nA = Number(a.qty_balance) || 0
        const nB = Number(b.qty_balance) || 0
        return sortAsc ? nA - nB : nB - nA
      }
      const sA = String((a as any)[sortField] ?? '').toLowerCase()
      const sB = String((b as any)[sortField] ?? '').toLowerCase()
      if (sA < sB) return sortAsc ? -1 : 1
      if (sA > sB) return sortAsc ? 1 : -1
      return 0
    })
  }, [stocks, cartonGroupFilter, statusFilter, searchText, searchCol, sortField, sortAsc, outOfListParts])

  const handleCopy = (val: string, id: string) => {
    navigator.clipboard.writeText(val)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1200)
  }

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(
      filteredRows.map((r) => ({
        'CARTON PART NO.': r.part_name,
        TYPE_CARTONS: r.type_carton || '-',
        GROUP_TYPE: isOutOfListRow(r) ? 'กล่องนอกรายการ' : 'กล่องในระบบ',
        LOT: r.lot_no,
        LOCATION: r.location_name,
        QTY: r.qty_balance,
        STATUS: r.status,
      }))
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'StockBox_FIFO')
    XLSX.writeFile(wb, `StockBox_FIFO_${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  const cardClass = `p-5 rounded-2xl border transition ${
    darkMode
      ? 'bg-slate-800/90 border-slate-700/80'
      : 'bg-white border-slate-200/80 shadow-2xs'
  }`

  const fieldClass = `px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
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
          onRefresh={loadData}
          refreshing={loading}
        />

        {/* กรอบสีเหลือง: สรุปยอด + แยกจำนวนกล่องนอกรายการ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <div className={cardClass}>
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 mb-2">
              <span>TOTAL BOXES</span>
              <span className="w-2 h-2 rounded-full bg-sky-500" />
            </div>
            <div className="text-3xl font-extrabold mb-1">
              {stats.totalBoxes.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              จำนวนรายการกล่องในระบบ
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 mb-2">
              <span>TOTAL QTY BALANCE</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <div className="text-3xl font-extrabold text-emerald-600 mb-1">
              {stats.totalQty.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ยอดรวมจำนวนกล่องในระบบ
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 mb-2">
              <span>OUT OF LIST QTY</span>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            </div>
            <div className="text-3xl font-extrabold text-rose-500 mb-1">
              {stats.outQty.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              จำนวนกล่องนอกรายการ
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 mb-2">
              <span>ACTIVE LOCATIONS</span>
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
            </div>
            <div className="text-3xl font-extrabold text-indigo-600 mb-1">
              {stats.activeLocations.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ช่องจัดเก็บที่มีสต๊อกอยู่
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex justify-between items-center text-xs font-bold text-slate-400 mb-2">
              <span>LAST SYNC</span>
              <span className="w-2 h-2 rounded-full bg-orange-500" />
            </div>
            <div className="text-3xl font-extrabold text-orange-500 mb-1">
              {pendingCount.toLocaleString()}
            </div>
            <div className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              รออนุมัติ
            </div>
          </div>
        </div>

        {/* กรอบสีส้ม: ตัวกรองค้นหา + Type กล่องในระบบ / กล่องนอกรายการ */}
        <div
          className={`p-4 sm:p-5 rounded-2xl border mb-5 flex flex-wrap items-center gap-3 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <select
            value={searchCol}
            onChange={(e) => setSearchCol(e.target.value)}
            className={`${fieldClass} font-medium`}
          >
            <option value="ALL">ALL COLUMNS</option>
            <option value="part_name">CARTON PART NO.</option>
            <option value="type_carton">TYPE_CARTONS</option>
            <option value="lot_no">LOT</option>
            <option value="location_name">LOCATION</option>
          </select>

          <select
            value={cartonGroupFilter}
            onChange={(e) => setCartonGroupFilter(e.target.value as any)}
            className={`${fieldClass} font-semibold`}
          >
            <option value="ALL">Type: ทั้งหมด</option>
            <option value="IN_SYSTEM">กล่องในระบบ</option>
            <option value="OUT_OF_LIST">กล่องนอกรายการ</option>
          </select>

          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="พิมพ์คำค้นหาตามคอลัมน์ที่เลือก..."
            className={`${fieldClass} flex-1 min-w-[200px]`}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${fieldClass} font-medium`}
          >
            <option value="ALL">สถานะ: ทั้งหมด</option>
            <option value="พร้อมใช้">พร้อมใช้</option>
            <option value="หมด">หมด</option>
          </select>

          <div className="flex items-center gap-3 ml-auto">
            <span className="text-xs font-bold text-slate-400">
              SHOWING:{' '}
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-700">
                {filteredRows.length}
              </span>
            </span>
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download size={16} /> Export Excel
            </button>
          </div>
        </div>

        {/* กรอบสีน้ำเงิน: ตารางกดเรียงข้อมูลได้ */}
        <div
          className={`rounded-2xl border overflow-x-auto ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <table className="w-full text-left border-collapse">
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
                <th className="py-3.5 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className={`${thBtnCls} justify-center w-full`}
                  >
                    STATUS {renderSortIcon('status')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody
              className={`divide-y text-sm ${
                darkMode ? 'divide-slate-700/70' : 'divide-slate-100'
              }`}
            >
              {filteredRows.map((row) => (
                <tr
                  key={row.stock_box_id}
                  className={darkMode ? 'hover:bg-slate-700/35' : 'hover:bg-slate-50/80'}
                >
                  <td className="py-3.5 px-4 font-bold">
                    <div className="flex items-center gap-2">
                      <span>{row.part_name}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(row.part_name, row.stock_box_id)}
                        className={`px-2 py-0.5 text-xs font-medium border rounded-md flex items-center gap-1 transition cursor-pointer ${
                          darkMode
                            ? 'border-slate-600 text-slate-300 hover:bg-slate-700'
                            : 'border-slate-200 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {copiedId === row.stock_box_id ? (
                          <Check size={12} className="text-emerald-600" />
                        ) : (
                          <Copy size={12} />
                        )}
                        Copy
                      </button>
                    </div>
                  </td>
                  <td className={`py-3.5 px-4 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    <div className="flex items-center gap-2">
                      <span>{row.type_carton || '-'}</span>
                      {isOutOfListRow(row) && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-700">
                          กล่องนอกรายการ
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono">{row.lot_no}</td>
                  <td className="py-3.5 px-4">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold text-xs border border-indigo-100">
                      {row.location_name}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold">
                    {row.qty_balance.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                        row.status === 'พร้อมใช้'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {row.status}
                    </span>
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
