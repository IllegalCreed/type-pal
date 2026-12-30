import { expect, test } from 'vitest'
import { translateCasualtyScript } from './pal-casualty-scripts.js'
import type { SourceCmd } from './source-facts.js'

test('translates ordered probability gates, resource recovery, and four temporary stats', () => {
  const commands: SourceCmd[] = [
    { op: 'raw', opcode: 6, operands: [75, 10, 0] },
    { op: 'raw', opcode: 6, operands: [66, 15, 0] },
    { op: 'raw', opcode: 6, operands: [50, 17, 0] },
    // 兜底 @3
    { op: 'setDialogStyleBottom' },
    { op: 'showDialog', messageIndex: 13470, text: '　啊～！' },
    { op: 'setDialogStyleNarration' },
    { op: 'showDialog', messageIndex: 13471, text: '斗志燃烧，体力恢复' },
    { op: 'raw', opcode: 0x1b, operands: [0, 9999, 0] },
    { op: 'raw', opcode: 0x30, operands: [17, 5, 0] },
    { op: 'end' },
    // 门1 @10
    { op: 'setDialogStyleBottom' },
    { op: 'showDialog', messageIndex: 13472, text: '　可恶的家伙！' },
    { op: 'raw', opcode: 0x1c, operands: [0, 9999, 0] },
    { op: 'raw', opcode: 0x30, operands: [18, 10, 0] },
    { op: 'end' },
    // 门2 @15
    { op: 'raw', opcode: 0x30, operands: [20, 90, 0] },
    { op: 'end' },
    // 门3 @17
    { op: 'raw', opcode: 0x30, operands: [21, 90, 0] },
    { op: 'end' },
  ]
  const locale = { existing: 'keep' }
  const script = translateCasualtyScript(commands, 0, locale)
  expect(script).toEqual({
    gates: [
      {
        chance: 75,
        branch: {
          lines: [{ text: 'dlg.13472', style: 'bottom' }],
          effects: [
            { kind: 'heal', resource: 'mp' },
            { kind: 'tempStatBuff', stat: 'magic', percent: 10 },
          ],
        },
      },
      {
        chance: 66,
        branch: {
          lines: [],
          effects: [{ kind: 'tempStatBuff', stat: 'speed', percent: 90 }],
        },
      },
      {
        chance: 50,
        branch: {
          lines: [],
          effects: [{ kind: 'tempStatBuff', stat: 'luck', percent: 90 }],
        },
      },
    ],
    fallback: {
      lines: [
        { text: 'dlg.13470', style: 'bottom' },
        { text: 'dlg.13471', style: 'narration', autoAdvance: 1400 },
      ],
      effects: [
        { kind: 'heal', resource: 'hp' },
        { kind: 'tempStatBuff', stat: 'attack', percent: 5 },
      ],
    },
  })
  expect(locale).toEqual({
    existing: 'keep',
    'dlg.13470': '　啊～！',
    'dlg.13471': '斗志燃烧，体力恢复',
    'dlg.13472': '　可恶的家伙！',
  })
})

test('a timed continuation ends its cue before redraw and a new portrait', () => {
  const commands = [
    { op: 'raw', opcode: 6, operands: [75, 2] },
    { op: 'end' },
    { op: 'setDialogStyleBottom', arg0: 8 },
    { op: 'showDialog', messageIndex: 1, text: '开始' },
    { op: 'showDialog', messageIndex: 2, text: '稍等~60' },
    { op: 'showDialog', messageIndex: 3, text: '另起' },
    { op: 'raw', opcode: 5, operands: [0, 0, 0] },
    { op: 'setDialogStyleTop', arg0: 22 },
    { op: 'showDialog', messageIndex: 4, text: '结束~7' },
    { op: 'end' },
  ]
  const locale = {}
  expect(translateCasualtyScript(commands, 0, locale).gates[0]?.branch).toEqual({
    lines: [
      { text: 'dlg.1', style: 'bottom', portrait: { asset: 'portrait.pal.008', side: 'right' } },
      { text: 'dlg.2', style: 'bottom', sameCue: true, autoAdvance: 685 },
      { text: 'dlg.3', style: 'bottom', portrait: { asset: 'portrait.pal.008', side: 'right' } },
      {
        text: 'dlg.4',
        style: 'top',
        clearBefore: true,
        portrait: { asset: 'portrait.pal.022', side: 'left' },
        autoAdvance: 80,
      },
    ],
    effects: [],
  })
  expect(locale).toEqual({ 'dlg.1': '开始', 'dlg.2': '稍等', 'dlg.3': '另起', 'dlg.4': '结束' })
})

test.each([
  ['unsupported opcode', { op: 'raw', opcode: 0x99 }, '不支持的 opcode 0x99'],
  ['unsupported command', { op: 'loadScene' }, '不支持的指令 loadScene'],
  [
    'nonzero redraw flags',
    { op: 'raw', opcode: 5, operands: [0, 1, 0] },
    'B11-1 casualty: branch @2 0x05 参数非空 [0,1,0]',
  ],
  ['unknown stat', { op: 'raw', opcode: 0x30, operands: [19, 10] }, '0x30 参数无效'],
  ['negative stat delta', { op: 'raw', opcode: 0x30, operands: [17, -1] }, '0x30 参数无效'],
  ['missing message', { op: 'showDialog', text: 'missing id' }, 'showDialog 缺 messageIndex/text'],
] satisfies [
  string,
  SourceCmd,
  string,
][])('casualty rejects %s without altering source commands', (_label, command, error) => {
  const commands: SourceCmd[] = [
    { op: 'raw', opcode: 6, operands: [75, 2, 0] },
    { op: 'end' },
    command,
    { op: 'end' },
  ]
  const before = structuredClone(commands)
  expect(() => translateCasualtyScript(commands, 0, {})).toThrow(error)
  expect(commands).toEqual(before)
})

test('rejects an entry without a probability gate', () => {
  expect(() => translateCasualtyScript([{ op: 'end' }], 0, {})).toThrow(
    'B11-1 casualty: entry @0 缺 0x06 概率门',
  )
})
test.each([
  { operands: [1.5, 2] },
  { operands: [1, 2, 9] },
])('rejects malformed gate arguments $operands', ({ operands }) => {
  const commands = [{ op: 'raw', opcode: 6, operands }, { op: 'end' }, { op: 'end' }]
  expect(() => translateCasualtyScript(commands, 0, {})).toThrow(
    'B11-1 casualty: 0x06 门 @0 参数无效',
  )
})

test.each([2, 99])('requires a terminated branch at address %i', (target) => {
  const commands = [
    { op: 'raw', opcode: 6, operands: [100, target] },
    { op: 'end' },
    { op: 'setDialogStyleTop' },
  ]
  expect(() => translateCasualtyScript(commands, 0, {})).toThrow(
    `B11-1 casualty: branch @${target} 未以 end 结束`,
  )
})

test('a negative portrait fails before adding its line to the locale', () => {
  const commands = [
    { op: 'raw', opcode: 6, operands: [100, 2] },
    { op: 'end' },
    { op: 'setDialogStyleTop', arg0: -1 },
    { op: 'showDialog', messageIndex: 13484, text: '测试台词' },
    { op: 'end' },
  ]
  const locale = {}
  expect(() => translateCasualtyScript(commands, 0, locale)).toThrow(
    'PAL casualty: invalid portrait at 2',
  )
  expect(locale).toEqual({})
})
