import { z } from 'zod'
import { createSessionForUser, verifyPassword } from '~~/server/utils/auth'
import { writeAuditLog } from '~~/server/utils/audit'
import { findUserById } from '~~/server/utils/db'
import { assertUserId } from '~~/server/utils/schema'

const loginSchema = z.object({
  id: z.string().transform(assertUserId),
  password: z.string().min(1)
})

export default defineEventHandler(async (event) => {
  const payload = loginSchema.parse(await readBody(event))
  const user = findUserById(payload.id)

  if (!user || !verifyPassword(payload.password, user.passwordHash)) {
    writeAuditLog({
      actorId: payload.id,
      action: 'auth.login',
      targetType: 'platform-user',
      targetId: payload.id,
      success: false,
      message: '账号或密码错误'
    })

    throw createError({
      statusCode: 401,
      statusMessage: '账号或密码错误'
    })
  }

  createSessionForUser(event, user.id)
  writeAuditLog({
    actorId: user.id,
    action: 'auth.login',
    targetType: 'platform-user',
    targetId: user.id,
    success: true
  })

  return {
    id: user.id,
    role: user.role
  }
})
