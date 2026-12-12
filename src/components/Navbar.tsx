'use client'
import { usePathname, useRouter } from 'next/navigation'
import {
  Boxes,
  ClipboardCheck,
  FileText,
  BarChart3,
  PlusCircle,
  Moon,
  Sun,
  RotateCw,
  LogOut,
  Home,
} from 'lucide-react'
import { SessionUser } from '@/lib/types'

interface NavbarProps {
  user: SessionUser | null
  pendingCount: number
  darkMode: boolean
  onToggleDark: () => void
  onRefresh: () => void
  refreshing?: boolean
}

export default function Navbar({
  user,
  pendingCount,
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
    { label: 'สต็อกสินค้า (FIFO)', href: '/', icon: Boxes, badge: 0 },
    { label: 'ทำรายการ', href: '/form', icon: PlusCircle, badge: 0 },
    { label: 'อนุมัติรายการ', href: '/approvals', icon: ClipboardCheck, badge: pendingCount },
    { label: 'รายงานเอกสาร', href: '/reports', icon: FileText, badge: 0 },
    { label: 'สรุปและวิเคราะห์', href: '/analytics', icon: BarChart3, badge: 0 },
  ]

  const displayName =
    (user as any)?.full_name || (user as any)?.name || user?.username || ''

  return (
    <header
      className={`rounded-2xl border px-5 py-3.5 mb-6 transition-colors ${
        darkMode
          ? 'bg-slate-800/90 border-slate-700/80 text-slate-100'
          : 'bg-white border-slate-200/80 text-slate-800 shadow-2xs'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-xs">
            <Boxes size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight">FIFO Box Stock</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                LOT SYSTEM
              </span>
            </div>
            <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              ระบบบริหารคลังกล่องเปล่าแบบ Lot / FIFO
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {user && (
            <div
              className={`text-xs px-3 py-1.5 rounded-xl border ${
                darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-300'
                  : 'bg-slate-50 border-slate-200/80 text-slate-600'
              }`}
            >
              <span className="font-bold">{displayName}</span>
              <span className="mx-1.5 opacity-40">|</span>
              <span className="uppercase font-semibold text-emerald-600">{user.role}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onRefresh}
            title="รีเฟรชข้อมูล"
            className={`p-2 rounded-xl border transition cursor-pointer ${
              darkMode
                ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <RotateCw size={16} className={refreshing ? 'animate-spin text-emerald-600' : ''} />
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            title={darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              darkMode
                ? 'bg-slate-900/60 border-slate-700 text-amber-300 hover:bg-slate-700'
                : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            onClick={() => router.push('/')}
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
            className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/80 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut size={15} />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>

      <nav className="flex items-center gap-1.5 mt-3.5 pt-3 border-t border-slate-200/70 dark:border-slate-700/70 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = pathname === item.href
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => router.push(item.href)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : darkMode
                  ? 'text-slate-300 hover:bg-slate-700/70'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon size={15} />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-extrabold rounded-full ${
                    active ? 'bg-white text-emerald-700' : 'bg-amber-500 text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>
    </header>
  )
}
