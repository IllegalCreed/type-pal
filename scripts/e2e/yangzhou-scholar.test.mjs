import assert from 'node:assert/strict'
import test from 'node:test'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

test('定金紧接最后一句时，完整的确认帧、输入和相邻提示必须按序出现', () => {
  const line = '好～先付一半！'
  const slot = { slot: 'bottom', speaker: '李逍遥∶', portrait: null, portraitLayout: false }
  const group = { ...slot, speaker: '李逍遥', rows: [{ ip: 21257, text: line }] }
  const last = {
    id: 153,
    atMs: 19363,
    lit: true,
    effects: {},
    slots: [{ ...slot, lines: [line] }],
    marks: [
      ['title', '李逍遥∶', 12, 108],
      ['text', line, 44, 126],
    ],
    dialogueWait: 'bottom',
  }
  const deposit = {
    id: 154,
    atMs: 19463,
    slots: [{ slot: 'narration', lines: ['得一千五百文钱'] }],
  }
  const check = (frame, atMs, notice) =>
    checkTyping([frame], [group], [{ atMs }], [], true, [], notice)
  assert.deepEqual(check(last, 19370, deposit), [last])
  assert.throws(() => check(last, 19370, { ...deposit, id: 155 }))
  assert.throws(() => check(last, 19464, deposit))
  assert.throws(() => check({ ...last, dialogueWait: null }, 19370, deposit))
  assert.throws(() => check(last, 19370, undefined))
})
