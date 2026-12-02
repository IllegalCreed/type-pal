import type {
  AuthorCommand,
  AuthorItemData,
  AuthorSceneDef,
  AuthorScriptLibrary,
  EntityAddress,
  Selection,
  SpriteActionBinding,
  TriggerActivation,
} from '@type-pal/content'
import {
  checkAuthorScriptLibrary,
  rewriteExplicitSceneReferences,
  validateAuthorItems,
  validateAuthorScenes,
} from '@type-pal/content'
import {
  type HistoryRecord,
  notifyEditorObservers,
  type PreparedHistoryChange,
  type SessionHistoryBinding,
  type SessionHistoryRouter,
} from './editor-history-participant.js'
import {
  behaviorReferences,
  collectScriptReferenceIssues,
  sceneHookReferences,
} from './script-editor-references.js'
import {
  type CurrentScriptProjectReferenceIndexProvider,
  registeredValue,
  type SceneHookSlot,
  type ScriptEditorAffectedRecords,
  type ScriptEditorCommand,
  type ScriptEditorState,
  sceneAndEntity,
  sceneById,
} from './script-editor-state.js'

export {
  behaviorReferences,
  buildCanonicalSchemeReferenceIndexesFromVisits,
  type CanonicalAcquisitionVisit,
  type CanonicalBehaviorReferenceEntry,
  type CanonicalSceneHookReferenceEntry,
  type CanonicalSchemeReferenceIndexes,
  type CanonicalScriptCommandVisit,
  type CanonicalScriptReference,
  type CanonicalSharedScriptReferenceEntry,
  canonicalBehaviorReferenceKey,
  canonicalSceneHookReferenceKey,
  canonicalScriptReferenceDestinationExists,
  collectCanonicalAcquisitionVisits,
  collectCanonicalScriptCommandVisits,
  collectCanonicalSharedScriptReferencesFromVisits,
  collectScriptReferenceIssues,
  collectScriptReferenceIssuesFromVisits,
  describeCanonicalScriptReference,
  describeScriptCommandOwner,
  resolveCanonicalScriptCommand,
  type SceneHookReference,
  type ScriptCommandContainer,
  type ScriptCommandLocator,
  type ScriptCommandOwner,
  type ScriptReference,
  type ScriptReferenceIssue,
  type ScriptReferenceLocator,
  sceneHookReferences,
  visitCanonicalScriptCommands,
} from './script-editor-references.js'
export type {
  CurrentScriptProjectReferenceIndexProvider,
  SceneHookSlot,
  ScriptEditorAffectedRecords,
  ScriptEditorCommand,
  ScriptEditorState,
} from './script-editor-state.js'

type AuthorSceneEntityDef = AuthorSceneDef['entities'][number]
type AuthorHostileBehavior = NonNullable<AuthorSceneEntityDef['hostile']>
type AuthorEntityBehavior = NonNullable<
  NonNullable<AuthorSceneEntityDef['behaviors']>['trigger']
>[string]
type AuthorSceneHook = NonNullable<
  NonNullable<NonNullable<AuthorSceneDef['hooks']>['onEnter']>['variants']
>[string]
type AuthorSharedScript = AuthorScriptLibrary[string]

function clone<T>(value: T): T {
  return structuredClone(value)
}

function behaviorRegistry(
  state: ScriptEditorState,
  target: EntityAddress,
  channel: 'trigger' | 'auto',
) {
  const { entity } = sceneAndEntity(state, target)
  return entity.behaviors?.[channel]
}

function behavior(
  state: ScriptEditorState,
  target: EntityAddress,
  channel: 'trigger' | 'auto',
  behaviorId: string,
): AuthorEntityBehavior {
  const value = registeredValue(behaviorRegistry(state, target, channel), behaviorId)
  if (!value)
    throw new Error(`behavior 不存在 ${target.scene}/${target.entity}/${channel}/${behaviorId}`)
  return value
}

function checkBehaviorId(id: string): void {
  if (!id.trim()) throw new Error('BehaviorId 不能为空')
  if (id.includes('/') || id.includes('\\') || id.includes('\0'))
    throw new Error(`BehaviorId 非法 ${id}`)
}

function checkHookId(id: string): void {
  if (!id.trim()) throw new Error('HookId 不能为空')
  if (id.includes('/') || id.includes('\\') || id.includes('\0'))
    throw new Error(`HookId 非法 ${id}`)
}

function checkScriptId(id: string): void {
  if (!id.trim()) throw new Error('ScriptId 不能为空')
  if (id.includes('\\') || id.includes('\0') || id.startsWith('/') || id.endsWith('/'))
    throw new Error(`ScriptId 非法 ${id}`)
}

