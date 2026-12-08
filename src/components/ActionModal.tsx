'use client'
import { useEffect } from 'react'
import { CheckCircle2, AlertTriangle, X } from 'lucide-react'

interface ConfirmModalProps {
  open: boolean
  darkMode: boolean
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  open,
  darkMode,
  title,
  description,
  confirmText = 'ยืนยันส่งรายการ',
  cancelText = 'ยกเลิก',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition ${
          darkMode
            ? 'bg-slate-800 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </div>
            <h3 className="text-base font-bold">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <p
          className={`text-sm leading-relaxed mb-6 ${
            darkMode ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {description}
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
              darkMode
                ? 'bg-slate-700 border-slate-600 text-slate-200 hover:bg-slate-600'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl text-sm font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {loading ? 'กำลังส่งรายการ...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

interface ToastBannerProps {
  message: string
  type?: 'success' | 'error'
  onClose: () => void
}

export function ToastBanner({ message, type = 'success', onClose }: ToastBannerProps) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onClose, 3500)
    return () => clearTimeout(t)
  }, [message, onClose])

  if (!message) return null

  const isSuccess = type === 'success'

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full">
      <div
        className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl border shadow-xl text-sm font-semibold ${
          isSuccess
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
        ) : (
          <AlertTriangle size={20} className="text-rose-600 shrink-0" />
        )}
        <span className="flex-1 leading-snug">{message}</span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  )
}