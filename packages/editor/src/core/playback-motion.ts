import { type Facing, type GridPos, pixelDeltaToGridDelta, type WalkSpeed } from '@type-pal/content'
import { partyWalkTick, settleWalkAnimation } from '@type-pal/reforge'

export interface EntityOverlay {
  pos?: GridPos
  facing?: Facing
  hidden?: boolean
  /** 相对站立帧的偏移，优先于行走帧。 */
  frame?: number
  /** 行走与 animEntity 共用计数，只有后者推进静态精灵的整条帧带。 */
  walkStep?: number
  anim?: number
}

export function advanceEntityStep(overlay: EntityOverlay): void {
  overlay.walkStep = (overlay.walkStep ?? overlay.anim ?? 0) + 1
  delete overlay.anim
  overlay.frame = undefined
}

export interface PreviewLeader {
  pos: GridPos
  facing: Facing
  gesture: number | null
  spriteId: string | null
  walkStep?: number
}

// 预览按速度档独立累计半格用时。正式游戏按世界节拍推进，每拍的距离随速度而变。
const STEP_MS: Record<WalkSpeed, number> = { slow: 200, normal: 130, fast: 100, run: 50 }

interface MoveJob {
  to: GridPos
  stepMs: number
  elapsed: number
  resolve: () => void
  target: { kind: 'party' } | { kind: 'entity'; id: string }
}

// 小于半步的尾差直接落到目标，避免四分之一格附近来回越过终点。
const ARRIVAL_THRESHOLD = 0.26

function stepToward(
  pos: GridPos,
  to: GridPos,
): { pos: GridPos; facing?: Facing; arrived: boolean } {
  const dcol = to.col - pos.col
  const drow = to.row - pos.row
  if (dcol === 0 && drow === 0) return { pos: { ...to }, arrived: true }
  const dpx = dcol - drow
  const dpy = dcol + drow
  const facing: Facing = dpy < 0 ? (dpx < 0 ? 'left' : 'up') : dpx < 0 ? 'down' : 'right'
  if (Math.abs(dcol) < ARRIVAL_THRESHOLD && Math.abs(drow) < ARRIVAL_THRESHOLD)
    return { pos: { ...to }, facing, arrived: true }
  const dc = Math.abs(dcol) >= ARRIVAL_THRESHOLD ? Math.sign(dcol) * 0.5 : 0
  const dr = Math.abs(drow) >= ARRIVAL_THRESHOLD ? Math.sign(drow) * 0.5 : 0
  const next = { col: pos.col + dc, row: pos.row + dr, height: pos.height }
  const arrived =
    Math.abs(to.col - next.col) < ARRIVAL_THRESHOLD &&
    Math.abs(to.row - next.row) < ARRIVAL_THRESHOLD
  return { pos: arrived ? { ...to } : next, facing, arrived }
}

export class PlaybackMotion {
  private readonly moves = new Set<MoveJob>()
  private partyStep = 0

  get active(): boolean {
    return this.moves.size > 0
  }

  get movingParty(): boolean {
    for (const move of this.moves) if (move.target.kind === 'party') return true
    return false
  }

  setPartyStep(step: number): void {
    this.partyStep = step
  }

  move(target: MoveJob['target'], to: GridPos, speed: WalkSpeed): Promise<void> {
    return new Promise((resolve) => {
      // NPC fast movement starts on the first beat and rests between half-tile steps.
      const stepMs = target.kind === 'entity' && speed === 'fast' ? 200 : STEP_MS[speed]
      this.moves.add({ target, to, stepMs, elapsed: stepMs - STEP_MS[speed], resolve })
    })
  }

  stop(): void {
    this.partyStep = 0
    for (const move of this.moves) move.resolve()
    this.moves.clear()
  }

  private advancePartyGait(player: PreviewLeader): void {
    this.partyStep = (this.partyStep + 1) % 4
    player.gesture = null
    player.walkStep = this.partyStep
  }

  nudgeParty(player: PreviewLeader, dx: number, dy: number, facing?: Facing): void {
    const d = pixelDeltaToGridDelta(dx, dy)
    player.pos = {
      col: player.pos.col + d.dcol,
      row: player.pos.row + d.drow,
      height: player.pos.height,
    }
    if (facing !== undefined && facing !== player.facing) {
      this.partyStep = settleWalkAnimation({
        walking: player.walkStep !== undefined,
        stepFrame: this.partyStep,
      }).stepFrame
      delete player.walkStep
      player.facing = facing
    }
    if (dx !== 0 || dy !== 0) this.advancePartyGait(player)
  }

  walkParty(
    player: PreviewLeader,
    to: GridPos,
    speed: WalkSpeed,
    continueWalk = false,
  ): Promise<void> {
    if (continueWalk && this.stepParty(player, to)) return Promise.resolve()
    return this.move({ kind: 'party' }, to, speed)
  }

  private stepParty(player: PreviewLeader, to: GridPos): boolean {
    // Preview speed changes the duration of a half-tile step. The
    // projected half-tile geometry is the runtime's fast stride.
    const { pos } = player
    const next = partyWalkTick(pos, to, 'fast')
    player.pos = next.pos
    if (pos.col !== to.col || pos.row !== to.row) player.facing = next.facing
    if (next.done) {
      player.gesture = null
      delete player.walkStep
    } else this.advancePartyGait(player)
    return next.done
  }

  private stepEntity(overlay: EntityOverlay, from: GridPos | undefined, to: GridPos): boolean {
    if (!from) return true
    const next = stepToward(from, to)
    overlay.pos = next.pos
    if (next.facing) overlay.facing = next.facing
    advanceEntityStep(overlay)
    return next.arrived
  }

  tick(
    elapsed: number,
    player: PreviewLeader,
    position: (id: string) => GridPos | undefined,
    overlayFor: (id: string) => EntityOverlay,
    onePartyStep = false,
  ): void {
    for (const move of this.moves) {
      const { target, to, stepMs } = move
      move.elapsed += elapsed
      while (move.elapsed >= stepMs) {
        move.elapsed -= stepMs
        const arrived =
          target.kind === 'party'
            ? this.stepParty(player, to)
            : this.stepEntity(overlayFor(target.id), position(target.id), to)
        if (arrived) {
          this.moves.delete(move)
          move.resolve()
          break
        }
        // Carry unshown strides over a late frame. Leave other actors on their own clock.
        if (onePartyStep && target.kind === 'party') break
      }
    }
  }
}
