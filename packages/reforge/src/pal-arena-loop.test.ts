import { type AuthorCondition, gridToPixel } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import oracle from './__tests__/pal-arena-samples.json' with { type: 'json' }
import { digest, hostOptions, worldFixture } from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { sha256Bytes } from './hash.js'
import { palScene } from './pal-scene-fixture.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

const scene = palScene('s032')
const hash = (value: unknown) => sha256Bytes(new TextEncoder().encode(JSON.stringify(value)))

function actor(id: string) {
  const position = expectDefined(scene.entities.find((entity) => entity.id === id)).pos
  return { frame: 0, ...gridToPixel(position) }
}

// 每个概率只对应一个原盘地址。这里只标注抽样位置，正反分支由生产条件求值器选择。
function sourceIp(condition: AuthorCondition): number {
  const gate = condition.kind === 'not' ? condition.cond : condition
  if (gate.kind !== 'chance') throw new Error('arena draw outside a chance gate')
  switch (gate.percent) {
    case 69:
      return 8149
    case 49:
      return 8162
    case 39:
      return 8163
    default:
      throw new Error(`unexpected arena probability ${gate.percent}`)
  }
}

function sampleStream(entry: (typeof oracle.cases)[number]) {
  let seed = entry.seed
  return (index: number) => {
    if (entry.values.length) return expectDefined(entry.values[index % entry.values.length])
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 2 ** 32
  }
}

interface Sample {
  at: number
  owner: ReturnType<typeof actor>
  opponent: ReturnType<typeof actor>
  sounds: number[]
}

// 三次交手的分支由固定边界值触发。只看对手帧号、归位和音效，不剪接指令来模拟收招。
function checkExchanges(samples: Sample[]) {
  const exchanges = [
    { start: 300, end: 1100, frames: [0, 2, 1], sounds: [17, 15] },
    { start: 3000, end: 3700, frames: [1, 0, 1], sounds: [17] },
    { start: 5600, end: 6400, frames: [1, 3, 0], sounds: [7, 91] },
  ]
  for (const turn of exchanges) {
    const segment = samples.filter((s) => s.at >= turn.start && s.at <= turn.end)
    const frames = segment.map((s) => s.opponent.frame)
    expect(frames.filter((frame, i) => frame !== frames[i - 1])).toEqual(turn.frames)
    expect(segment.flatMap((s) => s.sounds)).toEqual(turn.sounds)
    expect(segment.at(-1)?.opponent).toMatchObject({ x: 1120, y: 704 })
  }
}

function arenaClock(entry: (typeof oracle.cases)[number]) {
  const owner = actor('e547')
  const opponent = actor('e549')
  function entity(target: { scene: string; entity: string }) {
    if (target.scene !== scene.id) throw new Error('arena target left the scene')
    if (target.entity === 'e547') return owner
    if (target.entity === 'e549') return opponent
    throw new Error(`unexpected arena entity ${target.entity}`)
  }
  let time = 0
  const sounds: number[] = []
  const samples: Sample[] = []
  const controller = new AbortController()
  const step = oracle.source.worldTickMs
  expect(step).toBe(100)
  const advance = (ms: number) => {
    expect(ms % step).toBe(0)
    for (let left = ms; left > 0; left -= step) {
      samples.push({
        at: time,
        owner: { ...owner },
        opponent: { ...opponent },
        sounds: sounds.splice(0),
      })
      time += step
      if (time === entry.milliseconds) {
        controller.abort()
        break
      }
    }
  }
  return { entity, sounds, samples, now: () => time, advance, controller, step }
}

async function observeArena(entry: (typeof oracle.cases)[number]) {
  const { entity, sounds, samples, now, advance, controller, step } = arenaClock(entry)
  const next = sampleStream(entry)
  const draws: { at: number; ip: number; value: number }[] = []
  function random(): number {
    const ip = sourceIp(expectDefined(conditions.mock.lastCall?.[0]))
    const value = next(draws.length)
    draws.push({ at: now(), ip, value })
    return value
  }
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    worldFixture(),
    digest,
    hostOptions(scene, {
      currentSceneId: () => scene.id,
      gameplayNow: now,
      random,
      wait: async (ms) => advance(ms),
      waitWorldTick: async () => advance(step),
      executeEffect(command) {
        switch (command.kind) {
          case 'wait':
            return advance(command.ms)
          case 'setEntityFacing':
            if (command.target === 'self') throw new Error('missing actor address')
            entity(command.target)
            expect(command.facing).toBe('down')
            return
          case 'setEntityFrame':
            if (command.target === 'self') throw new Error('missing actor address')
            entity(command.target).frame = command.frame
            return
          case 'nudgeEntity': {
            const actor = entity(command.target)
            actor.x += command.dx
            actor.y += command.dy
            return
          }
          case 'playSound':
            expect(command.asset).toMatch(/^sound\.pal\.\d{3}$/)
            sounds.push(Number(command.asset.split('.').at(-1)))
            return
          default:
            throw new Error(`unexpected arena effect ${command.kind}`)
        }
      },
    }),
  )
  const conditions = vi.spyOn(runtime.host, 'evalCondition')
  try {
    await expect(
      runtime.runEntityBehavior(scene, 'e547', 'auto', { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' })
  } finally {
    conditions.mockRestore()
  }
  return { time: now(), samples, draws }
}

test.each(oracle.cases)('擂台双方的 600 拍位置、姿势、音效与抽样次序 $name', async (entry) => {
  const { time, samples, draws } = await observeArena(entry)
  expect(time).toBe(60000)
  expect(samples).toHaveLength(entry.sampleCount)
  expect(draws).toHaveLength(entry.drawCount)
  expect(samples.slice(0, 5)).toEqual(entry.firstFrames)
  expect(samples.at(-1)).toEqual(entry.final)
  if (entry.name === 'rate-boundaries') checkExchanges(samples)
  expect(await hash(samples)).toBe(entry.sampleHash)
  expect(await hash(draws)).toBe(entry.drawHash)
  expect(
    samples.every(({ owner }) => Math.abs(owner.x - 1088) <= 2 && Math.abs(owner.y - 688) <= 1),
  ).toBe(true)
  expect(
    samples.every(
      ({ opponent }) => Math.abs(opponent.x - 1120) <= 12 && Math.abs(opponent.y - 704) <= 8,
    ),
  ).toBe(true)
})
