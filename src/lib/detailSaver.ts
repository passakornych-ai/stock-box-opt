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

function buildPendingRow(rec: DetailInsertRecord): Record<string, any> {
  return {
    doc_no: rec.docNo,
    tx_type: rec.txType,
    part_name: rec.partName,
    type_carton: rec.typeCarton ?? '-',
    lot_no: rec.lotNo ?? null,
    location_name: rec.locationName ?? null,
    new_location_name: rec.newLocationName ?? null,
    qty: rec.qty,
    order_number: rec.orderNumber ?? null,
    service_tag: rec.serviceTag ?? null,
    sub_type: rec.subType ?? null,
    blow: rec.blow ?? '-',
    stick: rec.stick ?? '-',
    change: rec.change ?? '-',
    pull: rec.pull ?? '-',
    remark: rec.remark ?? null,
    status: 'PENDING',
    created_by: rec.createdBy,
    created_at: rec.createdAt,
  }
}

export async function insertIntoDetailTable(
  supabase: SupabaseClient,
  records: DetailInsertRecord[]
): Promise<{ error: any }> {
  if (records.length === 0) return { error: null }

  let rows = records.map((r) => buildPendingRow(r))

  // ลอง insert ลง pending_transactions และหากมีคอลัมน์ไหนในตารางนี้ไม่มี ให้ตัดคอลัมน์นั้นออกแล้วลองใหม่
  for (let attempt = 0; attempt < 20; attempt++) {
    const { error } = await supabase.from('pending_transactions').insert(rows)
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

  return { error: new Error('ไม่สามารถบันทึกลงตาราง pending_transactions ได้') }
}
