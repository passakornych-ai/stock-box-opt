'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Copy,
  Check,
  Eye,
  Trash2,
  Download,
  Search,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  X,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { createClient } from '@/lib/supabase'
import { SessionUser } from '@/lib/types'
import { formatThaiTimestamp } from '@/lib/docNumber'
import { getSavedDarkMode, setSavedDarkMode, subscribeDarkMode } from '@/lib/theme'
import Navbar from '@/components/Navbar'
import { ConfirmModal, ToastBanner } from '@/components/ActionModal'

const supabase = createClient()

type TxType = 'RECEIVE' | 'ISSUE' | 'MOVE'
type SortDirection = 'desc' | 'asc'
type DetailRowRecord = Record<string, unknown>

interface GroupedDoc {
  key: string
  doc_no: string
  docColumn: string | null
  tx_type: TxType
  typeLabel: string
  created_at: string
  created_by: string
  rows: DetailRowRecord[]
  totalQty: number
}

const EXPORT_HEADER_BG_HEX = 'C9DAF8'

const EXPORT_HEADERS: Record<TxType, string[]> = {
  RECEIVE: ['Carton Part No.', 'Type', 'LotNo', 'Location', 'QTY'],
  ISSUE: [
    'order',
    "s'tag",
    'box',
    'location',
    'Remarks',
    'เป่าสติ๊กเกอร์',
    'ติดสติ๊กเกอร์',
    'เปลี่ยนกล่อง',
    'หยิบกล่อง',
  ],
  MOVE: ['Carton Part No.', 'Type', 'LotNo', 'Location', 'NewLocation', 'Qty'],
}

const EXPORT_SHEET_NAMES: Record<TxType, string> = {
  RECEIVE: 'รับเข้าคลัง',
  ISSUE: 'เบิกใช้',
  MOVE: 'ย้ายตำแหน่ง',
}

const DOC_NO_KEYS_BY_TYPE: Record<TxType, string[]> = {
  RECEIVE: ['receive_no', 'receive_id', 'doc_no', 'document_no', 'doc_id'],
  ISSUE: ['issue_no', 'issue_id', 'doc_no', 'document_no', 'doc_id'],
  MOVE: ['move_no', 'move_id', 'doc_no', 'document_no', 'doc_id'],
}

const detectDocNoColumn = (rows: DetailRowRecord[], txType: TxType): string | null => {
  const keys = DOC_NO_KEYS_BY_TYPE[txType]
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(r, k) && r[k]) {
        return k
      }
    }
  }
  return null
}

const extractDocNo = (
  r: DetailRowRecord,
  txType: TxType,
  fallbackIndex: number
): string => {
  const keys = DOC_NO_KEYS_BY_TYPE[txType]
  for (const k of keys) {
    if (r && r[k]) return String(r[k]).trim()
  }
  return `DOC-${fallbackIndex + 1}`
}

const getRowQty = (r: DetailRowRecord) =>
  Number(r?.qty ?? r?.qty_balance ?? 0) || 0

const getRowDate = (r: DetailRowRecord) =>
  String(
    r?.created_at ||
      r?.tx_date ||
      r?.receive_date ||
      r?.issue_date ||
      r?.move_date ||
      r?.updated_at ||
      ''
  )

const getRowUser = (r: DetailRowRecord) =>
  String(r?.created_by || r?.operator || r?.user_name || r?.username || '-')

const parseDocNoRank = (docNo: string): number => {
  const match = docNo.match(/(\d{8})-(\d+)$/)
  if (!match) return 0
  return Number(`${match[1]}${match[2].padStart(4, '0')}`) || 0
}

const compareDocsByDate = (a: GroupedDoc, b: GroupedDoc, dir: SortDirection): number => {
  const ta = a.created_at ? new Date(a.created_at).getTime() : 0
  const tb = b.created_at ? new Date(b.created_at).getTime() : 0
  const validA = Number.isFinite(ta) ? ta : 0
  const validB = Number.isFinite(tb) ? tb : 0

  let diff = validA - validB
  if (diff === 0) {
    diff = parseDocNoRank(a.doc_no) - parseDocNoRank(b.doc_no)
  }
  if (diff === 0) {
    diff = a.doc_no.localeCompare(b.doc_no)
  }

  return dir === 'desc' ? -diff : diff
}

