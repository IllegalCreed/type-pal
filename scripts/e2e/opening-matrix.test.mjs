import assert from 'node:assert/strict'
import test from 'node:test'
import { evidenceObserverScript } from './evidence-recorder.mjs'
import { assertOpeningMatrix } from './opening-matrix.mjs'
import { installOpeningMatrix } from './opening-matrix-observer.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

function collector() {
  const host = {}
  new Function('globalThis', evidenceObserverScript(installOpeningMatrix))(host)
  return host
}
function fixture(engine, replaceSceneInstance = false) {
  const h = collector(),
    pos = engine === 'game' ? [0, 0] : [0, 0, 0]
  const state = (visible = true, sprite = null) => ({
    position: [...pos],
    facing: 'down',
    visible,
    sprite,
    frame: 0,
  })
  const party = state(true, engine === 'game' ? 193 : 'sprite-193')
  h.__e2eSceneBoundary({ scene: 's000', instance: {} })
  h.__openingMatrixPoint('commit:setup', { scene: 's000', actors: { party } })
  if (replaceSceneInstance) {
    h.__e2eSceneBoundary({ scene: 's000', instance: {} })
    h.__openingMatrixPoint('commit:setup', { scene: 's000', actors: { party } })
  }
  if (engine === 'game')
    h.__openingMatrixPage('game', 's000', { instance: 1, lines: ['梦境'], title: null })
  else
    h.__openingMatrixPage('reforge', 's000', {
      instance: 1,
      dialogueInstance: 1,
      pageIndex: 0,
      pageCount: 1,
      phase: 'auto-advance',
      rowTextIds: ['d0'],
      pageTextIds: ['d0'],
      pageText: '梦境',
      speaker: null,
    })
  const actors = { party, e3: state(false), e8: state(), e10: state(false), e11: state() }
  const point = () => h.__openingMatrixPoint('commit:fixture', { scene: 's001', actors })
  point()
  for (const frame of [1, 2, 3, 0]) {
    actors.e11.frame = frame
    point()
  }
  actors.e11.visible = false
  actors.e10.visible = true
  point() // atomic/co-observed replacement
  actors.e10.position[0]++
  point()
  actors.e10.visible = false
  actors.e3.visible = true
  point()
  for (let i = 0; i < 8; i++) {
    const delta = engine === 'game' ? [4, 2] : [0.25, 0, 0]
    actors.e8.position = actors.e8.position.map((v, j) => v + (i < 4 ? delta[j] : -delta[j]))
    point()
  }
  party.sprite = engine === 'game' ? 627 : 'sprite-627'
  point()
  party.sprite = engine === 'game' ? 2 : 'li-xiaoyao'
  party.position[0]++
  point()
  // Four explicit lines fill the first Reforge page without relying on font widths.
  const firstLine = engine === 'game' ? '正文一' : '甲\n乙\n丙\n正文一'
  const contract = {
    hashes: {},
    locale: { name: '甲', other: '乙' },
    cues: [
      { scene: 's000', ids: ['d0'], texts: ['梦境'], speaker: null },
      { scene: 's001', ids: ['d1', 'd2'], texts: [firstLine, '正文二'], speaker: '甲' },
    ],
  }
  contract.rows = contract.cues.flatMap((c) =>
    c.ids.map((id, i) => ({ id, scene: c.scene, text: c.texts[i], speaker: c.speaker })),
  )
  if (engine === 'game') {
    h.__openingMatrixPage(engine, 's001', { instance: 2, lines: ['正文一'], title: '甲∶' })
    h.__openingMatrixPage(engine, 's001', {
      instance: 2,
      lines: ['正文一', '正文二'],
      title: '甲∶',
    })
  } else {
    const dialogue = {
      phase: 'waiting-input',
      dialogueInstance: 2,
      rowTextIds: ['d1', 'd2'],
      pageCount: 2,
      speaker: 'name',
    }
    h.__openingMatrixPage(engine, 's001', {
      ...dialogue,
      instance: 2,
      pageTextIds: ['d1'],
      pageText: firstLine,
      pageIndex: 0,
    })
    h.__openingMatrixPage(engine, 's001', {
      ...dialogue,
      instance: 3,
      pageTextIds: ['d2'],
      pageText: '正文二',
      pageIndex: 1,
    })
  }
  return { matrix: h.__readOpeningMatrix(), contract }
}

