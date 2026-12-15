import assert from 'node:assert/strict'
import test from 'node:test'
import { assertInnDialogueHolds } from './inn-contract.mjs'

// A projection of the recorded streams. Interleaved draws and causes also consume global orders.
function reader(engine = 'reforge') {
  const ids = ['e59', 'e60', 'e61']
  const pages = [],
    events = [],
    holds = []
  const game = engine === 'game'
  for (const [cue, text, order] of [
    ['dlg.32', '小二！这间客栈我们包下了，', 40],
    ['dlg.53', '哇哈！真是遇到财神爷了', 80],
  ]) {
    const phase = game
      ? cue === 'dlg.32'
        ? 'waiting-page-key'
        : 'waiting-end-key'
      : 'waiting-input'
    const page = game
      ? { lines: [text], instance: order }
      : {
          pageText: text,
          phase,
          dialogueId: '__script',
          cueIndex: 0,
          pageIndex: 0,
          pageStartedAtMs: order * 1000,
        }
    pages.push(
      { scene: 's003', sceneVisit: 2, engine, order, page },
      { scene: 's003', sceneVisit: 2, engine, order: order + 10, page: null },
    )
    const start = {
      order: order + 1,
      dialogue: { text, phase },
      trio: ids.map((id, i) => ({
        id,
        position: game ? [100 + i * 16, 200] : [11 + i, 22, 0],
        visible: true,
      })),
    }
    if (!game) start.authority = ids.map((id) => ({ id, kind: 'script' }))
    const end = { ...structuredClone(start), order: order + 6 }
    holds.push({ cue, start, end, elapsedMs: 3001 })
  }
  for (const [i, id] of ids.entries()) {
    const { position } = holds[1].end.trio[i]
    events.push({
      id,
      kind: 'actor',
      scene: 's003',
      sceneVisit: 2,
      source: 'commit:move',
      order: 91 + i,
      before: { position },
      state: { position: position.with(0, position[0] + 1) },
    })
  }
  const trace = { events, pages }
  const verify = () => assertInnDialogueHolds(trace, holds, engine)
  return { verify, events, holds, pages }
}

test('002 the two reader pauses need distinct windows on their actual rendered pages', () => {
  for (const engine of ['game', 'reforge']) {
    const { verify, holds } = reader(engine)
    assert.equal(verify().status, 'passed')
    holds[1].start.order = holds[0].start.order
    holds[1].end.order = holds[0].end.order
    assert.throws(verify, /hold window/)
  }
})
test('002 a count of events and pages cannot stand in for the recorder clock', () => {
  const { verify, holds, events, pages } = reader('game')
  holds[0].start.order = holds[0].end.order = events.length + pages.length
  assert.throws(verify, /hold boundary/)
})
test('002 the held dialogue cannot change and return while the reader is waiting', () => {
  const { verify, pages } = reader()
  pages.splice(1, 0, { ...pages[0], order: 43, page: null }, { ...pages[0], order: 44 })
  assert.throws(verify, /hold window/)
})
test('002 resumption needs an actual hall move after the final pause', () => {
  const { verify, events } = reader()
  const later = events[0]
  events.unshift({ ...later, order: 79 })
  later.scene = 's001'
  assert.throws(verify, /e59 did not resume/)
})
test('002 a move and return within the pause cannot hide behind equal snapshots', () => {
  const { verify, events, holds } = reader()
  const move = { ...events[0], order: holds[0].start.order + 1 }
  events.unshift(move, {
    ...move,
    order: holds[0].end.order,
    before: move.state,
    state: move.before,
  })
  assert.throws(verify, /participant commit during dlg.32/)
})
test('002 reader pauses require three visible participants, explicit Reforge authority and a full wait', () => {
  for (const [corrupt, reason] of [
    [
      (h) => {
        h.start.trio[0].visible = false
      },
      /participant gone/,
    ],
    [
      (h) => {
        h.end.authority[1].kind = 'world'
      },
      /not explicitly held/,
    ],
    [
      (h) => {
        h.end.trio[2].position[0]++
      },
      /participants moved/,
    ],
    [
      (h) => {
        h.elapsedMs = 2999
      },
      /shorter than reader/,
    ],
    [
      (h) => {
        h.start.dialogue.phase = h.end.dialogue.phase = 'typing'
      },
      /hold window/,
    ],
  ]) {
    const { holds, verify } = reader()
    corrupt(holds[0])
    assert.throws(verify, reason)
  }
})
