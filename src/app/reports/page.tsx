'use client'
import { useEffect, useState, useMemo } from 'react'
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

interface GroupedDoc {
  key: string
  doc_no: string
  docColumn: string | null
  tx_type: TxType
  typeLabel: string
  created_at: string
  created_by: string
  status: string
  rows: any[]
  totalQty: number
}

const DOC_NO_KEYS = [
  'doc_no',
  'document_no',
  'doc_number',
  'document_number',
  'doc_id',
  'receive_no',
  'issue_no',
  'move_no',
]

const detectDocNoColumn = (rows: any[]): string | null => {
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue
    for (const k of DOC_NO_KEYS) {
      if (Object.prototype.hasOwnProperty.call(r, k) && r[k]) {
        return k
      }
    }
  }
  return null
}

const extractDocNo = (r: any, fallbackIndex: number): string => {
  for (const k of DOC_NO_KEYS) {
    if (r && r[k]) return String(r[k]).trim()
  }
  return `DOC-${fallbackIndex + 1}`
}

const getRowQty = (r: any) => Number(r?.qty ?? r?.qty_balance ?? 0) || 0

const getRowDate = (r: any) =>
  String(
    r?.created_at ||
      r?.tx_date ||
      r?.receive_date ||
      r?.issue_date ||
      r?.move_date ||
      r?.updated_at ||
      ''
  )

const getRowUser = (r: any) =>
  String(r?.created_by || r?.operator || r?.user_name || r?.username || '-')

