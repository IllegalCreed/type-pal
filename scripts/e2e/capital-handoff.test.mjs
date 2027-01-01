import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { assertExchangeChoice } from './capital-exchange-pages.mjs'
import { observeSideStoryUi } from './side-stories/choices.mjs'

test('a fresh fragment observer distinguishes page tokens from local choice numbers', () => {
  const host = { window: {}, performance }
  runInNewContext(`(${observeSideStoryUi})()`, host)
  const ui = host.window.__sideStoryUi
  const answer = (ip, owner) => {
    ui.choice(owner, false)
    const first = ui.readChoice()
    ui.choice(owner, true)
    const selected = ui.readChoice()
    ui.finishChoice()
    return { ip, default: first, selected }
  }
  // 099 and 100 each accepted one request. 105 asks twice in the same visit.
  const ctx = { r: { engine: 'reforge', mode: 'continuous' }, priorSide: { confirmRequests: 2 } }
  const first = answer(17725, 3)
  const second = answer(17740, 4)
  assertExchangeChoice(ctx, first, 17725, 0)
  assertExchangeChoice(ctx, second, 17740, 1)
  const verify = (v) => assertExchangeChoice(ctx, v, 17740, 1)
  assert.throws(() => verify({ ...second, default: first.default }), assert.AssertionError)
  for (const change of [{ owner: 2 }, { owner: 5 }, { id: 4 }, { selectedYes: false }])
    assert.throws(
      () => verify({ ...second, selected: { ...second.selected, ...change } }),
      assert.AssertionError,
    )
  assert.throws(() => assertExchangeChoice({ r: ctx.r }, first, 17725, 0), assert.AssertionError)
  const isolated = { r: { engine: 'reforge' } }
  assert.throws(() => assertExchangeChoice(isolated, first, 17725, 0), assert.AssertionError)
  const game = { r: { engine: 'game', mode: 'continuous' } }
  const own = (v) => ({ ...v, owner: 17725 })
  const address = { ...first, default: own(first.default), selected: own(first.selected) }
  assertExchangeChoice(game, address, 17725, 0)
  assert.throws(() => assertExchangeChoice(game, first, 17725, 0), assert.AssertionError)
})

import floor from '../../data/extracted/data/tilemap/110.json' with { type: 'json' }
import { estateWalk } from './capital-hall.mjs'

// Consecutive steps at the s118 exit on 104. The same patrol was on
// the nominal follower tile only in the uninterrupted Reforge run.
test('the estate exit checks the actual occupied foot before comparing the two trails', () => {
  const check = (engine, foot) => {
    const game = engine === 'game'
    const frames = game ? [108, 109, 110, 111] : [238, 245, 251, 256]
    const maid = game
      ? [
          [760, 524],
          [764, 526],
          [764, 526],
          [768, 528],
        ]
      : [
          [756, 518],
          [756, 518],
          [752, 520],
          [752, 520],
        ]
    const room = frames.map((id, i) => {
      const [x, y] = maid[i]
      const position = game ? [x, y] : [y / 16 + x / 32, y / 16 - x / 32, 0]
      const actors = new Map([['e2164', { visible: true, position }]])
      const pass = { scene: 's118', actors, order: id }
      const phase = [0, 1, 0, 2][i]
      return {
        pass,
        row: {
          id,
          cast: [
            {
              id: 'party',
              asset: 7,
              position: [
                [752, 504],
                [736, 512],
                [720, 504],
                [704, 496],
              ][i],
              facing: i < 2 ? 'down' : 'left',
              frame: i < 2 ? phase : 3 + phase,
            },
            {
              id: 'party-member-1',
              asset: 2,
              position: [[800, 480], [784, 488], [768, 496], foot][i],
              facing: 'down',
              frame: phase,
            },
            { id: 'e2164', asset: 306, position: [x, y] },
          ],
        },
      }
    })
    const source = { terrain: { 110: floor }, scenes: { s118: { mapNum: 110 } } }
    const events = [{ id: 'e2164', kind: 'actor', state: { state: 2 }, order: 1 }]
    const side = {}
    const route = estateWalk({ r: { engine }, story: { events }, side }, source, room)
    return { side, route }
  }
  const free = [752, 520],
    back = [736, 512]
  const game = check('game', free),
    reforge = check('reforge', back)
  assert.deepEqual(reforge.route, game.route)
  assert.deepEqual(reforge.side.obstructedTrail, [
    {
      frame: 256,
      blocker: 'e2164',
      foot: free,
      expected: [...back, 'down'],
      free: [...free, 'down'],
    },
  ])
  assert.throws(() => check('game', back), assert.AssertionError)
  assert.throws(() => check('reforge', free), assert.AssertionError)
})

