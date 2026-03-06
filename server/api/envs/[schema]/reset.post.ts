import { writeAuditLog } from '~~/server/utils/audit'
import { requireRegularUser, requireSchemaParam } from '~~/server/utils/guards'
import { ensureOwnedEnvironment, recreateEnvironment } from '~~/server/utils/oracle'

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event)
  const schema = requireSchemaParam(event)
  await ensureOwnedEnvironment(user.id, schema)

  try {
    const result = await recreateEnvironment(schema)
    writeAuditLog({
      actorId: user.id,
      action: 'env.reset',
      targetType: 'oracle-schema',
      targetId: schema,
      success: true
    })
    return result
  }
  catch (error) {
    writeAuditLog({
      actorId: user.id,
      action: 'env.reset',
      targetType: 'oracle-schema',
      targetId: schema,
      success: false,
      message: error instanceof Error ? error.message : '重置环境失败'
    })
    throw error
  }
})
