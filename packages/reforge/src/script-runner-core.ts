import type {
  AuthorCondition,
  AutoCommandFrame,
  AutoScriptContinuation,
  EntityAddress,
  FlowCursor,
  SceneReveal,
  StepExit,
  TeleportOutPresentation,
} from '@type-pal/content'
import { flowCanComplete } from '@type-pal/content'
import { FRAME_MS_EXPLORE } from '@type-pal/shared'
import type { BattleResult } from './battle/battle-result.js'
import { runSceneEntryBody } from './scene-entry-session.js'
import {
  type BaseRuntimeLeafCommand,
  type ExecutableBaseCommand,
  type ExecutableBaseScriptFlowLike,
  type ExecutableCommandLike,
  type ExecutableSharedScriptLike,
  type ExecutableStageLike,
  SCRIPT_COMPILER_VERSION,
  type ScriptRootScope,
  type ScriptTiming,
} from './script-compiler-core.js'
import {
  SCRIPT_MAX_CALL_DEPTH,
  type ScriptContinuationLocation,
  validateScriptContinuation,
} from './script-continuation.js'
import { ScriptExecutionBudget } from './script-execution-budget.js'
import {
  atScriptExecutionGate,
  type ScriptExecutionGate,
  ScriptGateStopped as ScriptStopped,
} from './script-execution-gate.js'
import { scriptWorkWait } from './script-work-queue.js'

type BattleRequest = Extract<ExecutableBaseCommand, { kind: 'startBattle' }>['request']

export type ScriptGateBoundary = { kind: 'settlement'; committed?: boolean }

type CommandSchedule = 'pollWorldPosition' | { atMs: number; partyBeat: number }

export interface ScriptRuntimeContext {
  self?: EntityAddress
  timing?: ScriptTiming
  timelineCameraStep?: true
  timelinePartyStep?: 'instant' | 'beat'
  walkStart?: 'corner' | 'regroup'
  afterRedraw?: true
  afterPartyWalk?: true
  pollWorldPosition?: true
  autoMotionCheckpoint?: AutomaticMotionCheckpoint
  autoCommandCheckpoint?: AutomaticCommandCheckpoint
}

/** A re-enterable automatic leaf may wait without making the save barrier wait for its owner. */
export interface AutomaticCommandCheckpoint {
  ready(): void
  beginMutation(): Promise<void>
}

/** Engine-only one-shot commit handshake; never an authored step or persistent function. */
export interface AutomaticMotionCheckpoint extends AutomaticCommandCheckpoint {
  readonly phase: 'continuation' | 'done' | undefined
  settle(phase: 'continuation' | 'done'): void
}

/** The inherited gate suspends auto, shared and item scripts even while the main tick runs. */
export interface ScriptRuntimeHostLike<RuntimeLeafCommand> extends ScriptExecutionGate {
  execute(
    command: RuntimeLeafCommand,
    context: Readonly<ScriptRuntimeContext>,
    signal: AbortSignal,
  ): void | Promise<void>
  evalCondition(condition: AuthorCondition, context: Readonly<ScriptRuntimeContext>): boolean
  gameplayNow?(): number
  confirm(signal: AbortSignal, reportInteraction?: () => void): Promise<boolean>
  startBattle(request: BattleRequest, signal: AbortSignal): Promise<BattleResult>
  teleportOut(signal: AbortSignal, presentation?: TeleportOutPresentation): Promise<boolean>
  revealSceneEntry?(reveal: SceneReveal, signal: AbortSignal): Promise<void>
  wait(ms: number, signal: AbortSignal): Promise<void>
  waitWorldTick(signal: AbortSignal): Promise<void>
  yieldMacroTask(signal: AbortSignal): Promise<void>
}

export type BaseScriptRuntimeHost = ScriptRuntimeHostLike<BaseRuntimeLeafCommand>

export interface SharedScriptResolverLike<RuntimeLeafCommand> {
  resolve(
    id: string,
    timing: ScriptTiming,
    signal: AbortSignal,
  ):
    | ExecutableSharedScriptLike<RuntimeLeafCommand>
    | Promise<ExecutableSharedScriptLike<RuntimeLeafCommand>>
}