import { releasedStride } from './capital-garden-boundary.mjs'
import { bindSuzhouEntry } from './suzhou-stage-entry.mjs'

test('a released stride must settle exactly on the first advancing update, even between displays', () => {
  const cast = [
    { id: 'party-member-1', asset: 2, position: [896, 1120], facing: 'right', frame: 10 },
    { id: 'party', asset: 7, position: [944, 1144], facing: 'right', frame: 10 },
  ]
  const row = { atMs: 19, cast: cast.map((a) => ({ ...a, frame: 9 })) }
  const render = (renderId, frame) => ({
    kind: 'actor-render',
    id: 'party',
    renderId,
    state: {
      visible: true,
      drawStatus: 'drawn',
      facing: 'right',
      position: [101, 42, 0],
      frame,
      resourceAssetId: 'sprite.pal.007',
    },
  })
  const actor = (tick, order, walking) => ({
    kind: 'actor',
    id: 'party',
    tick,
    order,
    state: { walking },
  })
  const story = {
    gameRestores: [],
    restoreCommits: [],
    inputs: [{ type: 'keydown', order: 8, atMs: 21 }],
    causes: [
      {
        phase: 'cadence',
        order: 4,
        before: { tick: 10140 },
        after: { tick: 10141 },
        frozen: false,
      },
    ],
    worldRenders: [
      { renderId: 1, tick: 10140, atMs: 1, order: 2 },
      { renderId: 2, tick: 10141, atMs: 17, order: 6 },
    ],
    events: [actor(10140, 1, true), render(1, 10), actor(10141, 5, false), render(2, 9)],
  }
  bindSuzhouEntry(story, {}, 1, null, null, 10140)
  const verify = () => releasedStride({ cast }, row, story, false)
  assert.deepEqual(
    [...verify()],
    [
      ['party-member-1', 9],
      ['party', 9],
    ],
  )
  for (const [slot, frame] of [
    [1, 9],
    [3, 10],
  ]) {
    const native = story.events[slot].state
    const correct = native.frame
    native.frame = frame
    assert.throws(verify, assert.AssertionError)
    native.frame = correct
  }
  const solo = { ...row, cast: row.cast.slice(1) }
  const leader = { cast: cast.slice(1) }
  assert.throws(() => releasedStride(leader, solo, story, false), assert.AssertionError)
  const checkSolo = () => releasedStride(leader, solo, story, false, 1)
  assert.deepEqual([...checkSolo()], [['party', 9]])
  story.events[2].tick++
  assert.throws(checkSolo, assert.AssertionError)
  story.events[2].tick--
  row.cast[0].frame = 10
  assert.throws(verify, assert.AssertionError)
})

import { hallExitClear, wine } from './capital-wine.mjs'
import { verifyHallExit } from './capital-wine-compare.mjs'

test('the wine route waits outside both patrol crossings before the first key', () => {
  const leg = wine.walks.find((q) => q.id === 'front-yard')
  const path = [leg.start]
  for (const [key, count] of leg.holds) {
    const [dx, dy] = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0] }[key]
    for (let i = 0; i < count; i++) {
      const [x, y] = path.at(-1)
      path.push([x + dx, y + dy])
    }
  }
  assert.deepEqual(path.at(-1), [77, 7])
  // L15732 passes through the old route. L15728 crossed the revised one at
  // [67, 11.25] on the 14th tick. Neither obstacle can be walked through.
  assert(!path.some(([col, row]) => col >= 56 && col <= 67 && (row === 9 || row === 10)))
  const trace = {
    events: [{ scene: 's118', kind: 'actor', id: 'e2164', order: 1 }],
    inputs: [{ type: 'keydown', key: leg.holds[0][0], order: 2 }],
  }
  const host = {
    window: {
      __routeReadActor: (scene, id) => {
        assert.deepEqual([scene, id], ['s118', 'e2164'])
        return trace.events[0].state
      },
    },
  }
  const ready = runInNewContext(`(${hallExitClear})`, host)
  for (const engine of ['game', 'reforge']) {
    const game = engine === 'game'
    for (const [x, y, open] of [
      [62.5, 10, true],
      [67, 13, false],
      [67, 11.25, false],
      [67, 11, true],
      [66, 10.5, false],
      [66, 12.75, false],
      [66, 13, true],
    ]) {
      const position = game ? [16 * (x - y), 8 * (x + y)] : [x, y, 0]
      trace.events[0].state = { visible: true, state: 2, position }
      assert.equal(ready(engine), open)
      if (open) verifyHallExit(trace, game)
      else assert.throws(() => verifyHallExit(trace, game), assert.AssertionError)
    }
  }
})

