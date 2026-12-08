'use client'
import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { SessionUser, StockBoxRow } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'

const supabase = createClient()


export default function LocationsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [stocks, setStocks] = useState<StockBoxRow[]>([])
  const [allLocations, setAllLocations] = useState<string[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [slotFilter, setSlotFilter] = useState<'ALL' | 'OCCUPIED' | 'EMPTY'>('ALL')
  const [searchLoc, setSearchLoc] = useState('')

  const loadLocations = async () => {
    setLoading(true)
    const [{ data: sb }, { data: locs }, { count }] = await Promise.all([
      supabase.from('stock_box').select('*').order('location_name'),
      supabase.from('locations').select('location_name').order('location_name'),
      supabase
        .from('pending_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'PENDING'),
    ])

    if (sb) setStocks(sb as StockBoxRow[])
    setPendingCount(count || 0)

    const locSet = new Set<string>()
    ;(locs || []).forEach((l: any) => {
      if (l.location_name) locSet.add(String(l.location_name).trim())
    })
    ;(sb || []).forEach((r: any) => {
      if (r.location_name) locSet.add(String(r.location_name).trim())
    })
    setAllLocations(Array.from(locSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })))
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
    loadLocations()

    return unsubscribe
  }, [router])

  const slotCards = useMemo(() => {
    return allLocations.map((locName) => {
      const rowsInLoc = stocks.filter(
        (r) => r.location_name === locName && (Number(r.qty_balance) || 0) > 0
      )
      const boxCount = rowsInLoc.length
      const totalQty = rowsInLoc.reduce((acc, r) => acc + (Number(r.qty_balance) || 0), 0)
      return {
        location_name: locName,
        boxCount,
        totalQty,
        occupied: totalQty > 0,
      }
    })
  }, [allLocations, stocks])

  const totalSlots = slotCards.length
  const occupiedSlots = slotCards.filter((s) => s.occupied).length
  const availableSlots = totalSlots - occupiedSlots

  const filteredSlots = useMemo(() => {
    return slotCards.filter((s) => {
      if (slotFilter === 'OCCUPIED' && !s.occupied) return false
      if (slotFilter === 'EMPTY' && s.occupied) return false
      if (!searchLoc.trim()) return true
      return s.location_name.toLowerCase().includes(searchLoc.trim().toLowerCase())
    })
  }, [slotCards, slotFilter, searchLoc])

  const cardCls = `p-5 rounded-2xl border flex items-center justify-between transition ${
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
          onRefresh={loadLocations}
          refreshing={loading}
        />

        <div className="mb-5">
          <h1 className="text-lg font-extrabold tracking-tight">LOCATION MATRIX • LIVE</h1>
          <p className={`text-xs mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            ผังแสดงสถานะช่องจัดเก็บกล่องเปล่าแบบเรียลไทม์
          </p>
        </div>

        {/* 3 การ์ดด้านบนแบบฝั่งขวามือ รูปที่ 4 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          <div className={cardCls}>
            <div>
              <div className="text-xs font-bold text-slate-400 mb-1">TOTAL SLOTS</div>
              <div className="text-3xl font-extrabold">{totalSlots}</div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
              ALL
            </span>
          </div>

          <div className={cardCls}>
            <div>
              <div className="text-xs font-bold text-slate-400 mb-1">OCCUPIED SLOTS</div>
              <div className="text-3xl font-extrabold text-emerald-600">{occupiedSlots}</div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              มีของ
            </span>
          </div>

          <div className={cardCls}>
            <div>
              <div className="text-xs font-bold text-slate-400 mb-1">AVAILABLE SLOTS</div>
              <div className="text-3xl font-extrabold text-sky-600">{availableSlots}</div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
              ว่าง
            </span>
          </div>
        </div>

        {/* แถบปุ่มกรอง + ช่องค้นหาชื่อช่อง */}
        <div
          className={`p-4 rounded-2xl border mb-5 flex flex-wrap items-center justify-between gap-3 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <div className="flex items-center gap-2">
            {[
              { key: 'ALL', label: 'ทั้งหมด' },
              { key: 'OCCUPIED', label: 'มีของ' },
              { key: 'EMPTY', label: 'ว่าง' },
            ].map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setSlotFilter(btn.key as any)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  slotFilter === btn.key
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : darkMode
                    ? 'bg-slate-900/60 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={searchLoc}
            onChange={(e) => setSearchLoc(e.target.value)}
            placeholder="ค้นหาชื่อช่อง เช่น TA201/1..."
            className={`px-4 py-2 rounded-xl border text-sm outline-none min-w-[220px] ${
              darkMode
                ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-sky-500'
                : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-sky-500'
            }`}
          />
        </div>

        {/* กริดช่องจัดเก็บแบบฝั่งขวามือ รูปที่ 4 */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {filteredSlots.map((slot) => (
            <div
              key={slot.location_name}
              className={`p-4 rounded-2xl border transition ${
                slot.occupied
                  ? darkMode
                    ? 'bg-emerald-950/25 border-emerald-700/60'
                    : 'bg-emerald-50/50 border-emerald-200/90'
                  : darkMode
                  ? 'bg-slate-800/70 border-slate-700/70 opacity-80'
                  : 'bg-white border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span
                  className={`font-extrabold text-sm ${
                    slot.occupied
                      ? darkMode
                        ? 'text-emerald-300'
                        : 'text-emerald-800'
                      : 'text-slate-500'
                  }`}
                >
                  {slot.location_name}
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    slot.occupied ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
              </div>

              {slot.occupied ? (
                <div className={`text-xs ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {slot.boxCount} รายการ • <strong>{slot.totalQty}</strong> กล่อง
                </div>
              ) : (
                <div className="text-[11px] font-bold tracking-wider uppercase text-slate-400">
                  EMPTY
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