export type BaseSharedScriptResolverInterface = SharedScriptResolverLike<BaseRuntimeLeafCommand>

export type SafePointDecision = 'continue' | 'stop'
export type FlowCheckpointDecision = SafePointDecision | 'wait'

export interface FlowCursorController {
  readonly checkpointEnabled?: boolean
  checkpoint?(
    cursor: FlowCursor,
    resume: AutoScriptContinuation,
    ready: boolean,
  ): FlowCheckpointDecision
  setCheckpointReady?(ready: boolean): FlowCheckpointDecision
  waitForCheckpointGate?(signal: AbortSignal): Promise<void>
  /**
   * Atomically CAS-commits the persistent cursor for the activation lease and enters the
   * save barrier. `stop` means the cursor was committed (or the lease became stale) but
   * this activation must not cross the safe-point.
   */
  reachSafePoint(cursor: FlowCursor): SafePointDecision | Promise<SafePointDecision>
}

export interface ScriptStepEventLike<RuntimeLeafCommand> {
  path: readonly (number | string)[]
  command: ExecutableCommandLike<RuntimeLeafCommand>
}

export type BaseScriptStepEvent = ScriptStepEventLike<BaseRuntimeLeafCommand>

export interface RunBaseScriptFlowOptions {
  cursor?: FlowCursor
  resume?: AutoScriptContinuation
  cursorController: FlowCursorController
  allowSceneEntry?: boolean
  runSceneEntry?: boolean
  self?: EntityAddress
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException('script aborted', 'AbortError')
}

class StepFinished {
  constructor(readonly next: StepExit) {}
}
class ScriptReturned {}
class LoopBroken {}
class LoopContinued {
  constructor(readonly loop?: string) {}
}

export class ScriptRunnerCore<RuntimeLeafCommand = BaseRuntimeLeafCommand> {
  private static readonly MAX_CALL_DEPTH = SCRIPT_MAX_CALL_DEPTH
  private callDepth = 0
  private self?: EntityAddress
  private checkpointController?: FlowCursorController
  private checkpointCursor?: FlowCursor
  private resumeFrames: AutoCommandFrame[] = []
  private readonly frames: AutoCommandFrame[] = []
  running = false
  onStep?: (event: ScriptStepEventLike<RuntimeLeafCommand>) => void
  /** Optional debugger pause at an authored command, never at an internal safe point.
   * The normal host gate and cancellation check still run after this hook settles.
   */
  beforeStep?: (event: ScriptStepEventLike<RuntimeLeafCommand>) => void | Promise<void>

  constructor(
    private readonly host: ScriptRuntimeHostLike<RuntimeLeafCommand>,
    private readonly signal: AbortSignal,
    private readonly resolver?: SharedScriptResolverLike<RuntimeLeafCommand>,
    private readonly budget = new ScriptExecutionBudget(),
  ) {}

  async runFlow(
    executable: ExecutableBaseScriptFlowLike<RuntimeLeafCommand>,
    options: RunBaseScriptFlowOptions,
  ): Promise<void> {
    if (executable.compilerVersion !== SCRIPT_COMPILER_VERSION)
      throw new Error(`ScriptRunnerCore: compilerVersion ${executable.compilerVersion} 不受支持`)
    throwIfAborted(this.signal)
    if (options.resume) {
      if (!options.cursor || !options.cursorController.checkpointEnabled)
        throw new Error('auto resume: 缺少自动flow执行游标')
      await this.validateContinuation(executable, options.cursor, options.resume, options.self)
    }
    if (options.cursor?.kind === 'completed') {
      if (!flowCanComplete(executable.flow))
        throw new Error('ScriptRunnerCore: flow 未声明 complete，不能使用 completed cursor')
      return
    }
    const previousSelf = this.self
    const previousTiming = this.runningTiming
    const previousRootScope = this.runningRootScope
    const previousDigest = this.runningDigest
    this.self = options.self === undefined ? undefined : structuredClone(options.self)
    this.runningTiming = executable.timing
    this.runningRootScope = executable.rootScope
    this.runningDigest = executable.canonicalContentDigest
    this.checkpointController = options.cursorController.checkpointEnabled
      ? options.cursorController
      : undefined
    this.resumeFrames = structuredClone(options.resume?.frames ?? [])
    this.running = true
    try {
      await this.runStages(executable, options)
    } finally {
      this.self = previousSelf
      this.runningTiming = previousTiming
      this.runningRootScope = previousRootScope
      this.runningDigest = previousDigest
      this.running = false
      this.checkpointController = undefined
      this.checkpointCursor = undefined
      this.frames.length = 0
      this.resumeFrames = []
    }
  }

