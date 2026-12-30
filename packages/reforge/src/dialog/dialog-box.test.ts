// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { startDialogue } from '../dialogue.js'
import { DialogBox, dialogSlotShowsCursor } from './dialog-box.js'

describe('DialogBox slot cursor contract', () => {
  test('center/narration 不画普通对话箭头', () => {
    expect(dialogSlotShowsCursor('center')).toBe(false)
    expect(dialogSlotShowsCursor('narration')).toBe(false)
    expect(dialogSlotShowsCursor('top')).toBe(true)
    expect(dialogSlotShowsCursor('bottom')).toBe(true)
  })
})

test('一个 Unicode 码点占一次打字间隔，后续行按时显示', () => {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) throw new Error('2D canvas is required')
  const glyph = { width: 8, height: 1, bitmap: Uint8Array.of(0x80) }
  const dialog = new DialogBox(context, { has: () => true, get: () => glyph }, [])
  dialog.open(
    startDialogue({
      id: 'unicode-timing',
      cues: [
        {
          rows: [
            { text: 'A\u{20bb7}', speed: 10 },
            { text: 'B', speed: 10 },
          ],
        },
      ],
    }),
    0,
  )
  dialog.render(20)
  expect(dialog.observeSlots()[0]?.visibleText).toBe('A\u{20bb7}\n')
  dialog.render(30)
  expect(dialog.observeSlots()[0]?.visibleText).toBe('A\u{20bb7}\nB')
  expect(dialog.observe()?.phase).toBe('waiting-input')
})

test('an unprompted field page hands off only to the identical instant battle opener', () => {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) throw new Error('2D canvas is required')
  const glyph = { width: 8, height: 1, bitmap: Uint8Array.of(0x80) }
  const box = new DialogBox(context, { has: () => true, get: () => glyph }, [])
  const opening = { speaker: 'A', rows: [{ text: 'B', speed: 0 }] }
  function show(delay: number) {
    box.open(
      startDialogue({
        id: 'field',
        cues: [{ ...opening, slot: 'top', autoAdvance: delay }],
      }),
      0,
      'script',
    )
    box.render(10)
    expect(box.active).toBe(false)
    expect(box.visible).toBe(true)
  }
  show(0)
  const release = box.retainBattleEntry(opening)
  box.render(20)
  expect(box.observeSlots()).toMatchObject([{ slot: 'top', active: false, visibleText: 'B' }])
  release?.()
  expect(box.visible).toBe(false)
  show(0)
  expect(box.retainBattleEntry({ ...opening, speaker: 'C' })).toBeUndefined()
  expect(box.retainBattleEntry({ ...opening, rows: [{ text: 'B' }] })).toBeUndefined()
  box.close()
  show(10)
  expect(box.retainBattleEntry(opening)).toBeUndefined()
})
