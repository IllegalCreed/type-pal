import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkDialogueCorrespondence,
  checkGameDialogueCausality,
  checkOccurrenceLineage,
  sourceDialogueText,
} from './causal-recording-contract.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

function causalObserver() {
  // Use the same page-local binding as the browser collector, never the test process globals.
  const host = {}
  const create = new Function('globalThis', `return (${createScriptCausalObserver})`)(host)
  let order = 0
  const observer = create({
    append: (list, event) => list.push(structuredClone({ ...event, order: ++order })),
    context: () => ({ scene: 'room', sceneVisit: 1, tick: 0, poses: {} }),
    snapshotGame: () => {},
    fail: (e) => {
      throw e
    },
    scenes: ['room'],
  })
  return {
    read: observer.read,
    next: () => ++order,
    observe: host.__openingCauseGame,
    page: observer.completedGamePage,
  }
}

test('actual causal observer permits repeated IP but rejects a lost, late or forged dispatch', () => {
  const freeze = (value) => {
    if (value && typeof value === 'object') {
      Object.freeze(value)
      for (const child of Object.values(value)) freeze(child)
    }
    return value
  }
  const observer = causalObserver(),
    owner = {},
    state = {},
    command = { op: 'raw', opcode: 9, operands: [1, 0, 0] }
  for (let i = 0; i < 2; i++) {
    observer.observe(state, 'command', owner, { ip: 42, command })
    observer.observe(state, 'event-after', owner, {})
  }
  const causes = observer.read()
  freeze(causes)
  assert.deepEqual(checkOccurrenceLineage({ causes }), {
    status: 'proved',
    model: 'command-receipt-lineage/v2',
    commands: 2,
    receipts: 2,
  })
  const [commandEvent, receipt, second, last] = causes
  assert.deepEqual(
    causes.map((e) => e.occurrence.id),
    [1, 1, 2, 2],
  )
  const reject = (events, rule, index) => {
    const proof = checkOccurrenceLineage({ causes: freeze(events) })
    assert.equal(proof.status, 'rejected')
    assert.equal(proof.witness.rule, rule)
    assert.equal(proof.witness.index, index)
    return proof.witness.before
  }
  reject(causes.slice(1), 'receipt-after-dispatch', 0)
  reject(causes.with(1, { ...receipt, occurrence: null }), 'receipt-occurrence-present', 1)
  reject(causes.with(0, { ...commandEvent, order: 2.5 }), 'receipt-after-dispatch', 0)
  const altered = structuredClone(receipt)
  altered.occurrence.command.operands[0] = 2
  const before = reject(causes.with(1, altered), 'receipt-after-dispatch', 1)
  assert.equal(before.commands, 1)
  assert.equal(before.receipts, 0)
  assert.equal(before.order, commandEvent.order)
  assert.deepEqual(before.runs[commandEvent.runId].occurrence, commandEvent.occurrence)
  // A failed dispatch must leave both indexes on the previous execution.
  const repeated = { ...second, occurrence: commandEvent.occurrence }
  const previous = reject([commandEvent, receipt, repeated, last], 'fresh-occurrence', 2)
  assert.deepEqual(Object.keys(previous.occurrences), ['1'])
  assert.equal(previous.runs[second.runId].order, commandEvent.order)
  for (const runId of [String(commandEvent.runId), -1, '__proto__', 'constructor']) {
    const proof = checkOccurrenceLineage({ causes: causes.map((e) => ({ ...e, runId })) })
    assert.equal(proof.status, 'unknown')
    assert.equal(proof.witness.rule, 'dispatch-owner')
  }
})

