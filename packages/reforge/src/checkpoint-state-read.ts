import type { RuntimeSceneDef } from '@type-pal/content'
import { record } from './checkpoint-captions.js'

// entityState reads the world value at an address. It cannot select, run or
// resume the resident's interaction. Prove only an unchanged target or an
// added greeting pose, optionally held over a single line. Saved addresses,
// remote writes and trigger selections still pass through their own gates.
export function unchangedStateRead(
  condition: Record<string, unknown>,
  scenes: ReadonlyMap<string, RuntimeSceneDef>,
  originals: ReadonlyMap<string, unknown>,
) {
  const { kind, target } = condition
  if (
    kind !== 'entityState' ||
    !record(target) ||
    typeof target.scene !== 'string' ||
    typeof target.entity !== 'string'
  )
    return
  const old = originals.get(target.scene)
  const room = scenes.get(target.scene)
  if (!record(old) || !Array.isArray(old.entities) || !room) return
  const index = room.entities.findIndex((actor) => actor.id === target.entity)
  const actor = room.entities[index]
  const original: unknown = old.entities[index]
  if (!actor || !record(original) || original.id !== actor.id) return
  const prior = JSON.stringify(original)
  if (JSON.stringify(actor) === prior) return target
  const page = actor.pages?.find((p) => p.id === actor.initialPage)
  if (page?.triggerActivation?.on !== 'interact' || !page.trigger) return
  const flow = actor.behaviors?.trigger?.[page.trigger]?.flow
  if (flow?.kind !== 'stages') return
  const body = flow.stages.find((stage) => stage.id === flow.initial)?.body
  if (!body || body.length < 3) return
  const first = body[0]
  const last = body.at(-1)
  const held = first?.kind === 'takeEntity' && last?.kind === 'releaseEntity'
  const greeting = held ? body.slice(1, -1) : body
  const [face, stand] = greeting
  if (face?.kind !== 'faceEntityToParty' || stand?.kind !== 'setEntityFrame' || stand.frame !== 0)
    return
  const self = (address: typeof stand.target | undefined) =>
    address !== undefined &&
    address !== 'self' &&
    address.scene === target.scene &&
    address.entity === target.entity
  if (!self(face.target) || !self(stand.target)) return
  // Reconstruct the complete prior definition without touching either input.
  const matches = (previous: typeof greeting) =>
    JSON.stringify(actor, (_key, value: unknown) => (value === body ? previous : value)) === prior
  if (held) {
    if (
      greeting.length !== 3 ||
      greeting[2]?.kind !== 'dialog' ||
      !self(first.target) ||
      !self(last.target)
    )
      return
    if (matches(greeting)) return target
  }
  if (matches(greeting.slice(2))) return target
}