function sceneHook(
  state: ScriptEditorState,
  sceneId: string,
  slot: SceneHookSlot,
  hookId: string,
): AuthorSceneHook {
  const value = registeredValue(sceneById(state, sceneId).hooks?.[slot]?.variants, hookId)
  if (!value) throw new Error(`hook 不存在 ${sceneId}/${slot}/${hookId}`)
  return value
}

function validateState(state: ScriptEditorState): void {
  validateAuthorScenes(state.scenes)
  validateAuthorItems(state.items)
  checkAuthorScriptLibrary(state.sharedScripts)
  const issue = collectScriptReferenceIssues(state)[0]
  if (issue) throw new Error(`${issue.path}: ${issue.message}`)
}

abstract class SnapshotCommand implements ScriptEditorCommand {
  private before?: ScriptEditorState
  private after?: ScriptEditorState

  abstract readonly label: string
  abstract readonly affectedRecords: ScriptEditorAffectedRecords
  protected abstract transform(state: ScriptEditorState): void

  apply(state: ScriptEditorState): ScriptEditorState {
    if (this.after) return this.after
    this.before = state
    const next = clone(state)
    this.transform(next)
    validateState(next)
    this.after = next
    return next
  }

  invert(_state: ScriptEditorState): ScriptEditorState {
    if (!this.before) throw new Error(`${this.label}: 尚未 apply`)
    return this.before
  }
}

/** 新建 current canonical 场景；与主会话 AddSceneCommand 成对提交。 */
export class AddSceneDefinitionCommand extends SnapshotCommand {
  readonly label = '新增 canonical 场景'
  get affectedRecords() {
    return { scenes: [this.scene.id] }
  }

  constructor(private readonly scene: AuthorSceneDef) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    if (state.scenes.some((candidate) => candidate.id === this.scene.id))
      throw new Error(`场景已存在 ${this.scene.id}`)
    state.scenes.push(clone(this.scene))
  }
}

/** 复制 canonical 场景；只改 typed source-scene 自引用，局部 id 与外部目标保持不变。 */
export class DuplicateSceneDefinitionCommand extends SnapshotCommand {
  readonly label = '复制 canonical 场景'
  get affectedRecords() {
    return { scenes: [this.sourceSceneId, this.copySceneId] }
  }

  constructor(
    private readonly sourceSceneId: string,
    private readonly copySceneId: string,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const source = sceneById(state, this.sourceSceneId)
    if (state.scenes.some((candidate) => candidate.id === this.copySceneId))
      throw new Error(`场景已存在 ${this.copySceneId}`)
    const copy = rewriteExplicitSceneReferences(source, this.sourceSceneId, this.copySceneId)
    copy.id = this.copySceneId
    state.scenes.push(copy)
  }
}

/** 删除 canonical 场景；每次 apply/redo 都用 current ED-3 index 再验真。 */
export class DeleteSceneDefinitionCommand implements ScriptEditorCommand {
  readonly label = '删除 canonical 场景'
  private before?: ScriptEditorState
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly currentReferences: CurrentScriptProjectReferenceIndexProvider,
  ) {}

  apply(state: ScriptEditorState): ScriptEditorState {
    if (!state.scenes.some((candidate) => candidate.id === this.sceneId))
      throw new Error(`场景不存在 ${this.sceneId}`)
    const target = { kind: 'scene' as const, id: this.sceneId }
    const index = this.currentReferences(state)
    const blockers = index.deletionImpact(target, index.deletionScopeFor([target])).blockers
    if (blockers.length) throw new Error(`场景 ${this.sceneId} 仍有 ${blockers.length} 个外部引用`)
    this.before = state
    const next = clone(state)
    next.scenes = next.scenes.filter((scene) => scene.id !== this.sceneId)
    validateState(next)
    return next
  }

  invert(_state: ScriptEditorState): ScriptEditorState {
    if (!this.before) throw new Error(`${this.label}: 尚未 apply`)
    return this.before
  }
}

/** 新放置实体同步登记进 current canonical 场景；与主会话 AddEntityCommand 成对提交。 */
export class AddSceneEntityDefinitionCommand extends SnapshotCommand {
  readonly label = '新增 canonical 场景实体'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly entity: AuthorSceneEntityDef,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const scene = state.scenes.find((candidate) => candidate.id === this.sceneId)
    if (!scene) throw new Error(`场景不存在 ${this.sceneId}`)
    if (scene.entities.some((candidate) => candidate.id === this.entity.id))
      throw new Error(`实体已存在 ${this.sceneId}/${this.entity.id}`)
    scene.entities.push(clone(this.entity))
  }
}

