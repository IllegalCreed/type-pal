import { describe, expect, test, vi } from 'vitest'
import { deferred, nextTestTask } from './__tests__/deferred.js'
import { compileProbeFlow, cursorProbe, scriptRunnerHost } from './__tests__/script-runner-probe.js'
import { ScriptRunnerCore } from './script-runner-core.js'

describe('optional command debugger hook', () => {
  const oneCommand = () =>
    compileProbeFlow({
      kind: 'stages',
      initial: 'one',
      stages: [
        {
          id: 'one',
          body: [{ kind: 'setFlag', flag: 'ran', value: true }],
        },
      ],
    })

  test('waits exactly at authored commands, keeping stage and final host gates', async () => {
    const host = scriptRunnerHost()
    const gate = vi.fn()
    host.gate = gate
    const release = deferred<void>()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    const observed: string[] = []
    const step = vi.fn()
    runner.onStep = step
    runner.beforeStep = async (event) => {
      observed.push(`${event.path.join('/')}:${event.command.kind}`)
      await release.promise
    }
    const pending = runner.runFlow(oneCommand(), { cursorController: cursorProbe() })
    try {
      await nextTestTask()
      expect(observed).toEqual(['one/0:leaf'])
      expect(gate).toHaveBeenCalledTimes(1)
      expect(host.calls).toEqual([])
      expect(step).not.toHaveBeenCalled()
      release.resolve()
      await pending
      expect(host.calls).toEqual(['execute:setFlag:-:-'])
      expect(step).toHaveBeenCalledOnce()
      expect(step).toHaveBeenCalledWith({
        path: ['one', 0],
        command: { kind: 'leaf', command: { kind: 'setFlag', flag: 'ran', value: true } },
      })
      expect(gate.mock.calls.map(([, boundary]) => boundary)).toEqual([
        undefined,
        undefined,
        { kind: 'settlement', committed: true },
      ])
    } finally {
      release.resolve()
      await pending
    }
  })

  test('checks abort after a suspended debugger hook and never emits or executes the command', async () => {
    const host = scriptRunnerHost()
    const ac = new AbortController()
    const release = deferred<void>()
    const runner = new ScriptRunnerCore(host, ac.signal)
    const entered: string[] = []
    runner.beforeStep = async (event) => {
      entered.push(event.path.join('/'))
      await release.promise
    }
    const step = vi.fn()
    runner.onStep = step
    const pending = runner
      .runFlow(oneCommand(), { cursorController: cursorProbe() })
      .catch((error) => error)
    try {
      await nextTestTask()
      expect(entered).toEqual(['one/0'])
      ac.abort()
      release.resolve()
      expect(await pending).toMatchObject({ name: 'AbortError' })
      expect(host.calls).toEqual([])
      expect(step).not.toHaveBeenCalled()
      expect(runner.running).toBe(false)
    } finally {
      ac.abort()
      release.resolve()
      await pending
    }
  })

  test('a host gate closing during debugger pause still blocks execution after release', async () => {
    const host = scriptRunnerHost()
    const debug = deferred<void>()
    const modal = deferred<void>()
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    const trace: string[] = []
    let closed = false
    host.gate = () => {
      trace.push('host')
      if (closed) return modal.promise
    }
    runner.beforeStep = async () => {
      trace.push('debug')
      await debug.promise
    }
    const pending = runner.runFlow(oneCommand(), { cursorController: cursorProbe() })
    try {
      await nextTestTask()
      expect(trace).toEqual(['host', 'debug'])
      closed = true
      debug.resolve()
      await nextTestTask()
      expect(trace).toEqual(['host', 'debug', 'host'])
      expect(host.calls).toEqual([])
      modal.resolve()
      await pending
      expect(host.calls).toEqual(['execute:setFlag:-:-'])
      expect(trace).toEqual(['host', 'debug', 'host', 'host'])
    } finally {
      debug.resolve()
      modal.resolve()
      await pending
    }
  })

  test('debugger failure preserves the error and executes no command', async () => {
    const host = scriptRunnerHost()
    const failure = new Error('debugger rejected')
    const runner = new ScriptRunnerCore(host, new AbortController().signal)
    runner.beforeStep = () => {
      throw failure
    }
    await expect(runner.runFlow(oneCommand(), { cursorController: cursorProbe() })).rejects.toBe(
      failure,
    )
    expect(host.calls).toEqual([])
    expect(runner.running).toBe(false)
  })
})

test('a nested branch reports the selected confirmation path exactly once', async () => {
  const host = scriptRunnerHost()
  host.evalCondition = () => true
  host.confirm = async () => false
  const runner = new ScriptRunnerCore(host, new AbortController().signal)
  const paths: string[] = []
  runner.onStep = ({ path }) => paths.push(path.join('/'))
  const flow = compileProbeFlow({
    kind: 'stages',
    initial: 'talk',
    stages: [
      {
        id: 'talk',
        body: [
          {
            kind: 'branch',
            cond: { kind: 'flag', flag: 'open', is: true },
            then: [
              {
                kind: 'confirm',
                onYes: [{ kind: 'giveMoney', delta: 1 }],
                onNo: [{ kind: 'clearDialog' }],
              },
            ],
          },
        ],
      },
    ],
  })
  await runner.runFlow(flow, { cursorController: cursorProbe() })
  expect(host.calls).toEqual(['execute:clearDialog:-:-'])
  expect(paths).toEqual(['talk/0', 'talk/0/branch/0', 'talk/0/branch/0/onNo/0'])
})
