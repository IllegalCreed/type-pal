import type {
  BaseAuthorCommand,
  BaseScriptFlow,
  BaseScriptLibrary,
  EntityAddress,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  compileProbeFlow,
  cursorProbe,
  scriptProbeDigest,
  scriptRunnerHost,
} from './__tests__/script-runner-probe.js'
import { BaseSharedScriptResolver } from './script-compiler-core.js'
import { ScriptRunnerCore } from './script-runner-core.js'

const self: EntityAddress = { scene: 'village', entity: 'keeper' }
const library: BaseScriptLibrary = {
  probe: { name: 'Probe', self: 'optional', body: [{ kind: 'clearDialog' }] },
  free: { name: 'Independent', self: 'none', body: [{ kind: 'clearDialog' }] },
  needs: { name: 'Requires an entity', self: 'required', body: [{ kind: 'clearDialog' }] },
  recurse: {
    name: 'Recursive call',
    self: 'optional',
    body: [{ kind: 'callScript', script: 'recurse' }],
  },
}

function callFlow(script: string, explicitSelf?: EntityAddress): BaseScriptFlow {
  const call: BaseAuthorCommand = {
    kind: 'callScript',
    script,
    ...(explicitSelf ? { self: explicitSelf } : {}),
  }
  return { kind: 'stages', initial: 'one', stages: [{ id: 'one', body: [call] }] }
}

test('shared calls inherit composite self and the caller timing', async () => {
  const host = scriptRunnerHost()
  const execute = host.execute
  const timings: (string | undefined)[] = []
  host.execute = (command, context, signal) => {
    timings.push(context.timing)
    return execute(command, context, signal)
  }
  const resolver = new BaseSharedScriptResolver(library, scriptProbeDigest)
  const runner = new ScriptRunnerCore(host, new AbortController().signal, resolver)
  await runner.runFlow(compileProbeFlow(callFlow('needs'), 'auto'), {
    cursorController: cursorProbe(),
    self,
  })

  expect(host.calls).toEqual(['execute:clearDialog:village:keeper'])
  expect(timings).toEqual(['auto'])
})

test('a shared call without a resolver reaches no effect or safe point', async () => {
  const host = scriptRunnerHost()
  const cursorController = cursorProbe()
  const runner = new ScriptRunnerCore(host, new AbortController().signal)
  await expect(
    runner.runFlow(compileProbeFlow(callFlow('probe')), { cursorController }),
  ).rejects.toThrow('ScriptRunnerCore: 无 resolver，无法解析 probe')
  expect(host.calls).toEqual([])
  expect(cursorController.cursors).toEqual([])
})

test('a recursive shared script stops before entering depth 129', async () => {
  const resolver = new BaseSharedScriptResolver(library, scriptProbeDigest)
  const cursorController = cursorProbe()
  const host = scriptRunnerHost()
  const entered: string[] = []
  const runner = new ScriptRunnerCore(host, new AbortController().signal, {
    async resolve(id, timing) {
      const script = await resolver.resolve(id, timing)
      entered.push(script.id)
      return script
    },
  })
  await expect(
    runner.runFlow(compileProbeFlow(callFlow('recurse')), { cursorController }),
  ).rejects.toThrow('ScriptRunnerCore: callScript 调用深度超过 128')
  expect(entered).toEqual(Array(128).fill('recurse'))
  expect(host.calls).toEqual([])
  expect(runner.running).toBe(false)
  expect(cursorController.cursors).toEqual([])
})

test.each([
  {
    kind: 'identity',
    returnedId: 'free',
    compiledDigest: scriptProbeDigest,
    compiledTiming: 'interactive',
    reason: 'resolver 返回错误 script id free',
  },
  {
    kind: 'digest',
    returnedId: 'probe',
    compiledDigest: 'd'.repeat(64),
    compiledTiming: 'interactive',
    reason: 'shared probe executable cache 已过期',
  },
  {
    kind: 'timing',
    returnedId: 'probe',
    compiledDigest: scriptProbeDigest,
    compiledTiming: 'auto',
    reason: 'shared probe executable cache 已过期',
  },
] as const)('refuses an incompatible resolver result for $kind', async ({
  returnedId,
  compiledDigest,
  compiledTiming,
  reason,
}) => {
  const host = scriptRunnerHost()
  const cursorController = cursorProbe()
  const compiler = new BaseSharedScriptResolver(library, compiledDigest)
  const resolved = compiler.resolve(returnedId, compiledTiming)
  const runner = new ScriptRunnerCore(host, new AbortController().signal, {
    resolve: () => resolved,
  })

  await expect(
    runner.runFlow(compileProbeFlow(callFlow('probe')), { cursorController }),
  ).rejects.toThrow(reason)
  expect(host.calls).toEqual([])
  expect(cursorController.cursors).toEqual([])
})

test.each([
  { script: 'free', explicitSelf: self, reason: 'free self=none，禁止显式 self' },
  { script: 'needs', explicitSelf: undefined, reason: 'needs 需要 self' },
])('rejects incompatible self for a $script call', async ({ script, explicitSelf, reason }) => {
  const host = scriptRunnerHost()
  const resolver = new BaseSharedScriptResolver(library, scriptProbeDigest)
  const runner = new ScriptRunnerCore(host, new AbortController().signal, resolver)
  await expect(
    runner.runFlow(compileProbeFlow(callFlow(script, explicitSelf)), {
      cursorController: cursorProbe(),
    }),
  ).rejects.toThrow(reason)
  expect(host.calls).toEqual([])
})

test('runs a compatible resolver result without an entity owner', async () => {
  const host = scriptRunnerHost()
  const resolver = new BaseSharedScriptResolver(library, scriptProbeDigest)
  const runner = new ScriptRunnerCore(host, new AbortController().signal, resolver)
  await runner.runFlow(compileProbeFlow(callFlow('probe')), { cursorController: cursorProbe() })
  expect(host.calls).toEqual(['execute:clearDialog:-:-'])
})

test('an explicit callee address lasts only until return, including on host failure', async () => {
  const guest = { scene: 'forest', entity: 'keeper' }
  const flow = compileProbeFlow({
    kind: 'stages',
    initial: 'one',
    stages: [
      {
        id: 'one',
        body: [{ kind: 'callScript', script: 'needs', self: guest }, { kind: 'clearDialog' }],
      },
    ],
  })
  const host = scriptRunnerHost()
  const runner = new ScriptRunnerCore(
    host,
    new AbortController().signal,
    new BaseSharedScriptResolver(library, scriptProbeDigest),
  )
  const failure = new Error('dialog unavailable')
  const execute = host.execute
  host.execute = (command, context, signal) => {
    execute(command, context, signal)
    throw failure
  }
  const options = { cursorController: cursorProbe(), self }
  await expect(runner.runFlow(flow, options)).rejects.toBe(failure)
  expect(host.calls).toEqual(['execute:clearDialog:forest:keeper'])
  expect(runner.running).toBe(false)
  host.calls.length = 0
  host.execute = execute
  await runner.runFlow(flow, options)
  expect(host.calls).toEqual([
    'execute:clearDialog:forest:keeper',
    'execute:clearDialog:village:keeper',
  ])
})