  async validateContinuation(
    executable: ExecutableBaseScriptFlowLike<RuntimeLeafCommand>,
    cursor: FlowCursor,
    resume: AutoScriptContinuation,
    self?: EntityAddress,
  ): Promise<ScriptContinuationLocation<RuntimeLeafCommand>> {
    return validateScriptContinuation(executable, cursor, resume, this.resolver, this.signal, self)
  }

  private checkpoint(ready: boolean, completedBody?: AutoCommandFrame): boolean {
    if (!this.checkpointController || !this.checkpointCursor) return true
    if (this.frames.length === 0) {
      const decision = this.checkpointController.setCheckpointReady?.(ready)
      if (decision === 'stop') throw new ScriptStopped()
      return decision !== 'wait'
    }
    const decision = this.checkpointController.checkpoint?.(
      this.checkpointCursor,
      {
        digest: this.runningDigest,
        // During restore the child address stack is consumed one frame at a time. A host
        // gate may pause before the next child is entered; snapshots must keep that tail.
        frames: structuredClone([
          ...this.frames,
          ...(completedBody ? [completedBody] : []),
          ...this.resumeFrames,
        ]),
      },
      ready,
    )
    if (decision === 'stop') throw new ScriptStopped()
    return decision !== 'wait'
  }

  private async checkpointGate(): Promise<void> {
    await this.checkpointController?.waitForCheckpointGate?.(this.signal)
    throwIfAborted(this.signal)
  }

  private async beginCheckpointMutation(completedBody?: AutoCommandFrame): Promise<void> {
    // The async gate can open before this continuation runs. Acquire readiness atomically
    // against a newly requested snapshot rather than beginning an effect inside its window.
    do {
      await this.checkpointGate()
    } while (!this.checkpoint(false, completedBody))
  }

  private async consumeWork(): Promise<void> {
    if (this.budget.consume()) {
      await this.host.yieldMacroTask(this.signal)
      throwIfAborted(this.signal)
    }
  }

  private async runStages(
    executable: ExecutableBaseScriptFlowLike<RuntimeLeafCommand>,
    options: RunBaseScriptFlowOptions,
  ): Promise<void> {
    await this.consumeWork()
    const stageId =
      options.cursor?.kind === 'stage' ? options.cursor.stage : executable.flow.initial
    const stage = executable.flow.stages.find((value) => value.id === stageId)
    if (!stage) throw new Error(`ScriptRunnerCore: stage cursor 不存在 ${stageId}`)
    let next: StepExit =
      typeof stage.next === 'object'
        ? { kind: 'complete' }
        : stage.next
          ? { kind: 'stage', stage: stage.next }
          : { kind: 'stay' }
    try {
      this.checkpointCursor = { kind: 'stage', stage: stageId }
      try {
        await this.runStageBody(stage, options)
      } catch (error) {
        if (error instanceof StepFinished) next = error.next
        else if (error instanceof ScriptReturned && executable.rootScope === 'script') return
        else throw error
      }
      throwIfAborted(this.signal)
      await this.awaitGate({ kind: 'settlement', committed: true })
      const cursor: FlowCursor =
        next.kind === 'complete'
          ? { kind: 'completed' }
          : { kind: 'stage', stage: next.kind === 'stage' ? next.stage : stageId }
      if (
        cursor.kind === 'stage' &&
        !executable.flow.stages.some((value) => value.id === cursor.stage)
      )
        throw new Error(`ScriptRunnerCore: finishStep目标不存在 ${cursor.stage}`)
      await options.cursorController.reachSafePoint(cursor)
    } catch (error) {
      if (!(error instanceof ScriptStopped)) throw error
    }
  }

