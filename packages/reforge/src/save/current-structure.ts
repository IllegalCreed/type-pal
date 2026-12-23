import { HIDDEN_STAT_KEYS, isCarryableStatusId } from '@type-pal/content'
import { type CurrentSavePayload, SAVE_VERSION } from './types.js'

// 槽位与 E2E 恢复共用结构检查。脚本像素位移会产生分数格，坐标只要求有限数。
// 动作帧、步态相位要能索引帧表，等待按非负毫秒校验。工程版本、脚本游标、
// 生命周期及技能次数等约束还需经过 current-codec，恢复前再核实际脚本与素材。

/** 数组逐下标校验（含稀疏空洞——forEach 会跳过洞，坏载荷可借此漏检）。 */
function eachIndex(
  list: readonly unknown[],
  path: string,
  check: (entry: unknown, p: string) => void,
): void {
  for (let index = 0; index < list.length; index += 1) check(list[index], `${path}[${index}]`)
}

// 主壳提示从 x=120 单行绘制，只余 200px。完整字段路径留给错误日志。
export const SAVE_STRUCTURE_TOAST_TEXT = '存档损坏，无法读取'

export class CurrentSaveStructureError extends Error {
  readonly field: string
  readonly expected: string
  readonly shortMessage: string

  constructor(field: string, expected: string) {
    super(`存档 ${field} ${expected}`)
    this.name = 'CurrentSaveStructureError'
    this.field = field
    this.expected = expected
    this.shortMessage = SAVE_STRUCTURE_TOAST_TEXT
  }
}

const FACINGS = new Set(['up', 'down', 'left', 'right'])
const HIDDEN_KEYS = new Set<string>(HIDDEN_STAT_KEYS)

function fail(path: string, expected: string): never {
  throw new CurrentSaveStructureError(path, expected)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function requireRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, '必须为对象')
  return value
}

function requireArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, '必须为数组')
  return value
}

function requireFiniteNumber(value: unknown, path: string): number {
  if (!isFiniteNumber(value)) fail(path, '必须为有限数')
  return value
}

function requireNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(path, '必须为非空字符串')
  return value
}

function requireString(value: unknown, path: string): void {
  if (typeof value !== 'string') fail(path, '必须为字符串')
}

function requireStringArray(value: unknown, path: string): void {
  eachIndex(requireArray(value, path), path, requireString)
}

function requireStringRecord(value: unknown, path: string): void {
  const record = requireRecord(value, path)
  for (const [key, entry] of Object.entries(record))
    requireString(entry, `${path}[${JSON.stringify(key)}]`)
}

function requireFiniteNumberRecord(value: unknown, path: string): void {
  const record = requireRecord(value, path)
  for (const [key, entry] of Object.entries(record)) {
    requireFiniteNumber(entry, `${path}[${JSON.stringify(key)}]`)
  }
}

/** 可选子树：缺席合法；存在时按 expected 形状检查。 */
function optional(value: unknown, path: string, check: (v: unknown, p: string) => void): void {
  if (value === undefined) return
  check(value, path)
}

function assertGridPos(value: unknown, path: string): void {
  const pos = requireRecord(value, path)
  requireFiniteNumber(pos.col, `${path}.col`)
  requireFiniteNumber(pos.row, `${path}.row`)
  requireFiniteNumber(pos.height, `${path}.height`)
}

function requireNonNegative(value: unknown, path: string): number {
  const number = requireFiniteNumber(value, path)
  if (number < 0) fail(path, '必须为非负有限数')
  return number
}

function requireNonNegativeInteger(value: unknown, path: string): void {
  const number = requireFiniteNumber(value, path)
  if (number < 0 || !Number.isSafeInteger(number)) fail(path, '必须为非负安全整数')
}

function assertGait(value: unknown, path: string): void {
  const gait = requireRecord(value, path)
  requireNonNegativeInteger(gait.phase, `${path}.phase`)
  if (gait.source === 'auto') requireNonEmptyString(gait.owner, `${path}.owner`)
  else optional(gait.owner, `${path}.owner`, requireNonEmptyString)
  if (
    typeof gait.source !== 'string' ||
    !['player', 'auto', 'hostile', 'script-chase', 'script'].includes(gait.source)
  )
    fail(`${path}.source`, '不是移动来源')
}

function assertMove(value: unknown, path: string): void {
  const move = requireRecord(value, path)
  requireNonEmptyString(move.owner, `${path}.owner`)
  assertGridPos(move.to, `${path}.to`)
  if (typeof move.speed !== 'string' || !['slow', 'normal', 'fast', 'run'].includes(move.speed))
    fail(`${path}.speed`, '不是移动速度')
  for (const key of ['slowRestPending', 'slowCadence'])
    if (typeof move[key] !== 'boolean') fail(`${path}.${key}`, '必须为布尔值')
}

