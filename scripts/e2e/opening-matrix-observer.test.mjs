import assert from 'node:assert/strict'
import test from 'node:test'
import { openingCausalObserverScript } from './opening-matrix-observer.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

function observe() {
  const host = {}
  new Function('globalThis', openingCausalObserverScript())(host)
  return host
}

test('Reforge draws after leaving the bedroom cannot add pages to the opening', () => {
  const host = observe()
  const page = {
    dialogueId: '__script',
    cueIndex: 0,
    slot: 'top',
    pageIndex: 0,
    pageCount: 1,
    phase: 'waiting-input',
    rowTextIds: ['a'],
    pageTextIds: ['a'],
    pageText: '卧室',
    speaker: null,
    pageStartedAtMs: 10,
  }
  for (const [scene, content] of [
    ['s001', page],
    [
      's003',
      { ...page, rowTextIds: ['b'], pageTextIds: ['b'], pageText: '客栈', pageStartedAtMs: 30 },
    ],
  ]) {
    host.__openingMatrixPoint('commit:scene-ready', { scene, actors: {} })
    host.__openingCauseDialog('open', null, content)
    host.__openingMatrixRendered(content)
  }
  const matrix = host.__readOpeningMatrix()
  assert.deepEqual(matrix.errors, [])
  assert.deepEqual(
    matrix.pages.map((e) => [e.scene, e.page.pageText]),
    [['s001', '卧室']],
  )
})

test('Game capture sees progressive completed text without reading the full archive', () => {
  const h = observe()
  const d = {
    currentLineText: '甲乙',
    shownLines: [],
    style: 'top',
    titleText: '说话人',
    charsRevealed: 1,
  }
  const draw = () => h.__openingMatrixGameRendered({ wNumScene: 2, dialogBox: d })
  draw()
  assert.equal(h.__openingMatrixGameText(), undefined)
  d.charsRevealed = 2
  draw()
  assert.equal(h.__openingMatrixGameText(), '甲乙')
  d.shownLines.push('甲乙')
  d.currentLineText = '丙丁'
  d.charsRevealed = 1
  draw()
  assert.equal(h.__openingMatrixGameText(), '甲乙')
  d.charsRevealed = 2
  draw()
  const matrix = h.__readOpeningMatrix()
  assert.deepEqual(matrix.errors, [])
  assert.deepEqual(
    matrix.pages.map((e) => [e.page.instance, e.page.lines]),
    [
      [1, ['甲乙']],
      [1, ['甲乙', '丙丁']],
    ],
  )
  h.__readOpeningMatrix = () => assert.fail('capture must not use the full trace')
  assert.equal(h.__openingMatrixGameText(), '甲乙\n丙丁')
})

test('collector is sparse, detached, bounded, and flags unobserved movement', () => {
  const h = observe(),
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
  const h = observe(),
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