  private async runStageBody(
    stage: ExecutableStageLike<RuntimeLeafCommand>,
    options: RunBaseScriptFlowOptions,
  ): Promise<void> {
    const runBody = (): Promise<void> => this.runCommands(stage.body, [stage.id])
    if (!options.runSceneEntry || !stage.entry) return runBody()
    const revealSceneEntry = this.host.revealSceneEntry
    if (!options.allowSceneEntry || !revealSceneEntry)
      throw new Error('ScriptRunnerCore: scene entry 不允许或缺少 host')
    const { prepare, reveal } = stage.entry
    await this.runCommands(prepare, [stage.id, 'entry', 'prepare'])
    throwIfAborted(this.signal)
    await this.awaitGate()
    return runSceneEntryBody(
      reveal,
      this.signal,
      (visualSignal) => revealSceneEntry.call(this.host, reveal, visualSignal),
      () => {
        throwIfAborted(this.signal)
        return runBody()
      },
    )
  }

  private async runCommands(
    commands: readonly ExecutableCommandLike<RuntimeLeafCommand>[],
    path: readonly (number | string)[],
    schedule?: CommandSchedule,
  ): Promise<void> {
    if (this.frames.length >= 256) throw new Error('ScriptRunnerCore: 执行帧深度超过256')
    const frame = this.resumeFrames.shift() ?? { index: 0 }
    this.frames.push(frame)
    try {
      this.checkpoint(true)
      for (let index = frame.index; index < commands.length; index++) {
        await this.consumeWork()
        const command = commands[index]
        if (!command) throw new Error('ScriptRunnerCore: 指令不存在')
        throwIfAborted(this.signal)
        await this.checkpointGate()
        const commandPath = [...path, index]
        // Structural traversal only changes the continuation. A hidden/suspended owner may
        // still settle its step, including a conditional finish or a return through a call.
        // Actual effects and interactive requests retain the full gameplay gate.
        const metadataOnly = !['leaf', 'confirm', 'startBattle', 'teleportOut'].includes(
          command.kind,
        )
        if (this.beforeStep) {
          await this.awaitGate(metadataOnly ? { kind: 'settlement' } : undefined)
          await this.beforeStep({ path: commandPath, command })
        }
        await atScriptExecutionGate(
          this.host,
          this.signal,
          metadataOnly ? { kind: 'settlement' } : undefined,
          () => {
            this.onStep?.({ path: commandPath, command })
            return this.runCommand(
              command,
              commandPath,
              schedule,
              commands[index - 1],
              commands[index - 2],
            )
          },
          {
            ready: () => {
              this.checkpoint(true)
            },
            beginMutation: () => this.beginCheckpointMutation(),
            terminal: command.kind === 'finishStep' || command.kind === 'returnScript',
          },
        )
        throwIfAborted(this.signal)
        frame.index = index + 1
        delete frame.control
        this.checkpoint(true)
      }
    } finally {
      this.frames.pop()
    }
  }

