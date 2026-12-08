export type UserRole = 'admin' | 'staff' | 'user'

export interface SessionUser {
  username: string
  display_name: string
  role: UserRole
}

export interface StockBoxRow {
  stock_box_id: string
  part_name: string
  type_carton: string | null
  lot_no: string
  location_name: string
  qty_balance: number
  type: string | null
  status: string
  created_at: string
}

export interface PendingTransaction {
  id: string
  doc_no: string
  tx_type: 'RECEIVE' | 'ISSUE' | 'MOVE'
  order_number: string | null
  service_tag: string | null
  part_name: string
  type_carton: string | null
  lot_no: string | null
  location_name: string | null
  new_location_name: string | null
  qty: number
  remark: string | null
  blow: string | null
  stick: string | null
  change: string | null
  pull: string | null
  sub_type: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  created_by: string
  created_at: string
  reviewed_by: string | null
  reviewed_at: string | null
}