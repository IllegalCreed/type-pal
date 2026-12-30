import assert from 'node:assert/strict'
import test from 'node:test'
import { hikeRetirements } from './guiyin-hike-admission.mjs'
import { stairCurtain } from './yangzhou-field-cast.mjs'
import { thiefRelease } from './yangzhou-prison-cast.mjs'
import { confirmDismissal } from './yangzhou-prison-dialogue.mjs'

test('well stairs change camera and party together, exactly once inside black', () => {
  const origin = [304, 1656],
    target = [1328, 1080]
  const row = (id, camera, black) => ({
    id,
    black,
    world: { scene: 's092', camera },
    cast: [{ id: 'party', position: [camera[0] + 160, camera[1] + 112] }],
    slots: [],
    marks: [],
  })
  const rows = [
    row(257, origin, false),
    row(258, origin, true),
    row(259, target, true),
    row(260, target, false),
  ]
  const from = (frames) => stairCurtain(false, frames, 0, origin, target)
  assert.deepEqual([...from(rows)], [rows[1]])
  const lost = structuredClone(rows)
  lost[2].cast = lost[1].cast
  assert.throws(() => from(lost), /curtain at 259/)
  assert.throws(
    () => from([...rows.slice(0, 3), row(260, origin, true), row(261, target, false)]),
    /curtain at 260/,
  )
})

test('enemy return timer starts on defeat, independent of hidden scene construction', () => {
  const scene = 's092',
    id = 'e1710',
    sceneVisit = 5
  const actor = { kind: 'actor', scene, sceneVisit, id, state: { visible: false } }
  const events = [
    { ...actor, order: 1, atMs: 7900, source: 'commit:scene-materialization' },
    { kind: 'control', scene, sceneVisit, order: 2, state: true },
    { ...actor, order: 5, atMs: 11078, before: { visible: true } },
  ]
  const causes = [3, 6, 7].map((order, i) => ({
    order,
    phase: 'cadence',
    sceneVisit,
    before: { tick: i },
    after: { tick: i + 1 },
  }))
  const state = (value) => ({ world: { entityLifecycles: { [scene]: { [id]: value } } } })
  const check = (stream, ticks, snapshotOrder, delivered) =>
    hikeRetirements(
      {
        r: { engine: 'reforge', encounters: [{ id, menu: 9465 }] },
        steps: { delivered },
        story: { events: stream, causes, snapshotOrder, order: 11 },
        save: state({ phase: 'despawned', remainingTicks: ticks }),
      },
      state(undefined),
      { encounters: [[92, 1710]] },
    )
  assert.deepEqual(check(events, 798), [{ id, incoming: 0, count: 2, final: 798 }])
  assert.deepEqual(check(events, 799, 6), [{ id, incoming: 0, count: 1, final: 799 }])
  assert.throws(() => check(events, 798, 6), /e1710 hide clock/)
  assert.throws(() => check(events.slice(0, 2), 797), /e1710 disappearance/)
  assert.throws(() => check(events, 797), /e1710 hide clock/)
  const stopped = [
    ...events,
    { kind: 'control', scene, sceneVisit, order: 10, tick: 3, state: false },
  ]
  const input = {
    order: 9,
    sceneVisit,
    phase: 'run-started',
    timing: 'interactive',
    self: { scene, entity: 'e1886' },
  }
  causes.push({ order: 8, sceneVisit, tick: 3, phase: 'action-frame-end' }, input)
  assert.deepEqual(check(stopped, 798), [{ id, incoming: 0, count: 2, final: 798 }])
  assert.throws(() => check(stopped, 799), /e1710 hide clock/)
  // e1844 is examined after moving onto the last square. The world
  // clock stays at the same tick between the arrow release and Enter.
  const between = {
    order: 8,
    sceneVisit,
    tick: 3,
    phase: 'cadence',
    frozen: false,
    before: { tick: 3 },
    after: { tick: 3 },
  }
  causes[3] = between
  assert.deepEqual(check(stopped, 798), [{ id, incoming: 0, count: 2, final: 798 }])
  assert.throws(() => check(stopped, 799), /hide clock/)
  between.frozen = true
  assert.deepEqual(check(stopped, 799), [{ id, incoming: 0, count: 1, final: 799 }])
  between.frozen = false
  input.order = 11
  assert.throws(() => check(stopped, 798), /e1710 hide clock/)
  assert.deepEqual(check(stopped, 799), [{ id, incoming: 0, count: 1, final: 799 }])
  // Same-frame routeInput has no intervening action frame or zero-step cadence.
  const clock = { frameId: 2630 }
  causes[2] = { ...causes[2], order: 8, clock }
  causes.splice(3, 1)
  Object.assign(input, { clock, order: 9 })
  const ask = { scene, reason: 'ask e1886', key: 'Enter' }
  const press = { order: 7, type: 'keydown', key: 'Enter', trusted: true, repeat: false }
  const run = (ticks, action = ask, edge = press) =>
    check(stopped, ticks, 11, new Map([[action, edge]]))
  assert.deepEqual(run(798), [{ id, incoming: 0, count: 2, final: 798 }])
  assert.throws(() => run(799), /hide clock/)
  assert.throws(() => run(798, { ...ask, reason: 'ask e1710' }), /hide clock/)
  assert.throws(() => run(798, ask, { ...press, order: 4 }), /hide clock/)
  input.clock = { frameId: 2631 }
  assert.throws(() => run(798), /hide clock/)
})

