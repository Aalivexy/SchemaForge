import { randomInt } from 'node:crypto'
import { createError } from 'h3'

const SECRET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
const SCHEMA_SUFFIX_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function assertUserId(id: string) {
  const normalized = id.trim()

  if (!/^[a-z0-9]+$/.test(normalized)) {
    throw createError({
      statusCode: 400,
      statusMessage: '用户 ID 只能包含小写字母和数字'
    })
  }

  return normalized
}

export function buildSchemaStem(userId: string, prefix: string) {
  return `${prefix}${assertUserId(userId).toUpperCase()}_`
}

export function isOwnedSchema(schemaName: string, userId: string, prefix: string) {
  return schemaName.toUpperCase().startsWith(buildSchemaStem(userId, prefix))
}

export function escapeLikePattern(value: string) {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('_', '\\_')
    .replaceAll('%', '\\%')
}

export function generateSchemaName(userId: string, prefix: string, suffixLength: number) {
  const stem = buildSchemaStem(userId, prefix)

  if (stem.length + suffixLength > 30) {
    throw createError({
      statusCode: 400,
      statusMessage: '当前用户 ID 超出 Oracle schema 名长度限制'
    })
  }

  return `${stem}${randomFromAlphabet(SCHEMA_SUFFIX_ALPHABET, suffixLength)}`
}

export function generateSecret(length: number) {
  return randomFromAlphabet(SECRET_ALPHABET, length)
}

function randomFromAlphabet(alphabet: string, length: number) {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join('')
}
