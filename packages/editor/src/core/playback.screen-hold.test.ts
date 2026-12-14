import { expect, test } from 'vitest'
import { dialogue, flowOf, preview, settle } from './__tests__/playback-canonical-fixtures.js'

const hold = { kind: 'holdScreen', color: 'black', token: 'entrance' } as const

test('keeps the curtain through intervening effects and reveals it over the default duration', async () => {
  const { p, start, unchanged } = preview()
  await start(
    flowOf([
      hold,
      { kind: 'setPartyFacing', facing: 'right' },
      { kind: 'revealScreen', token: hold.token },
    ]),
  )
  expect(p.view.fadeBlack).toBe(1)
  expect(p.view.player.facing).toBe('right')
  p.tick(130)
  expect(p.view.fadeBlack).toBe(0.5)
  p.tick(130)
  await settle()
  expect(p.mode).toBe('done')
  expect(p.view.fadeBlack).toBe(0)
  expect(p.view.logs).toEqual(['⬛ 保持黑屏（entrance）', '🌅 恢复画面（entrance）'])
  unchanged()
})

test('a dither reveal releases the curtain immediately and delays the tail for its authored duration', async () => {
  const { p, start, unchanged } = preview()
  await start(
    flowOf([
      hold,
      { kind: 'revealScreen', token: hold.token, ditherMs: 720 },
      { kind: 'setPartyFacing', facing: 'right' },
    ]),
  )
  expect(p.view.logs.at(-1)).toBe('逐像素恢复画面 720ms（entrance）')
  expect(p.view.fadeBlack).toBe(0)
  p.tick(719)
  await settle()
  expect(p.view.player.facing).toBe('down')
  p.tick(1)
  await settle()
  expect(p.mode).toBe('done')
  expect(p.view.player.facing).toBe('right')
  unchanged()
})

test('a stop during held dialogue releases the curtain and its token before replay', async () => {
  const { p, start, unchanged } = preview()
  await start(flowOf([hold, dialogue('under curtain')]))
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'under curtain' }])
  expect(p.view.fadeBlack).toBe(1)

  p.stop()
  await settle()
  expect(p.mode).toBe('idle')
  expect(p.view.dialog).toBeNull()
  expect(p.view.fadeBlack).toBe(0)
  await start(flowOf([{ kind: 'revealScreen', token: hold.token }]))
  expect(p.error).toBe('黑屏恢复 token 不匹配: entrance')
  unchanged()
})

test('a mismatched token reports the failure, releases the curtain and skips the tail', async () => {
  const { p, start, unchanged } = preview()
  await start(
    flowOf([
      hold,
      { kind: 'revealScreen', token: 'another-entrance' },
      { kind: 'giveMoney', delta: 9 },
    ]),
  )
  expect(p.mode).toBe('done')
  expect(p.error).toBe('黑屏恢复 token 不匹配: another-entrance')
  expect(p.view.fadeBlack).toBe(0)
  expect(p.view.logs).toEqual([
    '⬛ 保持黑屏（entrance）',
    '⚠ 预览中断：黑屏恢复 token 不匹配: another-entrance',
  ])
  unchanged()
})