/** 删除 current canonical 场景实体；与主会话 DeleteEntityCommand 成对提交。 */
export class DeleteSceneEntityDefinitionCommand extends SnapshotCommand {
  readonly label = '删除 canonical 场景实体'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly entityId: string,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const scene = state.scenes.find((candidate) => candidate.id === this.sceneId)
    if (!scene) throw new Error(`场景不存在 ${this.sceneId}`)
    const index = scene.entities.findIndex((candidate) => candidate.id === this.entityId)
    if (index < 0) throw new Error(`实体不存在 ${this.sceneId}/${this.entityId}`)
    scene.entities.splice(index, 1)
  }
}

export class ScriptEditSession {
  private past: HistoryRecord<ScriptEditorCommand>[] = []
  private future: HistoryRecord<ScriptEditorCommand>[] = []
  private historyBinding?: SessionHistoryBinding<ScriptEditorCommand>
  private state: ScriptEditorState
  private dirty = false
  private version = 0
  private historyVersion = 0
  private readonly affectedRecordsByVersion = new Map<number, ScriptEditorAffectedRecords>()
  private readonly listeners = new Set<() => void>()

  constructor(state: ScriptEditorState) {
    validateState(state)
    this.state = clone(state)
  }

  getState(): ScriptEditorState {
    return clone(this.state)
  }

  /** Internal immutable snapshot for render/derived-store consumers; callers must never mutate it. */
  getStateSnapshot(): ScriptEditorState {
    return this.state
  }

  isDirty(): boolean {
    return this.dirty
  }

  markSaved(): void {
    this.dirty = false
    this.notify()
  }

  getVersion(): number {
    return this.version
  }

  getHistoryVersion(): number {
    return this.historyVersion
  }

  getAffectedRecordsSince(historyVersion: number): ScriptEditorAffectedRecords {
    if (historyVersion >= this.historyVersion) return {}
    const scenes = new Set<string>()
    const items = new Set<string>()
    const sharedScripts = new Set<string>()
    for (let version = historyVersion + 1; version <= this.historyVersion; version += 1) {
      const affected = this.affectedRecordsByVersion.get(version)
      if (!affected) return { all: true }
      if (affected.all) return { all: true }
      for (const id of affected.scenes ?? []) scenes.add(id)
      for (const id of affected.items ?? []) items.add(id)
      for (const id of affected.sharedScripts ?? []) sharedScripts.add(id)
    }
    return {
      ...(scenes.size ? { scenes: [...scenes] } : {}),
      ...(items.size ? { items: [...items] } : {}),
      ...(sharedScripts.size ? { sharedScripts: [...sharedScripts] } : {}),
    }
  }

  canUndo(): boolean {
    return this.historyBinding?.router.canUndo() ?? this.past.length > 0
  }