const pickStr = (r: DetailRowRecord, keys: string[], fallback = '-') => {
  for (const k of keys) {
    const val = r?.[k]
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim()
    }
  }
  return fallback
}

const sanitizeFileNamePart = (value: string) =>
  value.replace(/[\\/:*?"<>|]/g, '-').trim() || 'report'

const buildExportRowForType = (
  txType: TxType,
  r: DetailRowRecord
): Array<string | number> => {
  const part = pickStr(r, ['part_name', 'part', 'carton_part'])
  const typeCarton = pickStr(r, ['type_carton', 'type_cartons', 'type_name'])
  const lot = pickStr(r, ['lot_no', 'lot'])
  const loc = pickStr(r, ['location_name', 'location'])
  const newLoc = pickStr(r, ['new_location_name', 'new_location'])
  const qty = getRowQty(r)

  if (txType === 'RECEIVE') {
    return [part, typeCarton, lot, loc, qty]
  }

  if (txType === 'ISSUE') {
    return [
      pickStr(r, ['order_number', 'order']),
      pickStr(r, ['service_tag', 'tag']),
      part,
      loc,
      pickStr(r, ['remark', 'remarks']),
      pickStr(r, ['blow', 'เป่าสติ๊กเกอร์']),
      pickStr(r, ['stick', 'ติดสติ๊กเกอร์']),
      pickStr(r, ['change', 'เปลี่ยนกล่อง']),
      pickStr(r, ['pull', 'หยิบกล่อง']),
    ]
  }

  return [part, typeCarton, lot, loc, newLoc, qty]
}

export default function ReportsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [exportingKey, setExportingKey] = useState<string | null>(null)

  const [receiveRows, setReceiveRows] = useState<DetailRowRecord[]>([])
  const [issueRows, setIssueRows] = useState<DetailRowRecord[]>([])
  const [moveRows, setMoveRows] = useState<DetailRowRecord[]>([])

  const [typeFilter, setTypeFilter] = useState<'ALL' | TxType>('ALL')
  const [searchText, setSearchText] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [sortDir, setSortDir] = useState<SortDirection>('desc')

  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [viewingDoc, setViewingDoc] = useState<GroupedDoc | null>(null)
  const [targetDeleteDoc, setTargetDeleteDoc] = useState<GroupedDoc | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN'

  const loadReportsData = useCallback(async () => {
    setLoading(true)
    try {
      const [{ data: rec }, { data: iss }, { data: mov }, { count }] =
        await Promise.all([
          supabase.from('stock_receive_detail').select('*'),
          supabase.from('stock_issue_detail').select('*'),
          supabase.from('stock_move_detail').select('*'),
          supabase
            .from('pending_transactions')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'PENDING'),
        ])

      if (rec) setReceiveRows(rec as DetailRowRecord[])
      if (iss) setIssueRows(iss as DetailRowRecord[])
      if (mov) setMoveRows(mov as DetailRowRecord[])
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

    void loadReportsData()

    return unsubscribe
  }, [router, loadReportsData])

  const allGroupedDocs = useMemo<GroupedDoc[]>(() => {
    const groups = new Map<string, GroupedDoc>()

    const addGroup = (
      rows: DetailRowRecord[],
      txType: TxType,
      typeLabel: string
    ) => {
      const docCol = detectDocNoColumn(rows, txType)

      rows.forEach((r, idx) => {
        const docNo = extractDocNo(r, txType, idx)
        const key = `${txType}::${docNo}`
        const rowDate = getRowDate(r)
        const rowUser = getRowUser(r)

        const existing = groups.get(key)
        if (existing) {
          existing.rows.push(r)
          existing.totalQty += getRowQty(r)
          if (rowDate) {
            const curT = existing.created_at
              ? new Date(existing.created_at).getTime()
              : 0
            const nextT = new Date(rowDate).getTime()
            if (Number.isFinite(nextT) && nextT > curT) {
              existing.created_at = rowDate
            }
          }
          if (existing.created_by === '-' && rowUser !== '-')
            existing.created_by = rowUser
        } else {
          groups.set(key, {
            key,
            doc_no: docNo,
            docColumn: docCol,
            tx_type: txType,
            typeLabel,
            created_at: rowDate,
            created_by: rowUser,
            rows: [r],
            totalQty: getRowQty(r),
          })
        }
      })
    }

    addGroup(receiveRows, 'RECEIVE', 'รับเข้าคลัง')
    addGroup(issueRows, 'ISSUE', 'เบิกใช้')
    addGroup(moveRows, 'MOVE', 'ย้ายตำแหน่ง')

    return Array.from(groups.values()).sort((a, b) =>
      compareDocsByDate(a, b, 'desc')
    )
  }, [receiveRows, issueRows, moveRows])

  const countReceive = useMemo(
    () => allGroupedDocs.filter((d) => d.tx_type === 'RECEIVE').length,
    [allGroupedDocs]
  )
  const countIssue = useMemo(
    () => allGroupedDocs.filter((d) => d.tx_type === 'ISSUE').length,
    [allGroupedDocs]
  )
  const countMove = useMemo(
    () => allGroupedDocs.filter((d) => d.tx_type === 'MOVE').length,
    [allGroupedDocs]
  )

  const filteredDocs = useMemo(() => {
    const matched = allGroupedDocs.filter((doc) => {
      if (typeFilter !== 'ALL' && doc.tx_type !== typeFilter) return false

      if (dateFilter) {
        const dStr = doc.created_at
          ? new Date(doc.created_at).toISOString().slice(0, 10)
          : ''
        if (dStr !== dateFilter) return false
      }

      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase()
        const matchDoc =
          doc.doc_no.toLowerCase().includes(q) ||
          doc.created_by.toLowerCase().includes(q) ||
          doc.typeLabel.toLowerCase().includes(q)
        const matchRows = doc.rows.some(
          (r) =>
            String(r?.part_name || '')
              .toLowerCase()
              .includes(q) ||
            String(r?.lot_no || '')
              .toLowerCase()
              .includes(q) ||
            String(r?.location_name || '')
              .toLowerCase()
              .includes(q) ||
            String(r?.new_location_name || '')
              .toLowerCase()
              .includes(q) ||
            String(r?.order_number || '')
              .toLowerCase()
              .includes(q) ||
            String(r?.service_tag || '')
              .toLowerCase()
              .includes(q)
        )
        if (!matchDoc && !matchRows) return false
      }

      return true
    })

    return [...matched].sort((a, b) => compareDocsByDate(a, b, sortDir))
  }, [allGroupedDocs, typeFilter, dateFilter, searchText, sortDir])

  const handleToggleDateSort = () => {
    setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
  }

  const handleCopyDocNo = async (key: string, docNo: string) => {
    try {
      await navigator.clipboard.writeText(docNo)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
    } catch {
      setToast({ msg: 'ไม่สามารถคัดลอกเลขที่เอกสารได้', type: 'error' })
    }
  }

  const exportDocsToExcel = async (
    docs: GroupedDoc[],
    options: {
      fileName: string
      actionKey: string
      singleSheetOnly?: boolean
      successLabel: string
    }
  ) => {
    const rowsByType: Record<TxType, Array<Array<string | number>>> = {
      RECEIVE: [],
      ISSUE: [],
      MOVE: [],
    }

    docs.forEach((doc) => {
      doc.rows.forEach((r) => {
        rowsByType[doc.tx_type].push(buildExportRowForType(doc.tx_type, r))
      })
    })

    const typesToExport: TxType[] = options.singleSheetOnly
      ? Array.from(new Set(docs.map((d) => d.tx_type)))
      : typeFilter === 'ALL'
      ? ['RECEIVE', 'ISSUE', 'MOVE']
      : [typeFilter]

    const totalExportRows = typesToExport.reduce(
      (sum, t) => sum + rowsByType[t].length,
      0
    )

    if (totalExportRows === 0) {
      setToast({ msg: 'ไม่มีข้อมูลสำหรับ Export', type: 'error' })
      return
    }

    setExportingKey(options.actionKey)
    const safeFileName = `${sanitizeFileNamePart(options.fileName)}.xlsx`

    try {
      const ExcelJSModule = await import('exceljs')
      const ExcelJS = ExcelJSModule.default || ExcelJSModule
      const workbook = new ExcelJS.Workbook()

      typesToExport.forEach((txType) => {
        const headers = EXPORT_HEADERS[txType]
        const dataRows = rowsByType[txType]
        if (!options.singleSheetOnly && typeFilter === 'ALL' && dataRows.length === 0) {
          return
        }

        const sheet = workbook.addWorksheet(EXPORT_SHEET_NAMES[txType])
        const headerRow = sheet.addRow(headers)

        headerRow.height = 24
        headerRow.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: 'FF0F172A' }, size: 11 }
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: `FF${EXPORT_HEADER_BG_HEX}` },
          }
          cell.alignment = { vertical: 'middle', horizontal: 'center' }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF94A3B8' } },
            left: { style: 'thin', color: { argb: 'FF94A3B8' } },
            bottom: { style: 'thin', color: { argb: 'FF64748B' } },
            right: { style: 'thin', color: { argb: 'FF94A3B8' } },
          }
        })

        dataRows.forEach((r) => {
          const row = sheet.addRow(r)
          row.eachCell((cell) => {
            cell.alignment = { vertical: 'middle', horizontal: 'left' }
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            }
          })
        })

        sheet.columns.forEach((col, idx) => {
          const headerLen = String(headers[idx] || '').length
          const maxCellLen = dataRows.reduce((max, row) => {
            const v = String(row[idx] ?? '')
            return Math.max(max, v.length)
          }, headerLen)
          col.width = Math.min(Math.max(maxCellLen + 6, 14), 36)
        })
      })

      const buffer = await workbook.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = safeFileName
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      const wb = XLSX.utils.book_new()
      typesToExport.forEach((txType) => {
        const headers = EXPORT_HEADERS[txType]
        const dataRows = rowsByType[txType]
        if (!options.singleSheetOnly && typeFilter === 'ALL' && dataRows.length === 0) {
          return
        }

        const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows])
        XLSX.utils.book_append_sheet(wb, ws, EXPORT_SHEET_NAMES[txType])
      })
      XLSX.writeFile(wb, safeFileName)
    } finally {
      setExportingKey(null)
    }

    setToast({
      msg: `Export ${options.successLabel} สำเร็จ ( ${totalExportRows} รายการ )`,
      type: 'success',
    })
  }

  const handleExportExcel = async () => {
    await exportDocsToExcel(filteredDocs, {
      fileName: `stock-box-reports-${new Date().toISOString().slice(0, 10)}`,
      actionKey: 'ALL_FILTERED',
      successLabel: 'ไฟล์ Excel',
    })
  }

  const handleExportViewingDoc = async () => {
    if (!viewingDoc) return
    await exportDocsToExcel([viewingDoc], {
      fileName: viewingDoc.doc_no,
      actionKey: `DOC:${viewingDoc.key}`,
      singleSheetOnly: true,
      successLabel: `เอกสาร ${viewingDoc.doc_no}`,
    })
  }

  const handleConfirmDelete = async () => {
    if (!targetDeleteDoc || !isAdmin) return
    setDeleting(true)

    try {
      const tableName =
        targetDeleteDoc.tx_type === 'RECEIVE'
          ? 'stock_receive_detail'
          : targetDeleteDoc.tx_type === 'ISSUE'
          ? 'stock_issue_detail'
          : 'stock_move_detail'

      if (targetDeleteDoc.docColumn) {
        const { error } = await supabase
          .from(tableName)
          .delete()
          .eq(targetDeleteDoc.docColumn, targetDeleteDoc.doc_no)
        if (error) throw error
      } else {
        const ids = targetDeleteDoc.rows
          .map((r) => r?.id)
          .filter((id): id is string | number => id !== undefined && id !== null)

        if (ids.length === 0) {
          throw new Error(
            'ไม่พบคอลัมน์เลขที่เอกสารหรือ id สำหรับลบข้อมูลในตารางนี้'
          )
        }

        const { error } = await supabase.from(tableName).delete().in('id', ids)
        if (error) throw error
      }

      setToast({
        msg: `ลบเอกสาร "${targetDeleteDoc.doc_no}" ออกจาก ${tableName} เรียบร้อยแล้ว`,
        type: 'success',
      })
      if (viewingDoc?.key === targetDeleteDoc.key) {
        setViewingDoc(null)
      }
      await loadReportsData()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างลบข้อมูล'
      setToast({
        msg: `ลบเอกสารไม่สำเร็จ: ${message}`,
        type: 'error',
      })
    } finally {
      setDeleting(false)
      setTargetDeleteDoc(null)
    }
  }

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

  const tableHeaderStyle: React.CSSProperties = {
    backgroundColor: darkMode ? '#0f172a' : '#f1f5f9',
    color: primaryTextColor,
  }

  const getTypeBadgeStyle = (tx: TxType): React.CSSProperties => {
    if (tx === 'RECEIVE') {
      return {
        backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.18)' : '#e0f2fe',
        color: darkMode ? '#7dd3fc' : '#0369a1',
        borderColor: darkMode
          ? 'rgba(56, 189, 248, 0.3)'
          : 'rgba(186, 230, 253, 0.9)',
      }
    }
    if (tx === 'ISSUE') {
      return {
        backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7',
        color: darkMode ? '#fcd34d' : '#b45309',
        borderColor: darkMode
          ? 'rgba(251, 191, 36, 0.3)'
          : 'rgba(253, 230, 138, 0.9)',
      }
    }
    return {
      backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : '#e0e7ff',
      color: darkMode ? '#a5b4fc' : '#4338ca',
      borderColor: darkMode
        ? 'rgba(129, 140, 248, 0.3)'
        : 'rgba(199, 210, 254, 0.9)',
    }
  }

  const getFilterBtnStyle = (
    tx: TxType,
    active: boolean
  ): React.CSSProperties => {
    if (active) {
      if (tx === 'RECEIVE') {
        return {
          background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
          color: '#ffffff',
          borderColor: 'transparent',
          boxShadow: '0 6px 14px -6px rgba(2, 132, 199, 0.5)',
        }
      }
      if (tx === 'ISSUE') {
        return {
          background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
          color: '#ffffff',
          borderColor: 'transparent',
          boxShadow: '0 6px 14px -6px rgba(217, 119, 6, 0.5)',
        }
      }
      return {
        background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
        color: '#ffffff',
        borderColor: 'transparent',
        boxShadow: '0 6px 14px -6px rgba(79, 70, 229, 0.5)',
      }
    }

    if (tx === 'RECEIVE') {
      return {
        backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.10)' : '#f0f9ff',
        color: darkMode ? '#7dd3fc' : '#0369a1',
        borderColor: darkMode
          ? 'rgba(56, 189, 248, 0.25)'
          : 'rgba(186, 230, 253, 0.9)',
      }
    }
    if (tx === 'ISSUE') {
      return {
        backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.10)' : '#fffbeb',
        color: darkMode ? '#fcd34d' : '#b45309',
        borderColor: darkMode
          ? 'rgba(251, 191, 36, 0.25)'
          : 'rgba(253, 230, 138, 0.9)',
      }
    }
    return {
      backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.10)' : '#eef2ff',
      color: darkMode ? '#a5b4fc' : '#4338ca',
      borderColor: darkMode
        ? 'rgba(129, 140, 248, 0.25)'
        : 'rgba(199, 210, 254, 0.9)',
    }
  }

  const isExportingAll = exportingKey === 'ALL_FILTERED'
  const isExportingViewingDoc =
    viewingDoc !== null && exportingKey === `DOC:${viewingDoc.key}`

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
          onRefresh={loadReportsData}
          refreshing={loading}
        />

        <section
          style={softCardStyle}
          className="rounded-3xl border p-5 sm:p-6 transition-all"
        >
          {/* แถวค้นหา / วันที่ */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={15}
                style={{ color: mutedTextColor }}
                className="absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ค้นหาเลขที่เอกสาร, ผู้สร้าง, Part, Lot..."
                style={softInputStyle}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-sky-400 transition"
              />
            </div>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              style={softInputStyle}
              className="px-3.5 py-2.5 rounded-2xl border text-xs sm:text-sm font-medium outline-none focus:border-sky-400 transition"
            />

            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                style={softPillStyle}
                className="px-3.5 py-2.5 rounded-2xl border text-xs font-bold hover:-translate-y-0.5 transition cursor-pointer"
              >
                ล้างวันที่
              </button>
            )}
          </div>

          {/* แถวปุ่มกรอง 3 ตาราง Detail + Export .xlsx */}
          <div className="flex flex-wrap items-center gap-2.5 pb-5 mb-5 border-b border-slate-200/70 dark:border-slate-700/70">
            <button
              type="button"
              onClick={() =>
                setTypeFilter(typeFilter === 'RECEIVE' ? 'ALL' : 'RECEIVE')
              }
              style={getFilterBtnStyle('RECEIVE', typeFilter === 'RECEIVE')}
              className="px-3.5 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
            >
              <ArrowDownToLine size={14} />
              <span>รับเข้าคลัง</span>
              <span
                style={{
                  backgroundColor:
                    typeFilter === 'RECEIVE'
                      ? 'rgba(255, 255, 255, 0.22)'
                      : darkMode
                      ? 'rgba(14, 165, 233, 0.22)'
                      : '#e0f2fe',
                  color:
                    typeFilter === 'RECEIVE'
                      ? '#ffffff'
                      : darkMode
                      ? '#bae6fd'
                      : '#0369a1',
                }}
                className="px-2 py-0.5 rounded-full font-black"
              >
                {countReceive}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setTypeFilter(typeFilter === 'ISSUE' ? 'ALL' : 'ISSUE')
              }
              style={getFilterBtnStyle('ISSUE', typeFilter === 'ISSUE')}
              className="px-3.5 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
            >
              <ArrowUpFromLine size={14} />
              <span>เบิกใช้</span>
              <span
                style={{
                  backgroundColor:
                    typeFilter === 'ISSUE'
                      ? 'rgba(255, 255, 255, 0.22)'
                      : darkMode
                      ? 'rgba(245, 158, 11, 0.22)'
                      : '#fef3c7',
                  color:
                    typeFilter === 'ISSUE'
                      ? '#ffffff'
                      : darkMode
                      ? '#fde68a'
                      : '#b45309',
                }}
                className="px-2 py-0.5 rounded-full font-black"
              >
                {countIssue}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setTypeFilter(typeFilter === 'MOVE' ? 'ALL' : 'MOVE')
              }
              style={getFilterBtnStyle('MOVE', typeFilter === 'MOVE')}
              className="px-3.5 py-2 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-2 hover:-translate-y-0.5 transition cursor-pointer"
            >
              <ArrowLeftRight size={14} />
              <span>ย้ายตำแหน่ง</span>
              <span
                style={{
                  backgroundColor:
                    typeFilter === 'MOVE'
                      ? 'rgba(255, 255, 255, 0.22)'
                      : darkMode
                      ? 'rgba(99, 102, 241, 0.22)'
                      : '#e0e7ff',
                  color:
                    typeFilter === 'MOVE'
                      ? '#ffffff'
                      : darkMode
                      ? '#c7d2fe'
                      : '#4338ca',
                }}
                className="px-2 py-0.5 rounded-full font-black"
              >
                {countMove}
              </span>
            </button>

            <div className="ml-auto flex flex-wrap items-center gap-3">
              <div
                style={{ color: secondaryTextColor }}
                className="inline-flex items-center gap-2 text-xs font-bold"
              >
                <span>SHOWING:</span>
                <span
                  style={{
                    backgroundColor: darkMode ? '#172554' : '#e0f2fe',
                    color: darkMode ? '#7dd3fc' : '#0369a1',
                  }}
                  className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-extrabold"
                >
                  {filteredDocs.length}
                </span>
              </div>

              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() => void handleExportExcel()}
                style={{
                  background:
                    'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow: '0 6px 16px -6px rgba(5, 150, 105, 0.45)',
                }}
                className="px-4 py-2 rounded-2xl text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
              >
                <Download size={14} />
                <span>{isExportingAll ? 'กำลัง Export...' : 'Export'}</span>
              </button>
            </div>
          </div>

          {/* ตารางเอกสาร */}
          <div
            style={{
              borderColor: darkMode
                ? 'rgba(148, 163, 184, 0.16)'
                : 'rgba(203, 213, 225, 0.75)',
            }}
            className="overflow-x-auto rounded-2xl border"
          >
            <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
              <thead style={tableHeaderStyle}>
                <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    เลขที่เอกสาร
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 text-center"
                  >
                    ประเภท
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    <button
                      type="button"
                      onClick={handleToggleDateSort}
                      title={
                        sortDir === 'desc'
                          ? 'เรียงจากล่าสุดไปเก่าสุด (กดเพื่อเรียงจากเก่าสุด)'
                          : 'เรียงจากเก่าสุดไปล่าสุด (กดเพื่อเรียงจากล่าสุด)'
                      }
                      className={`inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-xl font-extrabold uppercase tracking-wider transition cursor-pointer ${
                        darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-200/80'
                      }`}
                    >
                      <span>วันที่ทำรายการ</span>
                      {sortDir === 'desc' ? (
                        <ArrowDown size={13} className="text-sky-500" />
                      ) : (
                        <ArrowUp size={13} className="text-sky-500" />
                      )}
                    </button>
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    ผู้สร้าง
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4"
                  >
                    จำนวนรายการ
                  </th>
                  <th
                    style={{ color: primaryTextColor }}
                    className="py-3.5 px-4 text-right"
                  >
                    รายละเอียด
                  </th>
                </tr>
              </thead>
              <tbody
                style={{
                  borderColor: darkMode
                    ? 'rgba(148, 163, 184, 0.12)'
                    : 'rgba(226, 232, 240, 0.85)',
                }}
                className="divide-y"
              >
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ color: mutedTextColor }}
                      className="py-12 text-center text-xs sm:text-sm font-bold"
                    >
                      {loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบรายการเอกสาร'}
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => (
                    <tr
                      key={doc.key}
                      className={`transition-colors ${
                        darkMode ? 'hover:bg-slate-800/70' : 'hover:bg-sky-50/50'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-2">
                          <span
                            style={{ color: primaryTextColor }}
                            className="font-mono font-extrabold text-xs sm:text-sm"
                          >
                            {doc.doc_no}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyDocNo(doc.key, doc.doc_no)}
                            style={softPillStyle}
                            className="px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                          >
                            {copiedKey === doc.key ? (
                              <>
                                <Check
                                  size={12}
                                  style={{
                                    color: darkMode ? '#34d399' : '#059669',
                                  }}
                                />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          style={getTypeBadgeStyle(doc.tx_type)}
                          className="inline-flex items-center justify-center min-w-[88px] px-3 py-1 rounded-full border text-xs font-extrabold tracking-tight"
                        >
                          {doc.typeLabel}
                        </span>
                      </td>

                      <td
                        style={{ color: mutedTextColor }}
                        className="py-3.5 px-4 font-mono text-xs font-semibold"
                      >
                        {doc.created_at
                          ? formatThaiTimestamp(doc.created_at)
                          : '-'}
                      </td>

                      <td
                        style={{ color: primaryTextColor }}
                        className="py-3.5 px-4 text-xs sm:text-sm font-bold"
                      >
                        {doc.created_by}
                      </td>

                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-3.5 px-4 text-xs sm:text-sm font-medium"
                      >
                        <strong
                          style={{ color: primaryTextColor }}
                          className="font-black"
                        >
                          {doc.rows.length.toLocaleString()}
                        </strong>{' '}
                        รายการ
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingDoc(doc)}
                            style={softPillStyle}
                            className="px-3 py-1.5 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer"
                          >
                            <Eye size={13} />
                            <span>ดูข้างใน ({doc.rows.length})</span>
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setTargetDeleteDoc(doc)}
                              style={{
                                backgroundColor: darkMode ? '#3b1118' : '#fff1f2',
                                color: darkMode ? '#fda4af' : '#be123c',
                                borderColor: darkMode
                                  ? 'rgba(244, 63, 94, 0.28)'
                                  : 'rgba(254, 205, 211, 0.9)',
                              }}
                              className="px-2.5 py-1.5 rounded-2xl border text-xs font-extrabold inline-flex items-center gap-1 hover:-translate-y-0.5 transition cursor-pointer"
                            >
                              <Trash2 size={13} />
                              <span>ลบ</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Modal รายละเอียดเอกสาร */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            style={softCardStyle}
            className="w-full max-w-3xl rounded-3xl border p-6 max-h-[85vh] flex flex-col transition-all"
          >
            <div className="flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-200/70 dark:border-slate-700/70">
              <div>
                <h2
                  style={{ color: primaryTextColor }}
                  className="text-base sm:text-lg font-extrabold font-mono"
                >
                  {viewingDoc.doc_no}
                </h2>
                <p style={{ color: mutedTextColor }} className="text-xs mt-0.5">
                  ประเภท: {viewingDoc.typeLabel} • ผู้สร้าง: {viewingDoc.created_by}{' '}
                  • รวม{' '}
                  <strong style={{ color: primaryTextColor }}>
                    {viewingDoc.totalQty.toLocaleString()}
                  </strong>{' '}
                  กล่อง
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingDoc(null)}
                aria-label="ปิดหน้าต่าง"
                style={{ color: mutedTextColor }}
                className={`p-2 rounded-2xl transition cursor-pointer ${
                  darkMode ? 'hover:bg-slate-700/70' : 'hover:bg-slate-100'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                borderColor: darkMode
                  ? 'rgba(148, 163, 184, 0.16)'
                  : 'rgba(203, 213, 225, 0.75)',
              }}
              className="overflow-auto flex-1 rounded-2xl border"
            >
              <table className="w-full text-left border-collapse text-xs sm:text-sm whitespace-nowrap">
                <thead style={tableHeaderStyle}>
                  <tr className="text-[11px] font-extrabold uppercase tracking-wider">
                    <th
                      style={{ color: primaryTextColor }}
                      className="py-3 px-3.5"
                    >
                      #
                    </th>
                    <th
                      style={{ color: primaryTextColor }}
                      className="py-3 px-3.5"
                    >
                      PART
                    </th>
                    <th
                      style={{ color: primaryTextColor }}
                      className="py-3 px-3.5"
                    >
                      LOT
                    </th>
                    <th
                      style={{ color: primaryTextColor }}
                      className="py-3 px-3.5"
                    >
                      LOCATION
                    </th>
                    <th
                      style={{ color: primaryTextColor }}
                      className="py-3 px-3.5 text-right"
                    >
                      QTY
                    </th>
                    <th
                      style={{ color: primaryTextColor }}
                      className="py-3 px-3.5"
                    >
                      REMARK
                    </th>
                  </tr>
                </thead>
                <tbody
                  style={{
                    borderColor: darkMode
                      ? 'rgba(148, 163, 184, 0.12)'
                      : 'rgba(226, 232, 240, 0.85)',
                  }}
                  className="divide-y"
                >
                  {viewingDoc.rows.map((r, idx) => (
                    <tr
                      key={String(r?.id ?? idx)}
                      className={
                        darkMode ? 'hover:bg-slate-800/60' : 'hover:bg-slate-50/80'
                      }
                    >
                      <td
                        style={{ color: mutedTextColor }}
                        className="py-2.5 px-3.5 font-bold"
                      >
                        {idx + 1}
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-2.5 px-3.5 font-mono font-extrabold"
                      >
                        {String(r?.part_name || '-')}
                      </td>
                      <td
                        style={{ color: mutedTextColor }}
                        className="py-2.5 px-3.5 font-mono font-semibold"
                      >
                        {String(r?.lot_no || '-')}
                      </td>
                      <td
                        style={{ color: secondaryTextColor }}
                        className="py-2.5 px-3.5 font-mono font-bold"
                      >
                        {r?.location_name && r?.new_location_name
                          ? `${String(r.location_name)} → ${String(
                              r.new_location_name
                            )}`
                          : String(r?.new_location_name || r?.location_name || '-')}
                      </td>
                      <td
                        style={{ color: primaryTextColor }}
                        className="py-2.5 px-3.5 text-right font-mono font-black tabular-nums"
                      >
                        {getRowQty(r).toLocaleString()}
                      </td>
                      <td
                        style={{ color: mutedTextColor }}
                        className="py-2.5 px-3.5"
                      >
                        {String(r?.remark || '-')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() => void handleExportViewingDoc()}
                style={{
                  background:
                    'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff',
                  boxShadow: '0 6px 16px -6px rgba(5, 150, 105, 0.45)',
                }}
                className="px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 hover:-translate-y-0.5 transition cursor-pointer disabled:opacity-60"
              >
                <Download size={14} />
                <span>
                  {isExportingViewingDoc
                    ? 'กำลัง Export...'
                    : 'Export เอกสารนี้'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setViewingDoc(null)}
                style={softPillStyle}
                className="px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold hover:-translate-y-0.5 transition cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(targetDeleteDoc)}
        darkMode={darkMode}
        title="ยืนยันลบเอกสาร"
        description={
          targetDeleteDoc
            ? `ต้องการลบเลขที่เอกสาร "${targetDeleteDoc.doc_no}" (${targetDeleteDoc.typeLabel} • ${targetDeleteDoc.rows.length} รายการ) ใช่หรือไม่?`
            : ''
        }
        confirmText="ยืนยันลบ"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setTargetDeleteDoc(null)}
      />

      <ToastBanner
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast((prev) => ({ ...prev, msg: '' }))}
      />
    </div>
  )
}
