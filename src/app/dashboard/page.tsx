'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PackageCheck, Layers } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import BoxTransactionForms from './BoxTransactionForms'
import ClassTransactionPanel from './ClassTransactionPanel'

const supabase = createClient()

export default function DashboardFolderPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [activeSection, setActiveSection] = useState<'BOX' | 'CLASS'>('BOX')

  const loadPendingCount = async () => {
    setRefreshing(true)
    const { count } = await supabase
      .from('pending_transactions')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'PENDING')
    setPendingCount(count || 0)
    setRefreshing(false)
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
    loadPendingCount()

    return unsubscribe
  }, [router])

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
          onRefresh={loadPendingCount}
          refreshing={refreshing}
        />

        {/* การ์ด 2 ปุ่มหลัก: 1. ทำรายการกล่อง | 2. ทำรายการ CLASS */}
        <div
          className={`rounded-2xl border p-5 sm:p-6 mb-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          <h1 className="text-lg font-extrabold mb-1">Dashboard ทำรายการ</h1>
          <p className={`text-xs mb-4 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            เลือกประเภทการทำรายการที่ต้องการใช้งาน
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('BOX')}
              className={`p-4 sm:p-5 rounded-2xl border text-left flex items-center gap-4 transition cursor-pointer ${
                activeSection === 'BOX'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:bg-slate-700/60'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-sky-50/60'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                  activeSection === 'BOX'
                    ? 'bg-white/20 text-white'
                    : 'bg-sky-100 text-sky-700'
                }`}
              >
                <PackageCheck size={22} />
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold">1. ทำรายการกล่อง</div>
                <div
                  className={`text-xs mt-0.5 ${
                    activeSection === 'BOX'
                      ? 'text-sky-100'
                      : darkMode
                      ? 'text-slate-400'
                      : 'text-slate-500'
                  }`}
                >
                  แบบฟอร์มเบิก, ใช้, ย้ายตำแหน่ง
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('CLASS')}
              className={`p-4 sm:p-5 rounded-2xl border text-left flex items-center gap-4 transition cursor-pointer ${
                activeSection === 'CLASS'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-200 hover:bg-slate-700/60'
                  : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-indigo-50/60'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                  activeSection === 'CLASS'
                    ? 'bg-white/20 text-white'
                    : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                <Layers size={22} />
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold">2. ทำรายการ CLASS</div>
                <div
                  className={`text-xs mt-0.5 ${
                    activeSection === 'CLASS'
                      ? 'text-indigo-100'
                      : darkMode
                      ? 'text-slate-400'
                      : 'text-slate-500'
                  }`}
                >
                  เตรียมโครงสำหรับทำรายการ CLASS
                </div>
              </div>
            </button>
          </div>
        </div>

        {activeSection === 'BOX' ? (
          <BoxTransactionForms
            user={user}
            darkMode={darkMode}
            onSubmitted={loadPendingCount}
          />
        ) : (
          <ClassTransactionPanel darkMode={darkMode} />
        )}
      </div>
    </div>
  )
}