import { expect, test } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { createScriptCommandHost } from './__tests__/script-command-host.js'

test('publishes both screen wave fields together', async () => {
  const { run, script, notifications } = createScriptCommandHost()
  await run([{ kind: 'setScreenWave', level: 2, progression: 9 }])

  const expected = { 'sys:screenWave': 2, 'sys:waveProgression': 9 }
  expect(script.vars).toEqual(expected)
  expect(notifications.map(({ command, state }) => [command, state.vars])).toEqual([
    ['setScreenWave', expected],
  ])
})

test('publishes the complete set of changed entity states once per command', async () => {
  const { run, script, notifications, gate, keeper } = createScriptCommandHost()
  await run([
    { kind: 'setEntityState', target: gate, state: 5 },
    { kind: 'setMultiEntityState', targets: [gate, keeper], state: 8 },
  ])

  expect(script.entityState).toEqual({ village: { gate: 8, keeper: 8 } })
  expect(notifications.map(({ command, state }) => [command, state.entityState])).toEqual([
    ['setEntityState', { village: { gate: 5 } }],
    ['setMultiEntityState', { village: { gate: 8, keeper: 8 } }],
  ])
})

test('persists absolute positions for both direct and party-relative placement', async () => {
  const { run, script, notifications, gate, keeper } = createScriptCommandHost()
  const gatePos = { col: 2, row: 3, height: 2 }
  const keeperPos = { col: 4, row: 7, height: 0 }
  await run([
    { kind: 'setEntityPos', target: gate, pos: gatePos },
    { kind: 'setEntityPosRelParty', target: keeper, dcol: -1, drow: 2 },
  ])

  expect(script.entityPos).toEqual({ village: { gate: gatePos, keeper: keeperPos } })
  expect(notifications.map(({ command, state }) => [command, state.entityPos])).toEqual([
    ['setEntityPos', { village: { gate: gatePos } }],
    ['setEntityPosRelParty', { village: { gate: gatePos, keeper: keeperPos } }],
  ])
})

test('publishes a new variable, its increment, and its replacement in order', async () => {
  const { run, notifications } = createScriptCommandHost()
  await run([
    { kind: 'addVar', var: 'visits', delta: 3 },
    { kind: 'addVar', var: 'visits', delta: 4 },
    { kind: 'setVar', var: 'visits', value: 1 },
  ])

  expect(notifications.map(({ command, state }) => [command, state.vars.visits])).toEqual([
    ['addVar', 3],
    ['addVar', 7],
    ['setVar', 1],
  ])
})

function waitForPaintGate(reached: Promise<void>, pending: Promise<unknown>) {
  return Promise.race([
    reached,
    pending.then(() => {
      throw new Error('entity state write skipped the presentation gate')
    }),
  ])
}

test('waits for the source paint before hiding either entity in a batch', async () => {
  const reached = deferred()
  const painted = deferred()
  const host = createScriptCommandHost({
    beforeEntityStateChange: (command) => {
      expect(command.kind).toBe('setMultiEntityState')
      reached.resolve()
      return painted.promise
    },
  })
  host.script.entityState.village = { gate: 2, keeper: 2 }
  const pending = host.run([
    { kind: 'setMultiEntityState', targets: [host.gate, host.keeper], state: 0 },
  ])
  try {
    await waitForPaintGate(reached.promise, pending)
    expect(host.script.entityState.village).toEqual({ gate: 2, keeper: 2 })
    expect(host.notifications).toEqual([])
  } finally {
    painted.resolve()
    await pending
  }
  expect(host.script.entityState.village).toEqual({ gate: 0, keeper: 0 })
  expect(host.notifications.map(({ state }) => state.entityState.village)).toEqual([
    { gate: 0, keeper: 0 },
  ])
})

test.each(['abort', 'scene-reload'])('rejects a stale pending hide after %s', async (reason) => {
  const reached = deferred()
  const painted = deferred()
  const host = createScriptCommandHost({
    beforeEntityStateChange: () => {
      reached.resolve()
      return painted.promise
    },
  })
  const controller = new AbortController()
  const pending = host.run(
    [{ kind: 'setEntityState', target: host.gate, state: 0 }],
    controller.signal,
  )
  try {
    await waitForPaintGate(reached.promise, pending)
    if (reason === 'abort') controller.abort()
    else host.renewSession()
  } finally {
    painted.resolve()
  }
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(host.script.entityState).toEqual({})
  expect(host.notifications).toEqual([])
})

test('a follower change publishes only after preparation, retaining the last accepted list on failure', async () => {
  const failed = new Error('missing follower sheet')
  const controller = new AbortController()
  const { run, script, notifications } = createScriptCommandHost({
    executeEffect(command, _context, signal) {
      if (command.kind !== 'setFollowers') return
      if (command.sprites[0] === 'missing') throw failed
      if (signal === controller.signal) controller.abort()
    },
  })
  await run([{ kind: 'setFollowers', sprites: ['walker'] }])
  await expect(run([{ kind: 'setFollowers', sprites: ['missing'] }])).rejects.toBe(failed)
  await expect(
    run([{ kind: 'setFollowers', sprites: [] }], controller.signal),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(script.followers).toEqual(['walker'])
  await run([{ kind: 'setFollowers', sprites: [] }])
  expect(script.followers).toBeUndefined()
  expect(notifications.map(({ state }) => state.followers)).toEqual([['walker'], undefined])
})

test('a layer change preserves position and publishes on the correct scene', async () => {
  const { run, script, notifications, gate } = createScriptCommandHost()
  const pos = { col: 2, row: 3, height: 0 }
  await run([
    { kind: 'setEntityPos', target: gate, pos },
    { kind: 'setEntityLayer', target: { ...gate, scene: 'forest' }, layer: 3 },
  ])
  expect(script.entityPos).toEqual({ village: { gate: pos } })
  expect(notifications.map(({ state }) => state.entityLayer)).toEqual([
    undefined,
    { forest: { gate: 3 } },
  ])
})
