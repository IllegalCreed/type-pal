import type {
  BehaviorId,
  HookId,
  PageId,
  Selection,
  StageId,
  TriggerActivation,
} from './author-script-core.js'
import type { GridPos } from './grid.js'
import {
  checkGridPos,
  checkTriggerActivation,
  exactKeys,
  nonEmptyString,
  record,
} from './script-validation-shapes.js'

export type FlowCursor = { kind: 'stage'; stage: StageId } | { kind: 'completed' }

export interface BehaviorCursor {
  behavior: BehaviorId
  at: FlowCursor
  /** Engine-only continuation within an automatic flow; not an authored step/state. */
  resume?: AutoScriptContinuation
}

export type AutoCommandControl =
  | { kind: 'branch'; arm: 'then' | 'else' }
  | { kind: 'loop'; phase: 'body' | 'test' }
  | { kind: 'repeat'; iteration: number }
  | { kind: 'confirm'; arm: 'onYes' | 'onNo' }
  | { kind: 'startBattle'; arm: 'onLose' | 'onFlee' | 'none' }
  | { kind: 'teleportOut'; failed: boolean }
  | { kind: 'leaf'; command: 'stepEntity' | 'chasePlayer'; phase: 'continuation' | 'done' }

export interface AutoCommandFrame {
  /** Execution ordinal in the exact content digest, never an entity/behavior identity. */
  index: number
  control?: AutoCommandControl
}

export interface AutoScriptContinuation {
  digest: string
  frames: AutoCommandFrame[]
}

export interface ActiveBehaviorSlot {
  selection?: Exclude<Selection<BehaviorId>, { kind: 'inherit' }>
  cursor?: BehaviorCursor
}

export interface WorldEntityBehaviorState {
  page?: PageId
  trigger?: ActiveBehaviorSlot
  auto?: ActiveBehaviorSlot
  triggerActivation?: Exclude<Selection<TriggerActivation>, { kind: 'inherit' }>
}

export interface WorldSceneHookSlot {
  selection?: Exclude<Selection<HookId>, { kind: 'inherit' }>
  cursor?: { hook: HookId; at: FlowCursor }
}

export type WorldSceneHookState = Partial<Record<'onEnter' | 'onTeleport', WorldSceneHookSlot>>

export interface WorldBehaviorState {
  entities?: Record<string, Record<string, WorldEntityBehaviorState>>
  scenes?: Record<string, WorldSceneHookState>
}

export interface WorldScriptState {
  flags: Record<string, boolean>
  vars: Record<string, number>
  entityState: Record<string, Record<string, number>>
  entityPos?: Record<string, Record<string, GridPos>>
  entityLayer?: Record<string, Record<string, number>>
  behaviors: WorldBehaviorState
  followers?: string[]
  mapOverride?: Record<string, string>
}

export function emptyWorldScriptState(): WorldScriptState {
  return {
    flags: {},
    vars: {},
    entityState: {},
    behaviors: {},
  }
}

function checkFlowCursor(value: unknown, path: string): void {
  const cursor = record(value, path)
  if (cursor.kind === 'completed') {
    exactKeys(cursor, ['kind'], path)
    return
  }
  if (cursor.kind === 'stage') {
    exactKeys(cursor, ['kind', 'stage'], path)
    nonEmptyString(cursor.stage, `${path}.stage`)
    return
  }
  throw new Error(`${path}.kind: 期望 stage|completed`)
}

function checkPersistedSelection(
  value: unknown,
  path: string,
  checkValue: (value: unknown, path: string) => void,
): void {
  const selection = record(value, path)
  if (selection.kind === 'disabled') {
    exactKeys(selection, ['kind'], path)
    return
  }
  if (selection.kind !== 'use') throw new Error(`${path}.kind: 持久覆写只允许 disabled|use`)
  exactKeys(selection, ['kind', 'value'], path)
  checkValue(selection.value, `${path}.value`)
}

