import { SupabaseClient } from '@supabase/supabase-js'

export type DetailTxType = 'RECEIVE' | 'ISSUE' | 'MOVE'

export interface DetailInsertRecord {
  docNo: string
  txType: DetailTxType
  partName: string
  typeCarton?: string | null
  lotNo?: string | null
  locationName?: string | null
  newLocationName?: string | null
  qty: number
  orderNumber?: string | null
  serviceTag?: string | null
  subType?: string | null
  blow?: string | null
  stick?: string | null
  change?: string | null
  pull?: string | null
  remark?: string | null
  createdBy: string
  createdAt: string
}

const TABLE_MAP: Record<DetailTxType, string> = {
  RECEIVE: 'stock_receive_detail',
  ISSUE: 'stock_issue_detail',
  MOVE: 'stock_move_detail',
}

const ID_COL_MAP: Record<DetailTxType, string> = {
  RECEIVE: 'receive_id',
  ISSUE: 'issue_id',
  MOVE: 'move_id',
}

const NO_COL_MAP: Record<DetailTxType, string> = {
  RECEIVE: 'receive_no',
  ISSUE: 'issue_no',
  MOVE: 'move_no',
}

const PREFIX_MAP: Record<DetailTxType, string> = {
  RECEIVE: 'REC',
  ISSUE: 'ISS',
  MOVE: 'MOV',
}

function buildCandidateRow(rec: DetailInsertRecord, index: number): Record<string, any> {
  const idCol = ID_COL_MAP[rec.txType]
  const noCol = NO_COL_MAP[rec.txType]
  const generatedCode = `${PREFIX_MAP[rec.txType]}_${Date.now()}_${index + 1}`

  return {
    [idCol]: generatedCode,
    [noCol]: rec.docNo,
    doc_no: rec.docNo,
    tx_type: rec.txType,
    part_name: rec.partName,
    type_carton: rec.typeCarton ?? '-',
    type_cartons: rec.typeCarton ?? '-',
    lot_no: rec.lotNo ?? null,
    location_name: rec.locationName ?? null,
    new_location_name: rec.newLocationName ?? null,
    qty: rec.qty,
    order_number: rec.orderNumber ?? null,
    service_tag: rec.serviceTag ?? null,
    sub_type: rec.subType ?? null,
    type_name: rec.subType ?? null,
    blow: rec.blow ?? '-',
    stick: rec.stick ?? '-',
    change: rec.change ?? '-',
    pull: rec.pull ?? '-',
    remark: rec.remark ?? null,
    created_by: rec.createdBy,
    created_at: rec.createdAt,
  }
}

export async function insertIntoDetailTable(
  supabase: SupabaseClient,
  records: DetailInsertRecord[]
): Promise<{ error: any }> {
  if (records.length === 0) return { error: null }

  const txType = records[0].txType
  const tableName = TABLE_MAP[txType]
  let rows = records.map((r, i) => buildCandidateRow(r, i))

  // ลอง insert และถ้า Supabase แจ้งว่าคอลัมน์ไหนไม่มีในตาราง ให้ตัดคอลัมน์นั้นออกแล้วลองใหม่
  for (let attempt = 0; attempt < 15; attempt++) {
    const { error } = await supabase.from(tableName).insert(rows)
    if (!error) return { error: null }

    const msg = String(error.message || '')
    const colMatch =
      msg.match(/column "([^"]+)" of relation "[^"]+" does not exist/i) ||
      msg.match(/Could not find the '([^']+)' column/i)

    const missingCol = colMatch?.[1]
    if (!missingCol) {
      return { error }
    }

    rows = rows.map((row) => {
      const copy = { ...row }
      delete copy[missingCol]
      return copy
    })
  }

  return { error: new Error(`ไม่สามารถบันทึกลงตาราง ${tableName} ได้`) }
}
