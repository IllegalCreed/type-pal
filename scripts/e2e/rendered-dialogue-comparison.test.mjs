import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { installRenderedDialogueObservation } from './rendered-dialogue-observation.mjs'

test('the input receiver owns the only cursor, including intermediate unconfirmed frames', () => {
  const frames = []
  const host = {
    performance,
    __bossForeground: {
      dialoguePainted(_scene, _slots, dialogueWait) {
        frames.push({ id: frames.length, ink: frames.length, dialogueWait })
      },
    },
  }
  runInNewContext(`(${installRenderedDialogueObservation})()`, host)
  const kept = { style: 'top', phase: 'waiting-page-key', shownLines: ['好！'] }
  const active = {
    style: 'bottom',
    phase: 'typing',
    shownLines: ['等一下'],
    currentLineText: '好·',
    charsRevealed: 1,
  }
  const gs = { wNumScene: 22, dialogBoxKept: kept, dialogBox: active }
  host.__openingCauseDialogueDraw('game', gs)
  active.charsRevealed = 2
  active.phase = 'waiting-end-key'
  host.__openingCauseDialogueDraw('game', gs)
  const old = ['cursor', 0, 76, 26]
  const current = ['cursor', 0, 68, 144]
  const lines = [
    ['text', '好！', 44, 26],
    ['text', '等一下', 44, 126],
  ]
  const partial = [...lines, ['text', '好', 44, 144]]
  const full = [...lines, ['text', '好·', 44, 144]]
  const verify = (a, b) => assertDialogueCursors({ engine: 'game', frames, ink: [a, b] })
  verify(partial, [...full, current])
  assert.throws(
    () => verify([...partial, old], [...full, current]),
    /frame 0.*unexpected-dialogue-cursor/,
  )
  assert.throws(
    () => verify(partial, [...full, old, current]),
    /frame 1.*multiple-dialogue-cursors/,
  )
  for (const marks of [[], [old], [['cursor', 0, 67, 144]], [['cursor', 0, 92, 126]]])
    assert.throws(() => verify(partial, [...full, ...marks]), /frame 1.*wrong-dialogue-cursor/)
  delete frames[1].dialogueWait
  assert.throws(() => verify(partial, [...full, current]), /missing-dialogue-wait-evidence/)
})

const scene = 's002'
const source = [
  { op: 'setDialogStyleTop', arg0: 10 },
  { op: 'showDialog', text: '李逍遥∶' },
  { op: 'showDialog', messageIndex: 628, text: '我明明．．明明．．．' },
  { op: 'raw', opcode: 5 },
  { op: 'showDialog', messageIndex: 629, text: '"李逍遥从昨天出发到仙灵岛"' },
  { op: 'showDialog', messageIndex: 630, text: '"至拿药回来的记忆全失去了"' },
  { op: 'raw', opcode: 5 },
]
const expected = sourceDialogueGroups(source, [{ scene, first: 0, last: 6 }])
const visible = (i, overrides) => {
  const { rows, slot, speaker, portrait, portraitLayout } = expected[i]
  return {
    scene,
    atMs: i * 1000 + 80,
    slots: [
      {
        slot,
        speaker,
        portrait,
        portraitLayout,
        lines: rows.map(({ text }) => text),
        ids: rows.map(({ id }) => id),
        ...overrides,
      },
    ],
  }
}

test('a redraw clears the displayed speaker and portrait and keeps the source slot', () => {
  assert.deepEqual(
    expected.map(({ slot, speaker, portrait }) => [slot, speaker, portrait]),
    [
      ['top', '李逍遥', 10],
      ['top', null, null],
    ],
  )
  assert.equal(compareRenderedDialogue([visible(0), visible(1)], expected).status, 'passed')
  const wrong = visible(1, { speaker: '李逍遥', portrait: 10 })
  const proof = compareRenderedDialogue([visible(0), wrong, visible(1)], expected)
  assert.equal(proof.status, 'rejected')
  assert.deepEqual(
    proof.findings.map(({ issue }) => issue),
    ['wrong-drawn-dialogue-identity'],
  )
  assert.equal(proof.findings[0].rows[0].id, 'dlg.629')
})

test('missing text, a relocated slot and a changed body independently fail', () => {
  for (const [draws, issue] of [
    [[visible(0)], 'missing-complete-dialogue-draw'],
    [[visible(0), visible(1, { slot: 'bottom' })], 'wrong-drawn-dialogue-identity'],
    [[visible(0), visible(1, { portraitLayout: false })], 'wrong-drawn-dialogue-identity'],
    [[visible(0), visible(1, { lines: ['记忆没有失去'] })], 'unexpected-drawn-dialogue'],
  ]) {
    const result = compareRenderedDialogue(draws, expected)
    assert.equal(result.status, 'rejected')
    assert.equal(result.findings[0].issue, issue)
  }
})