export function checkAutoScriptContinuation(value: unknown, path = 'resume'): void {
  const resume = record(value, path)
  exactKeys(resume, ['digest', 'frames'], path)
  if (typeof resume.digest !== 'string' || !/^[a-f0-9]{64}$/.test(resume.digest))
    throw new Error(`${path}.digest: 期望小写 SHA-256`)
  if (!Array.isArray(resume.frames) || resume.frames.length === 0 || resume.frames.length > 256)
    throw new Error(`${path}.frames: 期望1..256个执行帧`)
  for (let i = 0; i < resume.frames.length; i++) {
    const p = `${path}.frames[${i}]`
    const frame = record(resume.frames[i], p)
    exactKeys(frame, ['index', 'control'], p)
    if (!Number.isSafeInteger(frame.index) || Number(frame.index) < 0)
      throw new Error(`${p}.index: 期望非负安全整数`)
    if (frame.control === undefined) continue
    const control = record(frame.control, `${p}.control`)
    const cp = `${p}.control`
    switch (control.kind) {
      case 'leaf':
        exactKeys(control, ['kind', 'command', 'phase'], cp)
        if (control.command !== 'stepEntity' && control.command !== 'chasePlayer')
          throw new Error(`${cp}.command: 非法自动单步命令`)
        if (control.phase !== 'continuation' && control.phase !== 'done')
          throw new Error(`${cp}.phase: 非法自动单步相位`)
        break
      case 'branch':
        exactKeys(control, ['kind', 'arm'], cp)
        if (control.arm !== 'then' && control.arm !== 'else') throw new Error(`${cp}.arm: 非法分支`)
        break
      case 'loop':
        exactKeys(control, ['kind', 'phase'], cp)
        if (control.phase !== 'body' && control.phase !== 'test')
          throw new Error(`${cp}.phase: 非法循环相位`)
        break
      case 'repeat':
        exactKeys(control, ['kind', 'iteration'], cp)
        if (!Number.isSafeInteger(control.iteration) || Number(control.iteration) < 1)
          throw new Error(`${cp}.iteration: 期望正安全整数`)
        break
      case 'confirm':
        exactKeys(control, ['kind', 'arm'], cp)
        if (control.arm !== 'onYes' && control.arm !== 'onNo')
          throw new Error(`${cp}.arm: 期望 onYes|onNo`)
        break
      case 'startBattle':
        exactKeys(control, ['kind', 'arm'], cp)
        if (control.arm !== 'onLose' && control.arm !== 'onFlee' && control.arm !== 'none')
          throw new Error(`${cp}.arm: 非法战斗结果分支`)
        break
      case 'teleportOut':
        exactKeys(control, ['kind', 'failed'], cp)
        if (typeof control.failed !== 'boolean') throw new Error(`${cp}.failed: 期望boolean`)
        break
      default:
        throw new Error(`${cp}.kind: 非法控制帧`)
    }
  }
}

function checkWorldEntityBehaviorSlot(value: unknown, path: string, allowResume: boolean): void {
  const slot = record(value, path)
  exactKeys(slot, ['selection', 'cursor'], path)
  if (slot.selection !== undefined)
    checkPersistedSelection(slot.selection, `${path}.selection`, (entry, entryPath) => {
      nonEmptyString(entry, entryPath)
    })
  if (slot.cursor !== undefined) {
    const cursor = record(slot.cursor, `${path}.cursor`)
    exactKeys(cursor, ['behavior', 'at', ...(allowResume ? ['resume'] : [])], `${path}.cursor`)
    nonEmptyString(cursor.behavior, `${path}.cursor.behavior`)
    checkFlowCursor(cursor.at, `${path}.cursor.at`)
    if (cursor.resume !== undefined) {
      if (record(cursor.at, `${path}.cursor.at`).kind === 'completed')
        throw new Error(`${path}.cursor.resume: completed不能有续跑帧`)
      checkAutoScriptContinuation(cursor.resume, `${path}.cursor.resume`)
    }
  }
}

function checkWorldSceneHookSlot(value: unknown, path: string): void {
  const slot = record(value, path)
  exactKeys(slot, ['selection', 'cursor'], path)
  if (slot.selection !== undefined)
    checkPersistedSelection(slot.selection, `${path}.selection`, (entry, entryPath) => {
      nonEmptyString(entry, entryPath)
    })
  if (slot.cursor !== undefined) {
    const cursor = record(slot.cursor, `${path}.cursor`)
    exactKeys(cursor, ['hook', 'at'], `${path}.cursor`)
    nonEmptyString(cursor.hook, `${path}.cursor.hook`)
    checkFlowCursor(cursor.at, `${path}.cursor.at`)
  }
}

function checkSceneEntityEntries(
  value: unknown,
  path: string,
  check: (value: unknown, path: string) => void,
): void {
  const scenes = record(value, path)
  for (const [sceneId, rawEntities] of Object.entries(scenes)) {
    nonEmptyString(sceneId, `${path} scene id`)
    const entities = record(rawEntities, `${path}.${sceneId}`)
    for (const [entityId, entry] of Object.entries(entities)) {
      nonEmptyString(entityId, `${path}.${sceneId} entity id`)
      check(entry, `${path}.${sceneId}.${entityId}`)
    }
  }
}