test('actual Game dialog lifecycle binds source text, drawn page, consumption and cross-engine row identity', async (t) => {
  const server = await storyRuntime(t, 'game'),
    api = await server.ssrLoadModule('/src/present/dialog-box.ts')
  const observer = causalObserver(),
    owner = {},
    gs = {},
    raw = '$10甲-乙-\\"丙~20尾'
  assert.equal(sourceDialogueText(raw), api.parseDialogText(raw, 0x4f, false).text)
  observer.observe(gs, 'command', owner, {
    ip: 7,
    command: { op: 'setDialogStyleTop' },
  })
  observer.observe(gs, 'command', owner, {
    ip: 8,
    command: { op: 'showDialog', messageIndex: 9, text: raw },
  })
  gs.dialogBox = api.startDialogLine(raw, { now: 0, style: 'top' })
  api.tickDialog(gs.dialogBox, 10000)
  api.setWaitingEndKey(gs.dialogBox)
  observer.observe(gs, 'event-after', owner, {})
  const draw = { order: observer.next(), scene: 'room', sceneVisit: 1, renderId: 1 }
  const page = {
    order: observer.next(),
    scene: 'room',
    sceneVisit: 1,
    page: observer.page(gs.dialogBox),
  }
  observer.observe(gs, 'event-before', owner, {})
  const result = api.confirmDialog(gs.dialogBox, 10001)
  observer.observe(gs, 'dialog-input', owner, { result })
  const trace = { causes: observer.read(), worldRenders: [draw], pages: [page] }
  const checkPages = (data) => checkGameDialogueCausality(data, { pagePolicy: 'instance' })
  const good = checkPages(trace)
  assert.equal(good.status, 'proved')
  assert.equal(good.consumptions, 1)
  const rf = {
    worldRenders: [draw],
    pages: [{ ...page, page: { pageTextIds: ['dlg.9'], pageText: page.page.lines.join('\n') } }],
  }
  assert.equal(checkDialogueCorrespondence(good, rf).status, 'proved')
  rf.pages[0].page.pageTextIds[0] = 'dlg.9.v-1234abcd'
  assert.equal(checkDialogueCorrespondence(good, rf).status, 'proved')
  for (const id of ['dlg.9', 'dlg.9.v-1234abcd']) {
    const wrong = structuredClone(rf)
    wrong.pages[0].page.pageTextIds[0] = id
    wrong.pages[0].page.pageText = '别的正文'
    assert.equal(checkDialogueCorrespondence(good, wrong).status, 'rejected')
  }
  for (const id of ['dlg.10', 'dlg.10.v-1234abcd']) {
    const wrong = structuredClone(rf)
    wrong.pages[0].page.pageTextIds[0] = id
    assert.equal(checkDialogueCorrespondence(good, wrong).status, 'rejected')
  }
  const absentText = structuredClone(rf)
  delete absentText.pages[0].page.pageText
  assert.equal(checkDialogueCorrespondence(good, absentText).status, 'unknown')
  const invalidId = structuredClone(rf)
  invalidId.pages[0].page.pageTextIds[0] = 'dlg.9.not-a-variant'
  assert.equal(checkDialogueCorrespondence(good, invalidId).status, 'unknown')
  const late = structuredClone(trace)
  late.pages[0].order = observer.next()
  assert.equal(checkPages(late).witness.rule, 'dialogue-first-draw-coverage')
  const wrongText = structuredClone(trace)
  wrongText.pages[0].page.lines[0] = '别的字'
  assert.equal(checkPages(wrongText).witness.rule, 'dialogue-page-state')
  const narration = {},
    secondOwner = {}
  observer.observe(narration, 'command', secondOwner, {
    ip: 10,
    command: { op: 'setDialogStyleNarration' },
  })
  observer.observe(narration, 'command', secondOwner, {
    ip: 11,
    command: { op: 'showDialog', messageIndex: 10, text: '得到物品' },
  })
  narration.dialogBox = api.startDialogLine('得到物品', { now: 10002, style: 'narration' })
  assert.equal(narration.dialogBox.charsRevealed, 0)
  observer.observe(narration, 'event-after', secondOwner, {})
  trace.worldRenders.push({ ...draw, order: observer.next(), renderId: 2 })
  trace.pages.push({
    order: observer.next(),
    scene: 'room',
    sceneVisit: 1,
    page: observer.page(narration.dialogBox),
  })
  trace.worldRenders.push({ ...draw, order: observer.next(), renderId: 3 })
  assert.equal(checkPages(trace).status, 'proved')
  const lateNarration = structuredClone(trace)
  lateNarration.pages[1].order = observer.next()
  assert.equal(checkPages(lateNarration).witness.rule, 'dialogue-first-draw-coverage')
  const nested = structuredClone(rf)
  nested.pages[0].page.pageTextIds = [['dlg.9']]
  const unexplained = checkDialogueCorrespondence(good, nested)
  assert.equal(unexplained.status, 'unknown')
  assert.equal(unexplained.witness.rule, 'dialogue-row-identity')
})