  canRedo(): boolean {
    return this.historyBinding?.router.canRedo() ?? this.future.length > 0
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  dispatch(command: ScriptEditorCommand): boolean {
    if (this.historyBinding) return this.activeHistory().dispatch(command)
    return this.applyStandalone(this.prepareHistoryChange('dispatch', command, Symbol('script')))
  }

  discardRedo(command: ScriptEditorCommand): boolean {
    if (this.historyBinding) return this.activeHistory().discardRedo(command)
    if (this.future.at(-1)?.command !== command) return false
    this.future.pop()
    this.historyVersion += 1
    this.affectedRecordsByVersion.set(this.historyVersion, {})
    this.notify()
    return true
  }

  undo(): boolean {
    if (this.historyBinding) return this.activeHistory().undo()
    const record = this.past.at(-1)
    return record
      ? this.applyStandalone(this.prepareHistoryChange('undo', record.command, record.id))
      : false
  }

  redo(): boolean {
    if (this.historyBinding) return this.activeHistory().redo()
    const record = this.future.at(-1)
    return record
      ? this.applyStandalone(this.prepareHistoryChange('redo', record.command, record.id))
      : false
  }

  /** @internal 首次只能绑定空历史；重连只允许原Owner，不猜两份既有栈的顺序。 */
  assertCanAttachHistory(owner: object): void {
    if (this.historyBinding) {
      if (this.historyBinding.router.owner !== owner) throw new Error('脚本会话已绑定其他项目历史')
    } else if (this.past.length || this.future.length) throw new Error('不能接管已有独立脚本历史')
  }

  /** @internal */
  attachHistory(router: SessionHistoryRouter<ScriptEditorCommand>): void {
    this.assertCanAttachHistory(router.owner)
    this.historyBinding = { router, active: true }
  }

  /** @internal 断开期间禁止未记账编辑；同Owner connect可恢复原日志。 */
  detachHistory(owner: object): void {
    this.assertHistoryOwner(owner)
    this.historyBinding!.active = false
  }

  /** @internal */
  prepareHistoryChange(
    direction: 'dispatch' | 'undo' | 'redo',
    command: ScriptEditorCommand,
    id: symbol,
    owner?: object,
  ): (PreparedHistoryChange & { readonly nextState: ScriptEditorState }) | undefined {
    this.assertHistoryOwner(owner)
    const before = this.state
    const version = this.historyVersion
    const record =
      direction === 'dispatch'
        ? { id, command }
        : (direction === 'undo' ? this.past : this.future).at(-1)
    if (!record || record.id !== id || record.command !== command)
      throw new Error('脚本执行索引与项目历史不一致')
    const next = direction === 'undo' ? command.invert(before) : command.apply(before)
    if (direction === 'dispatch' && next === before) return undefined
    const scope = command.affectedRecords
    const affected: ScriptEditorAffectedRecords = {
      ...(scope.all ? { all: true } : {}),
      ...(scope.scenes ? { scenes: [...scope.scenes] } : {}),
      ...(scope.items ? { items: [...scope.items] } : {}),
      ...(scope.sharedScripts ? { sharedScripts: [...scope.sharedScripts] } : {}),
    }
    let used = false
    return {
      nextState: next,
      validate: () => {
        this.assertHistoryOwner(owner)
        if (used || this.state !== before || this.historyVersion !== version)
          throw new Error('脚本历史准备结果已失效')
      },
      commit: () => {
        used = true
        this.state = next
        if (direction === 'undo') {
          this.past.pop()
          this.future.push(record)
        } else {
          if (direction === 'redo') this.future.pop()
          else this.future = []
          this.past.push(record)
        }
        this.dirty = true
        this.historyVersion += 1
        this.affectedRecordsByVersion.set(this.historyVersion, affected)
      },
    }
  }

  /** @internal */
  prepareHistoryDiscard(owner: object): PreparedHistoryChange | undefined {
    this.assertHistoryOwner(owner)
    if (!this.future.length) return undefined
    const version = this.historyVersion
    return {
      validate: () => {
        this.assertHistoryOwner(owner)
        if (this.historyVersion !== version) throw new Error('脚本redo已变化')
      },
      commit: () => {
        this.future = []
        this.historyVersion += 1
        this.affectedRecordsByVersion.set(this.historyVersion, {})
      },
    }
  }

  /** @internal */
  isHistoryRedoCommand(command: ScriptEditorCommand, owner: object): boolean {
    this.assertHistoryOwner(owner)
    return this.future.at(-1)?.command === command
  }

  /** @internal 提交完全部参与者后先推进通知版本，再统一发布。 */
  advanceHistoryNotification(owner: object): void {
    this.assertHistoryOwner(owner)
    this.version += 1
  }
  /** @internal */
  publishHistoryNotification(owner: object): void {
    this.assertHistoryOwner(owner)
    notifyEditorObservers(this.listeners)
  }

  private activeHistory(): SessionHistoryRouter<ScriptEditorCommand> {
    if (!this.historyBinding?.active) throw new Error('项目历史已断开，不能继续编辑脚本')
    return this.historyBinding.router
  }

  private assertHistoryOwner(owner?: object): void {
    if (this.historyBinding) {
      if (!this.historyBinding.active || this.historyBinding.router.owner !== owner)
        throw new Error('无效的脚本历史Owner')
    } else if (owner !== undefined) throw new Error('脚本历史尚未绑定')
  }

  private applyStandalone(prepared: PreparedHistoryChange | undefined): boolean {
    if (!prepared) return false
    prepared.validate()
    prepared.commit()
    this.notify()
    return true
  }

  private notify(): void {
    this.version += 1
    notifyEditorObservers(this.listeners)
  }
}

export class AddEntityBehaviorCommand extends SnapshotCommand {
  readonly label = '新增具名行为'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly channel: 'trigger' | 'auto',
    private readonly behaviorId: string,
    private readonly value: AuthorEntityBehavior,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    checkBehaviorId(this.behaviorId)
    const { entity } = sceneAndEntity(state, this.target)
    entity.behaviors ??= {}
    const registry = entity.behaviors[this.channel] ?? {}
    if (Object.hasOwn(registry, this.behaviorId))
      throw new Error(`BehaviorId 已存在 ${this.behaviorId}`)
    const value = {
      ...clone(this.value),
      order: Math.max(-1, ...Object.values(registry).map((candidate) => candidate.order)) + 1,
    }
    if (this.channel === 'auto') {
      if (value.flow.kind !== 'stages') throw new Error('共享取物流程只能用于交互脚本')
      entity.behaviors.auto = {
        ...entity.behaviors.auto,
        [this.behaviorId]: { ...value, flow: value.flow },
      }
    } else entity.behaviors.trigger = { ...entity.behaviors.trigger, [this.behaviorId]: value }
  }
}

