import type {
  AuthorAcquisitionFlow,
  AuthorCommand,
  AuthorScriptFlow,
  EntityAddress,
} from '@type-pal/content'
import { getAuthorCommandAt, parseAuthorCommandPath } from './author-command-edit.js'
import {
  registeredValue,
  type SceneHookSlot,
  type ScriptEditorState,
  sceneAndEntity,
  sceneById,
} from './script-editor-state.js'
import { previewStepLabel } from './script-flow-preview.js'

export type ScriptCommandOwner =
  | {
      kind: 'entity-behavior'
      sceneId: string
      entityId: string
      channel: 'trigger' | 'auto'
      behaviorId: string
    }
  | {
      kind: 'scene-hook'
      sceneId: string
      slot: SceneHookSlot
      hookId: string
    }
  | {
      kind: 'entity-hostile-on-lose'
      sceneId: string
      entityId: string
    }
  | {
      kind: 'item-private-script'
      itemId: string
      ability: 'use' | 'throw'
      scriptId: string
    }
  | { kind: 'shared-script'; scriptId: string }

export type ScriptCommandContainer =
  | { kind: 'body' }
  | { kind: 'step'; stepId: string; section: 'prepare' | 'body' }

export interface ScriptCommandLocator {
  kind: 'command'
  owner: ScriptCommandOwner
  container: ScriptCommandContainer
  /** 相对当前 prepare/body 的 canonical 指令路径，例如 `0/then/1`。 */
  commandPath: string
}

export type ScriptReferenceLocator =
  | ScriptCommandLocator
  | {
      kind: 'entity-page'
      sceneId: string
      entityId: string
      pageId: string
      channel: 'trigger' | 'auto'
    }
  | {
      kind: 'scene-hook-initial'
      sceneId: string
      slot: SceneHookSlot
      hookId: string
    }

function sameAddress(left: EntityAddress, right: EntityAddress): boolean {
  return left.scene === right.scene && left.entity === right.entity
}

function walkCommands(
  commands: AuthorCommand[],
  visit: (command: AuthorCommand, path: string, locator: ScriptCommandLocator) => void,
  path: string,
  owner: ScriptCommandOwner,
  container: ScriptCommandContainer,
  parentCommandPath: readonly (number | string)[] = [],
): void {
  for (const [index, command] of commands.entries()) {
    const commandPath = `${path}[${index}]`
    const locatorPath = [...parentCommandPath, index]
    visit(command, commandPath, {
      kind: 'command',
      owner,
      container,
      commandPath: locatorPath.join('/'),
    })
    switch (command.kind) {
      case 'branch':
        walkCommands(command.then, visit, `${commandPath}.then`, owner, container, [
          ...locatorPath,
          'then',
        ])
        walkCommands(command.else ?? [], visit, `${commandPath}.else`, owner, container, [
          ...locatorPath,
          'else',
        ])
        break
      case 'repeat':
      case 'loop':
        walkCommands(command.body, visit, `${commandPath}.body`, owner, container, [
          ...locatorPath,
          'body',
        ])
        break
      case 'confirm':
        walkCommands(command.onYes, visit, `${commandPath}.onYes`, owner, container, [
          ...locatorPath,
          'onYes',
        ])
        walkCommands(command.onNo, visit, `${commandPath}.onNo`, owner, container, [
          ...locatorPath,
          'onNo',
        ])
        break
      case 'startBattle':
        walkCommands(command.onLose ?? [], visit, `${commandPath}.onLose`, owner, container, [
          ...locatorPath,
          'onLose',
        ])
        walkCommands(command.onFlee ?? [], visit, `${commandPath}.onFlee`, owner, container, [
          ...locatorPath,
          'onFlee',
        ])
        break
      case 'teleportOut':
        walkCommands(command.onFail ?? [], visit, `${commandPath}.onFail`, owner, container, [
          ...locatorPath,
          'onFail',
        ])
        break
    }
  }
}