function assertScenePose(pose: Record<string, unknown>, path: string): void {
  optional(pose.facing, `${path}.facing`, (v, at) => {
    if (typeof v !== 'string' || !FACINGS.has(v)) fail(at, '必须为四向朝向')
  })
  optional(pose.fixedFrame, `${path}.fixedFrame`, requireNonNegativeInteger)
  const motion = requireRecord(pose.motion, `${path}.motion`)
  optional(motion.explicitAnimation, `${path}.motion.explicitAnimation`, requireNonNegativeInteger)
  optional(motion.gait, `${path}.motion.gait`, assertGait)
  optional(motion.move, `${path}.motion.move`, assertMove)
}

function assertActionTrack(value: unknown, path: string): void {
  const track = requireRecord(value, path)
  const binding = requireRecord(track.binding, `${path}.binding`)
  requireNonEmptyString(binding.sprite, `${path}.binding.sprite`)
  requireNonEmptyString(binding.action, `${path}.binding.action`)
  if (typeof binding.loop !== 'boolean') fail(`${path}.binding.loop`, '必须为布尔值')
  optional(binding.startAtMs, `${path}.binding.startAtMs`, requireNonNegative)
  if (track.source !== 'automatic' && track.source !== 'script')
    fail(`${path}.source`, '不是动作来源')
  optional(track.owner, `${path}.owner`, requireNonEmptyString)
  requireNonNegativeInteger(track.stepIndex, `${path}.stepIndex`)
  requireNonNegative(track.elapsedInStepMs, `${path}.elapsedInStepMs`)
  for (const key of ['finished', 'awaited'])
    if (typeof track[key] !== 'boolean') fail(`${path}.${key}`, '必须为布尔值')
  optional(track.pendingLoopStartAtMs, `${path}.pendingLoopStartAtMs`, requireNonNegative)
}

function assertSceneAction(value: unknown, path: string): void {
  const action = requireRecord(value, path)
  requireNonEmptyString(action.entity, `${path}.entity`)
  optional(action.base, `${path}.base`, assertActionTrack)
  optional(action.override, `${path}.override`, assertActionTrack)
  optional(action.completed, `${path}.completed`, (entries, at) =>
    eachIndex(requireArray(entries, at), at, assertActionTrack),
  )
}

function assertAutomaticWait(value: unknown, path: string): void {
  const wait = requireRecord(value, path)
  if (
    typeof wait.kind !== 'string' ||
    !['command', 'chase-pacing', 'chase-terminal', 'chase-range', 'chase-hidden'].includes(
      wait.kind,
    )
  )
    fail(`${path}.kind`, '不是自动等待类型')
  const duration = requireNonNegative(wait.durationMs, `${path}.durationMs`)
  const remaining = requireNonNegative(wait.remainingMs, `${path}.remainingMs`)
  if (remaining > duration) fail(path, '剩余等待不能超过原时长')
}

function assertSceneRuntime(value: unknown, path: string): void {
  for (const [scene, raw] of Object.entries(requireRecord(value, path))) {
    const scenePath = `${path}.${scene}`
    const saved = requireRecord(raw, scenePath)
    requireNonEmptyString(scene, scenePath)
    const entities = requireRecord(saved.entities, `${scenePath}.entities`)
    for (const [id, rawPose] of Object.entries(entities)) {
      const at = `${scenePath}.entities.${id}`
      const pose = requireRecord(rawPose, at)
      requireNonEmptyString(id, at)
      assertScenePose(pose, at)
    }
    const actionsPath = `${scenePath}.actions`
    eachIndex(requireArray(saved.actions, actionsPath), actionsPath, assertSceneAction)
    const automatic = requireRecord(saved.automatic, `${scenePath}.automatic`)
    for (const [id, rawEntry] of Object.entries(automatic)) {
      const at = `${scenePath}.automatic.${id}`
      const entry = requireRecord(rawEntry, at)
      requireNonEmptyString(id, at)
      // current-codec 将游标逐字段与已核验的世界脚本快照比对。
      requireRecord(entry.cursor, `${at}.cursor`)
      optional(entry.wait, `${at}.wait`, assertAutomaticWait)
    }
    assertAutomaticChaseClaims(saved.chaseClaims, `${scenePath}.chaseClaims`)
  }
}

function assertCarriedStatuses(value: unknown, path: string): void {
  const list = requireArray(value, path)
  eachIndex(list, path, (entry, p) => {
    const status = requireRecord(entry, p)
    if (!isCarryableStatusId(status.status)) fail(`${p}.status`, '必须是可携带状态枚举')
    requireFiniteNumber(status.turns, `${p}.turns`)
  })
}

