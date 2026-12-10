'use client'
import { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { Upload, FileSpreadsheet, AlertCircle } from 'lucide-react'

interface TransactionFileImporterProps {
  darkMode: boolean
  hintText: string
  onRowsParsed: (rows: Record<string, string>[], fileName: string) => void
}

function parseDelimitedText(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  if (lines.length < 2) return []

  const sample = lines[0]
  const delimiter = sample.includes('\t')
    ? '\t'
    : sample.includes(';')
    ? ';'
    : ','

  const splitRow = (line: string) =>
    line
      .split(delimiter)
      .map((cell) => cell.trim().replace(/^["']|["']$/g, ''))

  const headers = splitRow(lines[0])
  return lines.slice(1).map((line) => {
    const cols = splitRow(line)
    const obj: Record<string, string> = {}
    headers.forEach((h, idx) => {
      if (h) obj[h] = cols[idx] ?? ''
    })
    return obj
  })
}

export default function TransactionFileImporter({
  darkMode,
  hintText,
  onRowsParsed,
}: TransactionFileImporterProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [fileName, setFileName] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setErrorMsg('')
    if (!file) return

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!['xlsx', 'csv', 'txt'].includes(ext || '')) {
      setErrorMsg('รองรับเฉพาะไฟล์ .xlsx, .csv และ .txt เท่านั้นครับ')
      e.target.value = ''
      return
    }

    try {
      setFileName(file.name)
      let parsedRows: Record<string, string>[] = []

      if (ext === 'xlsx') {
        const buffer = await file.arrayBuffer()
        const wb = XLSX.read(buffer, { type: 'array' })
        const firstSheet = wb.SheetNames[0]
        const sheet = wb.Sheets[firstSheet]
        const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: '',
        })
        parsedRows = rawJson.map((r) => {
          const clean: Record<string, string> = {}
          Object.entries(r).forEach(([k, v]) => {
            clean[k.trim()] = v === null || v === undefined ? '' : String(v).trim()
          })
          return clean
        })
      } else {
        const text = await file.text()
        parsedRows = parseDelimitedText(text)
      }

      if (parsedRows.length === 0) {
        setErrorMsg('ไม่พบข้อมูลในไฟล์ หรือไฟล์มีน้อยกว่า 2 บรรทัด (หัวตาราง + ข้อมูล)')
        e.target.value = ''
        return
      }

      onRowsParsed(parsedRows, file.name)
    } catch (err: any) {
      setErrorMsg(`อ่านไฟล์ไม่สำเร็จ: ${err?.message || 'รูปแบบไฟล์ไม่ถูกต้อง'}`)
    } finally {
      e.target.value = ''
    }
  }

  return (
    <div
      className={`rounded-xl border border-dashed p-3.5 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        darkMode
          ? 'bg-slate-900/50 border-slate-600 text-slate-200'
          : 'bg-sky-50/50 border-sky-200 text-slate-700'
      }`}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 text-xs font-bold">
          <FileSpreadsheet size={15} className="text-emerald-600 shrink-0" />
          <span>Import ไฟล์ (.xlsx, .csv, .txt)</span>
          {fileName && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 font-mono truncate">
              {fileName}
            </span>
          )}
        </div>
        <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          {hintText}
        </p>
        {errorMsg && (
          <p className="text-xs text-rose-600 font-semibold flex items-center gap-1">
            <AlertCircle size={13} /> {errorMsg}
          </p>
        )}
      </div>

      <div className="shrink-0">
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.csv,.txt"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <Upload size={14} /> เลือกไฟล์ Import
        </button>
      </div>
    </div>
  )
}
