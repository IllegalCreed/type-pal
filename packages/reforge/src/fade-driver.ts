import type { FadeColor } from '@type-pal/content'
import { scriptWorkWait } from './script-work-queue.js'

function fadeAbortError(message: string): Error {
  const error = new Error(message)
  error.name = 'AbortError'
  return error
}

/** 调用侧持有的视觉事务身份；owner 只能复位自己最后一次写入的幕布。 */
export type FadeOwner = object

/**
 * tick 驱动的淡入淡出状态机。新请求会从当前亮度连续接管；被接管/取消的旧请求以
 * AbortError 收敛，调用它的 runner 不会把未完成 fade 当作成功继续提交世界副作用。
 */
export class SupersedingFadeDriver {
  /** effect 正常完成后仍保留最后一次呈现值的 owner，直到新请求接管或显式复位。 */
  private valueOwner: FadeOwner | undefined
  private effect:
    | {
        from: number
        to: number
        start: number | undefined
        ms: number
        resolve: () => void
        reject: (error: Error) => void
        owner: FadeOwner
        signal?: AbortSignal
        abort?: () => void
      }
    | undefined

  constructor(public value = 0) {}

  begin(
    to: number,
    start: number | undefined,
    ms: number,
    signal?: AbortSignal,
    owner: FadeOwner = {},
  ): Promise<void> {
    const previous = this.effect
    const from = this.value
    let resolveNext!: () => void
    let rejectNext!: (error: Error) => void
    const nextEffect: NonNullable<typeof this.effect> = {
      from,
      to: Math.max(0, Math.min(1, to)),
      start,
      ms: Math.max(0, ms),
      resolve: () => resolveNext(),
      reject: (error) => rejectNext(error),
      owner,
      signal,
    }
    const promise = scriptWorkWait<void>(signal, (resolve, reject) => {
      resolveNext = resolve
      rejectNext = reject
    })
    this.effect = nextEffect
    this.valueOwner = owner
    if (signal) {
      const abort = (): void => {
        if (this.effect === nextEffect) this.cancel(0, fadeAbortError('fade runner aborted'))
      }
      nextEffect.abort = abort
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
    }
    this.finish(previous, fadeAbortError('fade superseded'))
    return promise
  }

  advance(now: number): number {
    const effect = this.effect
    if (!effect) return this.value
    // A reveal without a start uses the first fresh frame after scene preparation.
    effect.start ??= now
    const progress = effect.ms <= 0 ? 1 : Math.max(0, Math.min(1, (now - effect.start) / effect.ms))
    this.value = effect.from + (effect.to - effect.from) * progress
    if (progress >= 1) {
      this.effect = undefined
      this.finish(effect)
    }
    return this.value
  }

  cancel(resetValue = this.value, error = fadeAbortError('fade cancelled')): void {
    const effect = this.effect
    this.effect = undefined
    this.valueOwner = undefined
    this.value = Math.max(0, Math.min(1, resetValue))
    this.finish(effect, error)
  }

  /**
   * 失败事务可以清掉自己正在过渡或已完成的幕布。新 owner 接管之后，
   * 旧事务的延迟收尾不再影响显示。
   */
  cancelOwned(
    owner: FadeOwner,
    resetValue = this.value,
    error = fadeAbortError('fade cancelled'),
  ): boolean {
    if (!this.ownsValue(owner)) return false
    this.cancel(resetValue, error)
    return true
  }

  ownsValue(owner: FadeOwner): boolean {
    return this.valueOwner === owner
  }

  get active(): boolean {
    return this.effect !== undefined
  }

  private finish(effect: typeof this.effect, error?: Error): void {
    if (!effect) return
    if (effect.signal && effect.abort) effect.signal.removeEventListener('abort', effect.abort)
    if (error) effect.reject(error)
    else effect.resolve()
  }
}

/** Compose a scripted curtain over the current frame in both runtime and preview. */
export function drawScriptFade(
  ctx: CanvasRenderingContext2D,
  opacity: number,
  color: FadeColor,
  direction: 'in' | 'out',
): void {
  if (opacity <= 0.001) return
  const { width, height } = ctx.canvas
  if (typeof color === 'string' || opacity >= 1) {
    const channels =
      typeof color === 'string' ? (color === 'red' ? '150,12,12' : '0,0,0') : color.join(',')
    ctx.save()
    ctx.fillStyle = `rgba(${channels},${opacity.toFixed(3)})`
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
    return
  }
  // Exact RGB curtains move each channel four units per step over 64 steps.
  const revealing = direction === 'in'
  const distance = 4 * Math.floor(64 * (revealing ? 1 - opacity : opacity))
  const frame = ctx.getImageData(0, 0, width, height)
  for (const [channel, solid] of color.entries()) {
    for (let offset = channel; offset < frame.data.length; offset += 4) {
      const pixel = frame.data[offset] ?? 0
      const start = revealing ? solid : pixel
      const target = revealing ? pixel : solid
      frame.data[offset] = Math.max(start - distance, Math.min(start + distance, target))
    }
  }
  ctx.putImageData(frame, 0, 0)
}
