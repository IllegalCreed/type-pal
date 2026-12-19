import { describe, expect, test } from 'vitest'
import { deferred, nextTestTask } from './__tests__/deferred.js'
import { frameFixture } from './__tests__/runtime-frame-fixture.js'
import { compileProbeFlow, cursorProbe, scriptRunnerHost } from './__tests__/script-runner-probe.js'
import { SupersedingFadeDriver } from './fade-driver.js'
import { ScriptRunnerCore } from './script-runner-core.js'
import { ScriptWorkQueue } from './script-work-queue.js'

function concurrentEntry() {
  return compileProbeFlow({
    kind: 'stages',
    initial: 'initial',
    stages: [
      {
        id: 'initial',
        entry: {
          prepare: [{ kind: 'clearDialog' }],
          reveal: { kind: 'fade', outMs: 0, inMs: 600, withBody: true },
        },
        body: [{ kind: 'setFlag', flag: 'entered', value: true }],
        next: { kind: 'complete' },
      },
    ],
  })
}

describe('scene entry execution', () => {
  test('an absent reveal port rejects before running preparation or the body', async () => {
    const host = scriptRunnerHost()
    delete host.revealSceneEntry
    const cursorController = cursorProbe()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    const flow = compileProbeFlow({
      kind: 'stages',
      initial: 'one',
      stages: [
        {
          id: 'one',
          entry: {
            prepare: [{ kind: 'setFlag', flag: 'prepared', value: true }],
            reveal: { kind: 'fade', outMs: 10, inMs: 10 },
          },
          body: [{ kind: 'setFlag', flag: 'entered', value: true }],
        },
      ],
    })

    await expect(
      runner.runFlow(flow, { cursorController, runSceneEntry: true, allowSceneEntry: true }),
    ).rejects.toThrow('ScriptRunnerCore: scene entry 不允许或缺少 host')
    expect(host.calls).toEqual([])
    expect(cursorController.cursors).toEqual([])
  })

  test('scene entry executes prepare, reveal and body exactly once when requested', async () => {
    const host = scriptRunnerHost()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    await runner.runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'initial',
        stages: [
          {
            id: 'initial',
            entry: {
              prepare: [{ kind: 'clearDialog' }, { kind: 'wait', ms: 180 }],
              reveal: { kind: 'cut' },
            },
            body: [{ kind: 'setFlag', flag: 'body', value: true }],
          },
        ],
      }),
      {
        cursorController: cursorProbe(),
        allowSceneEntry: true,
        runSceneEntry: true,
      },
    )

    expect(host.calls).toEqual([
      'execute:clearDialog:-:-',
      'execute:wait:-:-',
      'reveal:cut',
      'execute:setFlag:-:-',
    ])
  })

  test('scene entry waits for prepare commands before revealing the target frame', async () => {
    const host = scriptRunnerHost()
    const waitGate = deferred<void>()
    host.execute = async (command) => {
      host.calls.push(`execute:${command.kind}`)
      if (command.kind === 'wait') await waitGate.promise
    }
    const running = new ScriptRunnerCore(host, new AbortController().signal).runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'initial',
        stages: [
          {
            id: 'initial',
            entry: {
              prepare: [{ kind: 'wait', ms: 180 }],
              reveal: { kind: 'cut' },
            },
            body: [],
          },
        ],
      }),
      {
        cursorController: cursorProbe(),
        allowSceneEntry: true,
        runSceneEntry: true,
      },
    )

    await nextTestTask()
    expect(host.calls).toEqual(['execute:wait'])
    waitGate.resolve()
    await running
    expect(host.calls).toEqual(['execute:wait', 'reveal:cut'])
  })

  test('a paced entrance does not lose a stride to frame rounding during the fade', async () => {
    const { session: frames, ports: framePorts } = frameFixture()
    const work = new ScriptWorkQueue()
    const fade = new SupersedingFadeDriver(1)
    const host = scriptRunnerHost()
    const walkedAt: number[] = []
    const output: Array<{ opacity: number; walked: number; at: number }> = []
    const ports = {
      ...framePorts,
      afterScriptWork: (action: () => void) => work.whenIdle(action),
      advanceFade: (now: number) => fade.advance(now),
      presentWorld: () =>
        output.push({ opacity: fade.value, walked: walkedAt.length, at: frames.now }),
    }
    host.gameplayNow = () => frames.now
    host.wait = (ms, signal) => frames.wait(ms, signal)
    host.revealSceneEntry = (reveal, signal) => {
      if (reveal.kind !== 'fade') throw new Error('test entrance requires a fade')
      return fade.begin(0, undefined, reveal.inMs, signal)
    }
    host.execute = (command, _context, signal) => {
      if (command.kind === 'wait') return frames.wait(command.ms, signal)
      if (command.kind === 'nudgeEntity') walkedAt.push(frames.now)
    }
    await frames.tick(1_000, ports)
    const abort = new AbortController()
    const endWork = work.begin(abort.signal)
    const step = {
      kind: 'nudgeEntity',
      target: { scene: 'cliff', entity: 'sage' },
      dx: 8,
      dy: -4,
    } as const
    const running = new ScriptRunnerCore(host, abort.signal)
      .runFlow(
        compileProbeFlow({
          kind: 'stages',
          initial: 'arrival',
          stages: [
            {
              id: 'arrival',
              entry: {
                prepare: [],
                reveal: { kind: 'fade', outMs: 0, inMs: 600, withBody: true },
              },
              body: [{ kind: 'repeat', count: 15, intervalMs: 100, body: [step] }],
            },
          ],
        }),
        { cursorController: cursorProbe(), allowSceneEntry: true, runSceneEntry: true },
      )
      .finally(endWork)
    try {
      for (let frame = 1; frame <= 85; frame++) await frames.tick(1_000 + frame * 19, ports)
      await running
      expect(output[1]).toMatchObject({ opacity: 1, at: 1_019 })
      expect(output.find(({ opacity }) => opacity === 0)).toEqual({
        opacity: 0,
        walked: 7,
        at: 1_627,
      })
      expect(walkedAt).toHaveLength(15)
      const firstBody = 1_000
      expect(walkedAt[0]).toBe(firstBody)
      expect(
        walkedAt.every((at, i) => at - firstBody - 100 * i >= 0 && at - firstBody - 100 * i < 19),
      ).toBe(true)
    } finally {
      abort.abort()
      await running.catch(() => {})
    }
  })

  test.each([
    'fade',
    'body',
  ] as const)('a concurrent scene entry waits for both effects when %s finishes first', async (first) => {
    const host = scriptRunnerHost()
    const fade = deferred<void>()
    const body = deferred<void>()
    host.revealSceneEntry = async () => {
      host.calls.push('reveal:fade')
      await fade.promise
      host.calls.push('finish:fade')
    }
    host.execute = async (command) => {
      host.calls.push(command.kind)
      if (command.kind === 'setFlag') {
        await body.promise
        host.calls.push('finish:body')
      }
    }
    const cursorController = cursorProbe()
    const running = new ScriptRunnerCore(host, new AbortController().signal).runFlow(
      concurrentEntry(),
      { cursorController, allowSceneEntry: true, runSceneEntry: true },
    )

    const opening = ['clearDialog', 'reveal:fade', 'setFlag']
    await nextTestTask()
    expect(host.calls).toEqual(opening)
    const pending = { fade, body }
    const second = first === 'fade' ? 'body' : 'fade'
    pending[first].resolve()
    await nextTestTask()
    expect(host.calls).toEqual([...opening, `finish:${first}`])
    expect(cursorController.cursors).toEqual([])
    pending[second].resolve()
    await running
    expect(host.calls).toEqual([...opening, `finish:${first}`, `finish:${second}`])
    expect(cursorController.cursors).toEqual([{ kind: 'completed' }])
  })

  test('淡入先失败时等待正文收尾，原错上抛且游标不提交', async () => {
    const host = scriptRunnerHost()
    const body = deferred<void>()
    const error = new Error('fade failed')
    host.revealSceneEntry = async () => {
      throw error
    }
    host.execute = (command) => {
      if (command.kind === 'setFlag') return body.promise
    }
    const cursorController = cursorProbe()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    const running = runner.runFlow(concurrentEntry(), {
      cursorController,
      allowSceneEntry: true,
      runSceneEntry: true,
    })
    const rejected = expect(running).rejects.toBe(error)
    await nextTestTask()
    expect(runner.running).toBe(true)
    body.resolve()
    await rejected
    expect(runner.running).toBe(false)
    expect(cursorController.cursors).toEqual([])
  })
})