  private leafCheckpoints(
    frame: AutoCommandFrame,
    kind: unknown,
  ): Pick<ScriptRuntimeContext, 'autoCommandCheckpoint' | 'autoMotionCheckpoint'> {
    if (!this.checkpointController) return {}
    // A callback retained by the host may outlive its frame, or the frame may
    // already be executing a later command when a motion batch commits.
    const index = frame.index
    const current = () =>
      !this.signal.aborted && this.frames.includes(frame) && frame.index === index
    const autoCommandCheckpoint: AutomaticCommandCheckpoint = {
      beginMutation: () => this.beginCheckpointMutation(),
      ready: () => {
        if (!current()) return
        try {
          this.checkpoint(true)
        } catch (error) {
          // Losing the lease must not interrupt the synchronous commit of other actors.
          if (!(error instanceof ScriptStopped)) throw error
        }
      },
    }
    // Absolute moves can restart at the live position and waits can restart
    // their duration. Relative motion must additionally checkpoint its phase.
    const relative = kind === 'stepEntity' || kind === 'chasePlayer'
    if (kind === 'moveEntity' || kind === 'wait' || relative) this.checkpoint(true)
    if (!relative) return { autoCommandCheckpoint }
    return {
      autoCommandCheckpoint,
      autoMotionCheckpoint: {
        ...autoCommandCheckpoint,
        get phase() {
          return frame.control?.kind === 'leaf' ? frame.control.phase : undefined
        },
        settle: (phase) => {
          if (!current()) return
          frame.control = { kind: 'leaf', command: kind, phase }
          autoCommandCheckpoint.ready()
        },
      },
    }
  }

  private async runCommand(
    command: ExecutableCommandLike<RuntimeLeafCommand>,
    path: readonly (number | string)[],
    schedule?: CommandSchedule,
    previous?: ExecutableCommandLike<RuntimeLeafCommand>,
    penultimate?: ExecutableCommandLike<RuntimeLeafCommand>,
  ): Promise<void> {
    const frame = this.frames.at(-1)
    if (!frame) throw new Error('ScriptRunnerCore: 缺少执行帧')
    switch (command.kind) {
      case 'leaf': {
        const leaf =
          typeof command.command === 'object' &&
          command.command !== null &&
          'kind' in command.command
            ? command.command
            : undefined
        // Only direct siblings in the foreground share presentation timing.
        const siblingKind = (node?: ExecutableCommandLike<RuntimeLeafCommand>) =>
          this.runningTiming === 'interactive' &&
          node?.kind === 'leaf' &&
          typeof node.command === 'object' &&
          node.command !== null &&
          'kind' in node.command
            ? node.command.kind
            : undefined
        const priorKind = siblingKind(previous)
        // A roster commit and a behavior selection have no display beat of their own.
        let walkStart: ScriptRuntimeContext['walkStart']
        if (leaf?.kind === 'moveParty') {
          if (priorKind === 'setParty') walkStart = 'regroup'
          else if (
            priorKind === 'moveParty' ||
            (priorKind === 'selectEntityBehavior' && siblingKind(penultimate) === 'moveParty')
          )
            walkStart = 'corner'
        }
        const redraw =
          leaf?.kind === 'wait' && (priorKind === 'clearDialog' || priorKind === 'cameraPan')
        // Group simultaneous party offsets. Only the first displacement
        // after a full exploration interval crosses a new field beat.
        let timelinePartyStep: ScriptRuntimeContext['timelinePartyStep']
        if (typeof schedule === 'object' && leaf?.kind === 'nudgeParty') {
          const beat = Math.floor(schedule.atMs / FRAME_MS_EXPLORE)
          timelinePartyStep = 'instant'
          if (beat > schedule.partyBeat && 'dx' in leaf && 'dy' in leaf && (leaf.dx || leaf.dy)) {
            timelinePartyStep = 'beat'
            schedule.partyBeat = beat
          }
        }
        const checkpoints = this.leafCheckpoints(frame, leaf?.kind)
        const before = this.host.gameplayNow?.() ?? 0
        await this.host.execute(
          command.command,
          {
            self: this.self,
            timing: this.runningTiming,
            ...(redraw ? { afterRedraw: true } : {}),
            ...(priorKind === 'moveParty' && leaf?.kind === 'selectEntityBehavior'
              ? { afterPartyWalk: true }
              : {}),
            ...(walkStart ? { walkStart } : {}),
            ...(timelinePartyStep ? { timelinePartyStep } : {}),
            ...(schedule === 'pollWorldPosition' && leaf?.kind === 'wait'
              ? { pollWorldPosition: true }
              : {}),
            ...(command.timelineCameraStep ? { timelineCameraStep: true } : {}),
            ...checkpoints,
          },
          this.signal,
        )
        const zeroWait = leaf?.kind === 'wait' && 'ms' in leaf && Number(leaf.ms) <= 0
        if (!zeroWait && (this.host.gameplayNow?.() ?? 0) > before)
          this.budget.resumedAfterProgress()
        return
      }
      case 'returnScript':
        if (this.runningRootScope !== 'script') throw new Error('returnScript outside script root')
        throw new ScriptReturned()
      case 'finishStep':
        if (this.runningRootScope !== 'flow') throw new Error('finishStep outside owner flow')
        throw new StepFinished(command.next)
      case 'breakLoop':
        if (!this.loopAncestors.length) throw new Error('breakLoop outside lexical loop')
        throw new LoopBroken()
      case 'continueLoop':
        if (
          !this.loopAncestors.length ||
          (command.loop && !this.loopAncestors.includes(command.loop))
        )
          throw new Error('continueLoop target is not a lexical ancestor')
        throw new LoopContinued(command.loop)
      case 'branch': {
        const arm =
          frame.control?.kind === 'branch'
            ? frame.control.arm
            : this.host.evalCondition(command.cond, { self: this.self, timing: this.runningTiming })
              ? 'then'
              : 'else'
        frame.control = { kind: 'branch', arm }
        await this.runCommands(command[arm], [...path, 'branch'])
        return
      }
      case 'sceneTimeline':
        await this.runSceneTimeline(command, path)
        return
      case 'loop':
      case 'repeat':
        await this.runLoopCommand(command, path)
        return
      case 'confirm': {
        let arm: 'onYes' | 'onNo'
        if (frame.control?.kind === 'confirm') arm = frame.control.arm
        else {
          let pending = false,
            active = true,
            settled = false,
            reported = false
          const answer = this.host.confirm(this.signal, () => {
            if (active && pending && !reported && !this.signal.aborted) {
              reported = true
              this.budget.resumedAfterProgress()
            }
          })
          void answer.then(
            () => {
              settled = true
            },
            () => {
              settled = true
            },
          )
          await Promise.resolve()
          pending = !settled
          try {
            arm = (await answer) ? 'onYes' : 'onNo'
          } finally {
            active = false
          }
        }
        frame.control = { kind: 'confirm', arm }
        await this.runCommands(command[arm], [...path, arm])
        return
      }
      case 'startBattle': {
        let arm: 'onLose' | 'onFlee' | 'none'
        if (frame.control?.kind === 'startBattle') arm = frame.control.arm
        else {
          const result = await this.host.startBattle(command.request, this.signal)
          arm = result === 'defeat' ? 'onLose' : result === 'playerFled' ? 'onFlee' : 'none'
        }
        frame.control = { kind: 'startBattle', arm }
        const body = arm === 'none' ? undefined : command[arm]
        if (body) await this.runCommands(body, [...path, arm])
        return
      }
      case 'teleportOut': {
        const failed =
          frame.control?.kind === 'teleportOut'
            ? frame.control.failed
            : !(await this.host.teleportOut(this.signal, command))
        frame.control = { kind: 'teleportOut', failed }
        if (failed && command.onFail) await this.runCommands(command.onFail, [...path, 'onFail'])
        return
      }
      case 'callScript':
        await this.callScript(command, path)
        return
    }
  }

