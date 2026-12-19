import { expect, test } from 'vitest'
import { deferred, nextTestTask } from './__tests__/deferred.js'
import { fixture, flag } from './__tests__/save-lineage-fixture.js'
import { recordScriptHost, villageScene } from './__tests__/script-host-adapter-fixture.js'
import { SupersedingFadeDriver } from './fade-driver.js'
import type { ScriptHost } from './script-host.js'
import { executeScriptHostEffect } from './script-host-adapter.js'

function effectRuntime(overrides: Partial<ScriptHost>) {
  const { host } = recordScriptHost(overrides)
  return fixture({
    executeEffect(command, context, signal) {
      if (command.kind === 'setFlag') return
      if (command.kind === 'fade' || command.kind === 'setParty' || command.kind === 'ditherScreen')
        return executeScriptHostEffect(host, command, context, signal, villageScene)
      throw new Error(`unexpected command ${command.kind}`)
    },
  })
}

test('a superseding fade continues from the current frame and only its script reaches the next leaf', async () => {
  const curtain = new SupersedingFadeDriver(0)
  let now = 0
  const { runtime, world, signal } = effectRuntime({
    fade: (direction, ms, _color, owner) =>
      curtain.begin(direction === 'out' ? 1 : 0, now, ms, owner),
  })
  const first = runtime.runCommands([{ kind: 'fade', dir: 'out', ms: 100 }, flag('old')], {
    signal,
  })
  const cancelled = expect(first).rejects.toMatchObject({ name: 'AbortError' })
  await nextTestTask()
  now = 40
  expect(curtain.advance(now)).toBeCloseTo(0.4)
  const second = runtime.runCommands([{ kind: 'fade', dir: 'in', ms: 60 }, flag('new')], {
    signal: new AbortController().signal,
  })
  await cancelled
  expect(world.script?.flags).toEqual({})
  expect(curtain.advance(now)).toBeCloseTo(0.4)
  expect(curtain.advance(100)).toBe(0)
  await second
  expect(world.script?.flags).toEqual({ new: true })
})

test.each([
  'resolved',
  'rejected',
  'aborted',
] as const)('a %s party update gates subsequent effects', async (outcome) => {
  const gate = deferred()
  const failure = new Error('party sprites unavailable')
  const { runtime, world, signal, controller } = effectRuntime({
    setParty: async (members, owner) => {
      expect(members).toEqual(['hero'])
      expect(owner).toBe(signal)
      await gate.promise
    },
  })
  const call = runtime.runCommands([{ kind: 'setParty', members: ['hero'] }, flag('tail')], {
    signal,
  })
  try {
    await nextTestTask()
    expect(world.script?.flags).toEqual({})
    if (outcome === 'aborted') controller.abort()
    if (outcome === 'rejected') gate.reject(failure)
  } finally {
    gate.resolve()
  }
  if (outcome === 'rejected') await expect(call).rejects.toBe(failure)
  else if (outcome === 'aborted') await expect(call).rejects.toMatchObject({ name: 'AbortError' })
  else await call
  expect(world.script?.flags).toEqual(outcome === 'resolved' ? { tail: true } : {})
})

test.each([
  'restart',
  'stop',
] as const)('concurrent screen waits settle under their own signals on %s', async (operation) => {
  const gate = deferred()
  const started: [number, AbortSignal | undefined][] = []
  const { runtime, world } = effectRuntime({
    ditherScreen: (ms, owner) => {
      started.push([ms, owner])
      return gate.promise
    },
  })
  function begin(label: string, ms: number) {
    const owner = new AbortController()
    const done = runtime.runCommands([{ kind: 'ditherScreen', ms }, flag(label)], {
      signal: owner.signal,
    })
    return { owner, done }
  }
  const old = begin('old', 2160)
  const other = begin('other', 720)
  await nextTestTask()
  old.owner.abort()
  const replacement = begin('new', 360)
  const calls = [old, other, replacement]
  const settled = Promise.allSettled(calls.map(({ done }) => done))
  try {
    await nextTestTask()
    expect(started.map(([ms]) => ms)).toEqual([2160, 720, 360])
    calls.forEach(({ owner }, i) => expect(started[i]?.[1]).toBe(owner.signal))
    expect(world.script?.flags).toEqual({})
    if (operation === 'stop') for (const { owner } of calls) owner.abort()
  } finally {
    gate.resolve()
  }
  const aborted = { status: 'rejected', reason: { name: 'AbortError' } }
  const fulfilled = { status: 'fulfilled' }
  expect(await settled).toMatchObject(
    operation === 'restart' ? [aborted, fulfilled, fulfilled] : [aborted, aborted, aborted],
  )
  expect(world.script?.flags).toEqual(operation === 'restart' ? { other: true, new: true } : {})
})