/**
 * SAVE12 只记录显式 disabled/use。游标必须有稳定的方案或钩子 ID。
 * 恢复器另行核对这些 ID 和续跑帧是否匹配当前工程。
 */
export function checkWorldScriptState(
  value: unknown,
  path = 'world.script',
): asserts value is WorldScriptState {
  const world = record(value, path)
  exactKeys(
    world,
    [
      'flags',
      'vars',
      'entityState',
      'entityPos',
      'entityLayer',
      'behaviors',
      'followers',
      'mapOverride',
    ],
    path,
  )
  const flags = record(world.flags, `${path}.flags`)
  for (const [id, entry] of Object.entries(flags)) {
    nonEmptyString(id, `${path}.flags id`)
    if (typeof entry !== 'boolean') throw new Error(`${path}.flags.${id}: 期望 boolean`)
  }
  const vars = record(world.vars, `${path}.vars`)
  for (const [id, entry] of Object.entries(vars)) {
    nonEmptyString(id, `${path}.vars id`)
    if (!Number.isFinite(entry)) throw new Error(`${path}.vars.${id}: 期望有限数`)
  }
  checkSceneEntityEntries(world.entityState, `${path}.entityState`, (entry, entryPath) => {
    if (!Number.isFinite(entry) || !Number.isInteger(entry))
      throw new Error(`${entryPath}: 期望有限整数`)
  })
  if (world.entityPos !== undefined)
    checkSceneEntityEntries(world.entityPos, `${path}.entityPos`, checkGridPos)
  if (world.entityLayer !== undefined)
    checkSceneEntityEntries(world.entityLayer, `${path}.entityLayer`, (entry, entryPath) => {
      if (!Number.isFinite(entry) || !Number.isInteger(entry))
        throw new Error(`${entryPath}: 期望有限整数`)
    })

  const behaviors = record(world.behaviors, `${path}.behaviors`)
  exactKeys(behaviors, ['entities', 'scenes'], `${path}.behaviors`)
  if (behaviors.entities !== undefined) {
    const scenes = record(behaviors.entities, `${path}.behaviors.entities`)
    for (const [sceneId, rawEntities] of Object.entries(scenes)) {
      nonEmptyString(sceneId, `${path}.behaviors.entities scene id`)
      const entities = record(rawEntities, `${path}.behaviors.entities.${sceneId}`)
      for (const [entityId, rawEntity] of Object.entries(entities)) {
        nonEmptyString(entityId, `${path}.behaviors.entities.${sceneId} entity id`)
        const entityPath = `${path}.behaviors.entities.${sceneId}.${entityId}`
        const entity = record(rawEntity, entityPath)
        exactKeys(entity, ['page', 'trigger', 'auto', 'triggerActivation'], entityPath)
        if (entity.page !== undefined) nonEmptyString(entity.page, `${entityPath}.page`)
        for (const channel of ['trigger', 'auto'] as const)
          if (entity[channel] !== undefined)
            checkWorldEntityBehaviorSlot(
              entity[channel],
              `${entityPath}.${channel}`,
              channel === 'auto',
            )
        if (entity.triggerActivation !== undefined)
          checkPersistedSelection(
            entity.triggerActivation,
            `${entityPath}.triggerActivation`,
            checkTriggerActivation,
          )
      }
    }
  }
  if (behaviors.scenes !== undefined) {
    const scenes = record(behaviors.scenes, `${path}.behaviors.scenes`)
    for (const [sceneId, rawScene] of Object.entries(scenes)) {
      nonEmptyString(sceneId, `${path}.behaviors.scenes scene id`)
      const scenePath = `${path}.behaviors.scenes.${sceneId}`
      const scene = record(rawScene, scenePath)
      exactKeys(scene, ['onEnter', 'onTeleport'], scenePath)
      for (const hook of ['onEnter', 'onTeleport'] as const)
        if (scene[hook] !== undefined) checkWorldSceneHookSlot(scene[hook], `${scenePath}.${hook}`)
    }
  }
  if (world.followers !== undefined) {
    if (!Array.isArray(world.followers)) throw new Error(`${path}.followers: 期望 string[]`)
    world.followers.forEach((entry, index) => {
      nonEmptyString(entry, `${path}.followers[${index}]`)
    })
  }
  if (world.mapOverride !== undefined) {
    const overrides = record(world.mapOverride, `${path}.mapOverride`)
    for (const [sceneId, mapId] of Object.entries(overrides)) {
      nonEmptyString(sceneId, `${path}.mapOverride scene id`)
      nonEmptyString(mapId, `${path}.mapOverride.${sceneId}`)
    }
  }
}