  private async runSceneTimeline(
    command: Extract<ExecutableCommandLike<RuntimeLeafCommand>, { kind: 'sceneTimeline' }>,
    path: readonly (number | string)[],
  ): Promise<void> {
    const clock = this.host.gameplayNow?.bind(this.host)
    if (!clock || this.checkpointController || this.runningTiming !== 'interactive')
      throw new Error('sceneTimeline requires a foreground gameplay clock')
    const start = clock()
    const visual = new AbortController()
    // An overlapping fade belongs to this timeline but must not park its ready actor work.
    const visualSignal = AbortSignal.any([this.signal, visual.signal])
    let fade: Promise<{ ok: true } | { ok: false; error: unknown }> | undefined
    let fadeFailure: { error: unknown } | undefined
    const finishFade = async () => {
      const active = fade
      if (!active) return
      const result = await scriptWorkWait<Awaited<typeof active>>(this.signal, (resolve) => {
        void active.then(resolve)
      })
      if (!result.ok) throw result.error
      fade = undefined
    }
    const schedule = { atMs: 0, partyBeat: 0 }
    try {
      for (const cue of command.cues) {
        if (cue.atMs !== schedule.atMs) {
          await this.host.wait(Math.max(1, start + cue.atMs - clock()), this.signal)
          this.budget.resumedAfterProgress()
          schedule.atMs = cue.atMs
        }
        throwIfAborted(this.signal)
        if (fadeFailure) throw fadeFailure.error
        const cuePath = [...path, 'tracks', cue.track, 'cues', cue.cue, 'body']
        if (!cue.fade) {
          await this.runCommands(cue.body, cuePath, schedule)
          continue
        }
        const leaf = cue.body[0]
        if (!leaf || leaf.kind !== 'leaf') throw new Error('sceneTimeline has an invalid fade')
        await finishFade()
        const event = { path: [...cuePath, 0], command: leaf }
        if (this.beforeStep) {
          await this.awaitGate()
          await this.beforeStep(event)
        }
        await atScriptExecutionGate(this.host, this.signal, undefined, () => {
          this.onStep?.(event)
          fade = Promise.resolve(
            this.host.execute(
              leaf.command,
              { self: this.self, timing: this.runningTiming },
              visualSignal,
            ),
          ).then(
            () => ({ ok: true }),
            (error: unknown) => {
              fadeFailure = { error }
              return { ok: false, error }
            },
          )
        })
      }
      await finishFade()
    } finally {
      if (fade) {
        visual.abort()
        await fade
      }
    }
  }

