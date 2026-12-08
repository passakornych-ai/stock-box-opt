'use client'
import { Layers, Clock } from 'lucide-react'

interface ClassTransactionPanelProps {
  darkMode: boolean
}

export default function ClassTransactionPanel({ darkMode }: ClassTransactionPanelProps) {
  return (
    <div
      className={`rounded-2xl border p-8 text-center ${
        darkMode
          ? 'bg-slate-800/90 border-slate-700/80 text-slate-100'
          : 'bg-white border-slate-200/80 text-slate-800 shadow-2xs'
      }`}
    >
      <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center mx-auto mb-3">
        <Layers size={24} />
      </div>
      <h2 className="text-base font-extrabold mb-1">ทำรายการ CLASS</h2>
      <p
        className={`text-xs inline-flex items-center gap-1.5 ${
          darkMode ? 'text-slate-400' : 'text-slate-500'
        }`}
      >
        <Clock size={13} /> ยังไม่ได้เปิดใช้งานในขณะนี้
      </p>
    </div>
  )
}