export class ReorderEntityBehaviorSchemesCommand extends SnapshotCommand {
  readonly label = '调整具名行为顺序'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly channel: 'trigger' | 'auto',
    private readonly orderedIds: readonly string[],
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const registry = behaviorRegistry(state, this.target, this.channel)
    if (!registry) throw new Error('behavior registry 缺失')
    const currentIds = Object.keys(registry)
    const ordered = new Set(this.orderedIds)
    if (
      ordered.size !== this.orderedIds.length ||
      this.orderedIds.length !== currentIds.length ||
      currentIds.some((id) => !ordered.has(id))
    )
      throw new Error('具名行为顺序必须是当前 registry 的精确排列')
    this.orderedIds.forEach((id, order) => {
      registry[id]!.order = order
    })
  }
}

export class UpdateEntityBehaviorCommand extends SnapshotCommand {
  readonly label = '编辑具名行为'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly channel: 'trigger' | 'auto',
    private readonly behaviorId: string,
    private readonly patch: Partial<AuthorEntityBehavior>,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const source = behavior(state, this.target, this.channel, this.behaviorId)
    const next = { ...clone(source), ...clone(this.patch) }
    const registry = behaviorRegistry(state, this.target, this.channel)
    if (!registry) throw new Error('behavior registry 缺失')
    registry[this.behaviorId] = next
  }
}

export class DeleteEntityBehaviorCommand extends SnapshotCommand {
  readonly label = '删除具名行为'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly channel: 'trigger' | 'auto',
    private readonly behaviorId: string,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    behavior(state, this.target, this.channel, this.behaviorId)
    const refs = behaviorReferences(state, this.target, this.channel, this.behaviorId)
    if (refs.length)
      throw new Error(
        `behavior ${this.behaviorId} 仍有 ${refs.length} 个引用: ${refs
          .slice(0, 3)
          .map((reference) => reference.path)
          .join(', ')}`,
      )
    const registry = behaviorRegistry(state, this.target, this.channel)
    if (!registry) throw new Error('behavior registry 缺失')
    delete registry[this.behaviorId]
  }
}

export class AddSceneHookCommand extends SnapshotCommand {
  readonly label = '新增场景 Hook'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly slot: SceneHookSlot,
    private readonly hookId: string,
    private readonly value: AuthorSceneHook,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    checkHookId(this.hookId)
    const scene = sceneById(state, this.sceneId)
    scene.hooks ??= {}
    const existing = scene.hooks[this.slot]
    if (!existing) {
      scene.hooks[this.slot] = {
        initial: this.hookId,
        variants: { [this.hookId]: { ...clone(this.value), order: 0 } },
      }
      return
    }
    if (Object.hasOwn(existing.variants, this.hookId))
      throw new Error(`HookId 已存在 ${this.hookId}`)
    existing.variants = {
      ...existing.variants,
      [this.hookId]: {
        ...clone(this.value),
        order:
          Math.max(-1, ...Object.values(existing.variants).map((candidate) => candidate.order)) + 1,
      },
    }
  }
}

export class ReorderSceneHookVariantsCommand extends SnapshotCommand {
  readonly label = '调整场景 Hook 顺序'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly slot: SceneHookSlot,
    private readonly orderedIds: readonly string[],
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const variants = sceneById(state, this.sceneId).hooks?.[this.slot]?.variants
    if (!variants) throw new Error('hook registry 缺失')
    const currentIds = Object.keys(variants)
    const ordered = new Set(this.orderedIds)
    if (
      ordered.size !== this.orderedIds.length ||
      this.orderedIds.length !== currentIds.length ||
      currentIds.some((id) => !ordered.has(id))
    )
      throw new Error('场景 Hook 顺序必须是当前 registry 的精确排列')
    this.orderedIds.forEach((id, order) => {
      variants[id]!.order = order
    })
  }
}

export class UpdateSceneHookCommand extends SnapshotCommand {
  readonly label = '编辑场景 Hook'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly slot: SceneHookSlot,
    private readonly hookId: string,
    private readonly patch: Partial<AuthorSceneHook>,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const source = sceneHook(state, this.sceneId, this.slot, this.hookId)
    const next = { ...clone(source), ...clone(this.patch) }
    const variants = sceneById(state, this.sceneId).hooks?.[this.slot]?.variants
    if (!variants) throw new Error('hook registry 缺失')
    variants[this.hookId] = next
  }
}

/** 方案详情弹窗的一次保存：名称与默认状态共用一个撤销单元。 */
export class SaveSceneHookDetailsCommand extends SnapshotCommand {
  readonly label = '保存场景脚本方案详情'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly slot: SceneHookSlot,
    private readonly hookId: string,
    private readonly schemeLabel: string,
    private readonly isDefault: boolean,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const scene = sceneById(state, this.sceneId)
    const channel = scene.hooks?.[this.slot]
    const source = registeredValue(channel?.variants, this.hookId)
    if (!channel || !source)
      throw new Error(`hook 不存在 ${this.sceneId}/${this.slot}/${this.hookId}`)
    source.label = this.schemeLabel
    if (this.isDefault) channel.initial = this.hookId
    else if (channel.initial === this.hookId) delete channel.initial
  }
}