  private loopAncestors: (string | undefined)[] = []

  private async runLoopCommand(
    command: Extract<ExecutableCommandLike<RuntimeLeafCommand>, { kind: 'loop' | 'repeat' }>,
    path: readonly (number | string)[],
  ): Promise<void> {
    const frame = this.frames.at(-1)
    if (!frame) throw new Error('ScriptRunnerCore: 缺少循环执行帧')
    if (!frame.control)
      frame.control =
        command.kind === 'repeat'
          ? { kind: 'repeat', iteration: 1 }
          : { kind: 'loop', phase: command.mode === 'while' ? 'test' : 'body' }
    const control = frame.control
    // A single wait in a proximity poll samples discrete world positions.
    // Other loops, including animation holds, keep their own timer origin.
    const pollWorldPosition =
      this.runningTiming === 'auto' &&
      command.kind === 'loop' &&
      command.mode !== 'forever' &&
      command.body.length === 1 &&
      (command.cond.kind === 'entitiesNear' ||
        (command.cond.kind === 'not' && command.cond.cond.kind === 'entitiesNear'))
    const interval = command.kind === 'repeat' ? command.intervalMs : undefined
    const gameplayNow = this.host.gameplayNow?.bind(this.host)
    if (interval !== undefined && (!gameplayNow || this.checkpointController))
      throw new Error('repeat.intervalMs requires a foreground gameplay clock')
    let start: number | undefined
    this.loopAncestors.push(command.id)
    try {
      while (true) {
        await this.consumeWork()
        if (command.kind === 'loop' && control.kind === 'loop' && control.phase === 'test') {
          if (command.mode === 'forever') throw new Error('forever loop cannot resume at test')
          const selected = await atScriptExecutionGate(
            this.host,
            this.signal,
            { kind: 'settlement' },
            () =>
              this.host.evalCondition(command.cond, {
                self: this.self,
                timing: this.runningTiming,
              }),
            {
              ready: () => {
                this.checkpoint(true)
              },
              beginMutation: () => this.beginCheckpointMutation(),
            },
          )
          if (command.mode === 'while' ? !selected : selected) return
          control.phase = 'body'
          this.checkpoint(true)
        }
        if (interval !== undefined && control.kind === 'repeat' && gameplayNow) {
          const now = gameplayNow()
          start ??= now
          if (control.iteration > 1) {
            const deadline = start + (control.iteration - 1) * interval
            // Keep the phase through small frame delays and avoid bursts of overdue iterations.
            await this.host.wait(Math.max(1, deadline - now), this.signal)
            this.budget.resumedAfterProgress()
            throwIfAborted(this.signal)
          }
        }
        try {
          await this.runCommands(
            command.body,
            [...path, 'body'],
            pollWorldPosition ? 'pollWorldPosition' : undefined,
          )
        } catch (error) {
          if (error instanceof LoopBroken) return
          if (!(error instanceof LoopContinued) || (error.loop && error.loop !== command.id))
            throw error
        }
        // A save can run while the completed body is waiting for the loop to settle.
        // Keep its end cursor so restoring settles the iteration before entering another body.
        const completedBody = { index: command.body.length }
        const completed = await atScriptExecutionGate(
          this.host,
          this.signal,
          { kind: 'settlement' },
          () => {
            if (command.kind === 'repeat' && control.kind === 'repeat') {
              if (control.iteration >= command.count) return true
              control.iteration++
            } else if (command.kind === 'loop' && control.kind === 'loop') {
              control.phase = command.mode === 'forever' ? 'body' : 'test'
            } else throw new Error('ScriptRunnerCore: 循环控制帧类型不匹配')
            return false
          },
          {
            ready: () => {
              this.checkpoint(true, completedBody)
            },
            beginMutation: () => this.beginCheckpointMutation(completedBody),
          },
        )
        if (completed) return
        this.checkpoint(true)
      }
    } finally {
      this.loopAncestors.pop()
    }
  }

