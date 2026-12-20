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

/** 内存脚本的稳定引用。chunk 指示分片，id 表示脚本本身。 */
export interface ScriptRef {
  chunk: string
  id: string
}

export function isScriptRef(value: unknown): value is ScriptRef {
  return (
    typeof value === 'object' &&
    value !== null &&
    'chunk' in value &&
    typeof value.chunk === 'string' &&
    value.chunk.length > 0 &&
    'id' in value &&
    typeof value.id === 'string' &&
    value.id.length > 0
  )
}

export function checkScriptRef(value: unknown, path: string): asserts value is ScriptRef {
  if (!isScriptRef(value)) throw new Error(`${path}: 期望 {chunk,id} ScriptRef`)
}

export function checkFacing(value: unknown, path: string): void {
  if (value !== 'up' && value !== 'down' && value !== 'left' && value !== 'right')
    throw new Error(`${path}: 期望 up/down/left/right`)
}
