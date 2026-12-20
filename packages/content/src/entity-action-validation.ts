import { assertObject, requireOnlyKeys } from './content-validation-fields.js'

type Fields = Record<string, unknown>

/** The binding is shared. Author commands use an address, projected commands an entity id. */
function checkBinding(binding: Fields, path: string): void {
  for (const field of ['sprite', 'action'])
    if (typeof binding[field] !== 'string' || !binding[field])
      throw new Error(`${path}.${field}: 期望非空 id`)
  if (typeof binding.loop !== 'boolean') throw new Error(`${path}.loop: 期望 boolean`)
  const start = binding.startAtMs
  if (start !== undefined && (typeof start !== 'number' || !Number.isFinite(start) || start < 0))
    throw new Error(`${path}.startAtMs: 期望非负有限数`)
}

export function checkPageAnimation(value: unknown, path: string): void {
  const binding = assertObject(value, path)
  requireOnlyKeys(binding, ['sprite', 'action', 'loop', 'startAtMs'], path)
  checkBinding(binding, path)
}

export function checkPlayAction(command: Fields, path: string): void {
  checkBinding(command, path)
  if (command.wait !== undefined && typeof command.wait !== 'boolean')
    throw new Error(`${path}.wait: 期望 boolean`)
  if (command.loop && command.wait) throw new Error(`${path}: 循环动作不得 wait`)
}
