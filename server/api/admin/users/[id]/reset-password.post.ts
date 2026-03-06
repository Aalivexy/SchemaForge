import { hashPassword } from '~~/server/utils/auth'
import { writeAuditLog } from '~~/server/utils/audit'
import { findUserById, updateUserPassword } from '~~/server/utils/db'
import { requireAdmin, requireUserParam } from '~~/server/utils/guards'
import { generateSecret } from '~~/server/utils/schema'
import { getAppConfig } from '~~/server/utils/config'

export default defineEventHandler((event) => {
  const actor = requireAdmin(event)
  const targetUserId = requireUserParam(event)
  const targetUser = findUserById(targetUserId)

  if (!targetUser) {
    throw createError({
      statusCode: 404,
      statusMessage: '用户不存在'
    })
  }

  if (targetUser.role === 'admin') {
    throw createError({
      statusCode: 400,
      statusMessage: '管理员账号不允许在此处重置'
    })
  }

  const password = generateSecret(getAppConfig().environment.passwordLength)
  updateUserPassword(targetUser.id, hashPassword(password))

  writeAuditLog({
    actorId: actor.id,
    action: 'admin.reset-platform-password',
    targetType: 'platform-user',
    targetId: targetUser.id,
    success: true
  })

  return {
    id: targetUser.id,
    password
  }
})