test('well curtain binds both torch animation steps to each native draw', () => {
  const origin = [304, 1656],
    target = [1328, 1080]
  const reveal = (frames) => {
    const story = { events: [], worldRenders: [] }
    const rows = [[], [1, 10], frames].map((steps, id) => {
      const camera = id ? target : origin
      const pass = {
        scene: 's092',
        sceneVisit: 2,
        renderId: id,
        atMs: id * 16,
        order: id * 10 + 5,
        view: { camera: { x: camera[0], y: camera[1] } },
      }
      story.worldRenders.push(pass)
      const cast = steps.map((frame, i) => {
        const who = i ? 'e1718' : 'e1720',
          asset = i ? 618 : 617
        const rect = i ? [1319, 1110, 18, 25] : [1463, 1101, 18, 26]
        const frameResourceId = asset * 100 + frame
        story.events.push({
          kind: 'actor',
          sceneVisit: 2,
          id: who,
          order: pass.order - 2 + i,
          state: { frameDebug: { action: frame } },
        })
        story.events.push({
          kind: 'actor-render',
          scene: 's092',
          sceneVisit: 2,
          id: who,
          renderId: id,
          state: { frame, frameResourceId, geometry: { worldRect: rect }, drawStatus: 'drawn' },
        })
        return { id: who, asset, frame, rect, frameResourceId }
      })
      return {
        id,
        atMs: pass.atMs,
        black: id === 1,
        world: { scene: 's092', camera },
        cast,
        slots: [],
        marks: [],
      }
    })
    return stairCurtain(false, rows, 0, origin, target, story)
  }
  assert.deepEqual([...reveal([2, 0])], [])
  assert.throws(() => reveal([0, 0]), assert.AssertionError)
  assert.throws(() => reveal([3, 1]), assert.AssertionError)
})

test('guard choice survives the key only until its own script resumes', () => {
  const answer = {
    startedAt: 9216,
    default: { atMs: 9562.5 },
    selected: { atMs: 9562.5 },
    atMs: 9566.7,
    endedAt: 9932.8,
  }
  const causes = [
    {
      atMs: 9558.1,
      order: 13131,
      phase: 'command',
      runId: 71,
      occurrence: { command: { kind: 'confirm' } },
    },
    {
      atMs: 9571.7,
      order: 13135,
      phase: 'command',
      runId: 71,
      occurrence: { command: { kind: 'leaf' } },
    },
  ]
  const choice = { id: 406, atMs: 9562.5, pixels: 78, painted: false }
  const check = (change) =>
    confirmDismissal(
      [
        choice,
        { ...choice, id: 407, atMs: 9569.1, ...change },
        { id: 408, atMs: 9592.9, painted: true },
      ],
      causes,
      answer,
      9567.3,
    )
  assert.equal(check({}), 9571.7)
  assert.throws(() => check({ pixels: 0 }), /changed selection paint/)
  assert.throws(() => check({ atMs: 9571.7 }), /choice remained/)
})

