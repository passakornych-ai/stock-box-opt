'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Sun,
  Moon,
  Package,
  ClipboardEdit,
  FileSpreadsheet,
  MapPin,
  ShieldCheck,
  RefreshCw,
  LogOut,
  Home,
} from 'lucide-react'
import { SessionUser } from '@/lib/types'

interface NavbarProps {
  user: SessionUser | null
  pendingCount?: number
  darkMode: boolean
  onToggleDark: () => void
  onRefresh?: () => void
  refreshing?: boolean
  hideTopBar?: boolean
}


export default function Navbar({
  user,
  pendingCount = 0,
  darkMode,
  onToggleDark,
  onRefresh,
  refreshing = false,
}: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = () => {
    localStorage.removeItem('fifo_session_user')
    router.push('/login')
  }

  const navItems = [
    { href: '/dashboard', label: 'สต๊อกคงเหลือ', icon: Package },
    { href: '/form', label: 'ทำรายการ', icon: ClipboardEdit },
    { href: '/reports', label: 'รายการ เบิก,ใช้,ย้าย', icon: FileSpreadsheet },
    { href: '/locations', label: 'ผัง Location', icon: MapPin },
  ]

  if (user?.role === 'admin') {
    navItems.push({
      href: '/approvals',
      label: pendingCount > 0 ? `รออนุมัติ (${pendingCount})` : 'ตรวจสอบ/อนุมัติ',
      icon: ShieldCheck,
    })
  }

  const isNavActive = (href: string) => {
    if (href === '/form') {
      return ['/form', '/receive', '/issue', '/move'].includes(pathname || '')
    }
    return pathname === href
  }

  return (
    <header
      className={`sticky top-3 z-40 rounded-2xl border p-3.5 sm:p-4 mb-6 backdrop-blur-md transition ${
        darkMode
          ? 'bg-slate-800/95 border-slate-700/80 text-slate-100 shadow-lg'
          : 'bg-white/95 border-slate-200/80 text-slate-800 shadow-sm'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-slate-700/70">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center font-extrabold text-base shrink-0 shadow-xs">
            SB
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-base sm:text-lg tracking-tight">
                STOCK BOX <span className="text-sky-500">OS</span>
              </span>
              <span className="inline-flex items-center rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                • LIVE
              </span>
            </div>
            <p className={`text-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ระบบจัดการสต๊อกกล่องเปล่า
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2">
          {user && (
            <span
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-900/70 border-slate-700 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {user.role === 'admin' ? '' : ''} ({user.username}) •{' '}
              {user.role.toUpperCase()}
            </span>
          )}

          <button
            type="button"
            onClick={() => router.push('/center')}
            className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              darkMode
                ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200/80 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Home size={15} />
            <span>หน้าหลัก</span>
          </button>
          
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut size={14} /> ออกจากระบบ
          </button>
        </div>
      </div>

      <div className="pt-2.5 flex items-center justify-between gap-2">
        <nav className="flex items-center gap-2 overflow-x-auto pb-0.5 flex-1">
          <button
            type="button"
            onClick={onToggleDark}
            className={`px-3 py-2 rounded-xl text-xs font-bold border shrink-0 inline-flex items-center gap-1.5 transition cursor-pointer ${
              darkMode
                ? 'bg-slate-700 border-slate-600 text-amber-300 hover:bg-slate-600'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            {darkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
          </button>

          {navItems.map((item) => {
            const Icon = item.icon
            const active = isNavActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : darkMode
                    ? 'bg-slate-900/50 border-slate-700 text-slate-300 hover:bg-slate-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon size={14} />
                {item.label}
              </Link>
            )
          })}
        </nav>

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shrink-0 inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            รีเฟรช
          </button>
        )}
      </div>
    </header>
  )
}
