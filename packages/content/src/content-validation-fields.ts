/** 显式要求的对象键;缺任一 throw。 */
export function requireKeys(obj: object, keys: readonly string[], ctx: string): void {
  for (const k of keys) {
    if (!(k in obj)) throw new Error(`${ctx}: 缺键 "${k}"`)
  }
}

export function requireOnlyKeys(obj: object, keys: readonly string[], ctx: string): void {
  const allowed = new Set(keys)
  for (const key of Object.keys(obj))
    if (!allowed.has(key)) throw new Error(`${ctx}.${key}: 未知字段`)
}

export function assertArray<T>(x: unknown, ctx: string): T[] {
  if (!Array.isArray(x)) throw new Error(`${ctx}: 期望数组`)
  return x as T[]
}

export function assertObject(x: unknown, ctx: string): Record<string, unknown> {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Error(`${ctx}: 期望对象`)
  return x as Record<string, unknown>
}

export function isAllowedString(value: unknown, allowed: readonly string[]): boolean {
  return typeof value === 'string' && allowed.includes(value)
}

export function requireFiniteNumber(
  value: unknown,
  ctx: string,
  opts?: { positive?: boolean; nonzero?: boolean; integer?: boolean },
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${ctx}: 期望有限数`)
  if (opts?.integer && !Number.isInteger(value)) throw new Error(`${ctx}: 期望整数`)
  if (opts?.positive && value <= 0) throw new Error(`${ctx}: 期望正数`)
  if (opts?.nonzero && value === 0) throw new Error(`${ctx}: 不得为 0`)
  return value
}

export function requireSafeInteger(value: unknown, ctx: string): number {
  const number = requireFiniteNumber(value, ctx, { integer: true })
  if (!Number.isSafeInteger(number)) throw new Error(`${ctx}: 期望安全整数`)
  return number
}

export function validateOptionalAssetId(
  record: Record<string, unknown>,
  key: string,
  ctx: string,
): void {
  const value = record[key]
  if (value !== undefined && (typeof value !== 'string' || value.length === 0))
    throw new Error(`${ctx}.${key}: 期望非空 AssetId`)
}

export function validateSoundFields(
  value: unknown,
  fields: readonly string[],
  ctx: string,
): Record<string, unknown> {
  const sounds = assertObject(value, ctx) as Record<string, unknown>
  for (const field of fields) validateOptionalAssetId(sounds, field, ctx)
  return sounds
}

export function requireNonnegativeInteger(value: unknown, ctx: string): number {
  const count = requireSafeInteger(value, ctx)
  if (count < 0) throw new Error(`${ctx}: 期望非负整数`)
  return count
}

export function requireNonemptyId(value: unknown, where: string): asserts value is string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${where}: 期望非空字符串`)
}

/** A table is indexed by id at load time. Never silently shadow an earlier row. */
export function registerUniqueId(ids: Set<string>, value: unknown, where: string): void {
  requireNonemptyId(value, where)
  if (ids.has(value)) throw new Error(`${where}: 重复编号 ${value}`)
  ids.add(value)
}
