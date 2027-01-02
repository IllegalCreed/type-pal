import { checkActorConditionCommandShape } from './actor-condition.js'
import { assertObject, validateOptionalAssetId } from './content-validation-fields.js'
import { checkDialogueRow } from './dialogue-row.js'
import { checkPlayAction } from './entity-action-validation.js'
import type { Command } from './script.js'
import { checkFacing } from './script-validation-shapes.js'

type Fields = Record<string, unknown>

function isFieldRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function requireAsset(asset: unknown, path: string): void {
  if (typeof asset !== 'string' || !asset) throw new Error(`${path}: 期望非空 AssetId`)
}

export function checkPartySettlement(value: unknown, path: string): void {
  if (value !== undefined && value !== true) throw new Error(`${path}.settleParty: 期望 true`)
}

export function checkCameraPanStart(
  value: { startImmediately?: unknown; carryParty?: unknown; frames?: unknown },
  path: string,
): void {
  if (value.carryParty !== undefined && value.carryParty !== true)
    throw new Error(`${path}.carryParty: 期望 true`)
  if (value.startImmediately !== undefined && value.startImmediately !== true)
    throw new Error(`${path}.startImmediately: 期望 true`)
  if (!value.carryParty && !value.startImmediately) return
  if (typeof value.frames !== 'number' || !Number.isSafeInteger(value.frames) || value.frames < 1)
    throw new Error(`${path}.frames: ${value.carryParty ? '携带队伍' : '同帧起步'}至少需要一步`)
}

function checkFadeColor(color: unknown, path: string): void {
  if (color === undefined || color === 'black' || color === 'red') return
  if (
    Array.isArray(color) &&
    color.length === 3 &&
    Array.from(color).every(
      (channel: unknown) =>
        typeof channel === 'number' && Number.isInteger(channel) && channel >= 0 && channel <= 255,
    )
  )
    return
  throw new Error(`${path}: 期望 black|red|三个 0–255 的 RGB 整数`)
}

function checkRow(row: unknown, path: string): void {
  if (typeof row !== 'object' || !row) throw new Error(`${path}: 缺 text`)
  if ('reward' in row) {
    checkDialogueRow(row, path)
    return
  }
  if (!('text' in row) || typeof row.text !== 'string') throw new Error(`${path}: 缺 text`)
  if ('speed' in row && row.speed !== undefined && !nonNegative(row.speed))
    throw new Error(`${path}.speed: 期望非负有限数`)
}

function checkDialogue(command: Fields, path: string): void {
  if (command.line !== undefined)
    throw new Error(`${path}: dialog.line 已退役，请在加载边界升级为 cue.rows`)
  const cue = command.cue
  if (!isFieldRecord(cue) || !Array.isArray(cue.rows) || !cue.rows.length)
    throw new Error(`${path}: dialog 缺非空 cue.rows`)
  cue.rows.forEach((row: unknown, i) => {
    checkRow(row, `${path}.cue.rows[${i}]`)
  })
  if (cue.autoAdvance !== undefined && !nonNegative(cue.autoAdvance))
    throw new Error(`${path}.cue.autoAdvance: 期望非负有限数`)
  if (cue.portrait === undefined) return
  const portrait = assertObject(cue.portrait, `${path}.cue.portrait`)
  if ('icon' in portrait)
    throw new Error(`${path}.cue.portrait.icon: 旧数字字段已退役，请升级为 asset`)
  requireAsset(portrait.asset, `${path}.cue.portrait.asset`)
  if (portrait.side !== 'left' && portrait.side !== 'right')
    throw new Error(`${path}.cue.portrait.side: 期望 left/right`)
}

// 投影只读取定位所需的轴与过渡字段。作者文件另有精确的字段清单。
function checkPosition(value: unknown, path: string): void {
  if (!isFieldRecord(value)) throw new Error(`${path}: 期望 GridPos`)
  for (const axis of ['col', 'row', 'height'])
    if (!Number.isFinite(value[axis])) throw new Error(`${path}.${axis}: 期望有限数`)
}

function checkTransition(value: unknown, path: string): void {
  const transition = assertObject(value, path)
  if (transition.kind === 'modern') {
    if (transition.outMs !== 260 || transition.inMs !== 260 || transition.color !== 'black')
      throw new Error(`${path}: modern 必须是 260/260 black`)
  } else if (transition.kind === 'source') {
    if (
      !nonNegative(transition.outMs) ||
      !nonNegative(transition.inMs) ||
      transition.color !== 'black' ||
      typeof transition.evidenceId !== 'string' ||
      !transition.evidenceId
    )
      throw new Error(`${path}: source 需要合法时序和 evidenceId`)
  } else throw new Error(`${path}.kind: 未知过渡类型`)
}

export function checkProjectedSceneTarget(command: Fields, path: string): void {
  const { scene, entryId, pos, facing, transition } = command
  if (typeof scene !== 'string' || !scene) throw new Error(`${path}.scene: 期望非空场景 id`)
  if (entryId !== undefined && (typeof entryId !== 'string' || !entryId))
    throw new Error(`${path}.entryId: 期望非空命名落点 id`)
  if (entryId !== undefined && pos !== undefined)
    throw new Error(`${path}: entryId 与 pos 不能同时存在`)
  if (pos !== undefined && pos !== 'current') checkPosition(pos, `${path}.pos`)
  if (facing !== undefined) checkFacing(facing, `${path}.facing`)
  if (transition !== undefined) checkTransition(transition, `${path}.transition`)
}

