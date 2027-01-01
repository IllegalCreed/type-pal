import type { RuntimeScriptFlow } from '@type-pal/content'
import { expect } from 'vitest'
import { palStageBody } from '../pal-scene-fixture.js'
import { addresses, program } from './pal-auto-miao-source.js'
import { autos, boundedAutoEffects, observe } from './pal-auto-trace.js'

const directions = ['down', 'left', 'up', 'right']
const speeds = new Map([
  [16, 'normal'],
  [17, 'slow'],
  [130, 'run'],
])
const restart = new Map([
  [29228, 'default'],
  [29262, 'legacy-001'],
  [29264, 'legacy-002'],
  [29270, 'legacy-003'],
  [35633, 'legacy-001'],
])
const signed = (word: number) => (word >= 32768 ? word - 65536 : word)

// These legs continue on arrival. L29184 still holds one beat before the
// guard disappears at L29185. Preserve the old write index as well.
const throughMoves = new Set([26787, 26788, 26854, 27073, 29181, 29182, 29183])
export const miaoWrites = new Map([
  ['s175/e2899/auto/legacy-001', { previous: 8, current: 7 }],
  ['s206/e3471/auto/legacy-001', { previous: 8, current: 5 }],
])

// Addresses refer to the original 10 Hz field interpreter. This bounded
// observer measures dispatch, not the actual time needed to reach a tile.
// A step is issued one slot before its landing. Moves use the same 100 ms
// stand-in as observe(), plus the arrival hold where the caller needs one.
function sample(
  key: string,
  entry: number,
  seed: number,
  rolls?: number[],
  milliseconds = 30000,
  effectLimit = boundedAutoEffects,
) {
  const [scene, entity, , scheme] = key.split('/')
  const self = { scene, entity }
  const trace: Record<string, unknown>[] = []
  let ms = 0,
    ip = entry,
    idle = 0,
    effects = 0,
    draw = 0
  const emit = (command: object, at = ms) => {
    if (effects >= effectLimit) return
    trace.push({ at, command })
    effects++
  }
  const animate = () => emit({ kind: 'animEntity', target: self })
  if (entry === 25191) animate()
  if ([25191, 25194, 26111, 27082].includes(ip) || (scheme === 'legacy-003' && entry === 35627))
    ms = 100
  for (let guard = 0; guard < milliseconds / 20; guard++) {
    if (effects >= effectLimit || ms >= milliseconds) return { trace }
    const row = program.get(ip)
    if (!row) throw new Error(`unbound original automatic instruction ${ip}`)
    const [op, a = 0, b = 0, c = 0] = row
    if (op === undefined) throw new Error('empty automatic instruction')
    const at = ip++
    if (op === 0) return { trace, now: ms }
    if (op === 2 || op === 3) {
      const jump = !b || ++idle < b
      if (jump) ip = a
      else idle = 0
      if (!jump || op === 2) ms += 100
      continue
    }
    if (op === 6) {
      // Reforge may choose the fall-through instead of the jump as "then".
      // Match the actual predicate and invert its edge, never the odds.
      const fall = entry === 36606 || (entry === 38674 && !b)
      const chance = fall ? a - 1 : 101 - a
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      const roll = rolls ? rolls[draw++] : 1 + Math.floor(((seed >>> 0) / 2 ** 32) * 100)
      if (roll === undefined) throw new Error('short directed draw sequence')
      const result = roll <= chance
      trace.push({ at: ms, chance, result })
      if (result !== fall && b) {
        ip = b
        continue
      }
      if (result !== fall) ip = at
      ms += 100
      continue
    }
    if (op === 9) {
      ms += 100 * Math.max(1, a - idle)
      idle = 0
      continue
    }
    if (op === 1) {
      ms += 100
      continue
    }
    if (op === 15 || op === 20) {
      emit({ kind: 'setEntityFacing', target: self, facing: directions[op === 20 ? 0 : a] })
      emit({ kind: 'setEntityFrame', target: self, frame: op === 20 ? a : b })
    } else if (op === 135) animate()
    else if (op === 71)
      emit({ kind: 'playSound', asset: `sound.pal.${String(a).padStart(3, '0')}` })
    else if (op === 108 || op === 125) {
      emit({ kind: 'nudgeEntity', target: self, dx: signed(b), dy: signed(c) })
      if (op === 108) animate()
    } else if (op >= 11 && op <= 14)
      emit({ kind: 'stepEntity', target: self, dir: directions[op - 11] }, ms - 100)
    else if (op === 64)
      emit({
        kind: 'setEntityTriggerActivation',
        target: self,
        selection: { kind: 'use', value: { on: 'touch', range: b - 4 } },
      })
    else if (op === 73) {
      // L26824 is consumed by both possible conversation owners at the same
      // world beat. No second shutdown may escape through this automatic.
      if (at !== 26824)
        emit({
          kind: 'setEntityState',
          target: a === 65535 ? self : { scene, entity: `e${a - 1}` },
          state: b,
        })
      if (!b) return { trace, now: ms }
    } else if (op === 36) {
      const target = { scene, entity: `e${a - 1}` }
      const value = restart.get(b)
      if (!value) throw new Error(`unbound restart ${b}`)
      emit({
        kind: 'selectEntityBehavior',
        channel: 'auto',
        target,
        selection: { kind: 'disabled' },
      })
      emit({
        kind: 'selectEntityBehavior',
        channel: 'auto',
        target,
        selection: { kind: 'use', value },
      })
    } else if (speeds.has(op)) {
      emit({
        kind: 'moveEntity',
        speed: speeds.get(op),
        target: self,
        to: { col: a + b + c, row: b - a, height: 0 },
      })
      if (!throughMoves.has(at)) ms += 100
    } else throw new Error(`unexpected instruction ${at}`)
    ms += 100
  }
  throw new Error(`unbounded source sample at ${ip}`)
}