function walkFlowCommands(
  flow: AuthorScriptFlow,
  visit: (command: AuthorCommand, path: string, locator: ScriptCommandLocator) => void,
  path: string,
  owner: ScriptCommandOwner,
): void {
  if (flow.kind === 'acquisition') return
  for (const stage of flow.stages) {
    walkCommands(
      stage.entry?.prepare ?? [],
      visit,
      `${path}.stages.${stage.id}.entry.prepare`,
      owner,
      { kind: 'step', stepId: stage.id, section: 'prepare' },
    )
    walkCommands(stage.body, visit, `${path}.stages.${stage.id}.body`, owner, {
      kind: 'step',
      stepId: stage.id,
      section: 'body',
    })
  }
}

/** Business recipes have editable parameters, never fabricated generated-command locations. */
export interface CanonicalAcquisitionVisit {
  flow: AuthorAcquisitionFlow
  path: string
  owner: Extract<ScriptCommandOwner, { kind: 'entity-behavior' }>
}

export function collectCanonicalAcquisitionVisits(
  state: ScriptEditorState,
): CanonicalAcquisitionVisit[] {
  const visits: CanonicalAcquisitionVisit[] = []
  for (const scene of state.scenes)
    for (const entity of scene.entities)
      for (const [behaviorId, behavior] of Object.entries(entity.behaviors?.trigger ?? {}))
        if (behavior.flow.kind === 'acquisition')
          visits.push({
            flow: behavior.flow,
            path: `scenes.${scene.id}.entities.${entity.id}.behaviors.trigger.${behaviorId}.flow`,
            owner: {
              kind: 'entity-behavior',
              sceneId: scene.id,
              entityId: entity.id,
              channel: 'trigger',
              behaviorId,
            },
          })
  return visits
}

export function visitCanonicalScriptCommands(
  state: ScriptEditorState,
  visit: (command: AuthorCommand, path: string, locator: ScriptCommandLocator) => void,
): void {
  for (const scene of state.scenes) {
    for (const entity of scene.entities) {
      for (const channel of ['trigger', 'auto'] as const) {
        for (const [id, value] of Object.entries(entity.behaviors?.[channel] ?? {}))
          walkFlowCommands(
            value.flow,
            visit,
            `scenes.${scene.id}.entities.${entity.id}.behaviors.${channel}.${id}.flow`,
            {
              kind: 'entity-behavior',
              sceneId: scene.id,
              entityId: entity.id,
              channel,
              behaviorId: id,
            },
          )
      }
      if (Array.isArray(entity.hostile?.onLose))
        walkCommands(
          entity.hostile.onLose,
          visit,
          `scenes.${scene.id}.entities.${entity.id}.hostile.onLose`,
          {
            kind: 'entity-hostile-on-lose',
            sceneId: scene.id,
            entityId: entity.id,
          },
          { kind: 'body' },
        )
    }
    for (const slot of ['onEnter', 'onTeleport'] as const) {
      for (const [id, value] of Object.entries(scene.hooks?.[slot]?.variants ?? {}))
        walkFlowCommands(
          value.flow,
          visit,
          `scenes.${scene.id}.hooks.${slot}.variants.${id}.flow`,
          { kind: 'scene-hook', sceneId: scene.id, slot, hookId: id },
        )
    }
  }
  for (const item of state.items) {
    for (const [index, effect] of (item.use?.effects ?? []).entries()) {
      if (effect.kind === 'itemPrivateScript')
        walkCommands(
          effect.script.body,
          visit,
          `items.${item.id}.use.effects[${index}].script.body`,
          {
            kind: 'item-private-script',
            itemId: item.id,
            ability: 'use',
            scriptId: effect.script.id,
          },
          { kind: 'body' },
        )
    }
  }
  for (const [id, script] of Object.entries(state.sharedScripts))
    walkCommands(
      script.body,
      visit,
      `sharedScripts.${id}.body`,
      { kind: 'shared-script', scriptId: id },
      { kind: 'body' },
    )
}

