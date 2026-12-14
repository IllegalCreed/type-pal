import {
  requireOnlyKeys as exactKeys,
  assertObject as record,
} from './content-validation-fields.js'

export { exactKeys, record }

export function nonEmptyString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0)
    throw new Error(`${path}: 期望非空字符串`)
  return value
}

export function checkTriggerActivation(value: unknown, path: string): void {
  const activation = record(value, path)
  exactKeys(activation, ['on', 'range'], path)
  if (activation.on !== 'interact' && activation.on !== 'touch')
    throw new Error(`${path}.on: 期望 interact|touch`)
  if (
    activation.range !== undefined &&
    (!Number.isFinite(activation.range) || Number(activation.range) < 0)
  )
    throw new Error(`${path}.range: 期望非负有限数`)
}

export function checkGridPos(value: unknown, path: string): void {
  const pos = record(value, path)
  exactKeys(pos, ['col', 'row', 'height'], path)
  for (const key of ['col', 'row', 'height'] as const)
    if (typeof pos[key] !== 'number' || !Number.isFinite(pos[key]))
      throw new Error(`${path}.${key}: 期望有限数`)
}
