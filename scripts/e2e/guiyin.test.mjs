import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { stride } from './baihe-bead-party.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { guiyinMain } from './guiyin-chapter.mjs'
import { guideSequence, verifyGuideClip } from './guiyin-guide-cast.mjs'
import { hillside } from './guiyin-hillside.mjs'
import { ridge } from './guiyin-ridge.mjs'
import { tunnel } from './guiyin-tunnel.mjs'
import { formation } from './jade-gate-party.mjs'
import { visibleOpening } from './story-battle-split.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { stationaryContact } from './suzhou-cave-returns.mjs'
import { bindSuzhouEntry } from './suzhou-stage-entry.mjs'

test('a late recorder can anchor the opening at zero only for the original submitted picture', () => {
  const marker = { id: 0, pixels: 'altar' }
  const first = { captureFrame: 0, native: 0, pixels: 'altar' }
  const start = (sample) => visibleOpening(3702.5, 3753.2, marker, sample, 'game')
  assert.equal(start(first), 3753.2)
  assert.equal(visibleOpening(2647.5, 2610.4, marker, first, 'reforge'), 2647.5)
  for (const change of [{ captureFrame: 1 }, { native: 1 }, { pixels: 'black' }])
    assert.throws(() => start({ ...first, ...change }), /initial native picture/)
})

// At the horizontal tie on step 86, e1409 can move left immediately or
// turn into a wall and start one beat later. Both landings were recorded.
test('the ridge bend keeps the rear companion clear under both pursuit outcomes', () => {
  const { steps } = fixedRoutePlan('game', ridge.walks[1])
  const history = steps.slice(86, 90).map(({ to, key }) => ({
    pos: to,
    dir: ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight'].indexOf(key),
  }))
  assert.deepEqual(history.at(-1), { pos: [1072, 728], dir: 3 })
  // The upper cells in row 45 and lower cells in row 46 are passable.
  const cells = {
    45: { 32: { upper: 0 }, 33: { upper: 0 } },
    46: { 32: { lower: 0 }, 33: { lower: 0 } },
  }
  const events = new Map([['e1409', [{ order: 1, state: { state: 2 } }]]])
  function rear(trail, position) {
    const actors = new Map([['e1409', { visible: true, position }]])
    const [party] = formation(trail, { cells }, { actors, order: 2 }, true, events)
    return party[2]
  }
  for (const guard of [
    [1080, 732],
    [1088, 736],
  ])
    assert.deepEqual(rear(history, guard), [1056, 736])
  const late = [...history.slice(0, -1), { pos: [1072, 712], dir: 2 }, { pos: [1088, 720], dir: 3 }]
  assert.deepEqual(rear(late, [1072, 728]), [1056, 720])
  assert.deepEqual(rear(late, [1080, 732]), [1072, 728])
})

// Reduced from e1307 at the crossing. The player is still on [139,63].
// The half-step reaches contact while the next direction is already held.
test('a blocked turn followed by contact spends the chase beat and settles the foot only once', () => {
  const sceneVisit = 5
  const tick = 495
  const lock = { kind: 'control', state: false, order: 37694, sceneVisit, tick }
  const move = {
    kind: 'actor',
    id: 'e1307',
    source: 'commit:meta.entity.pos',
    sceneVisit,
    tick,
    order: 37673,
    before: { position: [139.5, 64.5, 0] },
    state: { position: [139.5, 64, 0] },
  }
  const story = {
    gameRestores: [],
    restoreCommits: [],
    events: [{ kind: 'control', state: true, sceneVisit, order: 37000 }, move, lock],
    inputs: [{ order: 37649, key: 'ArrowDown', type: 'keydown', trusted: true, repeat: false }],
    causes: [
      {
        phase: 'cadence',
        sceneVisit,
        order: 37656,
        before: { tick: 494 },
        after: { tick },
        frozen: false,
      },
    ],
  }
  bindSuzhouEntry(story, { world: {} }, 2)
  const resolve = () => stationaryContact(story, lock, move.id, [139, 63])
  const contact = resolve()
  assert.deepEqual(contact, { preempt: false, blockedFacing: 0 })
  const fights = [
    { ...contact, visit: sceneVisit, tick, turn: 37696, actor: { nSpriteFrames: 3 }, id: move.id },
  ]
  const beats = caveBeats(story, false, fights)
  assert.deepEqual(beats.get(sceneVisit), [{ tick, order: 37656 }])
  const clock = clocks(story, false, beats)
  const gait = stride(clock, [{ pass: { scene: 's065', sceneVisit } }], fights)
  assert.equal(gait.advance(37696, false), 0)
  assert.equal(clock.phase, 0)
  assert.equal(gait.facingChanges.get(37696), 0)
  move.state.position = [139.5, 64.5, 0]
  assert.throws(resolve, /illegal post-step contact/)
  story.events.splice(1, 1)
  assert.deepEqual(resolve(), { preempt: true })
  assert.equal(caveBeats(story, false, [{ ...fights[0], preempt: true }]).size, 0)
})