export interface CanonicalScriptCommandVisit {
  command: AuthorCommand
  path: string
  locator: ScriptCommandLocator
}

/** Materialize one canonical command walk so every derived index for a revision can reuse it. */
export function collectCanonicalScriptCommandVisits(
  state: ScriptEditorState,
): CanonicalScriptCommandVisit[] {
  const visits: CanonicalScriptCommandVisit[] = []
  visitCanonicalScriptCommands(state, (command, path, locator) => {
    visits.push({ command, path, locator })
  })
  return visits
}

export type ScriptReference =
  | {
      kind: 'page'
      path: string
      locator: Extract<ScriptReferenceLocator, { kind: 'entity-page' }>
    }
  | { kind: 'command'; path: string; locator: ScriptCommandLocator }

export interface ScriptReferenceIssue {
  severity: 'error'
  path: string
  message: string
}

export type CanonicalSharedScriptReferenceEntry =
  | {
      scriptId: string
      use: 'binding'
      explicitSelf: false
      path: string
      source: { kind: 'item'; itemId: string }
    }
  | {
      scriptId: string
      use: 'call'
      explicitSelf: boolean
      path: string
      source: { kind: 'command'; owner: ScriptCommandOwner }
      reference: Extract<CanonicalScriptReference, { kind: 'command' }>
    }

export function collectCanonicalSharedScriptReferencesFromVisits(
  state: ScriptEditorState,
  visits: readonly CanonicalScriptCommandVisit[],
): CanonicalSharedScriptReferenceEntry[] {
  const references: CanonicalSharedScriptReferenceEntry[] = []
  for (const item of state.items)
    for (const [index, effect] of (item.use?.effects ?? []).entries())
      if (effect.kind === 'runScript')
        references.push({
          scriptId: effect.script,
          use: 'binding',
          explicitSelf: false,
          path: `items.${item.id}.use.effects[${index}].script`,
          source: { kind: 'item', itemId: item.id },
        })
  for (const { command, path, locator } of visits)
    if (command.kind === 'callScript')
      references.push({
        scriptId: command.script,
        use: 'call',
        explicitSelf: command.self !== undefined,
        path: `${path}.script`,
        source: { kind: 'command', owner: locator.owner },
        reference: { kind: 'command', path: `${path}.script`, locator },
      })
  return references
}

/**
 * 当前共享脚本引用闭包。`__author-script-runtime` ScriptRef 只是 UI/宿主投影，
 * 不能拿旧 ScriptChunk 校验器判断；真正的作者引用必须在这里按稳定 ScriptId 对 sharedScripts 验证。
 */
export function collectScriptReferenceIssuesFromVisits(
  state: ScriptEditorState,
  visits: readonly CanonicalScriptCommandVisit[],
  references = collectCanonicalSharedScriptReferencesFromVisits(state, visits),
): ScriptReferenceIssue[] {
  const issues: ScriptReferenceIssue[] = []
  const sharedIds = new Set(Object.keys(state.sharedScripts))
  const check = (scriptId: string, path: string): void => {
    if (!sharedIds.has(scriptId))
      issues.push({
        severity: 'error',
        path,
        message: `共享脚本 "${scriptId}" 不在当前脚本库`,
      })
  }
  for (const reference of references) check(reference.scriptId, reference.path)
  for (const { command, path } of visits) {
    if (command.kind !== 'selectEntityBehavior') continue
    const scene = state.scenes.find((candidate) => candidate.id === command.target.scene)
    const entity = scene?.entities.find((candidate) => candidate.id === command.target.entity)
    if (!entity) {
      issues.push({
        severity: 'error',
        path: `${path}.target`,
        message: `实体 "${command.target.scene}/${command.target.entity}" 不存在`,
      })
      continue
    }
    const registry = entity.behaviors?.[command.channel]
    if (
      command.selection.kind === 'use' &&
      (!registry || !Object.hasOwn(registry, command.selection.value))
    )
      issues.push({
        severity: 'error',
        path: `${path}.selection.value`,
        message: `${command.channel} behavior "${command.selection.value}" 不存在`,
      })
  }
  return issues
}

