'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { MapPin, Package, Search, X } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()

interface LocationCardData {
  location_name: string
  zone: string
  items: StockBoxRow[]
  totalQty: number
}

const getRowTypeCarton = (r: StockBoxRow) =>
  String((r as any).type_carton || (r as any).type_cartons || '-')

const getLocationName = (l: any) =>
  String(l?.location_name || l?.location || l?.name || '').trim()

export default function LocationsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [stockRows, setStockRows] = useState<StockBoxRow[]>([])
  const [locationsMaster, setLocationsMaster] = useState<any[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [zoneFilter, setZoneFilter] = useState('ALL')
  const [occupancyFilter, setOccupancyFilter] = useState<'ALL' | 'OCCUPIED' | 'EMPTY'>('ALL')
  const [searchText, setSearchText] = useState('')
  const [selectedLoc, setSelectedLoc] = useState<LocationCardData | null>(null)

  const loadLocationsData = async () => {
    setLoading(true)
    const [{ data: st }, { data: lm }, { count }] = await Promise.all([
      supabase.from('stock_box_fifo').select('*').gt('qty_balance', 0),
      supabase.from('locations').select('*'),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])
    if (st) setStockRows(st as StockBoxRow[])
    if (lm) setLocationsMaster(lm)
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
    loadLocationsData()

    return unsubscribe
  }, [router])

  const locationCards = useMemo<LocationCardData[]>(() => {
    const map = new Map<string, LocationCardData>()

    locationsMaster.forEach((l) => {
      const name = getLocationName(l).toUpperCase()
      if (!name) return
      const zone = name.slice(0, 2) || 'OTHER'
      map.set(name, {
        location_name: name,
        zone,
        items: [],
        totalQty: 0,
      })
    })

    stockRows.forEach((r) => {
      const name = String(r.location_name || '').trim().toUpperCase()
      if (!name) return
      const qty = Number(r.qty_balance) || 0
      if (qty <= 0) return

      const existing = map.get(name)
      if (existing) {
        existing.items.push(r)
        existing.totalQty += qty
      } else {
        map.set(name, {
          location_name: name,
          zone: name.slice(0, 2) || 'OTHER',
          items: [r],
          totalQty: qty,
        })
      }
    })

    return Array.from(map.values()).sort((a, b) =>
      a.location_name.localeCompare(b.location_name)
    )
  }, [locationsMaster, stockRows])

  const zoneOptions = useMemo(() => {
    const set = new Set<string>()
    locationCards.forEach((c) => set.add(c.zone))
    return Array.from(set).sort()
  }, [locationCards])

  const filteredLocations = useMemo(() => {
    return locationCards.filter((loc) => {
      if (zoneFilter !== 'ALL' && loc.zone !== zoneFilter) return false
      if (occupancyFilter === 'OCCUPIED' && loc.totalQty <= 0) return false
      if (occupancyFilter === 'EMPTY' && loc.totalQty > 0) return false

      if (!searchText.trim()) return true
      const q = searchText.toLowerCase()
      return (
        loc.location_name.toLowerCase().includes(q) ||
        loc.items.some(
          (it) =>
            (it.part_name || '').toLowerCase().includes(q) ||
            (it.lot_no || '').toLowerCase().includes(q)
        )
      )
    })
  }, [locationCards, zoneFilter, occupancyFilter, searchText])

  const occupiedCount = locationCards.filter((c) => c.totalQty > 0).length
  const emptyCount = locationCards.length - occupiedCount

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
          onRefresh={loadLocationsData}
          refreshing={loading}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div
            className={`p-5 rounded-2xl border ${
              darkMode
                ? 'bg-slate-800/90 border-slate-700/80'
                : 'bg-white border-slate-200/80 shadow-2xs'
            }`}
          >
            <div className="text-xs font-bold text-slate-400 mb-1">TOTAL LOCATIONS</div>
            <div className="text-3xl font-extrabold text-sky-600">{locationCards.length}</div>
            <div className="text-xs text-slate-400 mt-1">ช่องจัดเก็บทั้งหมดในผังคลัง</div>
          </div>

          <div
            className={`p-5 rounded-2xl border ${
              darkMode
                ? 'bg-slate-800/90 border-slate-700/80'
                : 'bg-white border-slate-200/80 shadow-2xs'
            }`}
          >
            <div className="text-xs font-bold text-slate-400 mb-1">OCCUPIED</div>
            <div className="text-3xl font-extrabold text-emerald-600">{occupiedCount}</div>
            <div className="text-xs text-slate-400 mt-1">ช่องที่มีสต๊อกกล่องจัดเก็บอยู่</div>
          </div>

          <div
            className={`p-5 rounded-2xl border ${
              darkMode
                ? 'bg-slate-800/90 border-slate-700/80'
                : 'bg-white border-slate-200/80 shadow-2xs'
            }`}
          >
            <div className="text-xs font-bold text-slate-400 mb-1">AVAILABLE / EMPTY</div>
            <div className="text-3xl font-extrabold text-indigo-600">{emptyCount}</div>
            <div className="text-xs text-slate-400 mt-1">ช่องว่างพร้อมรับกล่องเข้าเก็บ</div>
          </div>
        </div>

        <div
          className={`p-4 sm:p-5 rounded-2xl border mb-6 flex flex-wrap items-center gap-3 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className={`${fieldCls} font-semibold`}
          >
            <option value="ALL">Zone: ทั้งหมด</option>
            {zoneOptions.map((z) => (
              <option key={z} value={z}>
                Zone {z}
              </option>
            ))}
          </select>

          <select
            value={occupancyFilter}
            onChange={(e) => setOccupancyFilter(e.target.value as any)}
            className={`${fieldCls} font-semibold`}
          >
            <option value="ALL">สถานะช่อง: ทั้งหมด</option>
            <option value="OCCUPIED">มีสต๊อกอยู่</option>
            <option value="EMPTY">ช่องว่าง</option>
          </select>

          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาชื่อ Location หรือรหัส Part..."
              className={`${fieldCls} w-full pl-9`}
            />
          </div>

          <span className="text-xs font-bold text-slate-400 ml-auto">
            SHOWING:{' '}
            <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-700">
              {filteredLocations.length}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {filteredLocations.map((loc) => {
            const hasStock = loc.totalQty > 0
            return (
              <div
                key={loc.location_name}
                onClick={() => setSelectedLoc(loc)}
                className={`p-4 rounded-2xl border transition cursor-pointer ${
                  hasStock
                    ? darkMode
                      ? 'bg-emerald-950/25 border-emerald-700/60 hover:border-emerald-400'
                      : 'bg-white border-emerald-200 hover:border-emerald-500 shadow-2xs'
                    : darkMode
                    ? 'bg-slate-800/60 border-slate-700/70 hover:border-slate-500 opacity-75'
                    : 'bg-slate-50/80 border-slate-200/80 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span className="font-mono text-sm font-extrabold">{loc.location_name}</span>
                  <MapPin
                    size={14}
                    className={hasStock ? 'text-emerald-600' : 'text-slate-400'}
                  />
                </div>

                {hasStock ? (
                  <>
                    <div className="text-xl font-extrabold text-emerald-600">
                      {loc.totalQty.toLocaleString()}{' '}
                      <span className="text-xs font-normal text-slate-400">กล่อง</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 truncate">
                      {loc.items.length} รายการ ({loc.items[0]?.part_name})
                    </div>
                  </>
                ) : (
                  <div className="text-xs font-semibold text-slate-400 mt-3">ว่าง</div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {selectedLoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            className={`w-full max-w-xl rounded-2xl border p-6 shadow-2xl max-h-[85vh] flex flex-col ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200/70 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Package size={18} className="text-emerald-600" />
                <div>
                  <h2 className="text-base font-extrabold font-mono">
                    Location: {selectedLoc.location_name}
                  </h2>
                  <p className="text-xs text-slate-400">
                    รวมทั้งหมด {selectedLoc.totalQty.toLocaleString()} กล่อง ({selectedLoc.items.length}{' '}
                    รายการ)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              {selectedLoc.items.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  ช่องจัดเก็บนี้ยังไม่มีสต๊อกกล่อง
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr
                      className={`border-b text-xs font-bold uppercase ${
                        darkMode
                          ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                          : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                      }`}
                    >
                      <th className="py-2.5 px-3">CARTON PART</th>
                      <th className="py-2.5 px-3">TYPE</th>
                      <th className="py-2.5 px-3">LOT (FIFO)</th>
                      <th className="py-2.5 px-3 text-right">QTY</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    {selectedLoc.items.map((it, i) => (
                      <tr key={`${it.part_name}-${it.lot_no}-${i}`}>
                        <td className="py-2.5 px-3 font-bold">{it.part_name}</td>
                        <td className="py-2.5 px-3 text-xs">{getRowTypeCarton(it)}</td>
                        <td className="py-2.5 px-3 font-mono text-xs">{it.lot_no || '-'}</td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-emerald-600">
                          {Number(it.qty_balance).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-700 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLoc(null)}
                className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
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
