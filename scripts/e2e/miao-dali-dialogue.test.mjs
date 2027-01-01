import assert from 'node:assert/strict'
import test from 'node:test'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

test('大理黑苗战，确认后第一帧进战斗也必须清空场景对白', () => {
  const text = '呸！臭丫头，被你给发现了'
  const line = '留你不得！'
  const title = '路人'
  const dialogue = { slot: 'top', speaker: title, portrait: null, portraitLayout: false }
  const group = {
    ...dialogue,
    rows: [
      { ip: 29399, text },
      { ip: 29400, text: line },
    ],
  }
  const field = {
    id: 171,
    atMs: 21054,
    lit: true,
    effects: { battle: false },
    dialogueWait: 'top',
    slots: [{ ...dialogue, speaker: `${title}∶`, lines: [text, line] }],
    marks: [
      ['title', `${title}∶`, 12, 8],
      ['text', text, 44, 26],
      ['text', line, 44, 44],
      ['cursor', 0, 124, 44],
    ],
  }
  const battle = {
    id: 172,
    atMs: 21161,
    effects: { battle: true },
    dialogueWait: null,
    slots: [],
    marks: [],
  }
  const check = (first, last = field) =>
    checkTyping([last, first], [group], [{ atMs: 21060 }], [], true, [])
  assert.deepEqual(check(battle), [field])
  assert.throws(() => check({ ...battle, id: 173 }))
  assert.throws(() => check({ ...battle, slots: field.slots }))
  assert.throws(() => check({ ...battle, marks: field.marks }))
  assert.throws(() => check({ ...battle, dialogueWait: 'top' }))
  assert.throws(() => check(battle, { ...field, dialogueWait: null }))
})