export function collectScriptReferenceIssues(state: ScriptEditorState): ScriptReferenceIssue[] {
  return collectScriptReferenceIssuesFromVisits(state, collectCanonicalScriptCommandVisits(state))
}

export function behaviorReferences(
  state: ScriptEditorState,
  target: EntityAddress,
  channel: 'trigger' | 'auto',
  behaviorId: string,
): ScriptReference[] {
  const references: ScriptReference[] = []
  const { entity } = sceneAndEntity(state, target)
  for (const page of entity.pages ?? []) {
    if (page[channel] === behaviorId)
      references.push({
        kind: 'page',
        path: `scenes.${target.scene}.entities.${target.entity}.pages.${page.id}.${channel}`,
        locator: {
          kind: 'entity-page',
          sceneId: target.scene,
          entityId: target.entity,
          pageId: page.id,
          channel,
        },
      })
  }
  visitCanonicalScriptCommands(state, (command, path, locator) => {
    if (
      command.kind !== 'selectEntityBehavior' ||
      !sameAddress(command.target, target) ||
      command.channel !== channel
    )
      return
    const selectionMatches =
      command.selection.kind === 'use' && command.selection.value === behaviorId
    if (selectionMatches) references.push({ kind: 'command', path, locator })
  })
  return references
}

export type SceneHookReference =
  | {
      kind: 'initial'
      path: string
      locator: Extract<ScriptReferenceLocator, { kind: 'scene-hook-initial' }>
    }
  | { kind: 'command'; path: string; locator: ScriptCommandLocator }

export type CanonicalScriptReference = ScriptReference | SceneHookReference

export function sceneHookReferences(
  state: ScriptEditorState,
  sceneId: string,
  slot: SceneHookSlot,
  hookId: string,
): SceneHookReference[] {
  const references: SceneHookReference[] = []
  const scene = sceneById(state, sceneId)
  if (scene.hooks?.[slot]?.initial === hookId)
    references.push({
      kind: 'initial',
      path: `scenes.${sceneId}.hooks.${slot}.initial`,
      locator: { kind: 'scene-hook-initial', sceneId, slot, hookId },
    })
  visitCanonicalScriptCommands(state, (command, path, locator) => {
    const selection = command.kind === 'selectSceneHooks' ? command.selection[slot] : undefined
    if (
      command.kind === 'selectSceneHooks' &&
      command.scene === sceneId &&
      selection?.kind === 'use' &&
      selection.value === hookId
    )
      references.push({ kind: 'command', path, locator })
  })
  return references
}

export function canonicalBehaviorReferenceKey(
  target: EntityAddress,
  channel: 'trigger' | 'auto',
  behaviorId: string,
): string {
  return JSON.stringify([target.scene, target.entity, channel, behaviorId])
}

export function canonicalSceneHookReferenceKey(
  sceneId: string,
  slot: SceneHookSlot,
  hookId: string,
): string {
  return JSON.stringify([sceneId, slot, hookId])
}

export interface CanonicalSchemeReferenceIndexes {
  behavior: Map<string, CanonicalScriptReference[]>
  sceneHook: Map<string, CanonicalScriptReference[]>
  behaviorEntries: CanonicalBehaviorReferenceEntry[]
  sceneHookEntries: CanonicalSceneHookReferenceEntry[]
}

export interface CanonicalBehaviorReferenceEntry {
  target: EntityAddress
  channel: 'trigger' | 'auto'
  behaviorId: string
  use: 'page-binding' | 'select-behavior'
  reference: CanonicalScriptReference
}