function assertActivePoisons(value: unknown, path: string): void {
  const list = requireArray(value, path)
  eachIndex(list, path, (entry, p) => {
    const poison = requireRecord(entry, p)
    requireFiniteNumber(poison.poisonId, `${p}.poisonId`)
    requireFiniteNumber(poison.tickIndex, `${p}.tickIndex`)
  })
}

function assertHiddenExp(value: unknown, path: string): void {
  const record = requireRecord(value, path)
  for (const [key, entry] of Object.entries(record)) {
    if (!HIDDEN_KEYS.has(key)) fail(`${path}[${JSON.stringify(key)}]`, '不是合法的隐藏成长属性键')
    const pool = requireRecord(entry, `${path}[${JSON.stringify(key)}]`)
    requireFiniteNumber(pool.exp, `${path}[${JSON.stringify(key)}].exp`)
    requireFiniteNumber(pool.level, `${path}[${JSON.stringify(key)}].level`)
  }
}

function assertAppearance(value: unknown, path: string): void {
  const appearance = requireRecord(value, path)
  // 缺席表示沿用角色定义。只有 audio.currentMusic 允许用 null 表示静音。
  for (const key of ['spriteId', 'portrait', 'battleSprite'])
    optional(appearance[key], `${path}.${key}`, requireString)
}

function assertCharacterInstance(value: unknown, path: string): void {
  const instance = requireRecord(value, path)
  requireNonEmptyString(instance.id, `${path}.id`)
  requireNonEmptyString(instance.template, `${path}.template`)
  for (const field of [
    'level',
    'exp',
    'hp',
    'maxHP',
    'mp',
    'maxMP',
    'attack',
    'defense',
    'magicAttack',
    'speed',
    'luck',
  ] as const)
    requireFiniteNumber(instance[field], `${path}.${field}`)
  requireStringRecord(instance.equipment, `${path}.equipment`)
  requireStringArray(instance.tags, `${path}.tags`)
  optional(instance.hiddenExp, `${path}.hiddenExp`, assertHiddenExp)
  optional(instance.poisons, `${path}.poisons`, assertActivePoisons)
  optional(instance.extraStatuses, `${path}.extraStatuses`, assertCarriedStatuses)
  optional(instance.extraPoisonRes, `${path}.extraPoisonRes`, requireFiniteNumber)
  optional(instance.appearance, `${path}.appearance`, assertAppearance)
}

function assertInstanceList(value: unknown, path: string): void {
  const list = requireArray(value, path)
  eachIndex(list, path, assertCharacterInstance)
}

function assertInventory(value: unknown, path: string): void {
  const list = requireArray(value, path)
  eachIndex(list, path, (entry, p) => {
    const slot = requireRecord(entry, p)
    requireNonEmptyString(slot.itemId, `${p}.itemId`)
    requireFiniteNumber(slot.count, `${p}.count`)
  })
}

function assertLearnedSkills(value: unknown, path: string): void {
  const record = requireRecord(value, path)
  for (const [key, entry] of Object.entries(record))
    requireStringArray(entry, `${path}[${JSON.stringify(key)}]`)
}

function assertSkillUseCounts(value: unknown, path: string): void {
  const record = requireRecord(value, path)
  for (const [key, entry] of Object.entries(record))
    requireFiniteNumberRecord(entry, `${path}[${JSON.stringify(key)}]`)
}

function assertAudio(value: unknown, path: string): void {
  const audio = requireRecord(value, path)
  optional(audio.currentMusic, `${path}.currentMusic`, (v, p) => {
    // 缺字段 = 尚未建立音乐状态；null = 显式静音；字符串 = AssetId。
    if (v !== null && typeof v !== 'string') fail(p, '必须为字符串或 null（显式静音）')
  })
}

function assertHostileAwareness(value: unknown, path: string): void {
  const awareness = requireRecord(value, path)
  if (awareness.rangeMultiplier !== 0 && awareness.rangeMultiplier !== 3)
    fail(`${path}.rangeMultiplier`, '必须为 0 或 3')
  requireFiniteNumber(awareness.remainingMs, `${path}.remainingMs`)
}

