import type {
  AuthorCondition,
  FlowCursor,
  RuntimeCommand,
  RuntimeScriptFlow,
} from '@type-pal/content'
import {
  resolveAuthorDialogueTree,
  validateActors,
  validateAuthorSharedScripts,
} from '@type-pal/content'
import actorsJson from '../../../../projects/pal/content/actors.json' with { type: 'json' }
import sharedJson from '../../../../projects/pal/content/shared-scripts.json' with { type: 'json' }
import { isAbortError } from '../async-intent.js'
import { sha256Bytes } from '../hash.js'
import { palScenes } from '../pal-scene-fixture.js'
import {
  compileRuntimeScriptFlow,
  RuntimeSharedScriptResolver,
} from '../runtime-script-compiler.js'
import { RuntimeScriptRunner, type ScriptRuntimeHost } from '../runtime-script-runner.js'
export const actors = Object.fromEntries(
  validateActors(actorsJson).map((actor) => [actor.id, actor]),
)
export const library = resolveAuthorDialogueTree(validateAuthorSharedScripts(sharedJson), actors)
export const digest = 'f'.repeat(64)
export const shared = new RuntimeSharedScriptResolver(library, digest)
export const boundedAutoEffects = 90
export const autos = new Map<string, RuntimeScriptFlow>()
for (const scene of palScenes)
  for (const entity of scene.entities)
    for (const [behavior, definition] of Object.entries(entity.behaviors?.auto ?? {}))
      autos.set(`${scene.id}/${entity.id}/auto/${behavior}`, definition.flow)

export const hash = (value: unknown): Promise<string> =>
  sha256Bytes(new TextEncoder().encode(JSON.stringify(value)))

export function walkCommands(
  body: RuntimeCommand[],
  visit: (
    command: RuntimeCommand,
    siblings: RuntimeCommand[],
    index: number,
    path: (string | number)[],
  ) => void,
  path: (string | number)[] = [],
): void {
  for (const [index, command] of body.entries()) {
    const current = [...path, index]
    visit(command, body, index, current)
    switch (command.kind) {
      case 'branch':
        walkCommands(command.then, visit, [...current, 'then'])
        if (command.else) walkCommands(command.else, visit, [...current, 'else'])
        break
      case 'confirm':
        walkCommands(command.onYes, visit, [...current, 'onYes'])
        walkCommands(command.onNo, visit, [...current, 'onNo'])
        break
      case 'loop':
      case 'repeat':
        walkCommands(command.body, visit, [...current, 'body'])
        break
      case 'startBattle':
        if (command.onLose) walkCommands(command.onLose, visit, [...current, 'onLose'])
        if (command.onFlee) walkCommands(command.onFlee, visit, [...current, 'onFlee'])
        break
      case 'teleportOut':
        if (command.onFail) walkCommands(command.onFail, visit, [...current, 'onFail'])
        break
    }
  }
}

// This bounded host measures dispatch order. Movement consumes one 100 ms slot,
// even when the real renderer needs several ticks to reach its destination.
export async function observe(
  flow: RuntimeScriptFlow,
  options: {
    seed: number
    environment: boolean
    effects?: number
    milliseconds?: number
    rolls?: number[]
    timing?: 'interactive'
    onEnter?: true
  },
) {
  let now = 0,
    random = options.seed,
    effects = 0,
    cursor: FlowCursor | undefined,
    bounded = false
  const controller = new AbortController()
  const trace: {
    at: number
    command?: RuntimeCommand
    condition?: AuthorCondition
    chance?: number
    result?: boolean
  }[] = []
  let rollIndex = 0
  const stop = () => {
    bounded = true
    controller.abort()
  }
  const advance = (milliseconds: number) => {
    now += milliseconds
    if (now >= (options.milliseconds ?? 30000)) stop()
  }
  const evaluate = (condition: AuthorCondition): boolean => {
    if (condition.kind === 'not') return !evaluate(condition.cond)
    if (condition.kind === 'all') return condition.of.every(evaluate)
    if (condition.kind === 'any') return condition.of.some(evaluate)
    if (condition.kind === 'chance') {
      let result: boolean
      if (options.rolls) {
        const roll = options.rolls[rollIndex++]
        if (roll === undefined) throw new Error('exhausted the directed source rolls')
        result = roll <= condition.percent
      } else {
        random ^= random << 13
        random ^= random >>> 17
        random ^= random << 5
        result = ((random >>> 0) / 2 ** 32) * 100 < condition.percent
      }
      trace.push({ at: now, chance: condition.percent, result })
      return result
    }
    trace.push({ at: now, condition, result: options.environment })
    return options.environment
  }
  const host: ScriptRuntimeHost = {
    execute(command) {
      if (command.kind === 'wait') {
        advance(command.ms)
        return
      }
      trace.push({ at: now, command: structuredClone(command) })
      if (['moveEntity', 'stepEntity', 'chasePlayer'].includes(command.kind)) advance(100)
      if (++effects >= (options.effects ?? boundedAutoEffects)) stop()
    },
    evalCondition: evaluate,
    gameplayNow: () => now,
    confirm: async () => false,
    startBattle: async () => 'victory',
    teleportOut: async () => true,
    wait: async (milliseconds) => advance(milliseconds),
    waitWorldTick: async () => advance(100),
    yieldMacroTask: async () => {},
  }
  const executable = compileRuntimeScriptFlow(flow, {
    timing: options.timing ?? 'auto',
    canonicalContentDigest: digest,
    allowSceneEntry: options.onEnter === true,
  })
  for (let activation = 0; !bounded; activation++) {
    if (activation >= 2000) throw new Error('no completion or sample boundary in 2000 activations')
    try {
      await new RuntimeScriptRunner(host, controller.signal, shared).runFlow(executable, {
        ...(cursor ? { cursor } : {}),
        cursorController: {
          checkpointEnabled: options.timing !== 'interactive',
          reachSafePoint(value) {
            cursor = value
            return 'continue'
          },
        },
      })
    } catch (error) {
      if (!bounded || !isAbortError(error)) throw error
    }
    if (options.timing === 'interactive' || cursor?.kind === 'completed') break
  }
  return { trace, hash: await hash(trace), now, cursor, effects }
}