function checkFrameAnimation(command: Fields, path: string): void {
  requireAsset(command.asset, `${path}.asset`)
  const { startFrame, endFrame, frameRate, holdLastFrame, initialFadeInMs } = command
  for (const field of ['startFrame', 'endFrame']) {
    const frame = command[field]
    if (frame !== undefined && (!nonNegative(frame) || !Number.isInteger(frame)))
      throw new Error(`${path}.${field}: 期望非负整数`)
  }
  if (typeof startFrame === 'number' && typeof endFrame === 'number' && startFrame > endFrame)
    throw new Error(`${path}: startFrame 不能大于 endFrame`)
  if (frameRate !== undefined && (!nonNegative(frameRate) || frameRate === 0))
    throw new Error(`${path}.frameRate: 期望正有限数`)
  if (holdLastFrame !== undefined && typeof holdLastFrame !== 'boolean')
    throw new Error(`${path}.holdLastFrame: 期望 boolean`)
  if (initialFadeInMs !== undefined && !nonNegative(initialFadeInMs))
    throw new Error(`${path}.initialFadeInMs: 期望非负有限数`)
}

function checkFollowers(sprites: unknown, path: string): void {
  if (!Array.isArray(sprites)) throw new Error(`${path}: 期望 SpriteDef.id 数组`)
  if (sprites.length > 2) throw new Error(`${path}: 最多允许 2 个编外跟随者`)
  sprites.forEach((sprite: unknown, index) => {
    if (typeof sprite !== 'string' || !sprite)
      throw new Error(`${path}[${index}]: 期望非空 SpriteDef.id`)
  })
}

function checkToken(command: Fields, path: string): void {
  if (command.kind === 'holdScreen' && command.color !== 'black')
    throw new Error(`${path}.color: 只支持 black`)
  if (typeof command.token !== 'string' || !command.token)
    throw new Error(`${path}.token: 期望非空 token`)
  const { ditherMs } = command
  if (
    command.kind === 'revealScreen' &&
    ditherMs !== undefined &&
    (!nonNegative(ditherMs) || ditherMs === 0)
  )
    throw new Error(`${path}.ditherMs: 期望正数毫秒`)
}

/** 只验证投影层需要区分的字段。作者与运行态的完整指令方言各有入口。 */
export function checkProjectedLeaf(
  command: Fields & { kind: Command['kind'] },
  path: string,
): void {
  switch (command.kind) {
    case 'applyActorCondition':
    case 'clearActorCondition':
      checkActorConditionCommandShape(command, path)
      return
    case 'clearDialog':
      checkPartySettlement(command.settleParty, path)
      return
    case 'cameraPan':
      checkCameraPanStart(
        {
          startImmediately: command.startImmediately,
          carryParty: command.carryParty,
          frames: command.frames,
        },
        path,
      )
      return
    case 'setAmbience':
      if (command.fadeMs !== undefined && (!nonNegative(command.fadeMs) || command.fadeMs === 0))
        throw new Error(`${path}.fadeMs: 氛围渐变需要正的有限毫秒数`)
      return
    case 'fade':
      checkFadeColor(command.color, `${path}.color`)
      return
    case 'dialog':
      checkDialogue(command, path)
      return
    case 'holdScreen':
    case 'revealScreen':
      checkToken(command, path)
      return
    case 'playSound':
      if (command.soundId !== undefined)
        throw new Error(`${path}.soundId: 旧数字音效字段已退役，请升级为 asset`)
      requireAsset(command.asset, `${path}.asset`)
      return
    case 'playMusic':
    case 'playVideo':
      requireAsset(command.asset, `${path}.asset`)
      return
    case 'playFrameAnimation':
      checkFrameAnimation(command, path)
      return
    case 'clearFrameAnimation':
    case 'stopMusic':
      if (Object.keys(command).some((key) => key !== 'kind'))
        throw new Error(`${path}: ${command.kind} 不接受参数`)
      return
    case 'playEntityAction':
      if (typeof command.entity !== 'string' || !command.entity)
        throw new Error(`${path}.entity: 期望非空 id`)
      checkPlayAction(command, path)
      return
    case 'stopEntityAction':
      if (typeof command.entity !== 'string' || !command.entity)
        throw new Error(`${path}.entity: 期望非空实体 id`)
      if (typeof command.reset !== 'boolean') throw new Error(`${path}.reset: 期望 boolean`)
      return
    case 'setActorAppearance':
      validateOptionalAssetId(command, 'portrait', path)
      if (
        command.battleSprite !== undefined &&
        (typeof command.battleSprite !== 'string' || !command.battleSprite)
      )
        throw new Error(`${path}.battleSprite: 期望非空 BattleSpriteDef.id`)
      return
    case 'setFollowers':
      checkFollowers(command.sprites, `${path}.sprites`)
      return
    case 'quitToTitle':
      if (command.videos === undefined) return
      if (!Array.isArray(command.videos)) throw new Error(`${path}.videos: 期望 AssetId 数组`)
      command.videos.forEach((video: unknown, index) => {
        requireAsset(video, `${path}.videos[${index}]`)
      })
  }
}