function assertWorld(value: unknown, path: string): void {
  const world = requireRecord(value, path)
  assertInstanceList(world.party, `${path}.party`)
  optional(world.reserve, `${path}.reserve`, assertInstanceList)
  requireFiniteNumber(world.money, `${path}.money`)
  assertLearnedSkills(world.learnedSkills, `${path}.learnedSkills`)
  optional(world.skillUseCounts, `${path}.skillUseCounts`, assertSkillUseCounts)
  assertInventory(world.inventory, `${path}.inventory`)
  optional(world.ambience, `${path}.ambience`, requireString)
  optional(world.collectValue, `${path}.collectValue`, requireFiniteNumber)
  optional(world.resources, `${path}.resources`, requireFiniteNumberRecord)
  optional(world.audio, `${path}.audio`, assertAudio)
  optional(world.hostileAwareness, `${path}.hostileAwareness`, assertHostileAwareness)
  // 深层语义由 current-codec 既有 guard/normalizer 校验；这里只验外层形状。
  optional(world.script, `${path}.script`, requireRecord)
  optional(world.entityLifecycles, `${path}.entityLifecycles`, requireRecord)
}

function assertFormation(value: unknown, path: string, leader: unknown, size: number): void {
  const formation = requireRecord(value, path)
  const trail = requireArray(formation.trail, `${path}.trail`)
  const frozen = requireArray(formation.frozen, `${path}.frozen`)
  if (size < 2 || !trail.length || trail.length > 6 || frozen.length > size)
    fail(path, '队伍与足迹长度不符')
  const validDir = (dir: unknown, p: string) => {
    if (typeof dir !== 'string' || !FACINGS.has(dir)) fail(p, '无效的队伍朝向')
  }
  eachIndex(trail, `${path}.trail`, (sample, p) => {
    const step = requireRecord(sample, p)
    validDir(step.dir, `${p}.dir`)
    if (step.formationSeed !== undefined && step.formationSeed !== true) fail(p, '无效的队形起点')
    assertGridPos(step.pos, `${p}.pos`)
  })
  const head = requireRecord(requireRecord(trail[0], path).pos, path)
  const pos = requireRecord(leader, '载荷.position.pos')
  if (['col', 'row', 'height'].some((k) => head[k] !== pos[k])) fail(path, '足迹不在队长当前格')
  eachIndex(frozen, `${path}.frozen`, (offset, p) => {
    if (offset === null) return
    const f = requireRecord(offset, p)
    validDir(f.dir, `${p}.dir`)
    requireFiniteNumber(f.dcol, `${p}.dcol`)
    requireFiniteNumber(f.drow, `${p}.drow`)
  })
}

function assertPosition(value: unknown, path: string): void {
  const position = requireRecord(value, path)
  requireNonEmptyString(position.sceneId, `${path}.sceneId`)
  assertGridPos(position.pos, `${path}.pos`)
  if (typeof position.facing !== 'string' || !FACINGS.has(position.facing))
    fail(`${path}.facing`, '必须为 up/down/left/right 四方向枚举')
}

function assertAutomaticChaseClaims(value: unknown, path: string): void {
  const claims = requireArray(value, path)
  const targets = new Set<string>()
  eachIndex(claims, path, (entry, p) => {
    const claim = requireRecord(entry, p)
    for (const key of Object.keys(claim))
      if (key !== 'owner' && key !== 'target' && key !== 'behavior')
        fail(`${p}.${key}`, '不是追逐认领字段')
    requireNonEmptyString(claim.behavior, `${p}.behavior`)
    for (const key of ['owner', 'target']) {
      const address = requireRecord(claim[key], `${p}.${key}`)
      for (const field of Object.keys(address))
        if (field !== 'scene' && field !== 'entity')
          fail(`${p}.${key}.${field}`, '不是实体地址字段')
      requireNonEmptyString(address.scene, `${p}.${key}.scene`)
      requireNonEmptyString(address.entity, `${p}.${key}.entity`)
    }
    const target = requireRecord(claim.target, `${p}.target`)
    const id = JSON.stringify([target.scene, target.entity])
    if (targets.has(id)) fail(`${p}.target`, '追逐目标不得重复')
    targets.add(id)
  })
}

export function assertCurrentSaveStructure(value: unknown): asserts value is CurrentSavePayload {
  const payload = requireRecord(value, '载荷')
  if (payload.version !== SAVE_VERSION) fail('载荷.version', `必须为 ${SAVE_VERSION}`)
  requireNonEmptyString(payload.projectId, '载荷.projectId')
  if (typeof payload.contentVersion !== 'number')
    fail('载荷.contentVersion', '必须为数字（等值校验由 preflight 负责）')
  assertWorld(payload.world, '载荷.world')
  assertPosition(payload.position, '载荷.position')
  if (payload.formation !== undefined) {
    const party = requireArray(requireRecord(payload.world, '载荷.world').party, '载荷.world.party')
    assertFormation(
      payload.formation,
      '载荷.formation',
      requireRecord(payload.position, '载荷.position').pos,
      party.length,
    )
  }
  assertSceneRuntime(payload.sceneRuntime, '载荷.sceneRuntime')
}
