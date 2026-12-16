import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import {
  authoredOwnership,
  checkAuthoredOwnership,
  checkAutomaticLifecycle,
} from './automatic-lifecycle-contract.mjs'
import { partyAuthoritySource } from './script-host-source-fixture.mjs'
import { lifecycleObserver, observeCoordinator } from './script-lifecycle-fixture.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('script takes and releases retain the exact actor keys from the coordinator', () => {
  const probe = lifecycleObserver()
  const coordinator = observeCoordinator(probe)
  const runner = {}
  probe.host.__openingCauseRun(runner, new AbortController().signal, {})
  const dispatch = (command) =>
    probe.host.__openingCauseStep(runner, {
      timing: 'interactive',
      command: { kind: 'leaf', command },
    })
  for (const entity of ['constructor', '__proto__']) {
    const target = { scene: 's003', entity }
    dispatch({ kind: 'takeEntity', target })
    coordinator.setAuthority(entity, { kind: 'script' })
    dispatch({ kind: 'releaseEntity', target })
    assert.equal(coordinator.releaseAuthority(entity), true)
  }
  probe.host.__openingCauseEnded(runner, { resolved: true, aborted: false })
  assert.deepEqual(probe.errors, [])
  const trace = probe.read()
  const ownership = checkAuthoredOwnership(trace)
  assert.equal(ownership.status, 'proved', ownership.witness?.rule)
  assert.deepEqual(
    ownership.final.witnesses.map((w) => [w.actor, w.owner]),
    [
      ['constructor', { kind: 'script' }],
      ['constructor', null],
      ['__proto__', { kind: 'script' }],
      ['__proto__', null],
    ],
  )
  const lifetime = checkAutomaticLifecycle(trace)
  assert.equal(lifetime.status, 'proved')
  assert.equal(lifetime.final.commits, 4)
  assert.deepEqual(lifetime.final.epochs, { constructor: 2, ['__proto__']: 2 })
})

test('ownership cannot borrow a real gated take that started before the story window', async () => {
  for (const overlaps of [false, true]) {
    const probe = lifecycleObserver()
    const coordinator = observeCoordinator(probe)
    const a = {},
      b = {},
      signal = () => new AbortController().signal
    const command = (runner) =>
      probe.host.__openingCauseStep(runner, {
        timing: 'interactive',
        command: {
          kind: 'leaf',
          command: { kind: 'takeEntity', target: { scene: 's003', entity: 'e59' } },
        },
      })
    probe.host.__openingCauseRun(a, signal(), {})
    command(a)
    const boundary = probe.read().causes.at(-1).order
    let release
    const gate = new Promise((resolve) => {
      release = resolve
    })
    const pending = (async () => {
      await gate
      coordinator.setAuthority('e59', { kind: 'script' })
      probe.host.__openingCauseEnded(a, { resolved: true, aborted: false })
    })()
    if (!overlaps) {
      release()
      await pending
    }
    probe.host.__openingCauseRun(b, signal(), {})
    command(b)
    if (overlaps) {
      release()
      await pending
    } else coordinator.setAuthority('e59', { kind: 'script' })
    probe.host.__openingCauseEnded(b, { resolved: true, aborted: false })
    const full = probe.read(),
      trace = {
        initialCauses: full.causes.filter((e) => e.order <= boundary),
        causes: full.causes.filter((e) => e.order > boundary),
      }
    const result = checkAuthoredOwnership(trace)
    assert.equal(result.status, overlaps ? 'unknown' : 'proved')
    if (overlaps) assert.equal(result.witness.rule, 'authority-competing-command')
    assert.deepEqual(probe.errors, [])
  }
})

