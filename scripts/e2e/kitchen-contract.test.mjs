import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertKitchenDialogue,
  assertKitchenTrace,
  kitchenEndPresented,
  kitchenHandoffReady,
} from './kitchen-contract.mjs'

const fixture = ({ bootstrapPlacement = false, earlyAuntChange } = {}) => {
  const contract = {
    rows: [56, 57, 58, 145, 146, 148, 149, 150, 152, 153, 155, 156, 126, 127].map((n) => ({
      id: `dlg.${n}`,
      text: `line${n}`,
      speaker: n < 100 || n === 126 || n === 127 ? 'aunt' : 'taoist',
    })),
    locale: {},
  }
  const trace = {
    events: [],
    pages: [],
    frames: [],
    worldRenders: [],
    causes: [],
    errors: [],
    overflow: false,
  }
  let order = 0
  const append = (list, value) =>
    list.push({ seq: list.length, order: order++, atMs: order, sample: order, ...value })
  let position = [1168, 1368],
    before = { position, visible: true, facing: 'right', walking: true, stepFrame: 3 }
  append(trace.events, {
    kind: 'actor',
    scene: 's003',
    id: 'party',
    source: 'render:world',
    before: null,
    state: before,
  })
  let auntBefore = {
    position: bootstrapPlacement ? [1000, 1000] : [1136, 1624],
    facing: 'down',
    visible: true,
  }
  append(trace.events, {
    kind: 'actor',
    scene: 's003',
    id: 'e56',
    source: 'render:world',
    before: null,
    state: auntBefore,
  })
  if (bootstrapPlacement) {
    const state = { ...auntBefore, position: [1136, 1624] }
    append(trace.events, {
      kind: 'actor',
      scene: 's003',
      id: 'e56',
      source: 'commit:entity.pos',
      before: auntBefore,
      state,
    })
    auntBefore = state
  }
  const stairs = { startOrder: order - 1 }
  for (let i = 0; i < 12; i++) {
    position = position.map((n) => n + (i % 2 ? 6 : 10))
    const state = { position, visible: true, facing: 'right', walking: true, stepFrame: i % 4 }
    append(trace.events, {
      kind: 'actor',
      scene: 's003',
      id: 'party',
      source: 'commit:applyRawOpcode',
      before,
      state,
    })
    append(trace.frames, {
      engine: 'game',
      source: 'render:party-frame',
      frame: {
        scene: 's003',
        position,
        facing: 'right',
        walking: true,
        layer: 0,
        sprite: 2,
        stepFrame: i % 4,
        frameIndex: 9 + [0, 1, 0, 2][i % 4],
        frame: { width: 20, height: 30 },
      },
    })
    before = state
  }
  stairs.endOrder = order
  if (earlyAuntChange) {
    const state = {
      ...auntBefore,
      ...(earlyAuntChange === 'move' ? { position: [1144, 1624] } : { visible: false }),
    }
    append(trace.events, {
      kind: 'actor',
      scene: 's003',
      id: 'e56',
      source: 'commit:entity.pos',
      before: auntBefore,
      state,
    })
    auntBefore = state
  }
  for (const row of contract.rows) {
    append(trace.pages, {
      engine: 'game',
      scene: ['dlg.126', 'dlg.127'].includes(row.id) ? 's001' : 's003',
      page: { instance: order, lines: [row.text], title: row.speaker },
    })
    if (row.id === 'dlg.58') {
      for (const position of [
        [1008, 1560],
        [1088, 1520],
        [1008, 1480],
      ]) {
        const state = { position, facing: 'left', visible: true }
        append(trace.events, {
          kind: 'actor',
          scene: 's003',
          id: 'e56',
          source: 'commit:npcWalkTo',
          before: auntBefore,
          state,
        })
        auntBefore = state
      }
      append(trace.events, {
        kind: 'progress',
        state: { money: 500, persistent: { e19: { state: 2 }, e20: { state: 0 } } },
      })
      append(trace.events, {
        kind: 'actor',
        scene: 's003',
        id: 'e56',
        source: 'commit:applyRawOpcode',
        before: auntBefore,
        state: { ...auntBefore, visible: false },
      })
    }
    if (row.id === 'dlg.153')
      append(trace.events, {
        kind: 'progress',
        state: { money: 500, persistent: { e20: { state: 1 } } },
      })
  }
  trace.final = {
    scene: 's001',
    control: true,
    money: 500,
    actors: { e19: { visible: true, facing: 'up' }, e20: { visible: true } },
    persistent: { e56: { state: 0 } },
  }
  trace.presented = {
    ...structuredClone(trace.final),
    renderEvidence: {
      actors: {
        e19: { frame: 6, frameSource: 'drawn', drawStatus: 'drawn' },
        e20: { frame: 0, frameSource: 'drawn', drawStatus: 'drawn' },
      },
    },
  }
  return { trace, contract, stairs }
}
test('003 synthetic Game timeline validates fourteen rows, twelve committed/drawn fragments and strict end', () => {
  const { trace, contract, stairs } = fixture()
  assert.equal(assertKitchenTrace(trace, 'game', contract, stairs).status, 'passed')
})
test('003 causal receipts share the actual order; dropping a receipt cannot pass', () => {
  const { trace, contract, stairs } = fixture()
  const last = [...trace.events, ...trace.pages, ...trace.frames]
    .sort((a, b) => a.order - b.order)
    .at(-1)
  trace.causes.push({ seq: 0, order: last.order + 1, atMs: last.atMs + 1, kind: 'cause' })
  trace.causes.push({ seq: 1, order: last.order + 2, atMs: last.atMs + 2, kind: 'cause' })
  assert.equal(assertKitchenTrace(trace, 'game', contract, stairs).status, 'passed')
  trace.causes.shift()
  trace.causes[0].seq = 0
  assert.throws(() => assertKitchenTrace(trace, 'game', contract, stairs), /global order gap/)
})
test('003 bootstrap aunt placement remains in full continuity but is outside the admitted story phase', () => {
  const { trace, contract, stairs } = fixture({ bootstrapPlacement: true })
  const before = structuredClone(trace)
  assert.equal(assertKitchenTrace(trace, 'game', contract, stairs).status, 'passed')
  assert.deepEqual(trace, before, 'oracle must not remove bootstrap observations')
  assert(
    trace.events.some(
      (e) => e.id === 'e56' && e.source === 'commit:entity.pos' && e.order <= stairs.startOrder,
    ),
  )
})
test('003 still rejects real aunt motion or hiding after admission but before the initial instruction ends', () => {
  for (const earlyAuntChange of ['move', 'hide']) {
    const { trace, contract, stairs } = fixture({ bootstrapPlacement: true, earlyAuntChange })
    assert.throws(
      () => assertKitchenTrace(trace, 'game', contract, stairs),
      earlyAuntChange === 'move'
        ? /aunt moved before finishing/
        : /aunt hidden before real kitchen route/,
    )
  }
})
function removeEntry(trace, stairs, stream, index) {
  const [removed] = stream.splice(index, 1)
  for (const list of [trace.events, trace.pages, trace.frames]) {
    list.forEach((e, i) => {
      e.seq = i
      if (e.order > removed.order) e.order--
    })
  }
  if (stairs.endOrder > removed.order) stairs.endOrder--
}
test('003 rejects a dropped movement after renumbering and reconnecting the actor history', () => {
  const { trace, contract, stairs } = fixture()
  trace.events[3].before = trace.events[2].before
  removeEntry(trace, stairs, trace.events, 2)
  assert.throws(
    () => assertKitchenTrace(trace, 'game', contract, stairs),
    /twelve authored fragments/,
  )
})
test('003 rejects broken actor continuity even with every movement present', () => {
  const { trace, contract, stairs } = fixture()
  trace.events[3].before = trace.events[2].before
  assert.throws(
    () => assertKitchenTrace(trace, 'game', contract, stairs),
    /lost kitchen actor continuity/,
  )
})
test('003 rejects idle sliding, the wrong frame or layer, and a missing draw after renumbering', () => {
  for (const [patch, reason] of [
    [{ walking: false }, /slid in standing pose/],
    [{ frameIndex: 9 }, /not the walking cycle/],
    [{ layer: 8 }, { actual: 8, expected: 0 }],
  ]) {
    const { trace, contract, stairs } = fixture()
    Object.assign(trace.frames[1].frame, patch)
    assert.throws(() => assertKitchenTrace(trace, 'game', contract, stairs), reason)
  }
  const { trace, contract, stairs } = fixture()
  removeEntry(trace, stairs, trace.frames, 1)
  assert.throws(() => assertKitchenTrace(trace, 'game', contract, stairs), /fragment never drawn/)
})
test('003 rejects constant legal phase/idle index and drawn phase unrelated to committed gait', () => {
  for (const allConstant of [true, false]) {
    const { trace, contract, stairs } = fixture()
    if (allConstant) {
      for (const event of trace.events.filter((e) => e.id === 'party')) {
        event.state.stepFrame = 0
        if (event.before) event.before.stepFrame = 0
      }
      for (const event of trace.frames) Object.assign(event.frame, { stepFrame: 0, frameIndex: 9 })
    } else {
      Object.assign(trace.frames[0].frame, { stepFrame: 1, frameIndex: 10 })
    }
    assert.throws(
      () => assertKitchenTrace(trace, 'game', contract, stairs),
      allConstant ? /phases did not rotate/ : /drawn stair phase differs/,
    )
  }
})
test('003 gait contract accepts actual modulo-four phase rotation without fixing its starting phase', () => {
  const { trace, contract, stairs } = fixture()
  for (const e of trace.events.filter((e) => e.id === 'party')) {
    e.state.stepFrame = (e.state.stepFrame + 2) % 4
  }
  for (const e of trace.frames) {
    e.frame.stepFrame = (e.frame.stepFrame + 2) % 4
    e.frame.frameIndex = 9 + [0, 1, 0, 2][e.frame.stepFrame]
  }
  assertKitchenTrace(trace, 'game', contract, stairs)
})
test('003 waits for actual hall-to-kitchen handoff; arrival/control alone is insufficient', () => {
  const state = {
    scene: 's003',
    control: true,
    persistent: { e56: { state: 0 }, e19: { state: 2 } },
  }
  assert.equal(kitchenHandoffReady({ final: state }), true)
  for (const s of [
    { ...state, persistent: { e56: { state: 2 }, e19: { state: 0 } } },
    { ...state, persistent: { e56: { state: 2 }, e19: { state: 2 } } },
    { ...state, scene: 's001' },
    { ...state, control: false },
  ])
    assert.equal(kitchenHandoffReady({ final: s }), false)
})
test('003 rejects replay, missing/reordered row, wrong speaker and premature late shout207', () => {
  for (const [corrupt, reason] of [
    [
      (pages) => pages.push({ ...pages[0], page: { ...pages[0].page, instance: 999 } }),
      /replayed rendered cue/,
    ],
    [(pages) => pages.splice(1, 1), /missing.*rendered row/],
    [
      (pages) => {
        pages[0].page.title = 'wrong'
      },
      /wrong speaker for dlg.56/,
    ],
    [
      (pages) => {
        pages[0].page.lines = ['late shout207']
      },
      /unexpected displayed 003 line/,
    ],
  ]) {
    const { trace, contract } = fixture()
    corrupt(trace.pages)
    assert.throws(() => assertKitchenDialogue(trace, 'game', contract), reason)
  }
})
test('003 controls alone do not finish before both kitchen actors and aunt handoff are painted', () => {
  const { trace } = fixture()
  assert.equal(kitchenEndPresented(trace), true)
  for (const corrupt of [
    (f) => {
      f.control = false
    },
    (f) => {
      f.actors.e20.visible = false
    },
    (f) => {
      f.persistent.e56.state = 2
    },
    (f) => {
      f.scene = 's003'
    },
  ]) {
    const final = structuredClone(trace.final)
    corrupt(final)
    assert.equal(kitchenEndPresented({ final, presented: trace.presented }), false)
  }
  for (const frame of [0, 7, null]) {
    const presented = structuredClone(trace.presented)
    presented.renderEvidence.actors.e19.frame = frame
    assert.equal(kitchenEndPresented({ final: trace.final, presented }), false)
  }
  assert.equal(kitchenEndPresented({ final: trace.final, presented: null }), false)
})
test('003 only accepts the current engine’s stair draws in the inn hall', () => {
  for (const [key, value] of [
    ['engine', 'reforge'],
    ['source', 'commit:applyRawOpcode'],
    ['scene', 's001'],
  ]) {
    const { trace, stairs, contract } = fixture()
    const row = trace.frames[1]
    if (key === 'scene') row.frame.scene = value
    else row[key] = value
    assert.throws(
      () => assertKitchenTrace(trace, 'game', contract, stairs),
      /stair draw provenance/,
    )
  }
})

