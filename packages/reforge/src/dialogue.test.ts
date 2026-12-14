import type { Dialogue } from '@type-pal/content'
import { expect, test } from 'vitest'
import { advanceCue, startDialogue } from './dialogue.js'

const dialogue: Dialogue = {
  id: 'greeting',
  cues: [
    { rows: [{ text: 'greeting.first' }] },
    { rows: [{ text: 'greeting.second' }] },
    { rows: [{ text: 'greeting.last' }] },
  ],
}

test('the dialog box can advance through cue indexes without changing the previous state', () => {
  const before = structuredClone(dialogue)
  const first = startDialogue(dialogue)
  expect(first.cueIdx).toBe(0)
  expect(first.dialogue).toBe(dialogue)

  const second = advanceCue(first)
  expect(second).toEqual({ dialogue, cueIdx: 1 })
  if (!second) throw new Error('Expected a second cue')
  const last = advanceCue(second)
  expect(last).toEqual({ dialogue, cueIdx: 2 })
  if (!last) throw new Error('Expected a final cue')

  expect(first.cueIdx).toBe(0)
  expect(second.cueIdx).toBe(1)
  expect(advanceCue(last)).toBeNull()
  expect(dialogue).toEqual(before)
})

test('advancing a one-cue script dialogue finishes it immediately', () => {
  const only: Dialogue = { id: 'line', cues: [{ rows: [{ text: 'one.line' }] }] }
  expect(advanceCue(startDialogue(only))).toBeNull()
})