import { checkSleepingExit } from './capital-residents.mjs'

// Reduced from the e1800 auto loop on the 114/115 river crossing. Visit
// numbers restart in the collector, while the runtime session stays live.
test('a hidden street resident cancels its existing gate on exit across two live traces', () => {
  const entity = 'e1800'
  const scene = 's100'
  const owner = { entity, epoch: 345, sceneSession: 's100:61', activityId: 1463, aborted: false }
  const lifecycle = { sceneSession: owner.sceneSession, activations: [owner] }
  const occurrence = { id: 122746, self: { scene, entity }, timing: 'auto', path: ['initial', 0] }
  const run = { occurrence, runId: 1480, runnerId: 1481, activityId: owner.activityId }
  const gate = { ...run, scene, signalActivityId: owner.activityId, gateId: 37845 }
  const wait = { ...gate, phase: 'gate-wait', sceneVisit: 6, order: 40537 }
  const before = { scene, sceneVisit: 6, tick: 14164, lifecycle }
  const first = { ...before, sceneVisit: 1 }
  const reject = {
    ...gate,
    phase: 'gate-rejected',
    order: 2947,
    sceneVisit: 1,
    tick: 14178,
    aborted: true,
    lifecycle: { ...lifecycle, activations: [{ ...owner, aborted: true }] },
  }
  const change = { scene: 's114', sceneVisit: 2, tick: 14178, order: 3007 }
  const end = {
    ...run,
    ...change,
    phase: 'run-ended',
    order: 3036,
    aborted: true,
    resolved: false,
    lifecycle: { sceneSession: 's114:62', activations: [] },
  }
  function check(...events) {
    const story = { gameRestores: [], restoreCommits: [], causes: [first, ...events] }
    bindSuzhouEntry(story, {}, 0, { causes: [wait, before] })
    checkSleepingExit(story, entity)
  }
  check(reject, change, end)
  for (const events of [
    [change, end],
    [{ ...reject, gateId: 37846 }, change, end],
    [{ ...reject, phase: 'gate-ready' }, change, end],
    [reject, change, { ...end, runnerId: 1483 }],
    [reject, change, { ...end, resolved: true }],
  ])
    assert.throws(() => check(...events), assert.AssertionError)
})

import { forestStop } from './capital-forest-compare.mjs'

// 118, last step and release. The same route can begin on opposite feet
// after different counts of free idle updates in the garden.
test('the forest handoff compares the standing frame while retaining both native strides', () => {
  const landing = (phase, offset, raised, settled) => {
    const positions = [
      [624, 808],
      [672, 832],
    ]
    const step = {
      frame: 1938,
      tick: 16088,
      order: 29646,
      phase,
      offset,
      raw: [raised, raised],
      frames: [4, 4],
    }
    const stop = { tick: 16089, order: 29699, before: phase, after: settled }
    const stride = { steps: [step], idle: [stop] }
    const release = { type: 'keyup', key: 'ArrowLeft', order: 29677 }
    const party = { position: positions[0], walking: false, facing: 'left' }
    const change = {
      kind: 'actor',
      id: 'party',
      scene: 's139',
      order: 29700,
      tick: stop.tick,
      before: { ...party, walking: true },
      state: party,
    }
    const story = {
      inputs: [release],
      events: [change],
      final: { tick: stop.tick, actors: { party } },
    }
    const r = {
      route: { legs: [{ replay: { steps: [{ key: 'ArrowLeft' }] } }] },
      markers: { end: { frameId: 1944 } },
    }
    const cast = positions.map((position, i) => ({
      id: i ? 'party-member-1' : 'party',
      position,
      frame: 3,
    }))
    const rows = [{ id: 1944, lit: true, cast }]
    const parked = { walking: false, phase: settled, frames: [raised, raised] }
    const verify = () =>
      forestStop({ r, story, rows }, stride, [
        's139',
        positions,
        1,
        1,
        { source: 'input', frames: [4, 4] },
        parked,
      ])
    const value = verify()
    cast[1].frame = raised
    assert.throws(verify, assert.AssertionError)
    cast[1].frame = 3
    parked.phase = settled ^ 2
    assert.throws(verify, assert.AssertionError)
    parked.phase = settled
    stride.idle.length = 0
    assert.throws(verify, assert.AssertionError)
    return value
  }
  const expected = { walking: false, phase: 2, frames: [3, 3] }
  assert.deepEqual(landing(1, 0, 4, 2), expected)
  assert.deepEqual(landing(3, 2, 5, 0), expected)
})