test('003 requires a rendered aunt and dish even when their game state is visible', () => {
  const { trace } = fixture()
  for (const id of ['e20', 'e19']) {
    const { presented } = structuredClone(trace)
    const frame = presented.renderEvidence.actors[id]
    frame.drawStatus = 'culled'
    assert.equal(kitchenEndPresented({ ...trace, presented }), false)
    delete presented.renderEvidence.actors[id]
    assert.equal(kitchenEndPresented({ ...trace, presented }), false)
  }
})

test('003 growing text keeps the previous lines on the same rendered page', () => {
  const { trace, contract } = fixture()
  const [first, second] = trace.pages
  second.page.instance = first.page.instance
  const line = second.page.lines[0]
  second.page.lines.unshift(...first.page.lines)
  assert.equal(assertKitchenDialogue(trace, 'game', contract).get('dlg.57'), second.order)
  second.page.lines = [line]
  assert.throws(() => assertKitchenDialogue(trace, 'game', contract), /rendered page rolled back/)
})
test('003 requires the serving instruction on the kitchen page, not in the hall', () => {
  const { trace, contract } = fixture()
  trace.pages.at(-1).scene = 's003'
  assert.throws(() => assertKitchenDialogue(trace, 'game', contract), /wrong scene for dlg.127/)
})
