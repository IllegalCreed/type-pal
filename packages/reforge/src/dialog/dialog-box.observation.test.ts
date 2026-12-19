// @vitest-environment jsdom
import {
  type Dialogue,
  type Locale,
  resolveAuthorDialogueCue,
  validateAuthorScenes,
} from '@type-pal/content'
import { afterEach, expect, test } from 'vitest'
import authorInn from '../../../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import { installShellHost, type ShellHost } from '../__tests__/runtime-shell/dom-host.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

async function box(locale: Locale = {}) {
  host = await installShellHost()
  const { DialogBox } = await import('./dialog-box.js')
  const { startDialogue } = await import('../dialogue.js')
  const context = document.querySelector('canvas')?.getContext('2d')
  if (!context) throw new Error('test canvas unavailable')
  // Legitimate fixed-width ASCII glyphs; real layout/typewriter/render functions, Canvas IO only is stubbed.
  const glyph = { width: 8, height: 8, bitmap: new Uint8Array(8).fill(255) }
  const glyphs = { has: () => true, get: () => glyph }
  return { ui: new DialogBox(context, glyphs, [], new Map(), locale), startDialogue, h: host }
}

function renderedGlyphs(h: ShellHost) {
  const glyphDraws = h.draws.flatMap(({ method, args, canvas }) => {
    const [pixels] = args
    if (
      method !== 'putImageData' ||
      !pixels ||
      typeof pixels !== 'object' ||
      !('data' in pixels) ||
      !(pixels.data instanceof Uint8ClampedArray)
    )
      return []
    return [{ canvas, rgba: [...pixels.data.slice(0, 4)] }]
  })
  return h.draws.flatMap(({ method, args }) => {
    if (method !== 'drawImage') return []
    const glyph = glyphDraws.find(({ canvas }) => canvas === args[0])
    return glyph ? [{ x: args[1], y: args[2], rgba: glyph.rgba }] : []
  })
}

test('observing cannot type, draw, page or mutate the real cue; pagination follows rendered state', async () => {
  const { ui, startDialogue, h } = await box()
  const dialogue: Dialogue = {
    id: 'pages',
    cues: [{ rows: ['A', 'B', 'C', 'D', 'E'].map((text) => ({ text, speed: 10 })) }],
  }
  const before = structuredClone(dialogue)
  expect(ui.observe()).toBeNull()
  ui.open(startDialogue(dialogue), 0)
  const initial = ui.observe()
  expect(initial).toEqual({
    dialogueId: 'pages',
    cueIndex: 0,
    slot: 'bottom',
    pageIndex: 0,
    pageCount: 2,
    pageStartedAtMs: 0,
    phase: 'typing',
    speaker: null,
    rowTextIds: ['A', 'B', 'C', 'D', 'E'],
    pageTextIds: ['A', 'B', 'C', 'D'],
    pageText: 'A\nB\nC\nD',
  })
  const drawCount = h.draws.length
  for (let i = 0; i < 20; i++) expect(ui.observe()).toEqual(initial)
  expect(h.draws).toHaveLength(drawCount)
  expect(Reflect.set(initial!, 'phase', 'waiting-input')).toBe(false)
  expect(Reflect.set(initial!.rowTextIds, '0', 'changed')).toBe(false)
  expect(Reflect.set(initial!.pageTextIds, '0', 'changed')).toBe(false)
  expect(dialogue).toEqual(before)
  ui.render(25)
  expect(ui.observe()?.phase).toBe('typing')
  ui.render(40)
  expect(ui.observe()?.phase).toBe('waiting-input')
  ui.advance(45)
  expect(ui.observe()).toMatchObject({
    pageIndex: 1,
    pageStartedAtMs: 45,
    phase: 'typing',
    pageTextIds: ['E'],
    pageText: 'E',
  })
  ui.render(55)
  expect(ui.observe()?.phase).toBe('waiting-input')
  ui.advance(60)
  expect(ui.observe()).toBeNull()
  expect(dialogue).toEqual(before)
})