export default function ReportsPage() {
  const router = useRouter()

  const [user, setUser] = useState<SessionUser | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const [receiveRows, setReceiveRows] = useState<any[]>([])
  const [issueRows, setIssueRows] = useState<any[]>([])
  const [moveRows, setMoveRows] = useState<any[]>([])
  const [pendingRows, setPendingRows] = useState<any[]>([])

  const [typeFilter, setTypeFilter] = useState<'ALL' | TxType>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [searchText, setSearchText] = useState('')
  const [dateFilter, setDateFilter] = useState('')

  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [viewingDoc, setViewingDoc] = useState<GroupedDoc | null>(null)
  const [targetDeleteDoc, setTargetDeleteDoc] = useState<GroupedDoc | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' }>({
    msg: '',
    type: 'success',
  })

  const isAdmin = String(user?.role || '').toUpperCase() === 'ADMIN'

  const loadReportsData = async () => {
    setLoading(true)
    const [{ data: rec }, { data: iss }, { data: mov }, { data: pend }] = await Promise.all([
      supabase.from('stock_receive_detail').select('*'),
      supabase.from('stock_issue_detail').select('*'),
      supabase.from('stock_move_detail').select('*'),
      supabase.from('pending_transactions').select('*'),
    ])

    if (rec) setReceiveRows(rec)
    if (iss) setIssueRows(iss)
    if (mov) setMoveRows(mov)
    if (pend) {
      setPendingRows(pend)
      setPendingCount(pend.filter((p: any) => p.status === 'PENDING').length)
    } else {
      setPendingCount(0)
    }
    setLoading(false)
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
    loadReportsData()

    return unsubscribe
  }, [router])

  const allGroupedDocs = useMemo<GroupedDoc[]>(() => {
    const groups = new Map<string, GroupedDoc>()

    const addGroup = (
      rows: any[],
      txType: TxType,
      typeLabel: string,
      defaultStatus: string
    ) => {
      const docCol = detectDocNoColumn(rows)

      rows.forEach((r, idx) => {
        const docNo = extractDocNo(r, idx)
        const key = `${txType}::${docNo}`
        const rowDate = getRowDate(r)
        const rowUser = getRowUser(r)
        const rowStatus = String(r?.status || defaultStatus).toUpperCase()

        const existing = groups.get(key)
        if (existing) {
          existing.rows.push(r)
          existing.totalQty += getRowQty(r)
          if (!existing.created_at && rowDate) existing.created_at = rowDate
          if (existing.created_by === '-' && rowUser !== '-') existing.created_by = rowUser
        } else {
          groups.set(key, {
            key,
            doc_no: docNo,
            docColumn: docCol,
            tx_type: txType,
            typeLabel,
            created_at: rowDate,
            created_by: rowUser,
            status: rowStatus,
            rows: [r],
            totalQty: getRowQty(r),
          })
        }
      })
    }

    addGroup(receiveRows, 'RECEIVE', 'รับเข้าคลัง', 'APPROVED')
    addGroup(issueRows, 'ISSUE', 'เบิกใช้', 'APPROVED')
    addGroup(moveRows, 'MOVE', 'ย้ายตำแหน่ง', 'APPROVED')

    const pendingDocCol = detectDocNoColumn(pendingRows)
    pendingRows.forEach((p: any, idx: number) => {
      const rawTx = String(p?.tx_type || '').toUpperCase()
      const txType: TxType =
        rawTx === 'ISSUE' ? 'ISSUE' : rawTx === 'MOVE' ? 'MOVE' : 'RECEIVE'
      const typeLabel =
        txType === 'RECEIVE' ? 'รับเข้าคลัง' : txType === 'ISSUE' ? 'เบิกใช้' : 'ย้ายตำแหน่ง'
      const docNo = extractDocNo(p, idx)
      const st = String(p?.status || 'PENDING').toUpperCase()
      const key = `${st}::${txType}::${docNo}`

      const existing = groups.get(key)
      if (existing) {
        existing.rows.push(p)
        existing.totalQty += getRowQty(p)
      } else {
        groups.set(key, {
          key,
          doc_no: docNo,
          docColumn: pendingDocCol,
          tx_type: txType,
          typeLabel,
          created_at: getRowDate(p),
          created_by: getRowUser(p),
          status: st,
          rows: [p],
          totalQty: getRowQty(p),
        })
      }
    })

    return Array.from(groups.values()).sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0
      return tb - ta
    })
  }, [receiveRows, issueRows, moveRows, pendingRows])

  const approvedDocs = useMemo(
    () => allGroupedDocs.filter((d) => d.status !== 'PENDING' && d.status !== 'REJECTED'),
    [allGroupedDocs]
  )

  const countReceive = useMemo(
    () => approvedDocs.filter((d) => d.tx_type === 'RECEIVE').length,
    [approvedDocs]
  )
  const countIssue = useMemo(
    () => approvedDocs.filter((d) => d.tx_type === 'ISSUE').length,
    [approvedDocs]
  )
  const countMove = useMemo(
    () => approvedDocs.filter((d) => d.tx_type === 'MOVE').length,
    [approvedDocs]
  )

  const filteredDocs = useMemo(() => {
    return allGroupedDocs.filter((doc) => {
      if (typeFilter !== 'ALL' && doc.tx_type !== typeFilter) return false

      if (statusFilter === 'ALL') {
        if (doc.status === 'PENDING') return false
      } else if (doc.status !== statusFilter) {
        return false
      }

      if (dateFilter) {
        const dStr = doc.created_at ? new Date(doc.created_at).toISOString().slice(0, 10) : ''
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
            String(r?.part_name || '').toLowerCase().includes(q) ||
            String(r?.lot_no || '').toLowerCase().includes(q) ||
            String(r?.location_name || '').toLowerCase().includes(q) ||
            String(r?.new_location_name || '').toLowerCase().includes(q) ||
            String(r?.order_number || '').toLowerCase().includes(q) ||
            String(r?.service_tag || '').toLowerCase().includes(q)
        )
        if (!matchDoc && !matchRows) return false
      }

      return true
    })
  }, [allGroupedDocs, typeFilter, statusFilter, dateFilter, searchText])

  const handleCopyDocNo = async (key: string, docNo: string) => {
    try {
      await navigator.clipboard.writeText(docNo)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500)
    } catch {
      setToast({ msg: 'ไม่สามารถคัดลอกเลขที่เอกสารได้', type: 'error' })
    }
  }

  const handleExportExcel = () => {
    const exportRows: Record<string, any>[] = []
    filteredDocs.forEach((doc) => {
      doc.rows.forEach((r) => {
        exportRows.push({
          เลขที่เอกสาร: doc.doc_no,
          ประเภท: doc.typeLabel,
          สถานะ: doc.status,
          วันที่ทำรายการ: doc.created_at ? formatThaiTimestamp(doc.created_at) : '-',
          ผู้สร้าง: doc.created_by,
          Part: r?.part_name || '-',
          TypeCarton: r?.type_carton || r?.type_cartons || '-',
          Lot: r?.lot_no || '-',
          Locationต้นทาง: r?.location_name || '-',
          Locationปลายทาง: r?.new_location_name || '-',
          QTY: getRowQty(r),
          OrderNumber: r?.order_number || '-',
          ServiceTag: r?.service_tag || '-',
          Remark: r?.remark || '-',
        })
      })
    })

    if (exportRows.length === 0) {
      setToast({ msg: 'ไม่มีข้อมูลสำหรับ Export', type: 'error' })
      return
    }

    const ws = XLSX.utils.json_to_sheet(exportRows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Reports')
    XLSX.writeFile(wb, `stock-box-reports-${new Date().toISOString().slice(0, 10)}.xlsx`)
    setToast({ msg: `Export ไฟล์ Excel สำเร็จ (${exportRows.length} รายการ)`, type: 'success' })
  }

  const adjustStockForDoc = async (doc: GroupedDoc) => {
    if (doc.status === 'PENDING') return

    for (const r of doc.rows) {
      const part = String(r?.part_name || '').trim()
      const lot = r?.lot_no ? String(r.lot_no).trim() : null
      const qty = getRowQty(r)
      if (!part || qty <= 0) continue

      if (doc.tx_type === 'RECEIVE') {
        const loc = String(r?.new_location_name || r?.location_name || '')
          .trim()
          .toUpperCase()
        const { data: existing } = await supabase
          .from('stock_box')
          .select('*')
          .eq('part_name', part)
          .eq('location_name', loc)
        const target = (existing || []).find((row: any) => (row.lot_no || null) === lot)
        if (target) {
          const nextQty = Math.max(0, getRowQty(target) - qty)
          await supabase.from('stock_box').update({ qty_balance: nextQty }).eq('id', target.id)
        }
      } else if (doc.tx_type === 'ISSUE') {
        const loc = String(r?.location_name || '').trim().toUpperCase()
        const { data: existing } = await supabase
          .from('stock_box')
          .select('*')
          .eq('part_name', part)
          .eq('location_name', loc)
        const target = (existing || []).find((row: any) => (row.lot_no || null) === lot)
        if (target) {
          const nextQty = getRowQty(target) + qty
          await supabase.from('stock_box').update({ qty_balance: nextQty }).eq('id', target.id)
        }
      } else if (doc.tx_type === 'MOVE') {
        const fromLoc = String(r?.location_name || '').trim().toUpperCase()
        const toLoc = String(r?.new_location_name || '').trim().toUpperCase()

        const { data: toRows } = await supabase
          .from('stock_box')
          .select('*')
          .eq('part_name', part)
          .eq('location_name', toLoc)
        const toTarget = (toRows || []).find((row: any) => (row.lot_no || null) === lot)
        if (toTarget) {
          const nextToQty = Math.max(0, getRowQty(toTarget) - qty)
          await supabase.from('stock_box').update({ qty_balance: nextToQty }).eq('id', toTarget.id)
        }

        const { data: fromRows } = await supabase
          .from('stock_box')
          .select('*')
          .eq('part_name', part)
          .eq('location_name', fromLoc)
        const fromTarget = (fromRows || []).find((row: any) => (row.lot_no || null) === lot)
        if (fromTarget) {
          const nextFromQty = getRowQty(fromTarget) + qty
          await supabase
            .from('stock_box')
            .update({ qty_balance: nextFromQty })
            .eq('id', fromTarget.id)
        }
      }
    }
  }

  const handleConfirmDelete = async () => {
    if (!targetDeleteDoc || !isAdmin) return
    setDeleting(true)

    try {
      await adjustStockForDoc(targetDeleteDoc)

      const tableName =
        targetDeleteDoc.status === 'PENDING'
          ? 'pending_transactions'
          : targetDeleteDoc.tx_type === 'RECEIVE'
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
          .map((r: any) => r?.id)
          .filter((id: any) => id !== undefined && id !== null)

        if (ids.length === 0) {
          throw new Error('ไม่พบคอลัมน์เลขที่เอกสารหรือ id สำหรับลบข้อมูลในตารางนี้')
        }

        const { error } = await supabase.from(tableName).delete().in('id', ids)
        if (error) throw error
      }

      setToast({
        msg: `ลบเอกสาร "${targetDeleteDoc.doc_no}" เรียบร้อยแล้ว`,
        type: 'success',
      })
      if (viewingDoc?.key === targetDeleteDoc.key) {
        setViewingDoc(null)
      }
      await loadReportsData()
    } catch (err: any) {
      setToast({
        msg: `ลบเอกสารไม่สำเร็จ: ${err?.message || 'เกิดข้อผิดพลาด'}`,
        type: 'error',
      })
    } finally {
      setDeleting(false)
      setTargetDeleteDoc(null)
    }
  }

  const fieldCls = `px-3.5 py-2.5 rounded-xl border text-sm outline-none transition ${
    darkMode
      ? 'bg-slate-900/70 border-slate-700 text-slate-100 focus:border-sky-500'
      : 'bg-slate-50/80 border-slate-200 text-slate-800 focus:bg-white focus:border-sky-500'
  }`

  const badgeCls = (tx: TxType) => {
    if (tx === 'RECEIVE') {
      return 'bg-sky-500/15 text-sky-700 border border-sky-500/30 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-400/30'
    }
    if (tx === 'ISSUE') {
      return 'bg-amber-500/15 text-amber-800 border border-amber-500/35 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/30'
    }
    return 'bg-indigo-500/15 text-indigo-700 border border-indigo-500/30 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/30'
  }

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
          onRefresh={loadReportsData}
          refreshing={loading}
        />

        <div
          className={`rounded-2xl border p-5 sm:p-6 ${
            darkMode
              ? 'bg-slate-800/90 border-slate-700/80'
              : 'bg-white border-slate-200/80 shadow-2xs'
          }`}
        >
          {/* แถวตัวกรองสถานะ / ค้นหา / วันที่ */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${fieldCls} font-semibold`}
            >
              <option value="ALL">สถานะ: ทั้งหมด</option>
              <option value="APPROVED">อนุมัติแล้ว</option>
              <option value="PENDING">รออนุมัติ</option>
              <option value="REJECTED">ไม่อนุมัติ</option>
            </select>

            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="ค้นหาเลขที่เอกสาร, ผู้สร้าง, Part, Lot..."
                className={`${fieldCls} w-full pl-9`}
              />
            </div>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={fieldCls}
            />

            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                ล้างวันที่
              </button>
            )}
          </div>

          {/* แถวปุ่มกรองประเภทเอกสาร + Export .xlsx */}
          <div className="flex flex-wrap items-center gap-2.5 pb-5 mb-5 border-b border-slate-200/70 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setTypeFilter(typeFilter === 'RECEIVE' ? 'ALL' : 'RECEIVE')}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                typeFilter === 'RECEIVE'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-sky-300 hover:border-sky-500'
                  : 'bg-sky-50/70 border-sky-200 text-sky-700 hover:bg-sky-100'
              }`}
            >
              <ArrowDownToLine size={14} />
              รับเข้าคลัง
              <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-sky-800 font-extrabold">
                {countReceive}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter(typeFilter === 'ISSUE' ? 'ALL' : 'ISSUE')}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                typeFilter === 'ISSUE'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-amber-300 hover:border-amber-500'
                  : 'bg-amber-50/70 border-amber-200 text-amber-700 hover:bg-amber-100'
              }`}
            >
              <ArrowUpFromLine size={14} />
              เบิกใช้
              <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-amber-800 font-extrabold">
                {countIssue}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter(typeFilter === 'MOVE' ? 'ALL' : 'MOVE')}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                typeFilter === 'MOVE'
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : darkMode
                  ? 'bg-slate-900/60 border-slate-700 text-indigo-300 hover:border-indigo-500'
                  : 'bg-indigo-50/70 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <ArrowLeftRight size={14} />
              ย้ายตำแหน่ง
              <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-indigo-800 font-extrabold">
                {countMove}
              </span>
            </button>

            <div className="ml-auto flex items-center gap-3">
              <span className="text-xs font-bold text-slate-400">
                SHOWING:{' '}
                <span className="px-2 py-1 rounded-lg bg-sky-100 text-sky-700">
                  {filteredDocs.length}
                </span>
              </span>

              <button
                type="button"
                onClick={handleExportExcel}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download size={14} /> Export .xlsx
              </button>
            </div>
          </div>

          {/* ตารางเอกสาร */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr
                  className={`border-b text-xs font-bold ${
                    darkMode
                      ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                      : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                  }`}
                >
                  <th className="py-3 px-3">เลขที่เอกสาร</th>
                  <th className="py-3 px-3 text-center">ประเภท</th>
                  <th className="py-3 px-3">วันที่ทำรายการ ↑↓</th>
                  <th className="py-3 px-3">ผู้สร้าง</th>
                  <th className="py-3 px-3">จำนวนรายการ</th>
                  <th className="py-3 px-3 text-right">รายละเอียด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                      {loading ? 'กำลังโหลดข้อมูล...' : 'ไม่พบรายการเอกสาร'}
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => (
                    <tr
                      key={doc.key}
                      className={
                        darkMode ? 'hover:bg-slate-700/30' : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="py-3.5 px-3">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-mono font-bold text-xs sm:text-sm">
                            {doc.doc_no}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyDocNo(doc.key, doc.doc_no)}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                              darkMode
                                ? 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-700'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {copiedKey === doc.key ? (
                              <>
                                <Check size={12} className="text-emerald-600" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy size={12} /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[84px] px-3 py-1 rounded-full text-xs font-bold tracking-tight ${badgeCls(
                            doc.tx_type
                          )}`}
                        >
                          {doc.typeLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {doc.created_at ? formatThaiTimestamp(doc.created_at) : '-'}
                      </td>

                      <td className="py-3.5 px-3 text-xs sm:text-sm font-semibold">
                        {doc.created_by}
                      </td>

                      <td className="py-3.5 px-3 text-xs sm:text-sm">
                        <strong className="font-extrabold">{doc.rows.length}</strong> รายการ
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingDoc(doc)}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                              darkMode
                                ? 'border-slate-600 bg-slate-700/60 text-slate-100 hover:bg-slate-700'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Eye size={13} /> ดูข้างใน ({doc.rows.length})
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setTargetDeleteDoc(doc)}
                              className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <Trash2 size={13} /> ลบ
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
        </div>
      </div>

      {/* Modal ดูรายละเอียดในเอกสาร */}
      {viewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div
            className={`w-full max-w-3xl rounded-2xl border p-6 shadow-2xl max-h-[85vh] flex flex-col ${
              darkMode
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200/70 dark:border-slate-700">
              <div>
                <h2 className="text-base font-extrabold font-mono">{viewingDoc.doc_no}</h2>
                <p className="text-xs text-slate-400">
                  ประเภท: {viewingDoc.typeLabel} • ผู้สร้าง: {viewingDoc.created_by} • รวม{' '}
                  {viewingDoc.totalQty.toLocaleString()} กล่อง
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr
                    className={`border-b text-xs font-bold uppercase ${
                      darkMode
                        ? 'border-slate-700 text-slate-400 bg-slate-900/40'
                        : 'border-slate-200/70 text-slate-500 bg-slate-50/70'
                    }`}
                  >
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">PART</th>
                    <th className="py-2.5 px-3">LOT</th>
                    <th className="py-2.5 px-3">LOCATION</th>
                    <th className="py-2.5 px-3 text-right">QTY</th>
                    <th className="py-2.5 px-3">REMARK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {viewingDoc.rows.map((r: any, idx: number) => (
                    <tr key={r?.id ?? idx}>
                      <td className="py-2.5 px-3 text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold">{r?.part_name || '-'}</td>
                      <td className="py-2.5 px-3 font-mono">{r?.lot_no || '-'}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {r?.location_name && r?.new_location_name
                          ? `${r.location_name} → ${r.new_location_name}`
                          : r?.new_location_name || r?.location_name || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold">
                        {getRowQty(r).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{r?.remark || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200/70 dark:border-slate-700 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingDoc(null)}
                className={`px-4 py-2 rounded-xl border text-sm font-semibold cursor-pointer ${
                  darkMode
                    ? 'bg-slate-700 border-slate-600 text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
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
            ? `ต้องการลบเลขที่เอกสาร "${targetDeleteDoc.doc_no}" (${targetDeleteDoc.typeLabel} • ${targetDeleteDoc.rows.length} รายการ) และปรับยอดสต๊อกให้สอดคล้องกันใช่หรือไม่?`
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