  private async callScript(
    command: Extract<ExecutableCommandLike<RuntimeLeafCommand>, { kind: 'callScript' }>,
    path: readonly (number | string)[],
  ): Promise<void> {
    if (!this.resolver) throw new Error(`ScriptRunnerCore: 无 resolver，无法解析 ${command.script}`)
    if (this.callDepth >= ScriptRunnerCore.MAX_CALL_DEPTH)
      throw new Error(
        `ScriptRunnerCore: callScript 调用深度超过 ${ScriptRunnerCore.MAX_CALL_DEPTH}`,
      )
    const script = await this.resolver.resolve(command.script, this.runningTiming, this.signal)
    if (script.id !== command.script)
      throw new Error(`ScriptRunnerCore: resolver 返回错误 script id ${script.id}`)
    if (script.compilerVersion !== SCRIPT_COMPILER_VERSION)
      throw new Error(`ScriptRunnerCore: shared ${script.id} compilerVersion 不匹配`)
    if (
      script.canonicalContentDigest !== this.runningDigest ||
      script.timing !== this.runningTiming
    )
      throw new Error(`ScriptRunnerCore: shared ${script.id} executable cache 已过期`)
    const inherited = command.self ?? this.self
    if (script.self === 'none' && command.self)
      throw new Error(`ScriptRunnerCore: ${command.script} self=none，禁止显式 self`)
    if (script.self === 'required' && !inherited)
      throw new Error(`ScriptRunnerCore: ${command.script} 需要 self`)
    const previousSelf = this.self
    const previousRootScope = this.runningRootScope
    const previousLoops = this.loopAncestors
    this.runningRootScope = 'script'
    this.loopAncestors = []
    this.self =
      script.self === 'none'
        ? undefined
        : inherited === undefined
          ? undefined
          : structuredClone(inherited)
    this.callDepth++
    try {
      await this.runCommands(script.body, [...path, `call:${script.id}`])
    } catch (error) {
      if (!(error instanceof ScriptReturned)) throw error
    } finally {
      this.runningRootScope = previousRootScope
      this.loopAncestors = previousLoops
      this.callDepth--
      this.self = previousSelf
    }
  }

  private runningTiming: ScriptTiming = 'interactive'
  private runningRootScope: ScriptRootScope = 'flow'
  private runningDigest = ''

  private async awaitGate(boundary?: ScriptGateBoundary): Promise<void> {
    const decision = await this.host.gate?.(this.signal, boundary)
    throwIfAborted(this.signal)
    if (decision === 'stop') throw new ScriptStopped()
  }
}