test('auto tail is observed but cannot be accelerated; active slot tracks the real next cue', async () => {
  const { ui, startDialogue } = await box()
  ui.open(
    startDialogue({
      id: 'auto',
      cues: [
        { slot: 'bottom', rows: [{ text: 'A', speed: 10 }], autoAdvance: 100 },
        { slot: 'top', speaker: 'name', rows: [{ text: 'B', speed: 10 }] },
      ],
    }),
    100,
  )
  ui.render(110)
  const tail = ui.observe()
  expect(tail).toMatchObject({ cueIndex: 0, phase: 'auto-advance', slot: 'bottom' })
  ui.advance(150)
  expect(ui.dismissTimedNarration(150)).toBe(false)
  expect(ui.observe()).toEqual(tail)
  ui.render(209)
  expect(ui.observe()).toEqual(tail)
  ui.render(210)
  expect(ui.observe()).toMatchObject({
    cueIndex: 1,
    slot: 'top',
    speaker: 'name',
    phase: 'typing',
    rowTextIds: ['B'],
  })
  ui.close()
  expect(ui.observe()).toBeNull()
})

test('a timed cue keeps its first page until the player turns it', async () => {
  const { ui, startDialogue } = await box()
  ui.open(
    startDialogue({
      id: 'paged-tail',
      cues: [
        {
          slot: 'bottom',
          rows: ['A', 'B', 'C', 'D', 'E'].map((text) => ({ text, speed: 10 })),
          autoAdvance: 100,
        },
      ],
    }),
    0,
  )
  ui.render(40)
  ui.render(1000)
  expect(ui.observe()).toMatchObject({
    pageIndex: 0,
    phase: 'waiting-input',
    pageText: 'A\nB\nC\nD',
  })
  ui.advance(1000)
  ui.render(1010)
  expect(ui.observeSlots()[0]?.visibleText).toBe('E')
  expect(ui.observe()).toMatchObject({ pageIndex: 1, phase: 'auto-advance' })
  ui.render(1109)
  expect(ui.observe()?.pageIndex).toBe(1)
  ui.render(1110)
  expect(ui.observe()).toBeNull()
})

test('world timed narration owns a full visible interval or the next pressed key', async () => {
  const { ui, startDialogue } = await box()
  const notice: Dialogue = {
    id: 'timed-notice',
    cues: [{ slot: 'narration', rows: [{ text: 'A' }], autoAdvance: 1400 }],
  }
  ui.open(startDialogue(notice), 10, 'script')
  expect(ui.dismissTimedNarration(100)).toBe(false)
  ui.render(250)
  expect(ui.observe()).toMatchObject({
    slot: 'narration',
    phase: 'auto-advance',
    pageStartedAtMs: 250,
  })
  expect(ui.dismissTimedNarration(500)).toBe(true)
  expect(ui.observeSlots()).toEqual([])

  const joinedScroll: Dialogue = {
    id: 'joined-scroll',
    cues: [
      {
        slot: 'narration',
        rows: ['A', 'B', 'C', 'D', 'E'].map((text) => ({ text })),
        autoAdvance: 1400,
      },
    ],
  }
  ui.open(startDialogue(joinedScroll), 2000, 'script')
  ui.render(2300)
  expect(ui.observeSlots()[0]?.visibleText).toBe('ABCDE')
  expect(ui.observe()).toMatchObject({ pageCount: 1, phase: 'auto-advance', pageText: 'ABCDE' })
  ui.render(3699)
  expect(ui.observeSlots()[0]?.visibleText).toBe('ABCDE')
  ui.render(3700)
  expect(ui.observe()).toBeNull()
})

test('narration becomes input-ready only after its actual render', async () => {
  // Locale 富文本可用于作者旁白，颜色由实际解析器从字符串提取。
  const { ui, startDialogue, h } = await box({ 'narration.fixture': 'A<yellow>B</yellow>' })
  const cue = resolveAuthorDialogueCue(
    {
      identity: { kind: 'narration' },
      slot: 'narration',
      rows: [{ text: 'narration.fixture' }],
    },
    {},
  )
  ui.open(startDialogue({ id: 'n', cues: [cue] }), 0, 'script')
  expect(ui.observe()?.phase).toBe('typing')
  ui.render(0)
  expect(ui.observe()).toMatchObject({
    slot: 'narration',
    phase: 'waiting-input',
    pageText: 'AB',
  })
  const draws = renderedGlyphs(h)
  expect(draws).toEqual([
    { x: 160, y: 50, rgba: [0, 0, 0, 255] },
    { x: 168, y: 50, rgba: [255, 223, 134, 255] },
  ])
  ui.advance(1)
  expect(ui.observe()).toBeNull()
})

