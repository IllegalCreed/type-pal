import { DITHER_TOTAL_STEPS, type DitherPalettePlan } from './dither-palette-transition.js'
import { scriptWorkWait } from './script-work-queue.js'

export {
  applyDitherPaletteTransition,
  buildDitherPalettePlan,
  DITHER_MAX_VISITS,
  DITHER_TOTAL_STEPS,
  type DitherPalettePlan,
  type DitherPixelGrid,
  ditherVisitsForPixel,
} from './dither-palette-transition.js'

// At a nominal 60 Hz only the longer transitions have a draw budget for
// every phase. After a stall use spare draws to catch up to the original
// clock, including the last visit before completing the script command.
// Short effects (e.g. 720 ms) still interpolate on the wall clock.
export function ditherStepForDraw(
  elapsedStep: number,
  durationMs: number,
  previous: number,
): number {
  return durationMs * 60 >= DITHER_TOTAL_STEPS * 1000
    ? Math.min(elapsedStep, previous + 1)
    : elapsedStep
}

export type DitherBackupSource = 'entry' | 'snapshot'
export type DitherOwner = object

export interface ActiveDither<T> {
  owner: DitherOwner
  backup: T
  target: T | null
  plan: DitherPalettePlan | null
  output: T | null
  prepareMs: number | null
  lastStep: number
  startedAt: number | null
  durationMs: number
  source: DitherBackupSource
  resolve: () => void
  reject: (error: Error) => void
}

function ditherAbortError(message: string): Error {
  const error = new Error(message)
  error.name = 'AbortError'
  return error
}

/**
 * 管理显式 entry source 或独立命令快照的 active Promise。T 用泛型保持本模块可在无 DOM
 * 的 Vitest 中验证；浏览器运行时实例化为 ImageData。
 */
export class DitherTransitionController<T> {
  active: ActiveDither<T> | null = null

  private begin(
    backup: T,
    durationMs: number,
    source: DitherBackupSource,
    owner: DitherOwner,
    signal?: AbortSignal,
  ): Promise<void> {
    this.cancel(ditherAbortError('dither superseded'))
    return scriptWorkWait<void>(signal, (resolve, reject) => {
      this.active = {
        owner,
        backup,
        target: null,
        plan: null,
        output: null,
        prepareMs: null,
        lastStep: -1,
        startedAt: null,
        durationMs: Math.max(0, Number.isFinite(durationMs) ? durationMs : 0),
        source,
        resolve,
        reject,
      }
    })
  }

  beginEntry(
    backup: T,
    durationMs: number,
    owner: DitherOwner = {},
    signal?: AbortSignal,
  ): Promise<void> {
    return this.begin(backup, durationMs, 'entry', owner, signal)
  }

  beginSnapshot(
    snapshot: () => T,
    durationMs: number,
    owner: DitherOwner = {},
    signal?: AbortSignal,
  ): Promise<void> {
    return this.begin(snapshot(), durationMs, 'snapshot', owner, signal)
  }

  finish(): void {
    const active = this.active
    this.active = null
    active?.resolve()
  }

  cancel(error = ditherAbortError('dither cancelled')): void {
    const active = this.active
    this.active = null
    active?.reject(error)
  }

  /** 旧事务只能取消自己仍在活动的 effect；较新的 owner 接管后这里必须保持 no-op。 */
  cancelOwned(owner: DitherOwner, error = ditherAbortError('dither cancelled')): boolean {
    if (this.active?.owner !== owner) return false
    this.cancel(error)
    return true
  }
}