for (const engine of ['game', 'reforge']) {
  test(`${engine}: scene materialization starts a new state chain without inventing a route transition`, () => {
    const { matrix, contract } = fixture(engine, true)
    assert.equal(assertOpeningMatrix(matrix, engine, contract).rows, 3)
    const broken = structuredClone(matrix)
    const e = broken.actors.find((entry) => entry.id === 'e11' && entry.before)
    e.before = null
    assert.throws(() => assertOpeningMatrix(broken, engine, contract), /state change was lost/)
  })
  test(`${engine}: full dialogue, atomic replacement and eight moves cannot excuse inverted page order`, () => {
    const { matrix, contract } = fixture(engine)
    const proof = assertOpeningMatrix(matrix, engine, contract)
    assert.equal(proof.rows, 3)
    assert.equal(proof.actors.propMoves, 8)
    const [a, b] = matrix.pages.slice(-2)
    const { order, atMs } = a
    a.order = b.order
    a.atMs = b.atMs
    b.order = order
    b.atMs = atMs
    assert.throws(() => assertOpeningMatrix(matrix, engine, contract), /page\/global order/)
  })
  test(`${engine}: missing body text fails even if requested IDs remain`, () => {
    const { matrix, contract } = fixture(engine)
    if (engine === 'game') matrix.pages.at(-1).page.lines = ['正文一', '']
    else matrix.pages.at(-1).page.pageText = ''
    assert.throws(
      () => assertOpeningMatrix(matrix, engine, contract),
      engine === 'game' ? /rows differ/ : /page text differs/,
    )
  })
  test(`${engine}: wrong speaker, dropped actor event and later stand-in hide fail`, () => {
    const { matrix, contract } = fixture(engine)
    const speaker = structuredClone(matrix)
    if (engine === 'game') speaker.pages[1].page.title = '乙∶'
    else speaker.pages[1].page.speaker = 'other'
    assert.throws(() => assertOpeningMatrix(speaker, engine, contract), /speaker differs/)
    const dropped = structuredClone(matrix)
    const index = dropped.actors.findIndex((e) => e.id === 'e11' && e.state.frame === 2)
    dropped.actors.splice(index, 1)
    dropped.actors.forEach((e, i) => {
      e.seq = i
    })
    assert.throws(() => assertOpeningMatrix(dropped, engine, contract), /state change was lost/)
    const delayed = structuredClone(matrix)
    const hidden = delayed.actors.find((e) => e.id === 'e11' && !e.state.visible)
    for (const event of delayed.actors.slice(hidden.seq)) event.sample++
    assert.throws(
      () => assertOpeningMatrix(delayed, engine, contract),
      /stand-in replacement order/,
    )
  })

  test(`${engine}: a second presentation of the final page cannot count as one`, () => {
    const { matrix, contract } = fixture(engine)
    const last = matrix.pages.at(-1)
    matrix.pages.push({
      ...last,
      seq: last.seq + 1,
      order: last.order + 1,
      page: { ...last.page, instance: last.page.instance + 1 },
    })
    assert.throws(
      () => assertOpeningMatrix(matrix, engine, contract),
      engine === 'game' ? /rows differ/ : /extra rendered page/,
    )
  })
}

test('Game accepts growing lines only on the same page, without erasure or duplication', () => {
  const { matrix, contract } = fixture('game')
  const check = () => assertOpeningMatrix(matrix, 'game', contract)
  const last = matrix.pages.at(-1).page
  last.lines = ['正文二']
  assert.throws(check, /prefix|accumulated/)
  last.lines = ['正文一', '正文二', '正文二']
  assert.throws(check, /duplicate|rows differ/)
  last.lines = ['正文一', '正文二']
  last.instance++
  assert.throws(check, /rows differ|replay/)
})

test('Reforge requires the phase, count and text IDs of each actual page, even when the full cue matches', () => {
  const { matrix, contract } = fixture('reforge')
  const check = () => assertOpeningMatrix(matrix, 'reforge', contract)
  const first = matrix.pages[1].page,
    last = matrix.pages[2].page
  last.pageCount = 3
  assert.throws(check, /page count/)
  last.pageCount = 2
  last.phase = 'retained'
  assert.throws(check, /unrendered|phase/)
  last.phase = 'waiting-input'
  // A row may wrap between pages. Its ID belongs to both pages only in this case.
  last.pageTextIds = ['d1', 'd2']
  assert.throws(check, /text IDs/)
  contract.cues[1].texts[0] = '甲\n乙\n丙\n正文\n一'
  contract.rows[1].text = contract.cues[1].texts[0]
  first.pageText = '甲\n乙\n丙\n正文'
  last.pageText = '一\n正文二'
  assert.equal(check().rows, 3)
})

test('collector is sparse, detached, bounded, and flags unobserved movement', () => {
  const h = collector(),
    state = {
      scene: 's001',
      renderEvidence: completedWorldDraw(),
      actors: { party: { position: [0, 0], visible: true } },
    }
  for (let i = 0; i < 10; i++) h.__openingMatrixPoint('render:world', state)
  assert.equal(h.__readOpeningMatrix().actors.length, 2)
  state.actors.party.position = [1, 0]
  h.__openingMatrixPoint('render:world', state)
  assert.match(h.__readOpeningMatrix().errors[0], /unobserved matrix move/)
  const copy = h.__readOpeningMatrix()
  copy.actors.length = 0
  assert.equal(h.__readOpeningMatrix().actors.length, 3)
  for (let i = 0; i < 605; i++) h.__openingMatrixPage('game', 's001', { lines: [String(i)] })
  assert.equal(h.__readOpeningMatrix().pages.length, 600)
  assert.equal(h.__readOpeningMatrix().overflow, true)
})

test('001 keeps real draws separate from actor commits in one event order', () => {
  const h = collector(),
    state = {
      scene: 's001',
      actors: { e10: { position: [10, 10, 0], visible: true, facing: 'down', frameRendered: 1 } },
      control: false,
    }
  const render = () =>
    h.__openingMatrixPoint('render:world', {
      ...state,
      renderEvidence: completedWorldDraw({ actors: { e10: { ...state.actors.e10, frame: 1 } } }),
    })
  h.__openingMatrixPoint('commit:entity.pos', state)
  render()
  state.actors.e10.position = [10.5, 10, 0]
  h.__openingMatrixPoint('commit:entity.pos', state)
  render()
  render()
  const matrix = h.__readOpeningMatrix()
  assert.deepEqual(matrix.errors, [])
  assert.deepEqual(
    matrix.renders?.map((e) => [e.state.position, e.state.frame]),
    [
      [[10, 10, 0], 1],
      [[10.5, 10, 0], 1],
    ],
  )
  assert(matrix.actors[1].order < matrix.renders[0].order)
  assert(matrix.renders[0].order < matrix.actors[2].order)
  assert(matrix.actors[2].order < matrix.renders[1].order)
  assert.deepEqual(
    matrix.controls.map((e) => e.state),
    [false],
  )
})
