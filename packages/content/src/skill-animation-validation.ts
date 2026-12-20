import {
  assertObject,
  isAllowedString,
  requireFiniteNumber,
  requireOnlyKeys,
  requireSafeInteger,
  validateOptionalAssetId,
} from './content-validation-fields.js'
import { type SkillTarget, skillAnimationFrameDurationMs } from './skill.js'

function checkFrameTiming(animation: Record<string, unknown>, ctx: string): void {
  for (const key of ['fireDelay', 'effectTimes', 'shake']) {
    const count = animation[key]
    if (count !== undefined && requireSafeInteger(count, `${ctx}.${key}`) < 0)
      throw new Error(`${ctx}.${key}: 期望非负整数`)
  }
  if (animation.speed !== undefined) {
    const speed = requireFiniteNumber(animation.speed, `${ctx}.speed`)
    // The authored speed is signed. Playback requires its converted duration to be positive.
    const durationMs = skillAnimationFrameDurationMs(speed)
    if (!Number.isFinite(durationMs) || durationMs <= 0)
      throw new Error(`${ctx}.speed: 帧时长必须为正的有限数`)
  }
}

/** 吹飞只属于玩家的全体攻击。敌方覆写和投掷共用帧规则，但没有玩家目标。 */
export function validateSkillAnimation(
  animation: Record<string, unknown>,
  ctx: string,
  playerTarget?: SkillTarget,
): void {
  requireOnlyKeys(
    animation,
    [
      'effectSprite',
      'placement',
      'xOffset',
      'yOffset',
      'layerOffset',
      'speed',
      'fireDelay',
      'effectTimes',
      'shake',
      'preShake',
      ...(playerTarget === 'allEnemies' ? ['blow'] : []),
      'wave',
      'sound',
      'keepEffect',
    ],
    ctx,
  )
  if (
    typeof animation.effectSprite !== 'number' ||
    !Number.isInteger(animation.effectSprite) ||
    animation.effectSprite < 0
  )
    throw new Error(`${ctx}.effectSprite: 期望非负整数`)
  if (
    animation.placement !== undefined &&
    !isAllowedString(animation.placement, ['normal', 'attackAll', 'attackWhole', 'attackField'])
  )
    throw new Error(`${ctx}.placement: 非法落点模式`)
  for (const key of ['xOffset', 'yOffset', 'layerOffset', 'wave'])
    if (animation[key] !== undefined) requireFiniteNumber(animation[key], `${ctx}.${key}`)
  checkFrameTiming(animation, ctx)
  if (animation.keepEffect !== undefined && typeof animation.keepEffect !== 'boolean')
    throw new Error(`${ctx}.keepEffect: 期望 boolean`)
  if (animation.blow !== undefined) {
    const blow = requireSafeInteger(animation.blow, `${ctx}.blow`)
    if (blow < -32768 || blow > 32767) throw new Error(`${ctx}.blow: 期望有符号 16 位整数`)
    if (animation.placement === undefined || animation.placement === 'normal')
      throw new Error(`${ctx}.blow: 需要全体攻击落点`)
  }
  if (animation.preShake !== undefined) {
    const pre = assertObject(animation.preShake, `${ctx}.preShake`)
    requireOnlyKeys(pre, ['frames', 'level'], `${ctx}.preShake`)
    requireFiniteNumber(pre.frames, `${ctx}.preShake.frames`, { positive: true, integer: true })
    requireFiniteNumber(pre.level, `${ctx}.preShake.level`, { positive: true })
  }
  validateOptionalAssetId(animation, 'sound', ctx)
}
