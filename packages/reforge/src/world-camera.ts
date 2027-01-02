import {
  type GridPos,
  gridToPixel,
  type ProjectMap,
  pixelDeltaToGridDelta,
} from '@type-pal/content'
import { FRAME_MS_EXPLORE } from '@type-pal/shared'
import type { SceneViewBounds } from './active-scene.js'
import { asyncIntentAbortError } from './async-intent.js'
import { scriptWorkWait } from './script-work-queue.js'

interface Pan {
  fromX: number
  fromY: number
  dx: number
  dy: number
  steps: number
  done: number
  elapsedMs: number
  onStep?: () => void
  resolve(): void
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
const VIEW_W = 320
const VIEW_H = 200
const PARTY_OX = 160
const PARTY_OY = 112

/** Test a proposed formation offset before snapping it to a collision cell.
 * An axis shorter than a viewport has no scrolling margin. Use the
 * full map, independent of room cropping and scripted camera displacement.
 * Terrain and occupancy are still checked on both axes by the caller.
 */
export function inFormationRange(pos: GridPos, map: Pick<ProjectMap, 'width' | 'height'>): boolean {
  const { x, y } = gridToPixel(pos)
  return (map.width * 32 < VIEW_W || x >= PARTY_OX) && (map.height * 16 < VIEW_H || y >= PARTY_OY)
}

/**
 * Only the party's draw positions travel with a carrying pan. Keep the
 * trigger, pursuit and formation coordinates untouched until the landing.
 * The final offset survives the hold after the last frame and bends add up.
 */
export class PartyPan {
  private x = 0
  private y = 0

  get active(): boolean {
    return this.x !== 0 || this.y !== 0
  }

  step(dx: number, dy: number): void {
    this.x += dx
    this.y += dy
  }

  project(pos: GridPos): GridPos {
    if (!this.active) return pos
    const { dcol, drow } = pixelDeltaToGridDelta(this.x, this.y)
    return { col: pos.col + dcol, row: pos.row + drow, height: pos.height }
  }

  reset(): void {
    this.x = this.y = 0
  }
}

/** Owns camera motion only. Read live player/bounds at each update, never capture a scene. */
export class WorldCamera {
  readonly partyPan = new PartyPan()
  readonly position = { x: 0, y: 0 }
  private readonly displacement = { x: 0, y: 0 }
  private panFx: Pan | null = null

  constructor(
    private readonly playerPosition: () => GridPos,
    private readonly sceneBounds: () => SceneViewBounds,
  ) {}

  get offset(): Readonly<{ x: number; y: number }> {
    return this.displacement
  }

  get center(): { x: number; y: number } {
    return { x: this.position.x + VIEW_W / 2, y: this.position.y + VIEW_H / 2 }
  }

  update(): void {
    const pp = gridToPixel(this.playerPosition())
    const bounds = this.sceneBounds()
    this.position.x = clamp(
      pp.x - PARTY_OX + this.displacement.x,
      bounds.minX,
      Math.max(bounds.minX, bounds.maxX - VIEW_W),
    )
    this.position.y = clamp(
      pp.y - PARTY_OY + this.displacement.y,
      bounds.minY,
      Math.max(bounds.minY, bounds.maxY - VIEW_H),
    )
  }

  pan(
    dx: number,
    dy: number,
    frames: number,
    signal: AbortSignal,
    startImmediately?: true,
    onStep?: () => void,
  ): Promise<void> {
    return scriptWorkWait<void>(signal, (resolve, reject) => {
      if (signal.aborted) throw asyncIntentAbortError('相机移动所属 runner 已取消')
      let settled = false
      const entry: Pan = {
        fromX: this.displacement.x,
        fromY: this.displacement.y,
        dx,
        dy,
        steps: frames,
        done: 0,
        elapsedMs: 0,
        ...(onStep && { onStep }),
        resolve: (): void => {
          if (settled) return
          settled = true
          signal.removeEventListener('abort', abort)
          if (this.panFx === entry) this.panFx = null
          resolve()
        },
      }
      const abort = (): void => {
        if (settled) return
        settled = true
        if (this.panFx === entry) this.panFx = null
        signal.removeEventListener('abort', abort)
        reject(asyncIntentAbortError('相机移动所属 runner 已取消'))
      }
      this.panFx?.resolve()
      this.panFx = entry
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) abort()
      else if (startImmediately) this.advance(0)
    })
  }

  snap(to?: GridPos): void {
    this.partyPan.reset()
    if (to) {
      const tp = gridToPixel(to),
        pp = gridToPixel(this.playerPosition())
      this.displacement.x = tp.x - pp.x
      this.displacement.y = tp.y - pp.y
    } else {
      this.displacement.x = 0
      this.displacement.y = 0
    }
    this.update()
  }

  advance(dt: number): void {
    if (!this.panFx) return
    const fx = this.panFx
    // A same-frame start already applied its first step. Pace the remaining steps on the exploration clock.
    if (fx.done > 0) {
      fx.elapsedMs += dt
      if (fx.elapsedMs < FRAME_MS_EXPLORE) return
      // Keep the partial interval without jumping over any displacement steps after a stall.
      fx.elapsedMs %= FRAME_MS_EXPLORE
    }
    fx.done = Math.min(fx.steps, fx.done + 1)
    this.displacement.x = fx.fromX + fx.dx * fx.done
    this.displacement.y = fx.fromY + fx.dy * fx.done
    this.update()
    fx.onStep?.()
    if (fx.done >= fx.steps) {
      this.panFx = null
      fx.resolve()
    }
  }

  /** Settlement and offset reset only; the host retains the original next-update timing. */
  reset(): void {
    this.partyPan.reset()
    this.panFx?.resolve()
    this.panFx = null
    this.displacement.x = 0
    this.displacement.y = 0
  }
}