export const retiredSeeker = 's206/e3475/auto/legacy-001'
export async function seekRestart() {
  // Only L29228 remains reachable. L29277 restarts that same program.
  expect(autos.has(retiredSeeker)).toBe(false)
  const key = 's206/e3475/auto/default'
  const flow = autos.get(key)
  if (!flow) throw new Error(key)
  const rolls = [94, 82, 92, 92]
  const actual = await observe(flow, { seed: 1, environment: false, rolls })
  expect(actual.trace).toStrictEqual(sample(key, 29228, 1, rolls).trace)
  const partner = autos.get('s206/e3476/auto/legacy-003')
  expect(
    partner?.stages[0]?.body
      .filter((c) => c.kind === 'selectEntityBehavior')
      .map((c) => c.selection),
  ).toEqual([{ kind: 'disabled' }, { kind: 'use', value: 'default' }])
}

// Keep the original Q2 flow hash, including JSON key order. The live
// finite ascent and terminal state are checked separately from L26111.
export function q2Monkey(key: string, flow: RuntimeScriptFlow): RuntimeScriptFlow {
  if (addresses.get(key) !== 26111) return flow
  const [scene = '', entity = ''] = key.split('/')
  const target = { scene, entity }
  const stage = flow.stages[0]
  if (!stage) throw new Error(key)
  expect(stage.label).toBe('沿树道跑过，随后离开')
  expect(stage.next).toEqual({ kind: 'complete' })
  const shift = (dy: number) =>
    entity === 'e3302'
      ? { kind: 'nudgeEntity' as const, dx: -2 * dy, dy, target }
      : { dx: -2 * dy, dy, kind: 'nudgeEntity' as const, target }
  const wait = (ms: number) => ({ kind: 'wait' as const, ms })
  const repeat = (count: number, dy: number) => ({
    kind: 'repeat' as const,
    count,
    body: [shift(dy), wait(100)],
  })
  return {
    ...flow,
    stages: [
      {
        id: stage.id,
        label: '持续自动动作',
        body: [
          wait(100),
          repeat(3, 4),
          shift(4),
          wait(140),
          {
            kind: 'loop',
            mode: 'forever',
            body: [repeat(8, 8), { kind: 'setEntityState', state: 0, target }, wait(140)],
          },
        ],
      },
    ],
  }
}

export function dandanExit() {
  const target = { scene: 's175', entity: 'e2898' }
  for (const owner of ['e2897', 'e2898']) {
    const body = palStageBody('s175', owner, 'default', 'initial')
    expect(body.slice(15, 18)).toStrictEqual([
      {
        kind: 'selectEntityBehavior',
        target,
        channel: 'auto',
        selection: { kind: 'use', value: 'legacy-001' },
      },
      { kind: 'wait', ms: 600, alignWorldCadence: true },
      { kind: 'setEntityState', state: 0, target },
    ])
  }
}
// Run the same original instructions for the full ambient oracle horizon.
export function forestSoundTrace(key: string, seed: number) {
  const entry = addresses.get(key)
  if (entry !== 38674) throw new Error(`not a forest sound caller: ${key}`)
  return sample(key, entry, seed, undefined, 180000, 180).trace
}

export function miaoTrace(key: string, seed: number) {
  const entry = addresses.get(key)
  if (entry !== undefined) return sample(key, entry, seed)
}
