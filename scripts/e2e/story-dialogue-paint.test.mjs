import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { expectedRetained, inspectStoryDialogue } from './story-dialogue-paint.mjs'

const { segments } = JSON.parse(
  readFileSync(new URL('../../data/extracted/events/all.json', import.meta.url)),
)
const { commands } = segments.find(({ name }) => name === 'all')

test('076 clears the upper portrait on the party walk before the hiding reply', () => {
  const groups = sourceDialogueGroups(commands, [{ scene: 's086', first: 14261, last: 14268 }])
  assert.deepEqual(
    groups.map((g) => [g.slot, g.rows.at(-1).id]),
    [
      ['top', 'dlg.4814'],
      ['bottom', 'dlg.4816'],
    ],
  )
  assert.equal(commands[14265].opcode, 0x7b)
  assert.deepEqual(expectedRetained(groups, commands), [[], []])
  // A facing update without the walk has no reason to remove the opposite slot.
  const posed = commands.slice()
  posed[14265] = commands[14264]
  assert.deepEqual(expectedRetained(groups, posed), [[], [groups[0]]])
})

test('022 rejects a retained dialogue that is still in state but loses the actual drawn slot for one frame', () => {
  const groups = sourceDialogueGroups(commands, [{ scene: 's003', first: 2829, last: 2836 }])
  const pages = groups.map((group, i) => ({
    atMs: 120 + i * 80,
    readyFrame: i * 2,
    sampledFrame: i * 2 + 1,
    text: group.rows.map(({ text }) => text).join('\n'),
    ids: group.rows.map(({ id }) => id),
    scene: 's003',
  }))
  const visual = (group) => {
    const top = group.slot === 'top'
    const [x, y, titleX, cx, cy] = top ? [96, 26, 80, 48, 55] : [20, 126, 4, 270, 144]
    const [w, h] = [80, 94]
    return [
      ['portrait', group.portrait, cx - w / 2, cy - h / 2, w, h],
      ['title', `${group.speaker}：`, titleX, y - 18],
      ...group.rows.map(({ text }, i) => ['text', text, x, y + i * 18]),
    ]
  }
  const slot = (group) => ({
    slot: group.slot,
    portrait: group.portrait,
    portraitLayout: true,
    speaker: group.speaker,
    lines: group.rows.map(({ text }) => text),
    ids: group.rows.map(({ id }) => id),
  })
  const [first, second] = groups
  const oldCursor = ['cursor', 0, 228, 144]
  const currentCursor = ['cursor', 0, 304, 44]
  const rows = [
    {
      id: 0,
      atMs: 100,
      dialogueWait: 'bottom',
      slots: [slot(first)],
      marks: [...visual(first), oldCursor],
    },
    {
      id: 1,
      atMs: 110,
      dialogueWait: 'bottom',
      slots: [slot(first)],
      marks: [...visual(first), oldCursor],
    },
    {
      id: 2,
      atMs: 150,
      dialogueWait: 'top',
      slots: [slot(first), slot(second)],
      marks: [...visual(first), ...visual(second), currentCursor],
    },
    {
      id: 3,
      atMs: 190,
      dialogueWait: 'top',
      slots: [slot(first), slot(second)],
      marks: [...visual(first), ...visual(second), currentCursor],
    },
  ]
  const confirmations = [
    { atMs: 121, key: 'Enter' },
    { atMs: 201, key: 'Enter' },
  ]
  const run = (recording, samples = pages) => {
    const findings = []
    inspectStoryDialogue(
      recording.map((row) => ({
        ...row,
        cast: [],
        black: false,
        effects: {},
        backdropBlack: false,
        world: { scene: 's003', cover: [] },
      })),
      samples,
      groups,
      commands,
      confirmations,
      'reforge',
      {},
      (issue, row) => findings.push([issue, row?.id]),
    )
    return findings
  }
  assert.deepEqual(run(rows), [])
  assert.deepEqual(run(rows.with(2, { ...rows[2], marks: [...rows[2].marks, oldCursor] })), [
    ['wrong-painted-dialogue-layout', 2],
  ])
  assert.deepEqual(run(rows, [pages[0], { ...pages[1], sampledFrame: 2 }]), [
    ['dialogue-page-not-confirmed-once', 3],
  ])
  assert.deepEqual(run(rows, [{ ...pages[0], atMs: 111 }, pages[1]]), [
    ['dialogue-page-not-confirmed-once', 1],
  ])
  assert.deepEqual(run(rows.with(2, { ...rows[2], marks: visual(second) })), [
    ['wrong-retained-dialogue-slots', 2],
    ['wrong-painted-dialogue-layout', 2],
  ])
  const repaint = { ...rows[3], id: 4, atMs: 200.5 }
  assert.deepEqual(run([...rows, repaint]), [])
  assert.deepEqual(run([...rows, { ...repaint, marks: visual(first) }]), [
    ['wrong-painted-dialogue-layout', 4],
  ])
})