export class DeleteSceneHookCommand extends SnapshotCommand {
  readonly label = '删除场景 Hook'
  get affectedRecords() {
    return { scenes: [this.sceneId] }
  }

  constructor(
    private readonly sceneId: string,
    private readonly slot: SceneHookSlot,
    private readonly hookId: string,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    sceneHook(state, this.sceneId, this.slot, this.hookId)
    const refs = sceneHookReferences(state, this.sceneId, this.slot, this.hookId)
    if (refs.length)
      throw new Error(
        `hook ${this.hookId} 仍有 ${refs.length} 个引用: ${refs
          .slice(0, 3)
          .map((reference) => reference.path)
          .join(', ')}`,
      )
    const scene = sceneById(state, this.sceneId)
    const channel = scene.hooks?.[this.slot]
    if (!channel) throw new Error('hook registry 缺失')
    delete channel.variants[this.hookId]
    if (Object.keys(channel.variants).length === 0) {
      delete scene.hooks?.[this.slot]
      if (scene.hooks && Object.keys(scene.hooks).length === 0) delete scene.hooks
    }
  }
}

export class SetItemPrivateScriptBodyCommand extends SnapshotCommand {
  readonly label = '编辑物品私有脚本'
  get affectedRecords() {
    return { items: [this.itemId] }
  }

  constructor(
    private readonly itemId: string,
    private readonly use: 'use' | 'throw',
    private readonly effectIndex: number,
    private readonly body: AuthorCommand[],
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const item = state.items.find((candidate) => candidate.id === this.itemId)
    if (!item) throw new Error(`物品不存在 ${this.itemId}`)
    const effect = item[this.use]?.effects[this.effectIndex]
    if (effect?.kind !== 'itemPrivateScript')
      throw new Error(`${this.itemId}.${this.use}.effects[${this.effectIndex}] 不是物品私有脚本`)
    effect.script.body = clone(this.body)
  }
}

/** 成对新增作者物品；普通字段的后续编辑仍由主会话拥有。 */
export class AddItemDefinitionCommand extends SnapshotCommand {
  readonly label = '新增 canonical 物品'
  private readonly item: AuthorItemData
  get affectedRecords() {
    return { items: [this.item.id] }
  }

  constructor(
    item: AuthorItemData,
    private readonly index?: number,
  ) {
    super()
    this.item = clone(item)
  }

  protected transform(state: ScriptEditorState): void {
    if (state.items.some((item) => item.id === this.item.id))
      throw new Error(`物品已存在 ${this.item.id}`)
    const index = Math.min(Math.max(0, this.index ?? state.items.length), state.items.length)
    state.items.splice(index, 0, clone(this.item))
  }
}

/** 必须与 DeleteItemCommand 成对提交；后者在 apply/redo 执行当前引用守卫。 */
export class DeleteItemDefinitionCommand extends SnapshotCommand {
  readonly label = '删除 canonical 物品'
  get affectedRecords() {
    return { items: [this.itemId] }
  }

  constructor(private readonly itemId: string) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const index = state.items.findIndex((item) => item.id === this.itemId)
    if (index < 0) throw new Error(`物品不存在 ${this.itemId}`)
    state.items.splice(index, 1)
  }
}

/** ED-5J:新建物品私有脚本(use 槽内联正文,归当前物品拥有;不动共享库)。 */
export class AddItemPrivateScriptCommand extends SnapshotCommand {
  readonly label = '新建物品私有脚本'
  get affectedRecords() {
    return { items: [this.itemId] }
  }

  constructor(
    private readonly itemId: string,
    private readonly scriptLabel: string,
    private readonly options: { replaceDetached?: boolean } = {},
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const item = state.items.find((candidate) => candidate.id === this.itemId)
    if (!item) throw new Error(`物品不存在 ${this.itemId}`)
    const use = item.use ?? { target: 'scene' as const, consuming: true, effects: [] }
    use.effects ??= []
    const duplicateIndex = use.effects.findIndex(
      (effect) => effect.kind === 'itemPrivateScript' && effect.script.id === 'use',
    )
    if (duplicateIndex >= 0) {
      if (!this.options.replaceDetached)
        throw new Error(`${this.itemId}.use 已有私有脚本(每件物品至多一条)`)
      use.effects.splice(duplicateIndex, 1)
    }
    use.effects.push({
      kind: 'itemPrivateScript',
      script: { id: 'use', label: this.scriptLabel, body: [] },
    })
    item.use = use
  }
}

