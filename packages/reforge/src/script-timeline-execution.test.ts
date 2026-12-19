import { expect, test } from 'vitest'
import { frameFixture } from './__tests__/runtime-frame-fixture.js'
import { compileProbeFlow, cursorProbe, scriptRunnerHost } from './__tests__/script-runner-probe.js'
import { SupersedingFadeDriver } from './fade-driver.js'
import { ScriptRunnerCore } from './script-runner-core.js'
import { ScriptWorkQueue } from './script-work-queue.js'

test.each([false, true])('schedules the same two actors and fade, abort=%s', async (cancel) => {
  const { session: frames, ports: framePorts } = frameFixture()
  const work = new ScriptWorkQueue()
  const shade = new SupersedingFadeDriver(1)
  const host = scriptRunnerHost()
  const receipt: Array<{
    at: number
    target: { scene: string; entity: string }
    dx: number
    dy: number
    opacity: number
  }> = []
  const atBeat = (at: number, opacity: number) =>
    ['first', 'second'].map((entity) => ({
      at,
      target: { scene: 's001', entity },
      dx: 6,
      dy: 3,
      opacity,
    }))
  let tail = false
  const ports = {
    ...framePorts,
    afterScriptWork: (action: () => void) => work.whenIdle(action),
    advanceFade: (now: number) => shade.advance(now),
    presentWorld: () => {},
  }
  host.gameplayNow = () => frames.now
  host.wait = (ms, signal) => frames.wait(ms, signal)
  host.execute = (leaf, _context, signal) => {
    if (leaf.kind === 'fade')
      return shade.begin(leaf.dir === 'in' ? 0 : 1, frames.now, leaf.ms ?? 0, signal)
    if (leaf.kind === 'nudgeEntity')
      receipt.push({
        at: frames.now,
        target: leaf.target,
        dx: leaf.dx,
        dy: leaf.dy,
        opacity: shade.value,
      })
    if (leaf.kind === 'clearDialog') tail = true
  }
  await frames.tick(1_000, ports)
  const abort = new AbortController()
  const execution = new ScriptRunnerCore(host, abort.signal).runFlow(
    compileProbeFlow({
      kind: 'stages',
      initial: 'scene',
      stages: [
        {
          id: 'scene',
          body: [
            {
              kind: 'sceneTimeline',
              label: 'Actor entrance',
              tracks: [
                {
                  id: 'light',
                  label: 'Light',
                  cues: [{ atMs: 0, body: [{ kind: 'fade', dir: 'in', ms: 400 }] }],
                },
                ...['first', 'second'].map((entity) => ({
                  id: entity,
                  label: entity,
                  target: { scene: 's001', entity },
                  cues: [
                    {
                      atMs: 100,
                      repeat: { count: 2, intervalMs: 100 },
                      body: [{ kind: 'nudgeEntity' as const, dx: 6, dy: 3 }],
                    },
                  ],
                })),
              ],
            },
            { kind: 'clearDialog' },
          ],
        },
      ],
    }),
    { cursorController: cursorProbe() },
  )
  const stopWork = work.begin(abort.signal)
  const observed = execution.catch((error: unknown) => error).finally(stopWork)
  try {
    await frames.tick(1_100, ports)
    expect(receipt).toEqual(atBeat(1100, 0.75))
    expect(tail).toBe(false)
    if (cancel) abort.abort()
    for (let at = 1_200; at <= 1_500; at += 100) await frames.tick(at, ports)
    if (cancel) {
      expect(await observed).toMatchObject({ name: 'AbortError' })
      expect(receipt).toHaveLength(2)
      expect(tail).toBe(false)
    } else {
      await execution
      expect(receipt).toEqual([...atBeat(1100, 0.75), ...atBeat(1200, 0.5)])
      expect(shade.value).toBe(0)
      expect(tail).toBe(true)
    }
  } finally {
    abort.abort()
    await observed
  }
})