test('028 switching the fortune teller script clears the prior speaker even without a blank frame', () => {
  const groups = sourceDialogueGroups(commands, [{ scene: 's023', first: 6932, last: 6938 }])
  // Game submissions 417 and 422. No portrait, one line per page.
  const draws = [
    ['bottom', '李逍遥∶', '你不是说不灵免钱吗？', 126, 204],
    ['top', '算命仙∶', '唉～  贫道说的都是真话', 26, 220],
  ].map(([slot, speaker, text, y, x], i) => ({
    id: [417, 422][i],
    atMs: [100, 200][i],
    dialogueWait: slot,
    slots: [{ slot, speaker, portrait: null, portraitLayout: false, lines: [text] }],
    marks: [
      ['title', speaker, 12, y - 18],
      ['text', text, 44, y],
      ['cursor', 0, x, y],
    ],
    cast: [],
    effects: {},
    backdropBlack: false,
    world: { scene: 's023', cover: [] },
  }))
  const pages = draws.map(({ id, atMs, slots }) => ({
    atMs: atMs + 10,
    readyFrame: id,
    sampledFrame: id,
    text: slots[0].lines[0],
  }))
  function run(rows) {
    const found = []
    inspectStoryDialogue(
      rows,
      pages,
      groups,
      commands,
      [{ atMs: 115 }, { atMs: 215 }],
      'game',
      {},
      (issue, row) => found.push([issue, row?.id]),
    )
    return found
  }
  assert.deepEqual(run(draws), [])
  const [prior, current] = draws
  assert.deepEqual(
    run([
      prior,
      {
        ...current,
        slots: [...prior.slots, ...current.slots],
        marks: [...prior.marks.slice(0, -1), ...current.marks],
      },
    ]),
    [
      ['wrong-retained-dialogue-slots', 422],
      ['wrong-painted-dialogue-layout', 422],
    ],
  )
})

test('029 applause uses the fixed center box without an input cursor', () => {
  const groups = sourceDialogueGroups(commands, [{ scene: 's032', first: 8039, last: 8040 }])
  const text = '擂台下响起一片掌声'
  const page = { atMs: 110, readyFrame: 2790, sampledFrame: 2790, text }
  const run = (marks) => {
    const failures = []
    const draw = {
      id: 2790,
      atMs: 100,
      dialogueWait: 'center',
      cast: [],
      effects: {},
      backdropBlack: false,
      world: { scene: 's032', cover: [] },
      slots: [
        { slot: 'center', speaker: null, portrait: null, portraitLayout: false, lines: [text] },
      ],
      marks,
    }
    inspectStoryDialogue([draw], [page], groups, commands, [{ atMs: 115 }], 'game', {}, (issue) =>
      failures.push(issue),
    )
    return failures
  }
  const ink = ['text', text, 80, 40]
  assert.deepEqual(run([ink]), [])
  assert.deepEqual(run([['text', text, 44, 126]]), ['wrong-painted-dialogue-layout'])
  assert.deepEqual(run([ink, ['cursor', 0, 224, 40]]), ['wrong-painted-dialogue-layout'])
})
