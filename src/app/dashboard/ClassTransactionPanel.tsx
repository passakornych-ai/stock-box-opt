'use client'
import { Layers } from 'lucide-react'

interface ClassTransactionPanelProps {
  darkMode: boolean
}

export default function ClassTransactionPanel({ darkMode }: ClassTransactionPanelProps) {
  return (
    <div
      className={`rounded-2xl border p-6 sm:p-8 text-center transition ${
        darkMode
          ? 'bg-slate-800/90 border-slate-700/80 text-slate-200'
          : 'bg-white border-slate-200/80 text-slate-700 shadow-2xs'
      }`}
    >
      <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center mx-auto mb-3">
        <Layers size={24} />
      </div>
      <h2 className="text-base font-extrabold">ทำรายการ CLASS</h2>
      <p className={`text-xs mt-1.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
        ส่วนนี้เตรียมโครงไว้สำหรับทำรายการ CLASS (ยังไม่ได้เปิดใช้งานฟังก์ชันเพิ่มเติม)
      </p>
    </div>
  )
}