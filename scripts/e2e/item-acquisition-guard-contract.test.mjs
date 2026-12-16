import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertItemGuardRepeats,
  assertItemGuardSeed,
  verifyCollectedSeed,
} from './item-acquisition-guard-contract.mjs'

// Serialized recording DTOs exercise the offline verifier, not a simulated game or runtime.
function recording() {
  const before = {
    position: { sceneId: 's017', pos: { col: 70, row: -17, height: 0 }, facing: 'right' },
    world: {
      money: 550,
      inventory: ['67', '68', '69', '70', '71'].map((itemId) => ({ itemId, count: 1 })),
    },
  }
  const trace = { causes: [], pages: [], worldRenders: [], events: [], inputs: [] }
  const ranges = [0, 20].map((startOrder, index) => {
    const runId = 53 + index * 3
    trace.inputs.push(
      ...['keydown', 'keyup', 'keydown', 'keyup'].map((type, i) => ({
        order: startOrder + [1, 2, 11, 12][i],
        key: 'Enter',
        type,
        repeat: false,
      })),
    )
    trace.causes.push(
      {
        order: startOrder + 3,
        phase: 'run-started',
        runId,
        author: { scene: 's017', entity: 'e263', channel: 'trigger' },
      },
      {
        order: startOrder + 6,
        phase: 'dialogue-presentation',
        source: 'draw',
        slots: [{ owner: { runId }, pageTextIds: ['dlg.12222'], visibleText: '一个空箱子．．' }],
      },
      { order: startOrder + 13, phase: 'run-ended', runId, resolved: true, aborted: false },
    )
    trace.pages.push({ order: startOrder + 7, page: { pageTextIds: ['dlg.12222'] } })
    trace.worldRenders.push({ order: startOrder + 5 })
    trace.events.push({
      order: startOrder + 8,
      throughOrder: startOrder + 14,
      kind: 'actor-render',
      id: 'e263',
      scene: 's017',
      state: { visible: true, drawStatus: 'drawn', frame: 1, facing: 'down' },
    })
    return { startOrder, endOrder: startOrder + 14 }
  })
  return {
    trace,
    entity: 'e263',
    ranges,
    before,
    after: structuredClone(before),
    locale: { 'dlg.12222': '一个空箱子．．' },
  }
}

test('empty acquisition recording needs native dispatch, original painted prompt and preserved open pose', () => {
  assert.deepEqual(
    assertItemGuardRepeats(recording()).map(({ runId, nativeKeys, painted }) => [
      runId,
      nativeKeys,
      painted,
    ]),
    [
      [53, 4, [6]],
      [56, 4, [26]],
    ],
  )
  const corruptions = [
    [
      (r) => {
        r.trace.inputs = []
      },
      /native keys/,
    ],
    [
      (r) => {
        r.trace.causes = r.trace.causes.filter((e) => e.phase !== 'run-started')
      },
      /exactly one real trigger/,
    ],
    [
      (r) => {
        r.trace.causes = r.trace.causes.filter((e) => e.phase !== 'dialogue-presentation')
      },
      /actual renderer/,
    ],
    [
      (r) => {
        r.trace.pages[0].page.pageTextIds = ['dlg.1895']
      },
      /original empty prompt/,
    ],
    [
      (r) => {
        r.trace.events[0].state.frame = 0
      },
      /opened pose/,
    ],
    [
      (r) => {
        r.trace.worldRenders = []
      },
      /actual world render/,
    ],
    [
      (r) => {
        r.trace.causes[2].aborted = true
      },
      /empty search aborted/,
    ],
  ]
  for (const [corrupt, message] of corruptions) {
    const candidate = recording()
    corrupt(candidate)
    assert.throws(() => assertItemGuardRepeats(candidate), message)
  }
})