/** 删除物品私有脚本作者真值；必须与主会话中的 runtime ref 删除成对提交。 */
export class DeleteItemPrivateScriptCommand extends SnapshotCommand {
  readonly label = '删除物品私有脚本'
  get affectedRecords() {
    return { items: [this.itemId] }
  }

  constructor(
    private readonly itemId: string,
    private readonly slot: 'use' | 'throw',
    private readonly scriptId: string,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const item = state.items.find((candidate) => candidate.id === this.itemId)
    if (!item) throw new Error(`物品不存在 ${this.itemId}`)
    const effects = item[this.slot]?.effects
    if (!effects) throw new Error(`${this.itemId}.${this.slot} 不存在`)
    const index = effects.findIndex(
      (effect) => effect.kind === 'itemPrivateScript' && effect.script.id === this.scriptId,
    )
    if (index < 0)
      throw new Error(`${this.itemId}.${this.slot} 不存在当前物品脚本 ${this.scriptId}`)
    effects.splice(index, 1)
  }
}

export class SetEntityHostileOnLoseCommand extends SnapshotCommand {
  readonly label = '编辑战败后脚本'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly onLose: AuthorHostileBehavior['onLose'],
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const { entity } = sceneAndEntity(state, this.target)
    if (!entity.hostile)
      throw new Error(`实体不是敌对实体 ${this.target.scene}/${this.target.entity}`)
    if (this.onLose === undefined) delete entity.hostile.onLose
    else entity.hostile.onLose = clone(this.onLose)
  }
}

export class AddSharedScriptCommand extends SnapshotCommand {
  readonly label = '新增共享脚本'
  get affectedRecords() {
    return { sharedScripts: [this.scriptId] }
  }

  constructor(
    private readonly scriptId: string,
    private readonly value: AuthorSharedScript,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    checkScriptId(this.scriptId)
    if (Object.hasOwn(state.sharedScripts, this.scriptId))
      throw new Error(`ScriptId 已存在 ${this.scriptId}`)
    state.sharedScripts = { ...state.sharedScripts, [this.scriptId]: clone(this.value) }
  }
}

function requireSharedScript(library: AuthorScriptLibrary, id: string): AuthorSharedScript {
  const script = registeredValue(library, id)
  if (!script) throw new Error(`共享脚本不存在 ${id}`)
  return script
}

export class UpdateSharedScriptCommand extends SnapshotCommand {
  readonly label = '编辑共享脚本'
  get affectedRecords() {
    return { sharedScripts: [this.scriptId] }
  }

  constructor(
    private readonly scriptId: string,
    private readonly patch: Partial<AuthorSharedScript>,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const source = requireSharedScript(state.sharedScripts, this.scriptId)
    state.sharedScripts[this.scriptId] = { ...clone(source), ...clone(this.patch) }
  }
}

export type SharedScriptMetadataPatch = Partial<
  Pick<AuthorSharedScript, 'name' | 'description' | 'self'>
>

const SHARED_SCRIPT_METADATA_KEYS = new Set(['name', 'description', 'self'])

function validateSharedScriptMetadataPatch(patch: SharedScriptMetadataPatch): void {
  for (const key of Object.keys(patch))
    if (!SHARED_SCRIPT_METADATA_KEYS.has(key)) throw new Error(`共享脚本元数据不允许修改 ${key}`)
  if ('name' in patch && (typeof patch.name !== 'string' || !patch.name.trim()))
    throw new Error('共享脚本显示名不能为空')
  if (
    'description' in patch &&
    patch.description !== undefined &&
    typeof patch.description !== 'string'
  )
    throw new Error('共享脚本说明必须是 string 或 undefined')
  if (
    'self' in patch &&
    patch.self !== 'none' &&
    patch.self !== 'optional' &&
    patch.self !== 'required'
  )
    throw new Error('共享脚本 self 契约必须是 none|optional|required')
}

/** The self contract can change which targets are valid in the shared body. */
export class UpdateSharedScriptMetadataCommand implements ScriptEditorCommand {
  readonly label = '编辑共享脚本元数据'
  private before?: ScriptEditorState
  private after?: ScriptEditorState
  private readonly patch: SharedScriptMetadataPatch

  get affectedRecords() {
    return { sharedScripts: [this.scriptId] }
  }

  constructor(
    private readonly scriptId: string,
    patch: SharedScriptMetadataPatch,
  ) {
    validateSharedScriptMetadataPatch(patch)
    this.patch = { ...patch }
  }

