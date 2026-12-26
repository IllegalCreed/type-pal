import { describe, expect, test, vi } from 'vitest'
import { deferred, nextTestTask } from './__tests__/deferred.js'
import { compileProbeFlow, cursorProbe, scriptRunnerHost } from './__tests__/script-runner-probe.js'
import { ScriptRunnerCore } from './script-runner-core.js'

describe('ScriptRunnerCore flow semantics', () => {
  test('only a lone automatic proximity wait polls the world position', async () => {
    const self = { scene: 's048', entity: 'e797' }
    const near = {
      kind: 'entitiesNear',
      from: self,
      to: { scene: self.scene, entity: 'e796' },
      range: 0.5,
    } as const
    const wait = { kind: 'wait', ms: 100 } as const
    for (const timing of ['auto', 'interactive'] as const) {
      const host = scriptRunnerHost()
      const flags: boolean[] = []
      host.evalCondition = () => true
      host.execute = (command, context) => {
        if (command.kind === 'wait') flags.push(context.pollWorldPosition === true)
      }
      const body = compileProbeFlow(
        {
          kind: 'stages',
          initial: 'one',
          stages: [
            {
              id: 'one',
              body: [
                { kind: 'loop', mode: 'until', cond: near, body: [wait] },
                { kind: 'loop', mode: 'until', cond: near, body: [wait, wait] },
                {
                  kind: 'loop',
                  mode: 'until',
                  cond: { kind: 'chance', percent: 50 },
                  body: [wait],
                },
                wait,
              ],
              next: { kind: 'complete' },
            },
          ],
        },
        timing,
      )
      const runner = new ScriptRunnerCore(host, new AbortController().signal)
      await runner.runFlow(body, { self, cursorController: cursorProbe() })
      expect(flags).toEqual([timing === 'auto', false, false, false, false])
    }
  })

  test('a completed stage executes once, commits only after settlement, and becomes inert', async () => {
    const host = scriptRunnerHost()
    const cursors = cursorProbe()
    const settlement = deferred<void>()
    host.gate = async (_signal, boundary) => {
      if (boundary?.kind === 'settlement') await settlement.promise
    }
    const flow = compileProbeFlow({
      kind: 'stages',
      initial: 'one',
      stages: [{ id: 'one', body: [{ kind: 'giveMoney', delta: 7 }], next: { kind: 'complete' } }],
    })
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    const pending = runner.runFlow(flow, { cursorController: cursors })
    await nextTestTask()
    expect(host.calls).toContain('execute:giveMoney:-:-')
    expect(cursors.cursors).toEqual([])
    settlement.resolve()
    await pending
    expect(cursors.cursors).toEqual([{ kind: 'completed' }])
    const before = [...host.calls]
    await runner.runFlow(flow, { cursor: { kind: 'completed' }, cursorController: cursors })
    expect(host.calls).toEqual(before)
    expect(cursors.cursors).toHaveLength(1)
    await expect(
      runner.runFlow(
        compileProbeFlow({
          kind: 'stages',
          initial: 'repeat',
          stages: [{ id: 'repeat', body: [] }],
        }),
        { cursor: { kind: 'completed' }, cursorController: cursors },
      ),
    ).rejects.toThrow(/未声明 complete/)
  })

  test('abort before implicit or explicit settlement never manufactures completion', async () => {
    for (const stop of [true, false]) {
      const host = scriptRunnerHost()
      const cursors = cursorProbe()
      const ac = new AbortController()
      host.gate = (_signal, boundary) => {
        if (boundary?.kind === 'settlement') ac.abort()
      }
      const flow = compileProbeFlow({
        kind: 'stages',
        initial: 'one',
        stages: [
          {
            id: 'one',
            body: stop ? [{ kind: 'finishStep', next: { kind: 'stay' } }] : [],
            next: { kind: 'complete' },
          },
        ],
      })
      const pending = new ScriptRunnerCore(host, ac.signal).runFlow(flow, {
        cursorController: cursors,
      })
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
      expect(cursors.cursors).toEqual([])
    }
  })
  test('stage next commits its stable cursor and ends the activation', async () => {
    const host = scriptRunnerHost()
    const cursors = cursorProbe()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    await runner.runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'initial',
        stages: [
          {
            id: 'initial',
            body: [{ kind: 'clearDialog' }],
            next: 'second',
          },
          {
            id: 'second',
            body: [{ kind: 'clearDialog' }, { kind: 'clearDialog' }],
          },
        ],
      }),
      { cursorController: cursors },
    )

    expect(host.calls).toEqual(['execute:clearDialog:-:-'])
    expect(cursors.cursors).toEqual([{ kind: 'stage', stage: 'second' }])
  })

  test('a terminal completed stage never replays the one-shot body', async () => {
    const host = scriptRunnerHost()
    const flow = compileProbeFlow({
      kind: 'stages',
      initial: 'initial',
      stages: [
        {
          id: 'initial',
          body: [{ kind: 'setFlag', flag: 'once', value: true }],
          next: 'completed',
        },
        { id: 'completed', body: [] },
      ],
    })
    const first = cursorProbe()
    await new ScriptRunnerCore(host, new AbortController().signal).runFlow(flow, {
      cursorController: first,
    })
    const second = cursorProbe()
    await new ScriptRunnerCore(host, new AbortController().signal).runFlow(flow, {
      cursor: first.cursors[0],
      cursorController: second,
    })

    expect(host.calls).toEqual(['execute:setFlag:-:-'])
    expect(first.cursors).toEqual([{ kind: 'stage', stage: 'completed' }])
    expect(second.cursors).toEqual([{ kind: 'stage', stage: 'completed' }])
  })

  test('an empty flow waits for its settlement gate before publishing its cursor', async () => {
    const host = scriptRunnerHost()
    const blocked = deferred()
    const reached = deferred()
    host.gate = vi.fn((_signal, boundary) => {
      if (boundary?.kind !== 'settlement') throw new Error('Expected settlement gate')
      reached.resolve()
      return blocked.promise
    })
    const cursors = cursorProbe()
    const running = new ScriptRunnerCore(host, new AbortController().signal).runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'initial',
        stages: [{ id: 'initial', body: [] }],
      }),
      { cursorController: cursors },
    )
    try {
      await nextTestTask()
      await expect(
        Promise.race([reached.promise.then(() => 'gate'), running.then(() => 'done')]),
      ).resolves.toBe('gate')
      expect(cursors.cursors).toEqual([])
      blocked.resolve()
      await running
      expect(cursors.cursors).toEqual([{ kind: 'stage', stage: 'initial' }])
      expect(host.gate).toHaveBeenCalledTimes(1)
    } finally {
      blocked.resolve()
      await running.catch(() => {})
    }
  })

  test('a completed body settles through its modal safe-point gate, not its closed gameplay gate', async () => {
    const host = scriptRunnerHost()
    const modal = deferred<void>()
    let closed = false
    host.gate = (_signal, boundary) => {
      if (boundary?.kind === 'settlement') return modal.promise
      if (closed) throw new Error('completed body incorrectly re-entered gameplay gate')
    }
    host.execute = async () => {
      closed = true
    }
    const cursors = cursorProbe()
    const running = new ScriptRunnerCore(host, new AbortController().signal).runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'one',
        stages: [
          { id: 'one', body: [{ kind: 'setFlag', flag: 'hide', value: true }], next: 'two' },
          { id: 'two', body: [] },
        ],
      }),
      { cursorController: cursors },
    )
    try {
      await nextTestTask()
      expect(closed).toBe(true)
      expect(cursors.cursors).toEqual([])
      modal.resolve()
      await running
      expect(cursors.cursors).toEqual([{ kind: 'stage', stage: 'two' }])
    } finally {
      modal.resolve()
      await running
    }
  })

  test('abort during a suspended safe-point gate never commits the cursor', async () => {
    const host = scriptRunnerHost()
    const paused = deferred<void>()
    host.gate = (_signal, boundary) =>
      boundary?.kind === 'settlement' ? paused.promise : undefined
    const cursors = cursorProbe()
    const ac = new AbortController()
    const running = new ScriptRunnerCore(host, ac.signal)
      .runFlow(
        compileProbeFlow({ kind: 'stages', initial: 'one', stages: [{ id: 'one', body: [] }] }),
        {
          cursorController: cursors,
        },
      )
      .catch((error: unknown) => error)
    await nextTestTask()
    expect(cursors.cursors).toEqual([])
    ac.abort()
    paused.resolve()
    expect(await running).toMatchObject({ name: 'AbortError' })
    expect(cursors.cursors).toEqual([])
  })

  test('finishStep stay explicitly preserves the persistent step', async () => {
    const host = scriptRunnerHost()
    const cursors = cursorProbe()
    await new ScriptRunnerCore(host, new AbortController().signal).runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'initial',
        stages: [
          {
            id: 'initial',
            body: [
              { kind: 'finishStep', next: { kind: 'stay' } },
              { kind: 'setFlag', flag: 'unreachable', value: true },
            ],
            next: 'later',
          },
          { id: 'later', body: [] },
        ],
      }),
      { cursorController: cursors },
    )

    expect(host.calls).toEqual([])
    expect(cursors.cursors).toEqual([{ kind: 'stage', stage: 'initial' }])
  })

  test('an unknown stage fails before any command or cursor publication', async () => {
    const host = scriptRunnerHost()
    const cursorController = cursorProbe()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    const flow = compileProbeFlow({
      kind: 'stages',
      initial: 'one',
      stages: [{ id: 'one', body: [{ kind: 'clearDialog' }] }],
    })

    await expect(
      runner.runFlow(flow, { cursor: { kind: 'stage', stage: 'ghost' }, cursorController }),
    ).rejects.toThrow('ScriptRunnerCore: stage cursor 不存在 ghost')
    expect(host.calls).toEqual([])
    expect(cursorController.cursors).toEqual([])
  })

  test('a false while test skips the body and still runs the following command', async () => {
    const host = scriptRunnerHost()
    host.evalCondition = (condition) => {
      if (condition.kind !== 'flag') throw new Error('Expected a flag check')
      host.calls.push(`flag:${condition.flag}`)
      return false
    }
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    await runner.runFlow(
      compileProbeFlow({
        kind: 'stages',
        initial: 'one',
        stages: [
          {
            id: 'one',
            body: [
              {
                kind: 'loop',
                mode: 'while',
                cond: { kind: 'flag', flag: 'go', is: true },
                body: [{ kind: 'setFlag', flag: 'unexpected', value: true }],
              },
              { kind: 'clearDialog' },
            ],
          },
        ],
      }),
      { cursorController: cursorProbe() },
    )
    expect(host.calls).toEqual(['flag:go', 'execute:clearDialog:-:-'])
  })
})
