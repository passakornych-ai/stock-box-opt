'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown, MapPin, Package, Search, X } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type LocRowRecord = Record<string, unknown>

interface EnrichedLocation {
  id: string
  name: string
  key: string
  zone: string
  items: LocRowRecord[]
  totalQty: number
  isOccupied: boolean
}

interface DropdownOption {
  value: string
  label: string
}

interface SoftDropdownProps {
  id: string
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
  ariaLabel: string
  darkMode: boolean
  primaryTextColor: string
  mutedTextColor: string
  openMenuId: string | null
  setOpenMenuId: React.Dispatch<React.SetStateAction<string | null>>
}

function SoftDropdown({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  darkMode,
  primaryTextColor,
  mutedTextColor,
  openMenuId,
  setOpenMenuId,
}: SoftDropdownProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const isOpen = openMenuId === id

  useEffect(() => {
    if (!isOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId((prev) => (prev === id ? null : prev))
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId((prev) => (prev === id ? null : prev))
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [id, isOpen, setOpenMenuId])

  const selectedOption =
    options.find((opt) => opt.value === value) || options[0]

  return (
    <div ref={containerRef} className="relative min-w-[175px]">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        onClick={() => setOpenMenuId((prev) => (prev === id ? null : id))}
        style={{
          backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
          color: primaryTextColor,
          borderColor: isOpen
            ? '#38bdf8'
            : darkMode
            ? 'rgba(148, 163, 184, 0.22)'
            : 'rgba(203, 213, 225, 0.88)',
          boxShadow: isOpen
            ? '0 0 0 3px rgba(56, 189, 248, 0.16)'
            : darkMode
            ? 'none'
            : '0 2px 6px -3px rgba(15, 23, 42, 0.06)',
        }}
        className="w-full rounded-2xl border px-3.5 py-2.5 text-left text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer"
      >
        <span className="truncate">{selectedOption?.label || ''}</span>
        <ChevronDown
          size={16}
          style={{ color: mutedTextColor }}
          className={`shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          style={{
            backgroundColor: darkMode ? '#1e293b' : '#ffffff',
            borderColor: darkMode
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(203, 213, 225, 0.92)',
            boxShadow: darkMode
              ? '0 18px 38px -12px rgba(2, 6, 23, 0.85)'
              : '0 18px 38px -12px rgba(15, 23, 42, 0.16), 0 4px 12px -4px rgba(15, 23, 42, 0.06)',
          }}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-60 overflow-y-auto rounded-2xl border p-1.5"
        >
          {options.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value)
                  setOpenMenuId(null)
                }}
                style={{
                  backgroundColor: active
                    ? darkMode
                      ? 'rgba(14, 165, 233, 0.2)'
                      : '#e0f2fe'
                    : 'transparent',
                  color: active
                    ? darkMode
                      ? '#7dd3fc'
                      : '#0369a1'
                    : primaryTextColor,
                }}
                className={`w-full rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                  active
                    ? ''
                    : darkMode
                    ? 'hover:bg-slate-700/55'
                    : 'hover:bg-slate-100/85'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check size={14} className="shrink-0" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

const normalizeLoc = (val: unknown) =>
  String(val ?? '')
    .trim()
    .toUpperCase()

const getLocName = (l: LocRowRecord, idx: number) =>
  String(l?.location_name || l?.location || l?.name || `LOC-${idx + 1}`).trim()

const getLocZone = (l: LocRowRecord | null, locName: string) => {
  const explicit = String(l?.zone || l?.area || l?.rack || '').trim()
  if (explicit) return explicit
  const match = locName.match(/^[A-Za-z]+/)
  return match ? match[0].toUpperCase() : 'ทั่วไป'
}

const getStockQty = (r: LocRowRecord) => {
  const n = Number(r?.qty_balance ?? r?.qty ?? 0)
  return Number.isFinite(n) ? n : 0
}

export default function LocationsMapPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  const [locationsRows, setLocationsRows] = useState<LocRowRecord[]>([])
  const [stockRows, setStockRows] = useState<LocRowRecord[]>([])

  const [zoneFilter, setZoneFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [selectedLoc, setSelectedLoc] = useState<EnrichedLocation | null>(null)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const loadLocationsData = useCallback(async () => {
    setLoading(true)
    try {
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
        setToast({
          msg: `โหลดตาราง locations ไม่สำเร็จ: ${locErr.message}`,
          type: 'error',
        })
      } else if (locs) {
        setLocationsRows(locs as LocRowRecord[])
      }

      if (stErr) {
        setToast({
          msg: `โหลดตาราง stock_box ไม่สำเร็จ: ${stErr.message}`,
          type: 'error',
        })
      } else if (st) {
        setStockRows(st as LocRowRecord[])
      }

      setPendingCount(count || 0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setDarkMode(getSavedDarkMode())
    const unsubscribe = subscribeDarkMode(setDarkMode)

    const raw = localStorage.getItem('fifo_session_user')
    if (!raw) {
      router.push('/login')
      return unsubscribe
    }
    try {
      setUser(JSON.parse(raw) as SessionUser)
    } catch {
      router.push('/login')
      return unsubscribe
    }

    void loadLocationsData()

    return unsubscribe
  }, [router, loadLocationsData])

  const stockByLocation = useMemo(() => {
    const map = new Map<string, { items: LocRowRecord[]; totalQty: number }>()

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

  const enrichedLocations = useMemo<EnrichedLocation[]>(() => {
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

  const zoneOptions = useMemo<DropdownOption[]>(() => {
    const set = new Set<string>()
    enrichedLocations.forEach((l) => {
      if (l.zone) set.add(l.zone)
    })
    return [
      { value: 'ALL', label: 'Zone: ทั้งหมด' },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b))
        .map((z) => ({ value: z, label: `Zone: ${z}` })),
    ]
  }, [enrichedLocations])

  const statusOptions = useMemo<DropdownOption[]>(
    () => [
      { value: 'ALL', label: 'สถานะช่อง: ทั้งหมด' },
      { value: 'OCCUPIED', label: 'มีสต๊อก (Occupied)' },
      { value: 'EMPTY', label: 'ว่าง (Empty)' },
    ],
    []
  )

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
        const matchLoc =
          loc.name.toLowerCase().includes(q) || loc.zone.toLowerCase().includes(q)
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

  const softInputStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: primaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.22)'
      : 'rgba(203, 213, 225, 0.88)',
    boxShadow: darkMode
      ? 'none'
      : '0 1px 3px 0 rgba(15, 23, 42, 0.03) inset',
  }

  const softPillStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
    color: secondaryTextColor,
    borderColor: darkMode
      ? 'rgba(148, 163, 184, 0.2)'
      : 'rgba(203, 213, 225, 0.8)',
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <Navbar
          user={user}
          pendingCount={pendingCount}
          darkMode={darkMode}
          onToggleDark={() => setSavedDarkMode(!darkMode)}
          onRefresh={loadLocationsData}
          refreshing={loading}
        />

        {/* Summary Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(14, 165, 233, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #f2f9ff, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                TOTAL LOCATIONS
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(14,165,233,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#38bdf8' : '#0284c7' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {summaryStats.total.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              ช่องจัดเก็บทั้งหมดในผังคลัง
            </p>
          </div>

          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(16, 185, 129, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #f2fdf8, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                OCCUPIED
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#34d399' : '#059669' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {summaryStats.occupied.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              ช่องที่มีสต๊อกกล่องจัดเก็บอยู่
            </p>
          </div>

          <div
            style={{
              ...softCardStyle,
              backgroundImage: darkMode
                ? 'linear-gradient(160deg, rgba(99, 102, 241, 0.08), #1e293b)'
                : 'linear-gradient(160deg, #f5f6ff, #ffffff)',
            }}
            className="rounded-3xl border p-5 sm:p-6 hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: mutedTextColor }}
                className="text-[11px] font-extrabold uppercase tracking-wider"
              >
                AVAILABLE / EMPTY
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.65)]" />
            </div>
            <div
              style={{ color: darkMode ? '#818cf8' : '#4f46e5' }}
              className="mt-2.5 text-3xl font-black tracking-tight"
            >
              {summaryStats.available.toLocaleString()}
            </div>
            <p style={{ color: mutedTextColor }} className="mt-1 text-xs">
              ช่องว่างพร้อมรับกล่องเข้าเก็บ
            </p>
          </div>
        </section>

        {/* Filter Bar & Location Grid */}
        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 space-y-5 transition-all"
        >
          <div className="flex flex-wrap items-center gap-3">
            <SoftDropdown
              id="loc-zone-filter"
              value={zoneFilter}
              options={zoneOptions}
              onChange={setZoneFilter}
              ariaLabel="กรองตาม Zone"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
            />

            <SoftDropdown
              id="loc-status-filter"
              value={statusFilter}
              options={statusOptions}
              onChange={setStatusFilter}
              ariaLabel="กรองตามสถานะช่อง"
              darkMode={darkMode}
              primaryTextColor={primaryTextColor}
              mutedTextColor={mutedTextColor}
              openMenuId={openMenuId}
              setOpenMenuId={setOpenMenuId}
            />

            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={15}
                style={{ color: mutedTextColor }}
                className="absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อ Location หรือรหัส Part..."
                style={softInputStyle}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-emerald-400 transition"
              />
            </div>

            <div
              style={{ color: secondaryTextColor }}
              className="ml-auto inline-flex items-center gap-2 text-xs font-bold"
            >
              <span>SHOWING:</span>
              <span
                style={{
                  backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                  color: darkMode ? '#7dd3fc' : '#0369a1',
                }}
                className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-extrabold"
              >
                {filteredLocations.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredLocations.length === 0 ? (
              <div
                style={{
                  ...softPillStyle,
                  color: mutedTextColor,
                }}
                className="col-span-full rounded-2xl border text-center text-xs sm:text-sm font-bold py-12"
              >
                {loading
                  ? 'กำลังโหลดผัง Location...'
                  : 'ไม่พบช่อง Location ตามเงื่อนไข'}
              </div>
            ) : (
              filteredLocations.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSelectedLoc(loc)}
                  style={
                    loc.isOccupied
                      ? {
                          backgroundColor: darkMode
                            ? 'rgba(16, 185, 129, 0.11)'
                            : '#f2fdf8',
                          color: primaryTextColor,
                          borderColor: darkMode
                            ? 'rgba(52, 211, 153, 0.32)'
                            : 'rgba(110, 231, 183, 0.9)',
                          boxShadow: darkMode
                            ? '0 8px 20px -12px rgba(16, 185, 129, 0.35)'
                            : '0 8px 20px -12px rgba(5, 150, 105, 0.18)',
                        }
                      : {
                          backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                          color: primaryTextColor,
                          borderColor: darkMode
                            ? 'rgba(148, 163, 184, 0.18)'
                            : 'rgba(203, 213, 225, 0.85)',
                          boxShadow: darkMode
                            ? 'none'
                            : '0 4px 12px -8px rgba(15, 23, 42, 0.08)',
                        }
                  }
                  className="text-left rounded-2xl border p-4 hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span
                      style={{ color: primaryTextColor }}
                      className="font-mono font-black text-sm"
                    >
                      {loc.name}
                    </span>
                    <MapPin
                      size={15}
                      style={{
                        color: loc.isOccupied
                          ? darkMode
                            ? '#34d399'
                            : '#059669'
                          : mutedTextColor,
                      }}
                    />
                  </div>

                  {loc.isOccupied ? (
                    <div className="space-y-1.5 mt-2">
                      <div
                        style={{ color: darkMode ? '#6ee7b7' : '#047857' }}
                        className="flex items-center justify-between text-xs font-extrabold"
                      >
                        <span>มีสต๊อก ({loc.items.length} รายการ)</span>
                        <span className="font-mono font-black">
                          {loc.totalQty.toLocaleString()} กล่อง
                        </span>
                      </div>
                      <div
                        style={{ color: secondaryTextColor }}
                        className="text-xs font-medium truncate"
                      >
                        {loc.items
                          .map(
                            (it) =>
                              `${String(it?.part_name || '-')} (${getStockQty(
                                it
                              ).toLocaleString()})`
                          )
                          .join(', ')}
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{ color: mutedTextColor }}
                      className="text-xs font-semibold mt-1"
                    >
                      ว่าง
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </section>

        {/* Detail Modal when clicking a Location card */}
        {selectedLoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
            <div
              style={softCardStyle}
              className="w-full max-w-xl rounded-3xl border p-6 transition-all"
            >
              <div className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-slate-200/70 dark:border-slate-700/70">
                <div className="flex items-center gap-2.5">
                  <div
                    style={{
                      backgroundColor: darkMode
                        ? 'rgba(16, 185, 129, 0.16)'
                        : '#d1fae5',
                      color: darkMode ? '#34d399' : '#059669',
                    }}
                    className="w-10 h-10 rounded-2xl flex items-center justify-center"
                  >
                    <Package size={18} />
                  </div>
                  <div>
                    <h2
                      style={{ color: primaryTextColor }}
                      className="text-base font-black font-mono"
                    >
                      {selectedLoc.name}
                    </h2>
                    <p style={{ color: mutedTextColor }} className="text-xs">
                      Zone: {selectedLoc.zone} • ยอดรวม:{' '}
                      <strong style={{ color: primaryTextColor }}>
                        {selectedLoc.totalQty.toLocaleString()}
                      </strong>{' '}
                      กล่อง
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    style={
                      selectedLoc.isOccupied
                        ? {
                            backgroundColor: darkMode
                              ? 'rgba(16, 185, 129, 0.16)'
                              : '#ecfdf5',
                            color: darkMode ? '#6ee7b7' : '#047857',
                            borderColor: darkMode
                              ? 'rgba(52, 211, 153, 0.3)'
                              : 'rgba(167, 243, 208, 0.9)',
                          }
                        : softPillStyle
                    }
                    className="px-3 py-1 rounded-full border text-xs font-extrabold"
                  >
                    {selectedLoc.isOccupied ? 'มีสต๊อก' : 'ว่าง'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedLoc(null)}
                    aria-label="ปิดหน้าต่าง"
                    style={{ color: mutedTextColor }}
                    className={`p-1.5 rounded-xl transition cursor-pointer ${
                      darkMode ? 'hover:bg-slate-700/70' : 'hover:bg-slate-100'
                    }`}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {selectedLoc.items.length === 0 ? (
                <div
                  style={{ color: mutedTextColor }}
                  className="py-8 text-center text-xs sm:text-sm font-bold"
                >
                  ช่องนี้ยังไม่มีสต๊อกคงเหลือ
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {selectedLoc.items.map((it, idx) => (
                    <div
                      key={String(it?.stock_box_id ?? idx)}
                      style={softPillStyle}
                      className="p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div
                          style={{ color: primaryTextColor }}
                          className="font-mono font-extrabold text-sm"
                        >
                          {String(it?.part_name || '-')}
                        </div>
                        <div
                          style={{ color: mutedTextColor }}
                          className="mt-0.5 font-medium"
                        >
                          Type Carton: {String(it?.type_carton || '-')} • Lot:{' '}
                          <span className="font-mono">
                            {String(it?.lot_no || '-')}
                          </span>
                        </div>
                      </div>
                      <div
                        style={{ color: darkMode ? '#34d399' : '#059669' }}
                        className="text-right font-mono font-black text-sm tabular-nums"
                      >
                        {getStockQty(it).toLocaleString()} กล่อง
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-700/70 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedLoc(null)}
                  style={softPillStyle}
                  className="px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold hover:-translate-y-0.5 transition cursor-pointer"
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
