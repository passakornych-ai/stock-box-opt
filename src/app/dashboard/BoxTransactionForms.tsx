'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, ArrowRight } from 'lucide-react'

interface BoxTransactionFormsProps {
  darkMode: boolean
  onUpdated?: () => void
}

export default function BoxTransactionForms({ darkMode }: BoxTransactionFormsProps) {
  const router = useRouter()
  const [selectedType, setSelectedType] = useState<'RECEIVE' | 'ISSUE' | 'MOVE'>('RECEIVE')

  const forms = [
    {
      key: 'RECEIVE' as const,
      title: 'รับกล่องเข้าคลัง',
      desc: 'บันทึกรับกล่องเปล่าเข้าคลัง แยกกล่องรับเข้าคลัง / กล่องนอกรายการ',
      href: '/receive',
      icon: ArrowDownToLine,
      badge: 'RECEIVE',
    },
    {
      key: 'ISSUE' as const,
      title: 'เบิกใช้กล่อง',
      desc: 'เบิกใช้กล่องตาม FIFO พร้อม Order Number, Service Tag และผู้ปฏิบัติงาน',
      href: '/issue',
      icon: ArrowUpFromLine,
      badge: 'ISSUE',
    },
    {
      key: 'MOVE' as const,
      title: 'ย้ายตำแหน่ง',
      desc: 'ย้ายตำแหน่งกล่องระหว่าง Location ต้นทางไปยัง Location ปลายทาง',
      href: '/move',
      icon: ArrowLeftRight,
      badge: 'MOVE',
    },
  ]

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 ${
        darkMode
          ? 'bg-slate-800/90 border-slate-700/80'
          : 'bg-white border-slate-200/80 shadow-2xs'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-extrabold">แบบฟอร์มทำรายการกล่อง (3 รูปแบบ)</h2>
          <p className={`text-xs mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            เลือกประเภทฟอร์มที่ต้องการเปิดใช้งาน
          </p>
        </div>
        <div className="flex items-center gap-2">
          {forms.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setSelectedType(f.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedType === f.key
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-slate-300'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {f.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {forms.map((f) => {
          const Icon = f.icon
          const active = selectedType === f.key
          return (
            <div
              key={f.key}
              onClick={() => router.push(f.href)}
              className={`p-5 rounded-2xl border transition cursor-pointer flex flex-col justify-between ${
                active
                  ? darkMode
                    ? 'bg-emerald-950/25 border-emerald-600/70'
                    : 'bg-emerald-50/40 border-emerald-300'
                  : darkMode
                  ? 'bg-slate-900/50 border-slate-700 hover:border-slate-500'
                  : 'bg-slate-50/70 border-slate-200 hover:bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                    <Icon size={20} />
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                    {f.badge}
                  </span>
                </div>
                <div className="font-extrabold text-sm mb-1">{f.title}</div>
                <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {f.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  router.push(f.href)
                }}
                className="mt-4 w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                เปิดฟอร์ม <ArrowRight size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}