export interface CanonicalSceneHookReferenceEntry {
  sceneId: string
  slot: SceneHookSlot
  hookId: string
  use: 'hook-initial' | 'select-hook'
  reference: CanonicalScriptReference
}

/** Build all behavior/hook reverse references from the shared one-pass command materialization. */
export function buildCanonicalSchemeReferenceIndexesFromVisits(
  state: ScriptEditorState,
  visits: readonly CanonicalScriptCommandVisit[],
): CanonicalSchemeReferenceIndexes {
  const behavior = new Map<string, CanonicalScriptReference[]>()
  const sceneHook = new Map<string, CanonicalScriptReference[]>()
  const behaviorEntries: CanonicalBehaviorReferenceEntry[] = []
  const sceneHookEntries: CanonicalSceneHookReferenceEntry[] = []
  const appendReference = (
    index: Map<string, CanonicalScriptReference[]>,
    key: string,
    reference: CanonicalScriptReference,
  ): void => {
    const references = index.get(key)
    if (references) references.push(reference)
    else index.set(key, [reference])
  }
  const pushBehavior = (entry: CanonicalBehaviorReferenceEntry): void => {
    behaviorEntries.push(entry)
    appendReference(
      behavior,
      canonicalBehaviorReferenceKey(entry.target, entry.channel, entry.behaviorId),
      entry.reference,
    )
  }
  const pushSceneHook = (entry: CanonicalSceneHookReferenceEntry): void => {
    sceneHookEntries.push(entry)
    appendReference(
      sceneHook,
      canonicalSceneHookReferenceKey(entry.sceneId, entry.slot, entry.hookId),
      entry.reference,
    )
  }

  for (const scene of state.scenes) {
    for (const entity of scene.entities) {
      for (const page of entity.pages ?? []) {
        for (const channel of ['trigger', 'auto'] as const) {
          const behaviorId = page[channel]
          if (!behaviorId) continue
          pushBehavior({
            target: { scene: scene.id, entity: entity.id },
            channel,
            behaviorId,
            use: 'page-binding',
            reference: {
              kind: 'page',
              path: `scenes.${scene.id}.entities.${entity.id}.pages.${page.id}.${channel}`,
              locator: {
                kind: 'entity-page',
                sceneId: scene.id,
                entityId: entity.id,
                pageId: page.id,
                channel,
              },
            },
          })
        }
      }
    }
    for (const slot of ['onEnter', 'onTeleport'] as const) {
      const hookId = scene.hooks?.[slot]?.initial
      if (!hookId) continue
      pushSceneHook({
        sceneId: scene.id,
        slot,
        hookId,
        use: 'hook-initial',
        reference: {
          kind: 'initial',
          path: `scenes.${scene.id}.hooks.${slot}.initial`,
          locator: { kind: 'scene-hook-initial', sceneId: scene.id, slot, hookId },
        },
      })
    }
  }

  for (const { command, path, locator } of visits) {
    if (command.kind === 'selectEntityBehavior') {
      const selectionId = command.selection.kind === 'use' ? command.selection.value : undefined
      if (selectionId)
        pushBehavior({
          target: command.target,
          channel: command.channel,
          behaviorId: selectionId,
          use: 'select-behavior',
          reference: { kind: 'command', path, locator },
        })
    }
    if (command.kind !== 'selectSceneHooks') continue
    for (const slot of ['onEnter', 'onTeleport'] as const) {
      const selection = command.selection[slot]
      if (selection?.kind !== 'use') continue
      pushSceneHook({
        sceneId: command.scene,
        slot,
        hookId: selection.value,
        use: 'select-hook',
        reference: { kind: 'command', path, locator },
      })
    }
  }
  return { behavior, sceneHook, behaviorEntries, sceneHookEntries }
}

const COMMAND_PATH_LABELS: Readonly<Record<string, string>> = {
  then: '条件成立',
  else: '条件不成立',
  body: '循环内容',
  onYes: '选择“是”',
  onNo: '选择“否”',
  onLose: '战败后',
  onFlee: '逃跑后',
  onFail: '失败后',
}

