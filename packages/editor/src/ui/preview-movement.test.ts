import { gridToPixel, type SceneDef } from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import { collectScriptMovementPreview } from '../core/script-movement-preview.js'
import { drawScriptMovementPreview, fitScriptMovementPreview } from './preview-movement.js'

const scene: SceneDef = {
  id: 'route',
  mapId: 'map-preview',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
  entities: [],
}

test('fit frames every waypoint in a shallow viewport with room for legend and numbered dots', () => {
  const movement = collectScriptMovementPreview({
    scene,
    flow: {
      kind: 'stages',
      initial: 'walk',
      stages: [
        {
          id: 'walk',
          body: [
            { kind: 'moveParty', to: { col: 20, row: 40, height: 0 }, speed: 'normal' },
            { kind: 'moveParty', to: { col: 60, row: 30, height: 0 }, speed: 'normal' },
          ],
        },
      ],
    },
  })
  expect(movement.tracks.map((track) => track.nodes.length)).toEqual([3])
  const size = { w: 1000, h: 200 }
  const fit = fitScriptMovementPreview(movement, size)!
  expect(fit.zoom).toBeLessThan(2)
  for (const node of movement.tracks.flatMap((track) => track.nodes)) {
    const pixel = gridToPixel(node.pos)
    const x = (pixel.x - fit.center.x) * fit.zoom + size.w / 2
    const y = (pixel.y - fit.center.y) * fit.zoom + size.h / 2
    expect(x).toBeGreaterThanOrEqual(24)
    expect(x).toBeLessThanOrEqual(size.w - 24)
    expect(y).toBeGreaterThanOrEqual(66)
    expect(y).toBeLessThanOrEqual(size.h - 24)
  }
  expect(fitScriptMovementPreview({ tracks: [], notes: [] }, size)).toBeUndefined()
})

describe('movement overlay drawing', () => {
  test('points and lines use the renderer camera/zoom, with dashed alternatives and isolated teleport diamonds', () => {
    const ctx: Parameters<typeof drawScriptMovementPreview>[0] = {
      save: vi.fn(),
      restore: vi.fn(),
      lineJoin: 'round',
      lineCap: 'round',
      setLineDash: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      strokeStyle: '',
      lineWidth: 1,
      stroke: vi.fn(),
      closePath: vi.fn(),
      arc: vi.fn(),
      fillStyle: '',
      fill: vi.fn(),
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      fillText: vi.fn(),
    }
    const movement = collectScriptMovementPreview({
      scene: { ...scene, entry: { ...scene.entry, pos: { col: 1, row: 2, height: 3 } } },
      flow: {
        kind: 'stages',
        initial: 'start',
        stages: [
          {
            id: 'start',
            body: [
              {
                kind: 'branch',
                cond: { kind: 'flag', flag: 'possible', is: true },
                then: [{ kind: 'moveParty', to: { col: 3, row: 4, height: 3 }, speed: 'normal' }],
              },
              { kind: 'teleportParty', pos: { col: 9, row: 0, height: 0 } },
            ],
          },
        ],
      },
    })
    drawScriptMovementPreview(ctx, movement, { x: -20, y: 4 }, 2)
    // gridToPixel marks the logical map point; sprite height does not silently move map dots.
    expect(ctx.moveTo).toHaveBeenCalledWith(8, 40)
    expect(ctx.lineTo).toHaveBeenCalledWith(8, 104)
    expect(ctx.lineTo).not.toHaveBeenCalledWith(328, 136)
    expect(ctx.arc).toHaveBeenCalledWith(8, 104, 9, 0, Math.PI * 2)
    expect(ctx.fillText).toHaveBeenCalledWith('1', 8, 104.5)
    expect(ctx.fillText).toHaveBeenCalledWith('2', 328, 136.5)
    expect(ctx.setLineDash).toHaveBeenCalledWith([6, 4])
    expect(ctx.closePath).toHaveBeenCalledTimes(1)
    expect(ctx.save).toHaveBeenCalledTimes(1)
    expect(ctx.restore).toHaveBeenCalledTimes(1)
  })
})