  apply(state: ScriptEditorState): ScriptEditorState {
    if (this.after) return this.after
    const source = requireSharedScript(state.sharedScripts, this.scriptId)
    const updated = { ...source, ...this.patch }
    if (updated.self !== source.self) checkAuthorScriptLibrary({ [this.scriptId]: updated })
    this.before = state
    this.after = {
      ...state,
      sharedScripts: { ...state.sharedScripts, [this.scriptId]: updated },
    }
    return this.after
  }

  invert(_state: ScriptEditorState): ScriptEditorState {
    if (!this.before) throw new Error(`${this.label}: 尚未 apply`)
    return this.before
  }
}

export class DeleteSharedScriptCommand implements ScriptEditorCommand {
  readonly label = '删除共享脚本'
  private before?: ScriptEditorState
  get affectedRecords() {
    return { sharedScripts: [this.scriptId] }
  }

  constructor(
    private readonly scriptId: string,
    private readonly currentReferences: CurrentScriptProjectReferenceIndexProvider,
  ) {}

  apply(state: ScriptEditorState): ScriptEditorState {
    requireSharedScript(state.sharedScripts, this.scriptId)
    const target = { kind: 'shared-script' as const, id: this.scriptId }
    const index = this.currentReferences(state)
    const references = index.deletionImpact(target, index.deletionScopeFor([target])).blockers
    if (references.length)
      throw new Error(`共享脚本 ${this.scriptId} 仍有 ${references.length} 个引用`)
    this.before = state
    const next = clone(state)
    delete next.sharedScripts[this.scriptId]
    validateState(next)
    return next
  }

  invert(_state: ScriptEditorState): ScriptEditorState {
    if (!this.before) throw new Error(`${this.label}: 尚未 apply`)
    return this.before
  }
}

export class SetEntityPageBehaviorCommand extends SnapshotCommand {
  readonly label = '选择实体页行为'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly pageId: string,
    private readonly channel: 'trigger' | 'auto',
    private readonly behaviorId: string | undefined,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const { entity } = sceneAndEntity(state, this.target)
    const page = entity.pages?.find((candidate) => candidate.id === this.pageId)
    if (!page)
      throw new Error(`实体页不存在 ${this.target.scene}/${this.target.entity}/${this.pageId}`)
    if (
      this.behaviorId !== undefined &&
      !registeredValue(entity.behaviors?.[this.channel], this.behaviorId)
    )
      throw new Error(
        `${this.channel} behavior 不存在 ${this.target.scene}/${this.target.entity}/${this.behaviorId}`,
      )
    if (this.behaviorId === undefined) delete page[this.channel]
    else page[this.channel] = this.behaviorId
  }
}

/** Page actions share the author page's identity and history. */
export class SetEntityPageAnimationCommand extends SnapshotCommand {
  readonly label = '编辑实体页预制动作'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly pageId: string | undefined,
    private readonly animation: SpriteActionBinding | undefined,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const { entity } = sceneAndEntity(state, this.target)
    if (this.pageId === undefined && !entity.pages?.length && this.animation) {
      const id = 'default'
      entity.pages = [{ id, label: '默认模式', animation: clone(this.animation) }]
      entity.initialPage = id
      return
    }
    const page = entity.pages?.find((candidate) => candidate.id === this.pageId)
    if (!page)
      throw new Error(
        `实体页不存在 ${this.target.scene}/${this.target.entity}/${this.pageId ?? 'default'}`,
      )
    if (this.animation) page.animation = clone(this.animation)
    else delete page.animation
  }
}

/** 当前 canonical 实体页的静态触发方式；与行为槽分离，修改后由同一脚本会话撤销/保存。 */
export class SetEntityPageTriggerActivationCommand extends SnapshotCommand {
  readonly label = '编辑实体页触发方式'
  get affectedRecords() {
    return { scenes: [this.target.scene] }
  }

  constructor(
    private readonly target: EntityAddress,
    private readonly pageId: string,
    private readonly activation: TriggerActivation | undefined,
  ) {
    super()
  }

  protected transform(state: ScriptEditorState): void {
    const { entity } = sceneAndEntity(state, this.target)
    const page = entity.pages?.find((candidate) => candidate.id === this.pageId)
    if (!page)
      throw new Error(`实体页不存在 ${this.target.scene}/${this.target.entity}/${this.pageId}`)
    if (this.activation === undefined) delete page.triggerActivation
    else page.triggerActivation = clone(this.activation)
  }
}

export type SelectionPresentation = {
  tone: 'inherit' | 'disabled' | 'use'
  label: string
}

export function presentSelection<T>(
  selection: Selection<T>,
  valueLabel: (value: T) => string,
): SelectionPresentation {
  if (selection.kind === 'inherit') return { tone: 'inherit', label: '继承静态定义' }
  if (selection.kind === 'disabled') return { tone: 'disabled', label: '显式禁用' }
  return { tone: 'use', label: `使用：${valueLabel(selection.value)}` }
}