test('unchanged final inventory cannot conceal a repeated grant or opening effect', () => {
  for (const kind of ['giveItem', 'giveMoney', 'playSound', 'setEntityFrame', 'setEntityFacing']) {
    const candidate = recording()
    candidate.trace.causes.splice(1, 0, {
      order: 4,
      phase: 'leaf-completed',
      runId: 53,
      occurrence: { command: { command: { kind } } },
    })
    const reason =
      kind === 'giveItem' || kind === 'giveMoney'
        ? /repeat executed a reward/
        : /empty search reopened/
    assert.throws(() => assertItemGuardRepeats(candidate), reason)
  }
})

test('collected visible herb requires observed hidden renders and zero repeat dispatches', () => {
  const candidate = recording()
  candidate.entity = 'e233'
  candidate.before = {
    position: { sceneId: 's016', pos: { col: 44, row: -11, height: 0 }, facing: 'left' },
    world: { money: 550, inventory: [{ itemId: '99', count: 1 }] },
  }
  candidate.after = structuredClone(candidate.before)
  candidate.trace.causes = []
  candidate.trace.pages = []
  candidate.trace.inputs = candidate.trace.inputs.filter((e) => e.order % 20 <= 2)
  for (const event of candidate.trace.events) {
    event.id = 'e233'
    event.scene = 's016'
    event.state = { visible: false, drawStatus: 'not-drawn' }
  }
  assert.deepEqual(
    assertItemGuardRepeats(candidate).map(({ nativeKeys, hiddenDraws }) => [
      nativeKeys,
      hiddenDraws,
    ]),
    [
      [2, 1],
      [2, 1],
    ],
  )
  const respawned = structuredClone(candidate)
  respawned.trace.events[0].state = { visible: true, drawStatus: 'drawn' }
  assert.throws(() => assertItemGuardRepeats(respawned), /respawned or was drawn/)
  const retriggered = structuredClone(candidate)
  retriggered.trace.causes.push({ phase: 'run-started', order: 5, author: { channel: 'trigger' } })
  assert.throws(() => assertItemGuardRepeats(retriggered), /dispatched another trigger/)
  const moved = structuredClone(candidate.before)
  moved.position.pos.col++
  assert.throws(() => assertItemGuardSeed(moved, 'e233'), /actual normal-route interaction/)
})

test('an empty search must resolve, even when the runner was not aborted', () => {
  const attempt = recording()
  attempt.trace.causes[2].resolved = false
  assert.throws(() => assertItemGuardRepeats(attempt), /empty search did not resolve/)
})

test('a matching string from another page cannot prove the empty prompt', () => {
  const attempt = recording()
  attempt.trace.causes[1].slots[0].pageTextIds = ['dlg.1895']
  assert.throws(() => assertItemGuardRepeats(attempt), /actual renderer/)
})

test('the empty prompt needs its own native confirmation', () => {
  const missing = recording()
  missing.trace.inputs.splice(2, 2)
  assert.throws(() => assertItemGuardRepeats(missing), /native keys/)
})

test('a confirmation that precedes the empty prompt cannot consume it', () => {
  const early = recording()
  early.trace.inputs[2].order = 4
  assert.throws(() => assertItemGuardRepeats(early), /before confirmation/)
})

// 008 chest on the normal route. The restored repeat is a separate run.
test('a native acquisition seed requires the same trigger to succeed before capture', () => {
  const { before } = recording()
  const seed = { entity: 'e263', captureOrder: 5823 }
  const start = {
    order: 5741,
    phase: 'run-started',
    runId: 1,
    author: { scene: 's017', entity: seed.entity, channel: 'trigger' },
  }
  const end = { order: 5816, phase: 'run-ended', runId: 1, aborted: false, resolved: true }
  const events = [
    { kind: 'actor', id: 'party', order: 5740, scene: 's017', state: { position: [70, -17, 0] } },
  ]
  const check = (finish) => verifyCollectedSeed({ causes: [start, finish], events }, seed, before)
  assert.equal(check(end).emptyText, 'dlg.12222')
  assert.throws(() => check({ ...end, resolved: false }), /acquisition did not resolve/)
  assert.throws(() => check({ ...end, order: 5824 }), /captured before acquisition finished/)
  assert.throws(() => check({ ...end, runId: 2 }), /acquisition lacks its unique completion/)
})
