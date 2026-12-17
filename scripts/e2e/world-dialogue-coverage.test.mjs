import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compareWorldDialogueCast,
  inspectWorldDialogueCoverage,
} from './boss-entrances/world-dialogue-coverage.mjs'

function visit() {
  const scene = 's110'
  const actor = 'e2061'
  const cue = {
    scene,
    slot: 'top',
    speaker: null,
    portrait: null,
    portraitLayout: false,
    rows: [{ id: 'dlg.5863', ip: 16790, text: '两位吗？　请这边坐．．' }],
  }
  const view = {
    scene,
    kind: 'world-drawn',
    atMs: 0,
    order: 0,
    visible: true,
    camera: [816, 600],
    leader: [976, 712],
    actors: {
      [actor]: {
        asset: 198,
        position: [928, 688],
        facing: 'right',
        frame: 9,
        rect: [918, 648, 20, 47],
      },
    },
  }
  const frames = [1, 2, 3, 4].map((atMs, renderId) => ({
    scene,
    kind: 'world-render',
    atMs,
    renderId,
    order: renderId + 1,
    dialogue: renderId < 3,
    backdrop: { dark: false, textured: true },
    view: 0,
  }))
  return {
    phase: 'welcome',
    scene,
    start: 0,
    end: 5,
    expected: [cue],
    actors: [actor],
    events: [view, ...frames],
    draws: [
      {
        scene,
        atMs: 0.9,
        renderId: 0,
        slots: [
          {
            slot: 'top',
            speaker: null,
            portrait: null,
            portraitLayout: false,
            lines: ['两位吗？　请这边坐．．'],
          },
        ],
      },
      { scene, atMs: 3.9, renderId: 3, slots: [] },
    ],
    background: true,
    locale: {},
  }
}

test('a visible welcome with a complete native frame span carries its source cue and actor draw', () => {
  const proof = inspectWorldDialogueCoverage(visit())
  assert.deepEqual(proof.issues, [])
  assert.equal(proof.expectedPages, 1)
  assert.equal(proof.backdrop.checkedFrames, 3)
  assert.deepEqual(proof.cues[0].views[0].view.cast.e2061, [198, [928, 688], 'right', 9])
})

test('the original top slot rejects an otherwise identical welcome painted below', () => {
  const input = visit()
  input.draws[0].slots[0].slot = 'bottom'
  const { issues } = inspectWorldDialogueCoverage(input)
  assert.deepEqual(
    issues.map(({ issue }) => issue),
    ['wrong-drawn-dialogue-identity'],
  )
})

test('a single submitted black background fails even when the dialogue overlay is still painted', () => {
  const input = visit()
  input.events[2].backdrop = { dark: true, textured: false }
  const { issues } = inspectWorldDialogueCoverage(input)
  assert(
    issues.some(({ issue, at }) => issue === 'dialogue-background-hidden' && at.renderId === 1),
  )
})

test('missing native frames and unbound dialogue output reject the coverage receipt', () => {
  const input = visit()
  input.events.splice(2, 1)
  input.draws[0].renderId = 1
  const { issues } = inspectWorldDialogueCoverage(input)
  for (const required of ['missing-submitted-world-frame', 'unbound-dialogue-draw'])
    assert(issues.some(({ issue }) => issue === required))
})

test('a world draw without a submitted frame cannot witness the welcome pose', () => {
  const input = visit()
  input.events = input.events.filter(({ kind }) => kind === 'world-drawn')
  const { issues, cues } = inspectWorldDialogueCoverage(input)
  assert.deepEqual(cues[0].views, [])
  assert.deepEqual(
    issues.map(({ issue }) => issue),
    ['missing-key-actor-draw', 'missing-continuous-world-frames'],
  )
})

test('a dialogue render cannot reuse an older view after a new world submission', () => {
  const input = visit()
  const newer = structuredClone(input.events[0])
  newer.atMs = 1.5
  input.events.splice(2, 0, newer)
  for (const [order, event] of input.events.entries()) event.order = order
  input.events[4].view = newer.order
  input.events[5].view = newer.order
  const { issues } = inspectWorldDialogueCoverage(input)
  assert.deepEqual(
    issues.map(({ issue, at }) => [issue, at?.renderId]),
    [['missing-painted-dialogue-background', 1]],
  )
})

test('one actor turning for a single frame is still a failed comparison after the pose returns', () => {
  const input = visit()
  const original = inspectWorldDialogueCoverage(input)
  const wrong = structuredClone(input.events[0])
  wrong.atMs = 1.5
  wrong.actors.e2061.facing = 'down'
  wrong.actors.e2061.frame = 0
  const returned = structuredClone(input.events[0])
  returned.atMs = 2.5
  input.events.splice(2, 0, wrong)
  input.events.splice(4, 0, returned)
  for (const [order, event] of input.events.entries()) event.order = order
  input.events[3].view = wrong.order
  input.events[5].view = returned.order
  input.events[6].view = returned.order
  const candidate = inspectWorldDialogueCoverage(input)
  assert.deepEqual(candidate.issues, [])
  const result = compareWorldDialogueCast(original, candidate)
  assert.equal(result[0]?.issue, 'different-drawn-dialogue-formation')
  assert.deepEqual(
    result[0]?.actual.map(({ renderId }) => renderId),
    [0, 1, 2],
  )
})
