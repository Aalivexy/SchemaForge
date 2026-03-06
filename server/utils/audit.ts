import { insertAuditLog } from './db'

export function writeAuditLog(record: {
  actorId: string
  action: string
  targetType: string
  targetId?: string | null
  success: boolean
  message?: string | null
}) {
  try {
    insertAuditLog(record)
  }
  catch (error) {
    console.error('failed to write audit log', error)
  }
}