test('the thief faces the visitor until her first released idle turn is drawn', () => {
  const target = { scene: 's091', entity: 'e1681' }
  const cause = (phase, timing, order, command) => ({
    phase,
    scene: target.scene,
    order,
    occurrence: { timing, self: target, command: { kind: 'leaf', command } },
  })
  const story = {
    causes: [
      cause('run-ended', 'interactive', 100105, { kind: 'releaseEntity', target }),
      cause('command', 'auto', 100263, { kind: 'setEntityFacing', target, facing: 'right' }),
    ],
    events: [],
    inputs: [{ type: 'keydown', key: 'Enter', atMs: 52735, order: 100036 }],
    worldRenders: [100034, 100218, 100271].map((order, i) => ({
      renderId: 3100 + i,
      order,
      atMs: [52725, 52775, 52791][i],
      scene: target.scene,
      sceneVisit: 6,
      view: { camera: { x: 128, y: 1296 } },
    })),
  }
  const check = (before, after) => {
    const jail = [false, before, after].map((turned, i) => ({
      row: {
        id: 2985 + i,
        atMs: story.worldRenders[i].atMs + 3,
        world: { scene: target.scene, camera: [128, 1296] },
        cast: [
          {
            id: target.entity,
            position: [288, 1408],
            facing: turned ? 'right' : 'down',
            frame: turned ? 9 : 0,
          },
        ],
      },
    }))
    return thiefRelease(jail, story, { sampledFrame: 2985, atMs: 52733.8 }, false)
  }
  assert.equal(check(false, true).first, 2987)
  assert.throws(() => check(true, true), /e1681 release 2986/)
  assert.throws(() => check(false, false), /e1681 release 2987/)
})

test('an interaction resolved after draw releases the following step before control is drawn', () => {
  const scene = 's165',
    sceneVisit = 4,
    id = 'e2716'
  const event = (order, tick, fields) => ({ scene, sceneVisit, order, tick, ...fields })
  const control = (order, tick, state) =>
    event(order, tick, { kind: 'control', state, source: 'before:render' })
  const events = [
    control(1, 103, false),
    event(2, 103, {
      kind: 'actor',
      id,
      before: { visible: true },
      state: { visible: false },
      atMs: 16592,
    }),
    control(3, 115, true),
    control(5, 273, false),
    control(14, 288, true),
  ]
  const prior = { frameId: 1878 },
    next = { frameId: 1879 }
  const run = { runId: 19 }
  const close = event(10, 287, {
    ...run,
    phase: 'run-ended',
    clock: prior,
    aborted: false,
    resolved: true,
  })
  const causes = [
    event(4, 273, { ...run, phase: 'run-started', timing: 'interactive' }),
    event(6, 287, { phase: 'clock', clock: prior }),
    event(7, 287, { phase: 'dialogue-presentation', clock: prior, slots: [] }),
    event(8, 287, { ...run, phase: 'work-io-end', clock: prior }),
    close,
    event(11, 287, { phase: 'clock', clock: next, frozen: false, stepping: false }),
    event(12, 287, {
      phase: 'cadence',
      clock: next,
      before: { tick: 287 },
      after: { tick: 288 },
      frozen: false,
    }),
    event(16, 288, {
      phase: 'cadence',
      clock: { frameId: 1885 },
      before: { tick: 288 },
      after: { tick: 289 },
      frozen: false,
    }),
  ]
  const state = (actor) => ({ world: { entityLifecycles: { [scene]: { [id]: actor } } } })
  const check = (ticks) =>
    hikeRetirements(
      {
        r: { engine: 'reforge', encounters: [{ id, menu: 13885 }] },
        story: { events, causes },
        save: state({ phase: 'despawned', remainingTicks: ticks }),
      },
      state(undefined),
      { encounters: [[165, 2716]] },
    )
  assert.equal(check(798)[0].count, 2)
  assert.throws(() => check(799), /hide clock/)
  causes.splice(causes.indexOf(close), 1)
  causes.splice(-1, 0, { ...close, order: 13, tick: 288, clock: next })
  assert.equal(check(799)[0].count, 1)
  assert.throws(() => check(798), /hide clock/)
})