function commandPositionLabel(commandPath: string): string {
  return commandPath
    .split('/')
    .map((segment) => {
      const index = Number(segment)
      return Number.isInteger(index)
        ? `第 ${index + 1} 条指令`
        : (registeredValue(COMMAND_PATH_LABELS, segment) ?? segment)
    })
    .join(' / ')
}

function commandOwnerFlow(
  state: ScriptEditorState,
  owner: ScriptCommandOwner,
): AuthorScriptFlow | undefined {
  if (owner.kind === 'entity-behavior') {
    const registry = state.scenes
      .find((scene) => scene.id === owner.sceneId)
      ?.entities.find((entity) => entity.id === owner.entityId)?.behaviors?.[owner.channel]
    return registeredValue(registry, owner.behaviorId)?.flow
  }
  if (owner.kind === 'scene-hook') {
    const variants = state.scenes.find((scene) => scene.id === owner.sceneId)?.hooks?.[owner.slot]
      ?.variants
    return registeredValue(variants, owner.hookId)?.flow
  }
  return undefined
}

function commandLocatorBody(
  state: ScriptEditorState,
  locator: ScriptCommandLocator,
): readonly AuthorCommand[] | undefined {
  const { owner, container } = locator
  if (owner.kind === 'shared-script')
    return container.kind === 'body'
      ? registeredValue(state.sharedScripts, owner.scriptId)?.body
      : undefined
  if (owner.kind === 'item-private-script') {
    if (container.kind !== 'body') return undefined
    const item = state.items.find((candidate) => candidate.id === owner.itemId)
    const effect = item?.[owner.ability]?.effects.find(
      (candidate) =>
        candidate.kind === 'itemPrivateScript' && candidate.script.id === owner.scriptId,
    )
    return effect?.kind === 'itemPrivateScript' ? effect.script.body : undefined
  }
  if (owner.kind === 'entity-hostile-on-lose') {
    if (container.kind !== 'body') return undefined
    const hostile = state.scenes
      .find((scene) => scene.id === owner.sceneId)
      ?.entities.find((entity) => entity.id === owner.entityId)?.hostile
    return Array.isArray(hostile?.onLose) ? hostile.onLose : undefined
  }
  const flow = commandOwnerFlow(state, owner)
  if (!flow || flow.kind === 'acquisition' || container.kind === 'body') return undefined
  const step = flow.stages.find((candidate) => candidate.id === container.stepId)
  return container.section === 'prepare' ? step?.entry?.prepare : step?.body
}

export function resolveCanonicalScriptCommand(
  state: ScriptEditorState,
  locator: ScriptCommandLocator,
): AuthorCommand | undefined {
  const body = commandLocatorBody(state, locator)
  if (!body) return undefined
  try {
    return getAuthorCommandAt(body, parseAuthorCommandPath(locator.commandPath))
  } catch {
    return undefined
  }
}

export function canonicalScriptReferenceDestinationExists(
  state: ScriptEditorState,
  reference: CanonicalScriptReference,
): boolean {
  const locator = reference.locator
  if (locator.kind === 'command') return resolveCanonicalScriptCommand(state, locator) !== undefined
  if (locator.kind === 'entity-page')
    return Boolean(
      state.scenes
        .find((scene) => scene.id === locator.sceneId)
        ?.entities.find((entity) => entity.id === locator.entityId)
        ?.pages?.some((page) => page.id === locator.pageId),
    )
  return (
    state.scenes.find((scene) => scene.id === locator.sceneId)?.hooks?.[locator.slot]?.initial ===
    locator.hookId
  )
}