test('the guide has to turn back on screen before the repeat input and the final save', () => {
  const poses = ['up', 'right', 'right', 'up', 'right', 'up'].map((facing, i) => ({
    facing,
    order: 100 + i * 10,
    frame: 70 + i,
    atMs: i * 100,
    painted: true,
    ink: i === 1 || i === 4,
  }))
  const pages = [68, 69, 70, 71, 74].map((readyFrame) => ({ readyFrame }))
  const check = (frames = poses, ask = 135, end = 75) =>
    guideSequence(frames, [{ ask: 108 }, { ask }], pages, end)
  assert.deepEqual(
    check().map((q) => q.frame),
    [70, 71, 73, 74, 75],
  )
  assert.throws(() => check(poses.filter((q) => q.frame !== 73)), /both interactions/)
  assert.throws(() => check(poses.map((p, i) => ({ ...p, painted: i !== 3 }))), /both interactions/)
  assert.throws(() => check(poses, 129), /repeat input/)
  assert.throws(() => check(poses, 135, 74), /terminal marker/)
})

// An extra capture tick at [37,19] moved e1514 into contact on step 4.
// Check planned cuts against the map before starting a recording. The
// live comparator still checks the actual motion and every encounter.
test('the mountain walks keep the checkpoint and readback outside pursuit range', () => {
  function exposed({ scene, position: [x, y] }) {
    const url = new URL(`../../projects/pal/content/scenes/${scene}.json`, import.meta.url)
    const { entities } = JSON.parse(readFileSync(url, 'utf8'))
    return entities
      .filter(
        ({ pos, hostile }) =>
          hostile?.chase &&
          Math.max(Math.abs(x - pos.col), Math.abs(y - pos.row)) < hostile.chase.range,
      )
      .map((e) => e.id)
  }
  for (const [spec, , kind] of guiyinMain) {
    if (kind !== 'hike') continue
    for (const end of [spec.end, spec.freshStep.completion])
      assert.deepEqual(exposed(end), [], spec.fragment)
  }
  const [first] = fixedRoutePlan('reforge', hillside.walks[0]).steps
  assert.deepEqual(fixedRoutePlan('reforge', tunnel.freshStep).steps, [first])
  const pass = hillside.walks[0].completion
  assert.deepEqual(exposed(pass), ['e1514'])
  assert.deepEqual(
    fixedRoutePlan('reforge', hillside.walks[1]).steps[0].from.slice(0, 2),
    pass.position,
  )
})

test('a clipped guide still needs a submitted idle pose on the pass and after restore', () => {
  const idle = { facing: 'up', painted: false, ink: false }
  const check = (samples) => guideSequence(samples, [], [], 0)
  assert.deepEqual(check([idle, { ...idle, painted: true }]), [idle])
  assert.throws(() => check([]), /must be idle/)
  assert.throws(() => check([idle, { ...idle, facing: 'right' }]), /must be idle/)
})

test('the guide can enter the native queue one beat before the first visible pixel', () => {
  const rect = [1335, 679, 19, 48]
  const at = (y, status, painted) => verifyGuideClip(status, painted, rect, { x: 1072, y })
  at(736, 'not-drawn', false)
  at(728, 'drawn', false)
  at(720, 'drawn', true)
  assert.throws(() => at(728, 'not-drawn', false), /native queue/)
  assert.throws(() => at(728, 'drawn', true), /visible pixels/)
  assert.throws(() => at(720, 'drawn', false), /visible pixels/)
})