test('单行卷轴一次呈现五个源行，确认后直接离开', async () => {
  const { ui, startDialogue } = await box()
  const cue = resolveAuthorDialogueCue(
    {
      identity: { kind: 'narration' },
      slot: 'narration',
      rows: ['A', 'B', 'C', 'D', 'E'].map((text) => ({ text })),
    },
    {},
  )
  ui.open(startDialogue({ id: 'scroll', cues: [cue] }), 0, 'script')
  ui.render(1)
  expect(ui.observeSlots()[0]?.visibleText).toBe('ABCDE')
  expect(ui.observe()).toMatchObject({
    pageCount: 1,
    pageTextIds: ['A', 'B', 'C', 'D', 'E'],
    phase: 'waiting-input',
    pageText: 'ABCDE',
  })
  ui.advance(2)
  expect(ui.observe()).toBeNull()
})

test('runtime narration paints literal spans using the supplied colors', async () => {
  const { ui, h } = await box()
  const name = 'B<yellow>C</yellow>'
  ui.openNarration('stolen-item', [{ text: 'A' }, { text: name, color: 'redAlt' }], 0)
  ui.render(0)
  expect(ui.observeSlots()[0]?.visibleText).toBe(`A${name}`)
  expect(ui.observe()?.pageText).toBe(`A${name}`)
  const colors = renderedGlyphs(h).map(({ rgba }) => rgba)
  expect(colors).toEqual([[0, 0, 0, 255], ...[...name].map(() => [150, 32, 24, 255])])
})

test('canonical inn reward is fully shown then closes after 1400ms without another confirmation', async () => {
  const { ui, startDialogue } = await box()
  const flow = validateAuthorScenes([structuredClone(authorInn)])[0]?.entities.find(
    (entity) => entity.id === 'e56',
  )?.behaviors?.trigger?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('missing canonical inn flow')
  const command = flow.stages
    .find((stage) => stage.id === flow.initial)
    ?.body.find(
      (entry) =>
        entry.kind === 'dialog' &&
        entry.cue.rows.some((row) => 'text' in row && row.text === 'dlg.51'),
    )
  if (command?.kind !== 'dialog') throw new Error('missing canonical reward cue')
  const cue = resolveAuthorDialogueCue(command.cue, {})
  ui.open(startDialogue({ id: 'inn-reward', cues: [cue] }), 100)
  ui.render(100)
  expect(ui.observe()).toMatchObject({
    slot: 'narration',
    phase: 'auto-advance',
    rowTextIds: ['dlg.51'],
  })
  ui.render(1499)
  expect(ui.observe()?.phase).toBe('auto-advance')
  ui.render(1500)
  expect(ui.observe()).toBeNull()
})

test('typed reward rows render current item names and amounts without manufactured text IDs', async () => {
  const locale = { 'item.herb': '雪莲子' }
  const { ui, startDialogue } = await box(locale)
  const itemCue = {
    slot: 'narration' as const,
    rows: [{ reward: { kind: 'item' as const, itemName: 'item.herb', count: 3 } }],
  }
  const moneyCue = {
    slot: 'narration' as const,
    rows: [{ reward: { kind: 'money' as const, amount: 50 } }],
  }
  ui.open(startDialogue({ id: 'rewards', cues: [itemCue, moneyCue] }), 0)
  ui.render(0)
  expect(ui.observe()).toMatchObject({
    pageText: '获得雪莲子 × 3',
    rowTextIds: ['item.herb'],
    pageTextIds: ['item.herb'],
    phase: 'waiting-input',
  })
  ui.advance(1)
  ui.render(1)
  expect(ui.observe()).toMatchObject({
    pageText: '获得50文钱',
    rowTextIds: [],
    pageTextIds: [],
    phase: 'waiting-input',
  })
  ui.advance(2)
  expect(ui.observe()).toBeNull()
  locale['item.herb'] = '新名字'
  ui.open(startDialogue({ id: 'renamed-item', cues: [itemCue] }), 3)
  ui.render(3)
  expect(ui.observe()?.pageText).toBe('获得新名字 × 3')
})
