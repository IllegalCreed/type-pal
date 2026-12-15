import assert from 'node:assert/strict'
import test from 'node:test'
import { assertInnChoreography, assertInnEvidence, innSpeaker } from './inn-contract.mjs'

const TRIO = ['e59', 'e60', 'e61']
const INN_ROWS = [25, 27, 29, 30, 32, 33, 34, 36, 37, 38, 40, 41, 43, 45, 46, 47, 49, 50, 51, 53]
test('actor identity resolves actual actor name/locale or explicit speaker override, never hardcodes an aunt', () => {
  const actors = [
      { id: 'a', name: 'name.a' },
      { id: 'b', name: 'name.b' },
    ],
    locale = { 'name.a': '甲', 'name.b': '乙', speaker: '丙' }
  assert.equal(innSpeaker({ kind: 'actor', actor: 'b' }, actors, locale), '乙')
  assert.equal(
    innSpeaker({ kind: 'actor', actor: 'b', speakerOverride: 'speaker' }, actors, locale),
    '丙',
  )
  assert.equal(innSpeaker({ kind: 'narration' }, actors, locale), null)
  assert.throws(
    () => innSpeaker({ kind: 'actor', actor: 'unknown' }, actors, locale),
    /unknown inn actor/,
  )
  assert.throws(() => innSpeaker({ kind: 'actor', actor: 'b' }, actors, {}), /missing inn speaker/)
})
const fixtureContract = {
  hashes: {},
  locale: { 'speaker.fixture': '苗人头领' },
  rows: INN_ROWS.map((id) => ({ id: `dlg.${id}`, text: `row ${id}`, speaker: '苗人头领' })),
}
function evidenceFixture(engine = 'reforge') {
  const events = [],
    pages = [],
    timeline = [],
    previous = new Map()
  const add = (kind, value) => {
    const list = kind === 'page' ? pages : events
    const entry = {
      seq: list.length,
      order: timeline.length,
      sample: timeline.length,
      atMs: timeline.length * 100,
      ...value,
    }
    list.push(entry)
    timeline.push(entry)
    return entry
  }
  const actor = (id, position, visible, extra = {}) => {
    const value = {
      position: engine === 'game' ? position.slice(0, 2) : position,
      visible,
      facing: 'up',
      ...extra,
    }
    const e = add('event', {
      kind: 'actor',
      scene: 's003',
      sceneVisit: 1,
      id,
      source: 'commit:actual-write',
      before: previous.get(id) ?? null,
      state: value,
    })
    previous.set(id, value)
    return e
  }
  const counterpart = (id, state) => {
    const value = { id, state, visible: state === 2 }
    const e = add('event', {
      kind: 'roomActor',
      id,
      source: 'commit:actual-write',
      before: previous.get(id) ?? null,
      state: value,
    })
    previous.set(id, value)
    return e
  }
  const displayed = (ids) =>
    add('page', {
      engine,
      scene: 's003',
      sceneVisit: 1,
      page:
        ids === null
          ? null
          : engine === 'game'
            ? { instance: pages.length, lines: ids.map((id) => `row ${id}`), title: '苗人头领' }
            : {
                dialogueId: `fixture-${pages.length}`,
                cueIndex: 0,
                pageIndex: 0,
                pageStartedAtMs: timeline.length * 100,
                pageText: ids.map((id) => `row ${id}`).join('\n'),
                speaker: 'speaker.fixture',
              },
    })
  add('event', { kind: 'money', value: 0 })
  for (const id of TRIO) actor(id, [0, 0, 0], true)
  for (const id of ['e24', 'e25', 'e26']) counterpart(id, 0)
  for (const id of ['e54', 'e55', 'e73', 'e74'])
    actor(id, [0, 0, 0], true, {
      state: id === 'e54' || id === 'e55' ? 1 : 2,
      frame: 0,
      sprite: id === 'e54' || id === 'e73' ? 54 : 53,
    })
  for (const id of INN_ROWS) {
    displayed([id])
    if (id === 50) add('event', { kind: 'money', value: 500 })
    displayed(null)
    if (id === 30) for (const actorId of TRIO) actor(actorId, [1, 1, 0], true)
    if (id === 51) for (const actorId of TRIO) actor(actorId, [2, 2, 0], true)
  }
  for (const id of ['e54', 'e55', 'e73', 'e74'])
    actor(id, [0, 0, 0], id === 'e73' || id === 'e74', {
      state: id === 'e54' || id === 'e55' ? 0 : 1,
      frame: 1,
      sprite: id === 'e54' || id === 'e73' ? 54 : 53,
    })
  const endpoints =
    engine === 'game'
      ? [
          [1312, 1328],
          [1456, 1416],
          [1440, 1408],
        ]
      : [
          [124, 42, 0],
          [134, 43, 0],
          [133, 43, 0],
        ]
  for (const [index, id] of TRIO.entries()) {
    actor(id, [1, 1, 0], true)
    actor(id, endpoints[index], true)
    counterpart(`e${24 + index}`, 2)
    actor(id, endpoints[index], false)
  }
  return {
    trace: {
      events,
      pages,
      worldRenders: [],
      overflow: false,
      errors: [],
      final: { control: true, roomActors: ['e24', 'e25', 'e26'].map((id) => ({ id, state: 2 })) },
    },
    timeline,
    actor,
    displayed,
  }
}
function reindex(trace) {
  const timeline = [...trace.events, ...trace.pages].sort((a, b) => a.order - b.order)
  timeline.forEach((e, i) => {
    e.order = i
    e.atMs = i * 100
    e.sample = i
  })
  for (const list of [trace.events, trace.pages])
    list.forEach((e, i) => {
      e.seq = i
    })
}
test('complete rendered text, shared reward order and exact counterpart lifecycle pass on both engines', () => {
  for (const engine of ['game', 'reforge'])
    assert.equal(assertInnEvidence(evidenceFixture(engine).trace, engine, fixtureContract).rows, 20)
})
test('causal receipts participate in the one global order without hiding lost story events', () => {
  const { trace } = evidenceFixture('reforge')
  const timeline = [...trace.events, ...trace.pages]
  const at = 2
  const previous = timeline.find((event) => event.order === at - 1)
  for (const event of timeline) if (event.order >= at) event.order++
  trace.causes = [
    { kind: 'cause', seq: 0, order: at, atMs: previous.atMs, sample: previous.sample },
  ]
  assert.equal(assertInnEvidence(trace, 'reforge', fixtureContract).status, 'passed')
  trace.causes = []
  assert.throws(() => assertInnEvidence(trace, 'reforge', fixtureContract), /global order gap/u)
})
test('rendered cue replay, duplicate row and accumulated-page rollback cannot be ignored', () => {
  const replay = evidenceFixture()
  replay.displayed([32])
  assert.throws(
    () => assertInnEvidence(replay.trace, 'reforge', fixtureContract),
    /repeated\/replayed/,
  )
  const duplicate = evidenceFixture()
  duplicate.trace.pages[0].page.pageText += '\nrow 25'
  assert.throws(
    () => assertInnEvidence(duplicate.trace, 'reforge', fixtureContract),
    /duplicate line/,
  )
  const growth = evidenceFixture('game'),
    index = growth.trace.pages.findIndex((p) => p.page?.lines[0] === 'row 29')
  growth.trace.pages[index + 1].page = {
    ...growth.trace.pages[index].page,
    lines: ['row 29', 'row 30'],
  }
  growth.trace.pages[index + 2].page = { ...growth.trace.pages[index].page, lines: ['row 29'] }
  assert.throws(() => assertInnEvidence(growth.trace, 'game', fixtureContract), /rolled back/)
})
test('a new actual render instance cannot replay a complete cue without a null separator', () => {
  for (const engine of ['game', 'reforge']) {
    const { trace } = evidenceFixture(engine),
      first = trace.pages[0]
    trace.pages[1].page = structuredClone(first.page)
    if (engine === 'game') trace.pages[1].page.instance++
    else trace.pages[1].page.pageStartedAtMs++
    assert.throws(() => assertInnEvidence(trace, engine, fixtureContract), /repeated\/replayed/)
  }
})
test('same-instance progressive accumulation remains legal but metadata instance loss fails closed', () => {
  for (const engine of ['game', 'reforge']) {
    const { trace } = evidenceFixture(engine),
      page = structuredClone(trace.pages[0].page)
    if (engine === 'game') page.lines.push('row 27')
    else page.pageText += '\nrow 27'
    trace.pages[1].page = structuredClone(page)
    trace.pages[2].page = page
    assert.equal(assertInnEvidence(trace, engine, fixtureContract).status, 'passed')
    if (engine === 'game') delete trace.pages[2].page.instance
    else delete trace.pages[2].page.pageStartedAtMs
    assert.throws(() => assertInnEvidence(trace, engine, fixtureContract), /missing actual/)
  }
})
test('002 one rendered page cannot erase its first lines and continue with the next row', () => {
  for (const engine of ['game', 'reforge']) {
    const { trace } = evidenceFixture(engine)
    const [first, , next] = trace.pages
    trace.pages.splice(1, 1)
    next.page = {
      ...first.page,
      ...(engine === 'game' ? { lines: ['row 27'] } : { pageText: 'row 27' }),
    }
    reindex(trace)
    assert.throws(() => assertInnEvidence(trace, engine, fixtureContract), /rolled back/)
  }
})
test('missing/extra rows and wrong actual rendered speaker fail rather than inferred text IDs passing', () => {
  for (const kind of ['missing', 'extra', 'speaker']) {
    const { trace } = evidenceFixture()
    if (kind === 'missing') trace.pages[0].page = null
    if (kind === 'extra') trace.pages[0].page.pageText = 'extra line'
    if (kind === 'speaker') trace.pages[0].page.speaker = '李逍遥'
    assert.throws(
      () => assertInnEvidence(trace, 'reforge', fixtureContract),
      { missing: /missing\/reordered/, extra: /unexpected displayed/, speaker: /wrong speaker/ }[
        kind
      ],
    )
  }
})
test('money amount alone is insufficient: reward before thanks or after reward display fails', () => {
  for (const id of [49, 53]) {
    const { trace } = evidenceFixture(),
      cash = trace.events.find((e) => e.kind === 'money' && e.value === 500),
      page = trace.pages.find((p) => p.page?.pageText === `row ${id}`)
    cash.order = page.order - 0.5
    trace.events.sort((a, b) => a.order - b.order)
    reindex(trace)
    assert.throws(() => assertInnEvidence(trace, 'reforge', fixtureContract), /money not committed/)
  }
})
test('foreign, non-blocking, duplicate and delayed room states each fail', () => {
  for (const kind of ['foreign', 'wrong-state', 'repeat', 'late']) {
    const { trace } = evidenceFixture(),
      room = trace.events.find(
        (e) => e.kind === 'roomActor' && e.id === 'e24' && e.state.state === 2,
      )
    if (kind === 'foreign') room.id = 'e27'
    if (kind === 'wrong-state') room.state.state = 1
    if (kind === 'repeat') {
      trace.events.push({ ...room, order: room.order + 0.5, before: room.state })
      trace.events.sort((a, b) => a.order - b.order)
      reindex(trace)
    }
    if (kind === 'late') {
      const hide = trace.events.find(
        (e) => e.kind === 'actor' && e.id === 'e59' && !e.state.visible,
      )
      room.order = hide.order + 0.5
      trace.events.sort((a, b) => a.order - b.order)
      reindex(trace)
    }
    assert.throws(
      () => assertInnEvidence(trace, 'reforge', fixtureContract),
      {
        foreign: /lost actor continuity/,
        repeat: /wrong room counterpart lifecycle/,
        'wrong-state': /wrong room counterpart lifecycle/,
        late: /missing before/,
      }[kind],
    )
  }
})
test('removing an actual motion commit fails even after sequences/global order are maliciously rebased', () => {
  const { trace } = evidenceFixture(),
    mid = trace.events.findIndex(
      (e) => e.kind === 'actor' && e.id === 'e59' && e.before && e.state.position[0] === 1,
    )
  trace.events.splice(mid, 1)
  assert.throws(() => assertInnEvidence(trace, 'reforge', fixtureContract), /event gap/)
  reindex(trace)
  assert.throws(() => assertInnEvidence(trace, 'reforge', fixtureContract), /lost actor continuity/)
})
test('sampler-labeled movement and out-of-order event/page interleave fail', () => {
  const { trace } = evidenceFixture(),
    move = trace.events.find(
      (e) => e.kind === 'actor' && e.id === 'e59' && e.before && e.state.position[0] === 1,
    )
  move.source = 'render:world'
  assert.throws(() => assertInnEvidence(trace, 'reforge', fixtureContract), /not an actual commit/)
  move.source = 'commit:actual-write'
  trace.pages[0].order++
  assert.throws(() => assertInnEvidence(trace, 'reforge', fixtureContract), /global order/)
})
test('choreography preserves prior start, leader pause, reward interlude and final resumption', () => {
  for (const engine of ['game', 'reforge'])
    assert.equal(
      assertInnChoreography(evidenceFixture(engine).trace, engine, fixtureContract).status,
      'passed',
    )
  for (const kind of ['early-hide', 'movement', 'no-interlude']) {
    const { trace } = evidenceFixture(),
      leader = trace.pages.find((p) => p.page?.pageText === 'row 32'),
      move = trace.events.find(
        (e) => e.kind === 'actor' && e.id === 'e59' && e.state.position[0] === 2,
      )
    if (kind === 'early-hide')
      trace.events.find(
        (e) => e.kind === 'actor' && e.id === 'e59' && e.state.position[0] === 1,
      ).state.visible = false
    if (kind === 'movement') {
      move.order = leader.order + 0.5
      trace.events.sort((a, b) => a.order - b.order)
    }
    if (kind === 'no-interlude') move.state.position = [1, 1, 0]
    assert.throws(
      () => assertInnChoreography(trace, 'reforge', fixtureContract),
      {
        'early-hide': /still participating/,
        movement: /moved during/,
        'no-interlude': /reward interlude/,
      }[kind],
    )
  }
})