test('real mount, ride and take-party callers satisfy own-command ownership and release mounted riders on dismount', async () => {
  const probe = lifecycleObserver({
    e116: { state: { visible: true } },
    e117: { state: { visible: true } },
  })
  const coordinator = observeCoordinator(probe)
  // Use the real take and detach functions. The host ports omit geometry and IO.
  const deps = {
    authority: coordinator.authority,
    followerAuth: new Map(),
    world: { party: [{}] },
    activeScene: { scene: { entities: [{ id: 'e116' }, { id: 'e117' }] } },
    player: { pos: { col: 0, row: 0, height: 0 } },
    facing: 'down',
    entityLifecycleGates: () => ({ visible: true }),
    entityMotionPermanentlyRemoved: () => false,
    setAuthority: (...args) => coordinator.setAuthority(...args),
    releaseAuthority: (id) => coordinator.releaseAuthority(id),
    deriveMounts: () => {},
    deriveFollowers: () => {},
    assertRunnerActive: (s) => s.throwIfAborted(),
    scheduleEntityMove: async () => {},
    host: { report: () => assert.fail('unexpected inactive carrier') },
  }
  const code = ts.transpile(`let trail=[], playerInputStride=true;${partyAuthoritySource()}`, {
    target: ts.ScriptTarget.ES2022,
  })
  const api = new Function(
    ...Object.keys(deps),
    `${code}; return {mountParty,ride,takeByScript, ownsInputStride: () => playerInputStride}`,
  )(...Object.values(deps))
  deps.host.mountParty = api.mountParty
  const runner = {},
    signal = new AbortController().signal
  probe.host.__openingCauseRun(runner, signal, {})
  const command = (c) =>
    probe.host.__openingCauseStep(runner, {
      self: null,
      timing: 'interactive',
      command: { kind: 'leaf', command: c },
    })
  const target = { scene: 's003', entity: 'e116' },
    rider = { scene: 's003', entity: 'e117' }
  command({
    kind: 'mountParty',
    target,
    dx: -2,
    dy: -4,
    riders: [{ target: rider, dx: -2, dy: 2.25 }],
  })
  api.mountParty('e116', -2, -4, [{ id: 'e117', dx: -2, dy: 2.25 }])
  command({ kind: 'ride', target, to: { col: 3, row: 4, height: 0 }, speed: 2 })
  await api.ride('e116', { col: 3, row: 4, height: 0 }, 2, signal)
  command({ kind: 'moveParty', to: { col: 5, row: 6, height: 0 }, speed: 2 })
  api.takeByScript('party')
  assert.equal(api.ownsInputStride(), false)
  command({ kind: 'wait', ms: 10 })
  probe.host.__openingCauseEnded(runner, { resolved: true, aborted: false })
  assert.deepEqual(probe.errors, [])
  const trace = probe.read()
  assert.equal(checkAutomaticLifecycle(trace).status, 'proved')
  assert.equal(checkAuthoredOwnership(trace).status, 'proved')
  for (const [kind, actor] of [
    ['ride', 'party'],
    ['moveParty', 'e116'],
    ['wait', 'e117'],
  ]) {
    const wrong = structuredClone(trace)
    const end = wrong.causes.find(
      (e) => e.phase === 'command' && e.occurrence.command.command.kind === kind,
    )
    end.lifecycle.authority[actor] = { kind: 'script' }
    if (kind === 'moveParty') delete end.lifecycle.authority.e116
    assert.equal(checkAuthoredOwnership(wrong).status, 'rejected', kind)
  }
})

test('authority effect projection follows actual host-adapter dispatch for implicit and explicit NPC takes', async (t) => {
  const server = await storyRuntime(t)
  const { executeScriptHostEffect } = await server.ssrLoadModule('/src/script-host-adapter.ts')
  const self = { scene: 'room', entity: 'self' },
    target = { scene: 'room', entity: 'target' }
  for (const command of [
    { kind: 'takeEntity', target },
    { kind: 'moveEntity', target, to: { col: 1, row: 2, height: 0 }, speed: 'normal' },
    { kind: 'stepEntity', target, dir: 'left' },
    { kind: 'nudgeEntity', target, dx: 2, dy: 1 },
    { kind: 'chasePlayer' },
    { kind: 'releaseEntity', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ]) {
    const { kind } = command
    const calls = []
    const host = Object.fromEntries(
      [
        'takeEntity',
        'moveEntity',
        'stepEntity',
        'nudgeEntity',
        'chaseStep',
        'releaseEntity',
        'setEntityFrame',
      ].map((name) => [name, (id) => calls.push({ name, id })]),
    )
    await executeScriptHostEffect(host, command, { self }, new AbortController().signal, {
      currentSceneId: () => 'room',
    })
    const start = { scene: 'room', occurrence: { self }, lifecycle: { authority: {} } }
    const effect = authoredOwnership(command, start)
    assert.deepEqual(calls, [
      {
        name: kind === 'chasePlayer' ? 'chaseStep' : kind,
        id: kind === 'chasePlayer' ? 'self' : 'target',
      },
    ])
    assert.deepEqual(
      effect,
      kind === 'setEntityFrame'
        ? {}
        : {
            [kind === 'chasePlayer' ? self.entity : target.entity]:
              kind === 'releaseEntity' ? null : { kind: 'script' },
          },
    )
    if (kind !== 'chasePlayer')
      assert.deepEqual(
        authoredOwnership({ ...command, target: { ...target, scene: 'other' } }, start),
        {},
      )
  }
  assert.throws(
    () =>
      authoredOwnership(
        { kind: 'futureEffect' },
        { scene: 'room', occurrence: { self }, lifecycle: { authority: {} } },
      ),
    /unclassified-authority-command/,
  )
})
