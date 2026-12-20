import type { AuthorScriptFlow, SceneReveal } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { dialogue, flowOf, preview, settle } from './__tests__/playback-canonical-fixtures.js'

describe('Canonical preview presentation clock', () => {
  test.each<{ reveal: SceneReveal; log: string; black: number }>([
    { reveal: { kind: 'fade', outMs: 0, inMs: 120 }, log: '入场呈现：淡入 120ms', black: 1 },
    {
      reveal: { kind: 'dither', ms: 120, source: 'previousPresentedFrame' },
      log: '入场呈现：逐像素渐变 120ms（预览只模拟时长）',
      black: 0,
    },
  ])('entry $reveal.kind finishes preparation before blocking reveal and body', async ({
    reveal,
    log,
    black,
  }) => {
    const r = preview(),
      p = r.p
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'entry',
      stages: [
        {
          id: 'entry',
          entry: {
            prepare: [
              { kind: 'teleportParty', pos: { col: 3, row: 4, height: 2 }, facing: 'left' },
            ],
            reveal,
          },
          body: [{ kind: 'giveMoney', delta: 7 }],
        },
      ],
    }
    await r.start(flow, { allowSceneEntry: true, runSceneEntry: true })
    expect(p.view.player.pos).toEqual({ col: 3, row: 4, height: 2 })
    expect(p.view.player.facing).toBe('left')
    expect(p.view.fadeBlack).toBe(black)
    expect(p.view.logs).toEqual([log])
    p.tick(60)
    await settle()
    expect(p.view.fadeBlack).toBe(black / 2)
    expect(p.view.logs).toEqual([log])
    p.tick(60)
    await settle()
    expect(p.mode).toBe('done')
    expect(p.view.fadeBlack).toBe(0)
    expect(p.view.logs).toEqual([log, '💰 +7 钱'])
    r.unchanged()
  })

  test('skipping scene entry does not execute its prepare/reveal but still runs body', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      {
        kind: 'stages',
        initial: 'entry',
        stages: [
          {
            id: 'entry',
            entry: {
              prepare: [{ kind: 'setPartyFacing', facing: 'left' }],
              reveal: { kind: 'fade', outMs: 0, inMs: 300 },
            },
            body: [{ kind: 'giveMoney', delta: 1 }],
          },
        ],
      },
      { allowSceneEntry: true, runSceneEntry: false },
    )
    expect(p.mode).toBe('done')
    expect(p.view.player.facing).toBe('down')
    expect(p.view.logs).toEqual(['💰 +1 钱'])
    expect(p.tick(300)).toBe(false)
    r.unchanged()
  })

  test('default fade duration exposes intermediate alpha and releases its tail only at 300ms', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'fade', dir: 'out' },
        { kind: 'giveMoney', delta: 4 },
      ]),
    )
    p.tick(75)
    await settle()
    expect(p.view.fadeBlack).toBe(0.25)
    expect(p.view.logs).toEqual([])
    p.tick(225)
    await settle()
    expect(p.view.fadeBlack).toBe(1)
    expect(p.view.logs).toEqual(['💰 +4 钱'])
    expect(p.mode).toBe('done')
    p.stop()
    expect(p.view.fadeBlack).toBe(0)
    r.unchanged()
  })

  test('default dither waits 720ms without pretending to render pixels', async () => {
    const r = preview(),
      p = r.p
    await r.start(flowOf([{ kind: 'ditherScreen' }, { kind: 'giveMoney', delta: 6 }]))
    expect(p.view.logs).toEqual(['逐像素渐变 720ms（编辑器预览只模拟时长）'])
    p.tick(719)
    await settle()
    expect(p.mode).toBe('running')
    expect(p.view.fadeBlack).toBe(0)
    p.tick(1)
    await settle()
    expect(p.mode).toBe('done')
    expect(p.view.logs.at(-1)).toBe('💰 +6 钱')
    r.unchanged()
  })

  test('a fade-out and fade-in bracket the pose change before dialogue', async () => {
    const { p, start, unchanged } = preview()
    await start(
      flowOf([
        { kind: 'fade', dir: 'out', ms: 100 },
        { kind: 'setPartyFacing', facing: 'right' },
        { kind: 'fade', dir: 'in', ms: 100 },
        dialogue('after fade'),
      ]),
    )
    p.tick(100)
    await settle()
    expect(p.view.player.facing).toBe('right')
    expect(p.view.fadeBlack).toBe(1)
    expect(p.view.dialog).toBeNull()
    p.tick(100)
    await settle()
    expect(p.view.fadeBlack).toBe(0)
    expect(p.view.dialog?.cue.rows).toEqual([{ text: 'after fade' }])
    p.confirmDialog()
    await settle()
    expect(p.mode).toBe('done')
    unchanged()
  })

  test('stopping a preview during the RGB fade cancels its continuation and permits a fresh run', async () => {
    const r = preview()
    const flow = flowOf([
      { kind: 'fade', dir: 'out', ms: 400, color: [72, 144, 112] },
      { kind: 'giveMoney', delta: 8 },
    ])
    await r.start(flow)
    r.p.tick(100)
    await settle()
    expect(r.p.view).toMatchObject({
      fadeBlack: 0.25,
      fadeColor: [72, 144, 112],
      fadeDirection: 'out',
      logs: [],
    })
    r.p.stop()
    expect(r.p.tick(600)).toBe(false)
    await settle()
    expect(r.p.view.fadeBlack).toBe(0)
    expect(r.p.view.logs).toEqual([])
    expect(r.p.error).toBeNull()
    expect(r.p.mode).toBe('idle')

    await r.start(flow)
    r.p.tick(400)
    await settle()
    expect(r.p.view.logs).toContain('💰 +8 钱')
    r.unchanged()
  })

  test('missing canonical target fails visibly, clears hold and skips subsequent commands', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'holdScreen', color: 'black', token: 'cut' },
        { kind: 'loadScene', scene: 'another-room' },
        { kind: 'giveMoney', delta: 99 },
      ]),
    )
    expect(p.mode).toBe('done')
    expect(p.activePath).toBeNull()
    expect(p.view.fadeBlack).toBe(0)
    expect(p.view.logs).toEqual([
      '⬛ 保持黑屏（cut）',
      '⚠ 预览中断：预览没有作者场景定义 another-room，无法解析绑定',
    ])
    r.unchanged()
  })
})

test('an unresolved speaker in an edit interrupts preparation and leaves the player reusable', async () => {
  const { p, start, unchanged } = preview()
  // A well-formed cue can temporarily lose its actor before the save preflight.
  await start(
    flowOf([
      { kind: 'setPartyFacing', facing: 'up' },
      {
        kind: 'dialog',
        cue: {
          identity: { kind: 'actor', actor: 'removed' },
          rows: [{ text: 'not ready' }],
        },
      },
    ]),
  )
  expect(p.error).toContain('未知 Actor "removed"')
  expect(p.mode).toBe('done')
  expect(p.stepNumber).toBe(0)
  expect(p.view.player.facing).toBe('down')
  expect(p.view.dialog).toBeNull()

  await start(flowOf([dialogue('ready')]))
  expect(p.error).toBeNull()
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'ready' }])
  unchanged()
})
