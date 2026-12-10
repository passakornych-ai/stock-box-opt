'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Search, MapPin, Package } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

const normalizeLoc = (val: any) =>
  String(val ?? '')
    .trim()
    .toUpperCase()

const getLocName = (l: any, idx: number) =>
  String(l?.location_name || l?.location || l?.name || `LOC-${idx + 1}`).trim()

const getLocZone = (l: any, locName: string) => {
  const explicit = String(l?.zone || l?.area || l?.rack || '').trim()
  if (explicit) return explicit
  const match = locName.match(/^[A-Za-z]+/)
  return match ? match[0].toUpperCase() : 'ทั่วไป'
}

const getStockQty = (r: any) => {
  const n = Number(r?.qty_balance ?? r?.qty ?? 0)
  return Number.isFinite(n) ? n : 0
}

export default function LocationsMapPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [locationsRows, setLocationsRows] = useState<any[]>([])
  const [stockRows, setStockRows] = useState<any[]>([])

  const [zoneFilter, setZoneFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')
    const [selectedLoc, setSelectedLoc] = useState<{
    name: string
    zone: string
    items: any[]
    totalQty: number
    isOccupied: boolean
  } | null>(null)


  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadLocationsData = async () => {
    setLoading(true)
    const [{ data: locs, error: locErr }, { data: st, error: stErr }, { count }] =
      await Promise.all([
        supabase.from('locations').select('*'),
        supabase.from('stock_box').select('*'),
        supabase
          .from('pending_transactions')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'PENDING'),
      ])

    if (locErr) {
      setToast({ msg: `โหลดตาราง locations ไม่สำเร็จ: ${locErr.message}`, type: 'error' })
    } else if (locs) {
      setLocationsRows(locs)
    }

    if (stErr) {
      setToast({ msg: `โหลดตาราง stock_box ไม่สำเร็จ: ${stErr.message}`, type: 'error' })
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
    loadLocationsData()

    return unsubscribe
  }, [router])

  const stockByLocation = useMemo(() => {
    const map = new Map<string, { items: any[]; totalQty: number }>()

    stockRows.forEach((r) => {
      const qty = getStockQty(r)
      if (qty <= 0) return

      const key = normalizeLoc(r?.location_name ?? r?.location)
      if (!key || key === '-') return

      const current = map.get(key) || { items: [], totalQty: 0 }
      current.items.push(r)
      current.totalQty += qty
      map.set(key, current)
    })

    return map
  }, [stockRows])

  const enrichedLocations = useMemo(() => {
    const base = locationsRows.map((l, idx) => {
      const name = getLocName(l, idx)
      const key = normalizeLoc(name)
      const zone = getLocZone(l, name)
      const matched = stockByLocation.get(key) || { items: [], totalQty: 0 }
      const isOccupied = matched.totalQty > 0

      return {
        id: String(l?.location_id ?? l?.id ?? `${key}-${idx}`),
        name,
        key,
        zone,
        items: matched.items,
        totalQty: matched.totalQty,
        isOccupied,
      }
    })

    // หากมี location_name ใน stock_box ที่ไม่อยู่ในตาราง locations ให้รวมแสดงด้วย
    const existingKeys = new Set(base.map((b) => b.key))
    stockByLocation.forEach((val, key) => {
      if (!existingKeys.has(key)) {
        const displayName = String(val.items[0]?.location_name || key).trim()
        base.push({
          id: `extra-${key}`,
          name: displayName,
          key,
          zone: getLocZone(null, displayName),
          items: val.items,
          totalQty: val.totalQty,
          isOccupied: val.totalQty > 0,
        })
      }
    })

    return base
  }, [locationsRows, stockByLocation])

  const zoneOptions = useMemo(() => {
    const set = new Set<string>()
    enrichedLocations.forEach((l) => {
      if (l.zone) set.add(l.zone)
    })
    return Array.from(set).sort()
  }, [enrichedLocations])

  const summaryStats = useMemo(() => {
    const total = enrichedLocations.length
    const occupied = enrichedLocations.filter((l) => l.isOccupied).length
    const available = Math.max(0, total - occupied)
    return { total, occupied, available }
  }, [enrichedLocations])

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    return enrichedLocations.filter((loc) => {
      if (zoneFilter !== 'ALL' && loc.zone !== zoneFilter) return false
      if (statusFilter === 'OCCUPIED' && !loc.isOccupied) return false
      if (statusFilter === 'EMPTY' && loc.isOccupied) return false

      if (q) {
        const matchLoc = loc.name.toLowerCase().includes(q) || loc.zone.toLowerCase().includes(q)
        const matchPart = loc.items.some(
          (it) =>
            String(it?.part_name || '')
              .toLowerCase()
              .includes(q) ||
            String(it?.type_carton || '')
              .toLowerCase()
              .includes(q) ||
            String(it?.lot_no || '')
              .toLowerCase()
              .includes(q)
        )
        if (!matchLoc && !matchPart) return false
      }

      return true
    })
  }, [enrichedLocations, zoneFilter, statusFilter, searchQuery])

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
          onRefresh={loadLocationsData}
          refreshing={loading}
        />

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 uppercase mb-2">
              TOTAL LOCATIONS
            </div>
            <div className="text-3xl font-extrabold text-sky-600">
              {summaryStats.total.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">ช่องจัดเก็บทั้งหมดในผังคลัง</div>
          </div>

          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 uppercase mb-2">OCCUPIED</div>
            <div className="text-3xl font-extrabold text-emerald-600">
              {summaryStats.occupied.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">ช่องที่มีสต๊อกกล่องจัดเก็บอยู่</div>
          </div>

          <div className={cardCls}>
            <div className="text-xs font-bold text-slate-400 uppercase mb-2">
              AVAILABLE / EMPTY
            </div>
            <div className="text-3xl font-extrabold text-indigo-600">
              {summaryStats.available.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 mt-1">ช่องว่างพร้อมรับกล่องเข้าเก็บ</div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className={`${cardCls} mb-5`}>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className={`${fieldCls} font-semibold`}
            >
              <option value="ALL">Zone: ทั้งหมด</option>
              {zoneOptions.map((z) => (
                <option key={z} value={z}>
                  Zone: {z}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${fieldCls} font-semibold`}
            >
              <option value="ALL">สถานะช่อง: ทั้งหมด</option>
              <option value="OCCUPIED">มีสต๊อก (Occupied)</option>
              <option value="EMPTY">ว่าง (Empty)</option>
            </select>

            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ Location หรือรหัส Part..."
                className={`${fieldCls} w-full pl-9`}
              />
            </div>

            <div className="ml-auto text-xs font-bold text-slate-400">
              SHOWING:{' '}
              <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-700">
                {filteredLocations.length}
              </span>
            </div>
          </div>
        </div>

        {/* Location Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredLocations.length === 0 ? (
            <div className={`${cardCls} col-span-full text-center text-xs text-slate-400 py-10`}>
              {loading ? 'กำลังโหลดผัง Location...' : 'ไม่พบช่อง Location ตามเงื่อนไข'}
            </div>
          ) : (
            filteredLocations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedLoc(loc)}
                className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
                  loc.isOccupied
                    ? darkMode
                      ? 'bg-emerald-950/30 border-emerald-700/70 hover:border-emerald-500'
                      : 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400'
                    : darkMode
                    ? 'bg-slate-800/80 border-slate-700/80 hover:border-slate-500'
                    : 'bg-white border-slate-200/80 hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="font-mono font-extrabold text-sm">{loc.name}</span>
                  <MapPin
                    size={15}
                    className={loc.isOccupied ? 'text-emerald-600' : 'text-slate-400'}
                  />
                </div>

                {loc.isOccupied ? (
                  <div className="space-y-1 mt-2">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <span>มีสต๊อก ({loc.items.length} รายการ)</span>
                      <span className="font-extrabold">{loc.totalQty} กล่อง</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {loc.items
                        .map((it) => `${it?.part_name || '-'} (${getStockQty(it)})`)
                        .join(', ')}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 mt-1">ว่าง</div>
                )}
              </button>
            ))
          )}
        </div>

        {/* Detail Modal when clicking a Location card */}
        {selectedLoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
            <div
              className={`w-full max-w-xl rounded-2xl border p-6 shadow-2xl ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-100'
                  : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200/70 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <Package size={18} className="text-emerald-600" />
                  <div>
                    <h2 className="text-base font-extrabold font-mono">{selectedLoc.name}</h2>
                    <p className="text-xs text-slate-400">
                      Zone: {selectedLoc.zone} • ยอดรวม: {selectedLoc.totalQty} กล่อง
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    selectedLoc.isOccupied
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {selectedLoc.isOccupied ? 'มีสต๊อก' : 'ว่าง'}
                </span>
              </div>

              {selectedLoc.items.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  ช่องนี้ยังไม่มีสต๊อกคงเหลือ
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {selectedLoc.items.map((it: any, idx: number) => (
                    <div
                      key={it?.stock_box_id || idx}
                      className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                        darkMode
                          ? 'bg-slate-900/60 border-slate-700'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm">{it?.part_name || '-'}</div>
                        <div className="text-slate-400">
                          Type Carton: {it?.type_carton || '-'} • Lot: {it?.lot_no || '-'}
                        </div>
                      </div>
                      <div className="text-right font-extrabold text-sm text-emerald-600">
                        {getStockQty(it)} กล่อง
                      </div>
                    </div>
                  ))}
                </div>
              )}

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

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}
