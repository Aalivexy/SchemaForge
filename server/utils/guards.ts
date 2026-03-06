import type { H3Event } from 'h3'
import { createError, getRouterParam } from 'h3'
import { getSessionUser } from './auth'

export function requireSessionUser(event: H3Event) {
  const user = getSessionUser(event)

  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: '请先登录'
    })
  }

  return user
}

export function requireAdmin(event: H3Event) {
  const user = requireSessionUser(event)

  if (user.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: '仅管理员可执行该操作'
    })
  }

  return user
}

export function requireRegularUser(event: H3Event) {
  const user = requireSessionUser(event)

  if (user.role !== 'user') {
    throw createError({
      statusCode: 403,
      statusMessage: '仅普通用户可执行该操作'
    })
  }

  return user
}

export function requireSchemaParam(event: H3Event) {
  const schema = getRouterParam(event, 'schema')

  if (!schema || !/^[A-Z0-9_]+$/i.test(schema)) {
    throw createError({
      statusCode: 400,
      statusMessage: '非法 schema 名称'
    })
  }

  return schema.toUpperCase()
}

export function requireUserParam(event: H3Event) {
  const id = getRouterParam(event, 'id')

  if (!id || !/^[a-z0-9]+$/.test(id)) {
    throw createError({
      statusCode: 400,
      statusMessage: '非法用户 ID'
    })
  }

  return id
}
