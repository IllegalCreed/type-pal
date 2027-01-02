import type { BehaviorCursor, EntityAddress, RuntimeSceneDef, WorldState } from '@type-pal/content'
import { record, sameSceneExceptCaptions, targetDefinition } from './checkpoint-captions.js'
import { pairedRecipients, sameRecipient } from './checkpoint-recipients.js'
import { unchangedStateRead } from './checkpoint-state-read.js'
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
  originalLibrary: unknown = sharedScripts,
  originalItems: unknown = items,
) {
  return sha256Bytes(
    new TextEncoder().encode(
      JSON.stringify({ manifest, items: originalItems, sharedScripts: originalLibrary, scenes }),
    ),
  )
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
      // A scene-gated alternate use can change a future exit before
      // transferring the party. Bind the selector alone. The gate reads
      // the room ID, never a saved cursor or an entity in that room.
      const first = effect.script.body[0]
      const alternate = first?.kind === 'branch' ? first.then[0] : undefined
      if (
        alternate?.kind === 'branch' &&
        alternate.cond.kind === 'currentScene' &&
        !alternate.else?.length &&
        alternate.then.length === 4 &&
        alternate.then[0]?.kind === 'clearDialog' &&
        alternate.then[2]?.kind === 'loadScene' &&
        alternate.then[3]?.kind === 'returnScript'
      ) {
        const address = unchangedSelection(alternate.then[1], scenes, originals)
        if (address) local.add(address)
        if (scenes.has(alternate.cond.scene)) local.add(alternate.cond)
      }
      const pair = pairedRecipients(effect.script.body, item.id)
      if (pair) {
        for (const delivery of pair) {
          const { target, addresses } = delivery
          const prior = originals.get(target.scene)
          const scene = scenes.get(target.scene)
          if (!record(prior) || !Array.isArray(prior.entities) || !scene) continue
          const index = scene.entities.findIndex((e) => e.id === target.entity)
          const actor = scene.entities[index]
          if (actor && sameRecipient(prior.entities[index], actor, delivery)) {
            for (const address of addresses) local.add(address)
          }
        }
        continue
      }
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

// A named trigger selection does not read other actors in the future room.
// The target must stay at the same index, with identical pages, bindings,
// positions and instructions. No saved address or call is exempted.
function remoteEntityTargets(
  caller: RuntimeSceneDef,
  scenes: ReadonlyMap<string, RuntimeSceneDef>,
  originals: ReadonlyMap<string, unknown>,
) {
  const proved = new WeakSet<object>()
  function inspect(node: unknown) {
    if (!node || typeof node !== 'object') return
    if (record(node)) {
      const address =
        unchangedSelection(node, scenes, originals) ?? unchangedStateRead(node, scenes, originals)
      if (address && address.scene !== caller.id) proved.add(address)
    }
    for (const value of Object.values(node)) inspect(value)
  }
  inspect(caller)
  return proved
}

function unchangedSelection(
  command: unknown,
  scenes: ReadonlyMap<string, RuntimeSceneDef>,
  originals: ReadonlyMap<string, unknown>,
) {
  if (!record(command)) return
  const { kind, channel, selection, target } = command
  if (
    kind !== 'selectEntityBehavior' ||
    channel !== 'trigger' ||
    !record(selection) ||
    selection.kind !== 'use' ||
    typeof selection.value !== 'string' ||
    !record(target) ||
    typeof target.scene !== 'string' ||
    typeof target.entity !== 'string'
  )
    return
  const before = originals.get(target.scene)
  const room = scenes.get(target.scene)
  if (!record(before) || !Array.isArray(before.entities) || !room) return
  const index = room.entities.findIndex((a) => a.id === target.entity)
  const actor = room.entities[index]
  if (
    actor?.behaviors?.trigger &&
    Object.hasOwn(actor.behaviors.trigger, selection.value) &&
    targetDefinition(actor, true) === targetDefinition(before.entities[index], true)
  )
    return target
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

// A library body may address the room that exclusively calls it. Prove the
// same direct owner on both sides. A second room, a nested library call,
// an item, or a stored cursor is a real dependency even off screen.
function roomLocalTargets(
  project: Program,
  scenes: readonly RuntimeSceneDef[],
  payload: StoredSavePayload,
  changed: ReadonlyMap<string, unknown>,
  ids: ReadonlySet<string>,
  priorLibrary: unknown,
) {
  const local = new WeakSet<object>()
  function calls(value: unknown, script: string): boolean {
    if (!value || typeof value !== 'object') return false
    if (record(value) && value.kind === 'callScript' && value.script === script) return true
    return Object.values(value).some((child: unknown) => calls(child, script))
  }
  for (const [script, entry] of Object.entries(project.sharedScripts)) {
    const targets: Record<string, unknown>[] = []
    function collect(value: unknown) {
      if (!value || typeof value !== 'object') return
      if (record(value) && record(value.target)) {
        const target = value.target
        if (
          typeof target.scene === 'string' &&
          ids.has(target.scene) &&
          typeof target.entity === 'string'
        )
          targets.push(target)
      }
      for (const child of Object.values(value)) collect(child)
    }
    collect(entry)
    if (!targets.length) continue
    const room = scenes.find((s) => s.id === targets[0]?.scene)
    if (!room || !calls(room, script) || !calls(changed.get(room.id), script)) continue
    const names = new Set([script])
    assertDetached(payload, names)
    assertDetached(project.items, names)
    for (const library of [project.sharedScripts, priorLibrary]) {
      if (record(library)) assertDetached(Object.values(library), names)
    }
    for (const scene of scenes) {
      if (scene.id === room.id) continue
      assertDetached(scene, names)
      assertDetached(changed.get(scene.id), names)
    }
    for (const target of targets) if (target.scene === room.id) local.add(target)
  }
  return local
}

// A shared script is reachable through its owner, a nested call, an item
// or a saved execution frame. Reject even an indirect caller in another
// library entry. Unknown data is compared and hashed, never compiled.
function verifyDetachedLibrary(
  project: Program,
  scenes: readonly RuntimeSceneDef[],
  payload: StoredSavePayload,
  prior: unknown,
  oldItems: unknown,
) {
  const current = project.sharedScripts
  if (!record(prior) || JSON.stringify(Object.keys(prior)) !== JSON.stringify(Object.keys(current)))
    throw new Error('checkpoint shared catalogue changed')
  const changed = new Set(
    Object.keys(current).filter((id) => JSON.stringify(current[id]) !== JSON.stringify(prior[id])),
  )
  if (!changed.size) throw new Error('redundant shared checkpoint proof')
  assertDetached(payload, changed)
  assertDetached(project.items, changed)
  if (oldItems) assertDetached(oldItems, changed)
  for (const [id, entry] of Object.entries(current))
    if (!changed.has(id)) assertDetached(entry, changed)
  for (const scene of scenes) {
    if (payload.sceneRuntime[scene.id] || payload.world.script?.behaviors.entities?.[scene.id])
      assertDetached(scene, changed)
  }
}

// A numeric item ID can also occur as an array offset. Only map keys and
// stored values identify items. Do not infer absence from the current bag:
// a previously visited map may have given and taken the item already.
function verifyUnusedMenu(
  project: Program,
  library: unknown,
  scenes: readonly RuntimeSceneDef[],
  payload: StoredSavePayload,
  prior: unknown,
) {
  const current = project.items
  if (!record(prior) || JSON.stringify(Object.keys(current)) !== JSON.stringify(Object.keys(prior)))
    throw new Error('checkpoint item catalogue changed')
  const edits = Object.entries(current).filter(
    ([id, item]) => JSON.stringify(item) !== JSON.stringify(prior[id]),
  )
  if (edits.length !== 1 || !edits[0]) throw new Error('expected a single checkpoint menu edit')
  const [id, item] = edits[0]
  const { use } = item
  if (
    item.id !== id ||
    !use ||
    use.menuAfterUse !== 'close' ||
    use.consuming ||
    use.target !== 'scene' ||
    use.effects.length !== 1 ||
    use.effects[0]?.kind !== 'itemPrivateScript'
  ) {
    throw new Error('checkpoint use is not a reusable scripted item')
  }
  const previous = { ...use }
  delete previous.menuAfterUse
  if (JSON.stringify({ ...item, use: previous }) !== JSON.stringify(prior[id]))
    throw new Error('checkpoint item changed beyond its menu')
  function rejectReference(value: unknown) {
    if (value === id) throw new Error(`checkpoint item dependency changed: ${id}`)
    if (!value || typeof value !== 'object') return
    if (!Array.isArray(value) && Object.hasOwn(value, id))
      throw new Error(`checkpoint item dependency changed: ${id}`)
    for (const child of Object.values(value)) rejectReference(child)
  }
  rejectReference(payload)
  rejectReference(project.manifest)
  rejectReference(project.sharedScripts)
  rejectReference(library)
  for (const [key, entry] of Object.entries(current)) if (key !== id) rejectReference(entry)
  for (const scene of scenes) {
    if (
      scene.id === payload.position.sceneId ||
      payload.sceneRuntime[scene.id] ||
      payload.world.script?.behaviors.entities?.[scene.id]
    )
      rejectReference(scene)
  }
}

// A trigger can opt into rendering the party on an existing camera path.
// This never advances a cursor or writes a position. Rebuild the complete
// prior scene, including every step, wait, endpoint and automatic script.
// Only direct trigger leaves qualify, never a timeline or a nested script.
function addedPartyProjection(prior: unknown, scene: RuntimeSceneDef) {
  const pans = new Set<object>()
  for (const entity of scene.entities) {
    for (const variant of Object.values(entity.behaviors?.trigger ?? {})) {
      for (const stage of variant.flow.stages) {
        for (const command of stage.body) {
          if (command.kind === 'cameraPan' && command.carryParty === true) pans.add(command)
        }
      }
    }
  }
  if (!pans.size) return false
  return (
    JSON.stringify(prior) ===
    JSON.stringify(scene, function (key, value: unknown) {
      return key === 'carryParty' && pans.has(this) ? undefined : value
    })
  )
}

/** Reconstruct the exact earlier program from unused scene definitions
 * and, when supplied, an unused library or menu edit with identical keys.
 * A missing definition, reordered catalogue or unrelated change fails closed. */
export async function verifyCheckpointSource(
  project: Program,
  scenes: readonly RuntimeSceneDef[],
  payload: StoredSavePayload,
  originals: unknown,
) {
  const bundle = record(originals) ? originals : undefined
  const sourceScenes = bundle ? bundle.scenes : originals
  if (!Array.isArray(sourceScenes) || (!sourceScenes.length && !bundle))
    throw new Error('checkpoint requires source evidence')
  if (bundle) {
    if (Object.hasOwn(bundle, 'items'))
      verifyUnusedMenu(project, bundle.sharedScripts, scenes, payload, bundle.items)
    if (!Object.hasOwn(bundle, 'items') || Object.hasOwn(bundle, 'sharedScripts'))
      verifyDetachedLibrary(project, scenes, payload, bundle.sharedScripts, bundle.items)
  }
  const byId = new Map(scenes.map((s) => [s.id, s]))
  const changed = new Map<string, unknown>()
  for (const entry of sourceScenes) {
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
  // Item guards still require their own target proof and no visit.
  // Shared commands address actors by ID. The full catalogue, including
  // every target address, remains bound to the original program digest.
  const captions = new Set(changed.keys())
  function excludeExternal(value: unknown) {
    if (typeof value === 'string') captions.delete(value)
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      captions.delete(key)
      excludeExternal(child)
    }
  }
  excludeExternal(project.items)
  const ids = new Set(changed.keys())
  for (const scene of scenes) {
    if (!ids.has(scene.id)) continue
    const prior = changed.get(scene.id)
    if (
      (captions.has(scene.id) && sameSceneExceptCaptions(prior, scene)) ||
      addedPartyProjection(prior, scene)
    )
      ids.delete(scene.id)
  }
  assertDetached(payload, ids)
  for (const scene of scenes)
    if (payload.sceneRuntime[scene.id] || payload.world.script?.behaviors.entities?.[scene.id])
      assertDetached(scene, ids, remoteEntityTargets(scene, byId, changed))
  assertDetached(
    project.sharedScripts,
    ids,
    roomLocalTargets(project, scenes, payload, changed, ids, bundle?.sharedScripts),
  )
  assertDetached(project.items, ids, guardedItemTargets(project.items, byId, changed))
  const digest = await projectProgramDigest(
    project,
    scenes.map((scene) => changed.get(scene.id) ?? scene),
    bundle?.sharedScripts,
    bundle?.items,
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
      if (!scene || ids.has(id)) throw new Error('checkpoint scene outside proven scope')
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
