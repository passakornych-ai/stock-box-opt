'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Download, ArrowUpDown } from 'lucide-react'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type SortKey = 'part_name' | 'type_carton' | 'lot_no' | 'location_name' | 'qty_balance'

const getStockBoxId = (r: any, idx: number) =>
  String(r?.stock_box_id || r?.id || `row-${idx}`)

const getPartName = (r: any) => String(r?.part_name || '-').trim()

const getTypeCarton = (r: any) => String(r?.type_carton || '-').trim()

const getTypeCategory = (r: any) => String(r?.type || '').trim()

const getLotNo = (r: any) => String(r?.lot_no || '-').trim()

const getLocation = (r: any) => String(r?.location_name || '-').trim()

const getQtyBalance = (r: any) => {
  const num = Number(r?.qty_balance ?? 0)
  return Number.isFinite(num) ? num : 0
}

const getStatusText = (r: any) => {
  if (r?.status) return String(r.status).trim()
  return getQtyBalance(r) > 0 ? 'พร้อมใช้' : 'หมด'
}

export default function StockPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [stockRows, setStockRows] = useState<any[]>([])
  const [searchColumn, setSearchColumn] = useState<string>('ALL')
  const [typeFilter, setTypeFilter] = useState<string>('ALL')
    const [statusFilter, setStatusFilter] = useState<string>('AVAILABLE')

  const [searchQuery, setSearchQuery] = useState<string>('')
  const [sortKey, setSortKey] = useState<SortKey>('part_name')
  const [sortAsc, setSortAsc] = useState<boolean>(true)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadStockData = async () => {
    setLoading(true)
    const [{ data: st, error: stErr }, { count }] = await Promise.all([
      supabase.from('stock_box').select('*').order('created_at', { ascending: false }),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])

    if (stErr) {
      setToast({ msg: `โหลดข้อมูล stock_box ไม่สำเร็จ: ${stErr.message}`, type: 'error' })
    } else if (st) {
      setStockRows(st)
    }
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
    loadStockData()

    return unsubscribe
  }, [router])

  const typeOptions = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => {
      const cat = getTypeCategory(r)
      const carton = getTypeCarton(r)
      if (cat && cat !== '-') set.add(cat)
      if (carton && carton !== '-') set.add(carton)
    })
    return Array.from(set).sort()
  }, [stockRows])

  const statusOptions = useMemo(() => {
    const set = new Set<string>()
    stockRows.forEach((r) => {
      const st = getStatusText(r)
      if (st) set.add(st)
    })
    return Array.from(set)
  }, [stockRows])

  const kpiStats = useMemo(() => {
    const totalBoxes = stockRows.length
    const totalQtyBalance = stockRows.reduce((sum, r) => sum + getQtyBalance(r), 0)
    const outOfListQty = stockRows
      .filter((r) => {
        const cat = getTypeCategory(r).toLowerCase()
        const st = getStatusText(r).toLowerCase()
        return cat.includes('นอกรายการ') || st.includes('นอกรายการ')
      })
      .reduce((sum, r) => sum + getQtyBalance(r), 0)

    const activeLocSet = new Set<string>()
    stockRows.forEach((r) => {
      const loc = getLocation(r)
      if (loc && loc !== '-' && getQtyBalance(r) > 0) {
        activeLocSet.add(loc.toUpperCase())
      }
    })

    return {
      totalBoxes,
      totalQtyBalance,
      outOfListQty,
      activeLocations: activeLocSet.size,
    }
  }, [stockRows])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const list = stockRows.filter((r) => {
      const part = getPartName(r)
      const carton = getTypeCarton(r)
      const cat = getTypeCategory(r)
      const lot = getLotNo(r)
      const loc = getLocation(r)
      const status = getStatusText(r)

      if (typeFilter !== 'ALL' && carton !== typeFilter && cat !== typeFilter) {
        return false
      }

      if (statusFilter !== 'ALL' && status !== statusFilter) {
        return false
      }

      if (q) {
        if (searchColumn === 'part_name') return part.toLowerCase().includes(q)
        if (searchColumn === 'type_carton') return carton.toLowerCase().includes(q)
        if (searchColumn === 'lot_no') return lot.toLowerCase().includes(q)
        if (searchColumn === 'location_name') return loc.toLowerCase().includes(q)
        if (searchColumn === 'status') return status.toLowerCase().includes(q)

        return (
          part.toLowerCase().includes(q) ||
          carton.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          lot.toLowerCase().includes(q) ||
          loc.toLowerCase().includes(q) ||
          status.toLowerCase().includes(q) ||
          getStockBoxId(r, 0).toLowerCase().includes(q)
        )
      }

      return true
    })

    return list.sort((a, b) => {
      if (sortKey === 'qty_balance') {
        return sortAsc
          ? getQtyBalance(a) - getQtyBalance(b)
          : getQtyBalance(b) - getQtyBalance(a)
      }
      const va =
        sortKey === 'part_name'
          ? getPartName(a)
          : sortKey === 'type_carton'
          ? getTypeCarton(a)
          : sortKey === 'lot_no'
          ? getLotNo(a)
          : getLocation(a)
      const vb =
        sortKey === 'part_name'
          ? getPartName(b)
          : sortKey === 'type_carton'
          ? getTypeCarton(b)
          : sortKey === 'lot_no'
          ? getLotNo(b)
          : getLocation(b)
      return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va)
    })
  }, [stockRows, searchQuery, searchColumn, typeFilter, statusFilter, sortKey, sortAsc])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(key)
      setSortAsc(true)
    }
  }

  const handleExportExcel = () => {
    if (filteredRows.length === 0) {
      setToast({ msg: 'ไม่มีข้อมูลสต๊อกสำหรับ Export', type: 'error' })
      return
    }
    const rows = filteredRows.map((r, idx) => ({
      STOCK_BOX_ID: getStockBoxId(r, idx),
      CARTON_PART_NO: getPartName(r),
      TYPE_CARTONS: getTypeCarton(r),
      TYPE: getTypeCategory(r) || '-',
      LOT_FIFO: getLotNo(r),
      LOCATION: getLocation(r),
      QTY: getQtyBalance(r),
      STATUS: getStatusText(r),
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'StockBox')
    XLSX.writeFile(wb, `stock-box-${new Date().toISOString().slice(0, 10)}.xlsx`)
    setToast({ msg: `Export Excel สำเร็จ (${rows.length} รายการ)`, type: 'success' })
  }

  const fieldCls = `px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-emerald-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-emerald-500'
  }`

  const cardCls = `rounded-2xl border p-5 ${
    darkMode
      ? 'bg-slate-800/90 border-slate-700/80'
      : 'bg-white border-slate-200/80 shadow-2xs'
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
          onRefresh={loadStockData}
          refreshing={loading}
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-2">
              <span>TOTAL BOXES</span>
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {kpiStats.totalBoxes.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">จำนวนรายการกล่องในระบบ</div>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-2">
              <span>TOTAL QTY BALANCE</span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
            <div className="text-3xl font-extrabold text-emerald-600">
              {kpiStats.totalQtyBalance.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">ยอดรวมจำนวนกล่องในระบบ</div>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-2">
              <span>OUT OF LIST QTY</span>
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            </div>
            <div className="text-3xl font-extrabold text-rose-600">
              {kpiStats.outOfListQty.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">จำนวนกล่องนอกรายการ</div>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-2">
              <span>ACTIVE LOCATIONS</span>
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            </div>
            <div className="text-3xl font-extrabold text-indigo-600">
              {kpiStats.activeLocations.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">ช่องจัดเก็บที่มีสต๊อกอยู่</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className={cardCls}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase mb-2">
              <span>PENDING APPROVAL</span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            </div>
            <div className="text-3xl font-extrabold text-amber-500">
              {pendingCount.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">รออนุมัติเข้าระบบ</div>
          </div>
        </div>

                {/* Filter & Table */}
        <div
          className={`rounded-2xl border p-5 sm:p-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-xs'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <select
              value={searchColumn}
              onChange={(e) => setSearchColumn(e.target.value)}
              className={`${fieldCls} font-semibold text-xs sm:text-sm`}
            >
              <option value="ALL">ALL COLUMNS</option>
              <option value="part_name">CARTON PART NO.</option>
              <option value="type_carton">TYPE_CARTONS</option>
              <option value="lot_no">LOT (FIFO)</option>
              <option value="location_name">LOCATION</option>
              <option value="status">STATUS</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className={`${fieldCls} text-xs sm:text-sm`}
            >
              <option value="ALL">Type: ทั้งหมด</option>
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className="relative flex-1 min-w-[200px]">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="พิมพ์คำค้นหา Part, Type, Lot หรือ Location..."
                className={`${fieldCls} w-full pl-9 text-xs sm:text-sm`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${fieldCls} font-semibold text-xs sm:text-sm`}
            >
              <option value="AVAILABLE">สถานะ: พร้อมใช้</option>
              <option value="ALL">สถานะ: ทั้งหมด</option>
              {statusOptions
                .filter((st) => st !== 'พร้อมใช้')
                .map((st) => (
                  <option key={st} value={st}>
                    สถานะ: {st}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3 pb-4 mb-2 border-b border-slate-100 dark:border-slate-700/70">
            <span className="text-xs font-medium text-slate-400">
              แสดงผล{' '}
              <strong className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300 font-bold">
                {filteredRows.length}
              </strong>{' '}
              รายการ
            </span>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 rounded-xl border border-emerald-200/90 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download size={14} /> Export Excel
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr
                  className={`border-b text-[11px] font-bold tracking-wider uppercase ${
                    darkMode
                      ? 'border-slate-700/80 text-slate-400 bg-slate-900/40'
                      : 'border-slate-200/70 text-slate-500 bg-slate-50/90'
                  }`}
                >
                  <th className="py-3 px-4 rounded-tl-xl">
                    <button
                      type="button"
                      onClick={() => handleSort('part_name')}
                      className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      CARTON PART NO. <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('type_carton')}
                      className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      TYPE_CARTONS <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('lot_no')}
                      className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      LOT (FIFO) <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('location_name')}
                      className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      LOCATION <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('qty_balance')}
                      className="inline-flex items-center gap-1 ml-auto hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      QTY <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-center rounded-tr-xl">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-slate-400">
                      {loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบรายการสต๊อกตามเงื่อนไขที่ค้นหา'}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, idx) => {
                    const qty = getQtyBalance(r)
                    const statusText = getStatusText(r)
                    const locText = getLocation(r)
                    const isReady = qty > 0
                    return (
                      <tr
                        key={getStockBoxId(r, idx)}
                        className={`transition-colors ${
                          darkMode ? 'hover:bg-slate-700/35' : 'hover:bg-sky-50/40'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-100">
                          {getPartName(r)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {getTypeCarton(r)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {getLotNo(r)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs">
                          {locText === '-' ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/70 font-bold text-slate-700 dark:text-slate-200">
                              {locText}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {qty.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                              isReady
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
                                : 'bg-slate-100 text-slate-500 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isReady ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {statusText}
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

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}