test('a source page turn preserves the previous voice and portrait', () => {
  const paged = [...source.slice(0, 3), { op: 'raw', opcode: 0x8e }, ...source.slice(4)]
  const pages = sourceDialogueGroups(paged, [{ scene, first: 0, last: 6 }])
  assert.deepEqual(
    pages.map(({ rows, slot, speaker, portrait }) => [rows[0].id, slot, speaker, portrait]),
    [
      ['dlg.628', 'top', '李逍遥', 10],
      ['dlg.629', 'top', '李逍遥', 10],
    ],
  )
  const paginated = visible(1, { speaker: '李逍遥', portrait: 10 })
  assert.equal(compareRenderedDialogue([visible(0), paginated], pages).status, 'passed')
  const abandoned = compareRenderedDialogue([visible(0), visible(1)], pages)
  assert.equal(abandoned.findings[0].issue, 'wrong-drawn-dialogue-identity')
})

test('a fifth original body row starts a new page with the same identity', () => {
  const commands = [
    { op: 'setDialogStyleTop', arg0: 81 },
    { op: 'showDialog', text: '教主∶' },
    ...Array.from({ length: 5 }, (_, i) => ({
      op: 'showDialog',
      text: `第${i + 1}行`,
      messageIndex: i + 1,
    })),
  ]
  const groups = sourceDialogueGroups(commands, [{ scene, first: 0, last: commands.length - 1 }])
  assert.deepEqual(
    groups.map(({ slot, speaker, portrait, rows }) => [
      slot,
      speaker,
      portrait,
      rows.map(({ id }) => id),
    ]),
    [
      ['top', '教主', 81, ['dlg.1', 'dlg.2', 'dlg.3', 'dlg.4']],
      ['top', '教主', 81, ['dlg.5']],
    ],
  )
})

test('an absent field cannot stand for a drawn box without a title or portrait', () => {
  for (const field of ['speaker', 'portrait', 'portraitLayout']) {
    const incomplete = visible(1)
    delete incomplete.slots[0][field]
    const result = compareRenderedDialogue([visible(0), incomplete, visible(1)], expected)
    assert.equal(result.status, 'rejected')
    assert.equal(result.findings[0].issue, 'incomplete-drawn-dialogue-record')
    assert.deepEqual(result.findings[0].missing, [field])
  }
})

test('a literal speaker may match an inherited name without resolving a locale entry', () => {
  const draws = [visible(0, { speaker: 'constructor' }), visible(1)]
  const literal = [{ ...expected[0], speaker: 'constructor' }, expected[1]]
  assert.equal(compareRenderedDialogue(draws, literal).status, 'passed')
  assert.equal(
    compareRenderedDialogue(draws, expected).findings[0].issue,
    'wrong-drawn-dialogue-identity',
  )
  const locale = { constructor: '李逍遥', null: '林月如' }
  assert.equal(compareRenderedDialogue(draws, expected, locale).status, 'passed')
})

test('game repeats the same line on a new page only after visibly releasing the old one', () => {
  const first = expected[0]
  const second = { ...first, rows: [{ ...first.rows[0], id: 'dlg.631' }] }
  const paint = (atMs) => ({ ...visible(0, { ids: undefined }), atMs })
  const check = (...middle) =>
    compareRenderedDialogue([paint(0), ...middle, paint(300)], [first, second])
  const held = check(paint(100), paint(200))
  assert.equal(held.status, 'rejected')
  assert.deepEqual(
    held.findings.map(({ issue, rows }) => [issue, rows[0].id]),
    [['missing-complete-dialogue-draw', 'dlg.631']],
  )
  assert.equal(check({ scene, atMs: 150, slots: [] }).status, 'passed')
})

test('an in-line quotation stays in the body through a page break', () => {
  const lines = [
    '贫道曾经在苏州替你和另一位',
    '小姑娘看过相。结果公子说∶',
    '贫道胡言乱语，拒不付钱',
    '你忘记了吗？',
  ]
  const commands = [
    { op: 'setDialogStyleTop' },
    { op: 'showDialog', text: '算命仙∶' },
    { op: 'showDialog', messageIndex: 7301, text: '公子真是贵人多忘事' },
    { op: 'raw', opcode: 0x8e },
    ...lines.map((text, i) => ({ op: 'showDialog', messageIndex: 7302 + i, text })),
  ]
  const [, page] = sourceDialogueGroups(commands, [{ scene: 's127', first: 0, last: 7 }])
  assert.equal(page.speaker, '算命仙')
  assert.deepEqual(
    page.rows.map((q) => q.text),
    lines,
  )
  const box = { slot: 'top', speaker: '算命仙∶', portrait: null, portraitLayout: false, lines }
  const compare = (slot) =>
    compareRenderedDialogue([{ scene: 's127', atMs: 1, slots: [slot] }], [page]).status
  assert.equal(compare(box), 'passed')
  assert.equal(
    compare({ ...box, speaker: '小姑娘看过相。结果公子说∶', lines: lines.slice(2) }),
    'rejected',
  )
  const [centre] = sourceDialogueGroups(
    [{ op: 'showDialog', messageIndex: 1, text: '注：' }],
    [{ scene: 's127', first: 0, last: 0, initialSlot: 'center' }],
  )
  assert.deepEqual([centre.speaker, centre.rows[0].text], [null, '注：'])
})
