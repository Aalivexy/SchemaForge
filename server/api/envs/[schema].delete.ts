import { writeAuditLog } from '~~/server/utils/audit'
import { requireRegularUser, requireSchemaParam } from '~~/server/utils/guards'
import { deleteEnvironment, ensureOwnedEnvironment } from '~~/server/utils/oracle'

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event)
  const schema = requireSchemaParam(event)
  await ensureOwnedEnvironment(user.id, schema)

  try {
    await deleteEnvironment(schema)
    writeAuditLog({
      actorId: user.id,
      action: 'env.delete',
      targetType: 'oracle-schema',
      targetId: schema,
      success: true
    })
  }
  catch (error) {
    writeAuditLog({
      actorId: user.id,
      action: 'env.delete',
      targetType: 'oracle-schema',
      targetId: schema,
      success: false,
      message: error instanceof Error ? error.message : '删除环境失败'
    })
    throw error
  }

  return { ok: true }
})
