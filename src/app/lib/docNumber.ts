import { createClient } from './supabase'

export async function generateDocNumber(prefix: 'รับเข้าคลัง' | 'เบิกใช้' | 'ย้ายตำแหน่ง') {
  const supabase = createClient()
  const now = new Date()
  const yyyymmdd =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0')

  const basePrefix = `${prefix}-${yyyymmdd}-`

  const { count } = await supabase
    .from('pending_transactions')
    .select('*', { count: 'exact', head: true })
    .ilike('doc_no', `${basePrefix}%`)

  const running = String((count || 0) + 1).padStart(2, '0')
  return `${basePrefix}${running}`
}

export function formatThaiTimestamp(date?: Date | string | null) {
  const target = date ? new Date(date) : new Date()
  if (Number.isNaN(target.getTime())) {
    return new Date().toLocaleString('th-TH', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }
  return target.toLocaleString('th-TH', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}