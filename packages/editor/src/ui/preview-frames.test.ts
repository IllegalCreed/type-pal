import { expect, test, vi } from 'vitest'
import { flowOf, preview, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { previewFrames } from './preview-frames.js'

test('the canvas shows every stride through a late beat and turns on the arrival frame', async () => {
  const { p, start, unchanged } = preview()
  await start(
    flowOf([
      { kind: 'moveParty', to: { col: 1, row: 0, height: 2 }, speed: 'run' },
      { kind: 'moveParty', to: { col: 1, row: 2, height: 2 }, speed: 'run' },
      { kind: 'setPartyFacing', facing: 'left' },
      { kind: 'wait', ms: 1000 },
    ]),
  )
  const pending = new Map<number, FrameRequestCallback>()
  let id = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    pending.set(++id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => pending.delete(key))
  const drawn: Array<[number, number, number, string]> = []
  const stop = previewFrames(p, (now) => {
    const { pos, facing } = p.presentation.view.player
    drawn.push([now, pos.col, pos.row, facing])
  })
  try {
    for (const now of [0, 50, 100, 117, 200, 217, 250]) {
      for (const key of [...pending.keys()]) {
        const callback = pending.get(key)
        pending.delete(key)
        callback?.(now)
        await settle()
      }
    }
    expect(drawn).toEqual([
      [0, 0, 0, 'down'],
      [50, 0.5, 0, 'right'],
      [100, 1, 0.5, 'down'],
      [117, 1, 0.5, 'down'],
      [200, 1, 1, 'down'],
      [217, 1, 1.5, 'down'],
      [250, 1, 2, 'left'],
    ])
    unchanged()
  } finally {
    stop()
    vi.unstubAllGlobals()
  }
  expect(pending.size).toBe(0)
})