export function describeScriptCommandOwner(
  state: ScriptEditorState,
  owner: ScriptCommandOwner,
): string {
  if (owner.kind === 'entity-behavior') {
    const registry = state.scenes
      .find((scene) => scene.id === owner.sceneId)
      ?.entities.find((entity) => entity.id === owner.entityId)?.behaviors?.[owner.channel]
    const behavior = registeredValue(registry, owner.behaviorId)
    return [
      `场景 ${owner.sceneId}`,
      `实体 ${owner.entityId}`,
      `${owner.channel === 'trigger' ? '交互脚本' : '自动行为'}“${behavior?.label ?? owner.behaviorId}”`,
    ].join(' / ')
  }
  if (owner.kind === 'scene-hook') {
    const variants = state.scenes.find((scene) => scene.id === owner.sceneId)?.hooks?.[owner.slot]
      ?.variants
    const hook = registeredValue(variants, owner.hookId)
    return [
      `场景 ${owner.sceneId}`,
      `${owner.slot === 'onEnter' ? '进场脚本' : '传送出口脚本'}“${hook?.label ?? owner.hookId}”`,
    ].join(' / ')
  }
  if (owner.kind === 'entity-hostile-on-lose')
    return [`场景 ${owner.sceneId}`, `实体 ${owner.entityId}`, '战败后脚本'].join(' / ')
  if (owner.kind === 'item-private-script') {
    const item = state.items.find((candidate) => candidate.id === owner.itemId)
    return [
      `物品“${item?.name ?? owner.itemId}”（${owner.itemId}）`,
      `${owner.ability === 'use' ? '使用' : '投掷'}脚本`,
    ].join(' / ')
  }
  const script = registeredValue(state.sharedScripts, owner.scriptId)
  return `可复用脚本“${script?.name ?? owner.scriptId}”`
}

function commandContainerLabel(
  state: ScriptEditorState,
  locator: ScriptCommandLocator,
): string | undefined {
  const container = locator.container
  if (container.kind === 'body') return undefined
  const flow = commandOwnerFlow(state, locator.owner)
  return [
    flow
      ? previewStepLabel(flow, { kind: 'stage', stage: container.stepId })
      : `步骤 ${container.stepId}`,
    container.section === 'prepare' ? '画面出现前' : '脚本正文',
  ].join(' / ')
}

export function describeCanonicalScriptReference(
  state: ScriptEditorState,
  reference: CanonicalScriptReference,
): string {
  const locator: ScriptReferenceLocator = reference.locator
  if (locator.kind === 'entity-page') {
    const entity = state.scenes
      .find((scene) => scene.id === locator.sceneId)
      ?.entities.find((candidate) => candidate.id === locator.entityId)
    const page = entity?.pages?.find((candidate) => candidate.id === locator.pageId)
    return [
      `场景 ${locator.sceneId}`,
      `实体 ${locator.entityId}`,
      `页面“${page?.label ?? locator.pageId}”`,
      `使用${locator.channel === 'trigger' ? '交互脚本' : '自动行为'}`,
    ].join(' / ')
  }
  if (locator.kind === 'scene-hook-initial') {
    const variants = state.scenes.find((scene) => scene.id === locator.sceneId)?.hooks?.[
      locator.slot
    ]?.variants
    const hook = registeredValue(variants, locator.hookId)
    return [
      `场景 ${locator.sceneId}`,
      `${locator.slot === 'onEnter' ? '进入场景时' : '使用传送道具时'}默认使用“${hook?.label ?? locator.hookId}”`,
    ].join(' / ')
  }

  const container = commandContainerLabel(state, locator)
  const command = resolveCanonicalScriptCommand(state, locator)
  const commandLabel =
    command?.kind === 'selectSceneHooks'
      ? '切换场景脚本方案'
      : command?.kind === 'selectEntityBehavior'
        ? '切换实体脚本方案'
        : undefined
  return [
    describeScriptCommandOwner(state, locator.owner),
    ...(container ? [container] : []),
    `${commandPositionLabel(locator.commandPath)}${commandLabel ? `「${commandLabel}」` : ''}`,
  ].join(' / ')
}
