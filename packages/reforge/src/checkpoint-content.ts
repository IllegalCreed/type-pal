import type { BehaviorCursor, EntityAddress, RuntimeSceneDef, WorldState } from '@type-pal/content'
import { sha256Bytes } from './hash.js'
import type { LoadedCurrentProject } from './project-loader.js'
import { RuntimeSharedScriptResolver } from './runtime-script-compiler.js'
import { AutomaticScriptPreflight } from './runtime-script-preflight.js'
import type { StoredSavePayload } from './save/types.js'

export type EnterCheckpoint = (world: WorldState, states: StoredSavePayload['sceneRuntime']) => void

type Program = Pick<LoadedCurrentProject, 'manifest' | 'items' | 'sharedScripts'>

export function projectProgramDigest(
  { manifest, items, sharedScripts }: Program,
  scenes: readonly unknown[],
) {
  return sha256Bytes(
    new TextEncoder().encode(JSON.stringify({ manifest, items, sharedScripts, scenes })),
  )
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Entity, trigger variant and stage captions are editor text. The facing
// guard and both script operations resolve the entity by its stable ID.
// Keep every address, page, command, dialogue and label inside a command.
function targetDefinition(value: unknown) {
  if (!record(value) || !record(value.behaviors) || !record(value.behaviors.trigger))
    return JSON.stringify(value)
  const captions = new WeakSet<object>([value])
  for (const variant of Object.values(value.behaviors.trigger)) {
    if (!record(variant)) continue
    captions.add(variant)
    if (record(variant.flow) && Array.isArray(variant.flow.stages)) {
      for (const stage of variant.flow.stages) if (record(stage)) captions.add(stage)
    }
  }
  return JSON.stringify(value, function (key, field: unknown) {
    if (key === 'label' && typeof field === 'string' && captions.has(this)) return undefined
    return field
  })
}

// On an unvisited, unreferenced scene no secondary page can have been
// selected. A strictly removed interaction on such a page cannot create a
// dependency. Never ignore a change to the initial page or its commands.
function sameGuardedTarget(prior: unknown, current: RuntimeSceneDef['entities'][number]) {
  if (targetDefinition(prior) === targetDefinition(current)) return true
  if (!record(prior) || !Array.isArray(prior.pages) || !current.initialPage) return false
  const pages = prior.pages.map((page: unknown, index: number) => {
    const next = current.pages?.[index]
    if (
      !record(page) ||
      !next ||
      next.id === current.initialPage ||
      next.trigger !== undefined ||
      next.triggerActivation !== undefined ||
      typeof page.trigger !== 'string' ||
      !record(page.triggerActivation) ||
      page.triggerActivation.on !== 'interact'
    )
      return page
    const { trigger, triggerActivation, ...inactive } = page
    return inactive
  })
  return targetDefinition({ ...prior, pages }) === targetDefinition(current)
}

// Only the *current* trigger on an unreachable target may have gained a
// timed scroll. Reconstruct its untimed presentation, leaving the old
// evidence, placements, pages, automatic flows and every other command intact.
// A clear immediately before that scroll may also have gained a redraw tick.
function addedLocalScrollTiming(prior: unknown, current: RuntimeSceneDef['entities'][number]) {
  if (!current.behaviors?.trigger) return false
  const copy = structuredClone(current)
  let changed = false
  for (const variant of Object.values(copy.behaviors?.trigger ?? {})) {
    for (const stage of variant.flow.stages) {
      const body = stage.body
      for (let i = body.length - 1; i >= 0; i--) {
        const command = body[i]
        if (
          command?.kind !== 'dialog' ||
          command.cue.slot !== 'narration' ||
          command.cue.autoAdvance !== 1400
        )
          continue
        delete command.cue.autoAdvance
        changed = true
        const pause = body[i - 1]
        if (
          pause?.kind === 'wait' &&
          pause.ms === 100 &&
          Object.keys(pause).length === 2 &&
          body[i - 2]?.kind === 'clearDialog'
        )
          body.splice(i - 1, 1)
      }
    }
  }
  return changed && targetDefinition(copy) === targetDefinition(prior)
}

// An item can select a separate, non-page trigger only after a successful
// facing check. Prove that its sole stage gained a timed notice and world
// ticks. Reconstruct the original, including the old reveal delay. Do not
// discard arbitrary waits or clears, or look inside loops and branches.
function retimedItemTrigger(
  prior: unknown,
  current: RuntimeSceneDef['entities'][number],
  id: string,
) {
  if (current.pages?.some((page) => page.trigger === id)) return false
  const copy = structuredClone(current)
  const stages = copy.behaviors?.trigger?.[id]?.flow.stages
  const body = stages?.[0]?.body
  if (!body || stages?.length !== 1) return false
  let notice = 0,
    ticks = 0
  for (let i = body.length - 1; i >= 0; i--) {
    const command = body[i]
    const prev = body[i - 1]
    if (
      command?.kind === 'dialog' &&
      command.cue.slot === 'narration' &&
      command.cue.autoAdvance === 1400
    ) {
      delete command.cue.autoAdvance
      notice++
    }
    if (
      command?.kind === 'clearDialog' &&
      prev?.kind === 'fade' &&
      prev.dir === 'in' &&
      body[i + 1]?.kind === 'dialog'
    ) {
      body.splice(i + 1, 0, { kind: 'wait', ms: 180 })
    }
    if (command?.kind !== 'wait') continue
    if (
      !Number.isSafeInteger(command.ms) ||
      command.ms <= 0 ||
      command.ms % 100 !== 0 ||
      Object.keys(command).length !== 2
    )
      return false
    if (prev?.kind === 'clearDialog' && command.ms === 100) {
      body.splice(i, 1)
      continue
    }
    command.ms = (command.ms / 100) * 40
    ticks++
    if (prev?.kind === 'clearDialog' && Object.keys(prev).length === 1) {
      body.splice(i - 1, 1)
      i--
    }
  }
  return notice === 1 && ticks > 0 && targetDefinition(copy) === targetDefinition(prior)
}

// Both facingEntity and planItemEntityPlacement reject a different current
// scene before looking up the target. Never exempt a saved address.
function guardedItemTargets(
  items: Program['items'],
  scenes: ReadonlyMap<string, RuntimeSceneDef>,
  originals: ReadonlyMap<string, unknown>,
) {
  function localTarget(target: EntityAddress, guarded: boolean, selected?: string) {
    const scene = scenes.get(target.scene)
    const prior = originals.get(target.scene)
    if (!scene || !record(prior) || !Array.isArray(prior.entities)) return false
    const index = scene.entities.findIndex((e) => e.id === target.entity)
    if (index < 0) return false
    const current = scene.entities[index]
    if (!current) return false
    const original: unknown = prior.entities[index]
    const same = guarded
      ? sameGuardedTarget(original, current)
      : JSON.stringify(current) === JSON.stringify(original)
    return (
      same ||
      addedLocalScrollTiming(original, current) ||
      (selected !== undefined && retimedItemTrigger(original, current, selected))
    )
  }
  const local = new WeakSet<object>()
  for (const item of Object.values(items)) {
    for (const effect of item.use?.effects ?? []) {
      if (effect.kind === 'placeEntityInFront' && localTarget(effect.target, false))
        local.add(effect.target)
      if (effect.kind !== 'itemPrivateScript') continue
      const [guard, ...rest] = effect.script.body
      if (
        guard?.kind !== 'branch' ||
        guard.cond.kind !== 'not' ||
        guard.cond.cond.kind !== 'facingEntity' ||
        guard.then.at(-1)?.kind !== 'returnScript' ||
        !guard.then.slice(0, -1).every((c) => c.kind === 'dialog') ||
        guard.else?.length
      )
        continue
      const target = guard.cond.cond.target
      const select = rest[0],
        run = rest.at(-1)
      const selected =
        select?.kind === 'selectEntityBehavior' &&
        select.channel === 'trigger' &&
        select.selection.kind === 'use' &&
        run?.kind === 'runEntityTrigger' &&
        [select, run].every(
          (c) => c.target.scene === target.scene && c.target.entity === target.entity,
        ) &&
        rest.slice(1, -1).every((c) => c.kind === 'loseItem' && c.itemId === item.id)
          ? select.selection.value
          : undefined
      if (!localTarget(target, true, selected)) continue
      local.add(target)
      for (const command of rest) {
        if (
          (command.kind === 'selectEntityBehavior' || command.kind === 'runEntityTrigger') &&
          command.target.scene === target.scene &&
          command.target.entity === target.entity
        )
          local.add(command.target)
      }
    }
  }
  return local
}

function assertDetached(value: unknown, changed: ReadonlySet<string>, local?: WeakSet<object>) {
  if (!value || typeof value !== 'object') return
  for (const [k, v] of Object.entries(value)) {
    // A destination alone does not execute the target. A prior visit, stored
    // state or a remote entity/scene address is a dependency, even off screen.
    if (k === 'scene' && 'kind' in value && value.kind === 'loadScene') continue
    if (k === 'scene' && local?.has(value)) continue
    if (changed.has(k) || (typeof v === 'string' && changed.has(v))) {
      throw new Error(`checkpoint dependency changed: ${changed.has(k) ? k : v}`)
    }
    assertDetached(v, changed, local)
  }
}

/** Derive a previous program identity from the current canonical project.
 * Only whole, unused scenes may differ. Untrusted data is hashed, never run.
 * A missing scene, different ordering or any other change fails the digest. */
export async function verifyCheckpointSource(
  project: Program,
  scenes: readonly RuntimeSceneDef[],
  payload: StoredSavePayload,
  originals: unknown,
) {
  if (!Array.isArray(originals) || !originals.length)
    throw new Error('checkpoint requires source evidence')
  const byId = new Map(scenes.map((s) => [s.id, s]))
  const changed = new Map<string, unknown>()
  for (const entry of originals) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof entry.id !== 'string' ||
      !byId.has(entry.id) ||
      changed.has(entry.id)
    )
      throw new Error('invalid checkpoint source scene')
    changed.set(entry.id, entry)
  }
  const ids = new Set(changed.keys())
  assertDetached(payload, ids)
  for (const scene of scenes)
    if (payload.sceneRuntime[scene.id] || payload.world.script?.behaviors.entities?.[scene.id])
      assertDetached(scene, ids)
  assertDetached(project.sharedScripts, ids)
  assertDetached(project.items, ids, guardedItemTargets(project.items, byId, changed))
  const digest = await projectProgramDigest(
    project,
    scenes.map((scene) => changed.get(scene.id) ?? scene),
  )
  let count = 0
  for (const actors of Object.values(payload.world.script?.behaviors.entities ?? {}))
    for (const entry of Object.values(actors)) {
      const resume = entry.auto?.cursor?.resume
      if (!resume) continue
      if (resume.digest !== digest) throw new Error('checkpoint source digest mismatch')
      count++
    }
  if (count === 0) throw new Error('checkpoint without a continuation cannot identify its source')
  const current = await projectProgramDigest(project, scenes)
  if (digest === current) throw new Error('redundant checkpoint proof')
  const preflight = new AutomaticScriptPreflight(
    (id) => {
      const scene = byId.get(id)
      if (!scene || changed.has(id)) throw new Error('checkpoint scene outside proven scope')
      return scene
    },
    new RuntimeSharedScriptResolver(project.sharedScripts, digest),
    digest,
  )

  // Only called at the synchronous commit after *all* source continuations,
  // claims and their scene mirrors passed normal restore preflight. Reissue
  // live handles for the identical code. Never edit the file or its trace.
  const enter: EnterCheckpoint = (world, states) => {
    const activate = (cursor?: BehaviorCursor) => {
      if (cursor?.resume) cursor.resume = { digest: current, frames: cursor.resume.frames }
    }
    for (const actors of Object.values(world.script?.behaviors.entities ?? {}))
      for (const actor of Object.values(actors)) activate(actor.auto?.cursor)
    for (const scene of Object.values(states))
      for (const actor of Object.values(scene.automatic)) activate(actor.cursor)
  }
  return { preflight, enter }
}
