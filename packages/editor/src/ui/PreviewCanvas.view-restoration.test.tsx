// @vitest-environment jsdom
import * as reforge from '@type-pal/reforge'
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { pointerOn } from '../__tests__/canvas-stage-test-ports.js'
import {
  previewCanvasProject,
  pumpPreviewRaf,
  readyPreviewCanvas,
} from '../__tests__/preview-canvas-fixture.js'

test('only the captured pointer moves the preview until capture is lost or cancelled', async () => {
  const legal = await previewCanvasProject('preview-drag-owner')
  const { host, canvas } = await readyPreviewCanvas(legal)
  const pointer = (event: Parameters<typeof pointerOn>[1], pointerId: number, clientX: number) =>
    act(async () => pointerOn(canvas(), event, { pointerId, clientX, clientY: 32 }))
  const reset = () => host.querySelector<HTMLButtonElement>('[aria-label="回正视图"]')
  await pointer('pointerdown', 4, 20)
  await pointer('pointermove', 9, 32)
  expect(reset()).toBeNull()
  await pointer('pointerup', 9, 32)
  await pointer('pointermove', 4, 24)
  expect(reset()).not.toBeNull()
  await pointer('pointercancel', 4, 24)
  await act(async () => reset()!.click())
  await pointer('pointermove', 4, 36)
  expect(reset()).toBeNull()

  await pointer('pointerdown', 7, 30)
  await act(async () => canvas().releasePointerCapture(7))
  await pointer('pointermove', 7, 50)
  expect(reset()).toBeNull()
})

test('an immediate playback completion restores the pre-play pan and zoom even when React batches running away', async () => {
  const legal = await previewCanvasProject('preview-view-restoration')
  const m = await readyPreviewCanvas(legal, {
    flow: {
      kind: 'stages',
      initial: 'start',
      stages: [
        {
          id: 'start',
          body: [{ kind: 'teleportParty', pos: { col: 10, row: 10, height: 0 } }],
        },
      ],
    },
  })
  const canvas = m.canvas()
  await act(async () => {
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }))
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', { pointerId: 1, clientX: 80, clientY: 80, bubbles: true }),
    )
    canvas.dispatchEvent(
      new PointerEvent('pointermove', { pointerId: 1, clientX: 140, clientY: 120, bubbles: true }),
    )
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }))
  })
  await pumpPreviewRaf(3)
  const before = canvas.toDataURL()
  const zoom = m.host.querySelector('[aria-label="回正视图"]')?.textContent
  expect(zoom).toContain('112%')
  await act(async () => {
    m.host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')!.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(m.sessionPlayback.mode).toBe('done')
  await pumpPreviewRaf(3)
  expect(m.host.querySelector('[aria-label="回正视图"]')?.textContent).toBe(zoom)
  expect(canvas.toDataURL()).toBe(before)
})

test('the first rendered reveal uses the game viewport at the map edge, even with a different scene entry', async () => {
  const legal = await previewCanvasProject('preview-arrival-camera')
  // Use one time origin for the renderer and rAF. Flush the play event before the first
  // browser paint so a pending idle callback cannot run inside a batched React update.
  vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  const entry = { pos: { col: 10, row: 10, height: 0 }, facing: 'right' as const }
  const scene = legal.state.scenes?.[0]
  if (!scene) throw new Error('Expected an authored arrival scene')
  scene.entry = entry
  scene.entities = []
  const m = await readyPreviewCanvas(legal)
  expect(m.scene.entry).toEqual(entry)
  const source = { id: m.scene.id, mapId: m.scene.mapId, entry, entities: [] }
  const landing = { col: 0, row: 0, height: 0 }
  const draw = vi.spyOn(reforge, 'renderSceneFrame')
  await act(async () => {
    m.sessionPlayback.playCanonical(
      'arrival',
      {
        kind: 'stages',
        initial: 'arrival',
        stages: [
          {
            id: 'arrival',
            entry: {
              prepare: [{ kind: 'teleportParty', pos: landing }],
              reveal: { kind: 'fade', outMs: 0, inMs: 400 },
            },
            body: [{ kind: 'wait', ms: 1000 }],
          },
        ],
      },
      {
        scene: source,
        sharedScripts: {},
        actorsById: {},
        allowSceneEntry: true,
        runSceneEntry: true,
      },
    )
  })
  expect(m.sessionPlayback.presentation.view.player.pos).toEqual(landing)
  expect(m.sessionPlayback.presentation.view.fadeBlack).toBe(1)
  expect(draw).not.toHaveBeenCalled()
  // At the origin the 320×200 game viewport clamps to the map bounds (-32, -40).
  const canvas = m.canvas()
  for (const frame of [1, 2, 3]) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16)
    })
    expect(draw).toHaveBeenCalledTimes(frame)
    expect(m.sessionPlayback.presentation.view.fadeBlack).toBeCloseTo(1 - (frame * 16) / 400)
    const { camera, worldScale } = draw.mock.calls[frame - 1]![2]
    expect(camera.x + canvas.width / worldScale / 2).toBe(128)
    expect(camera.y + canvas.height / worldScale / 2).toBe(60)
  }
})

test('a failed target load reports interruption beside its error and leaves the original canvas available', async () => {
  const legal = await previewCanvasProject('preview-scene-failure')
  const m = await readyPreviewCanvas(legal)
  const source = { id: m.scene.id, mapId: m.scene.mapId, entry: m.scene.entry, entities: [] }
  const target = { ...source, id: 'target', mapId: 'unavailable-map' }
  await act(async () => {
    m.sessionPlayback.playCanonical(
      'failure',
      {
        kind: 'stages',
        initial: 'start',
        stages: [{ id: 'start', body: [{ kind: 'loadScene', scene: 'target' }] }],
      },
      { scene: source, scenes: [source, target], sharedScripts: {}, actorsById: {} },
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(m.host.querySelector('[role="alert"]')?.textContent).toContain('unavailable-map')
  expect(m.host.textContent).toContain('预览中断')
  expect(m.host.textContent).not.toContain('播放完毕')
  expect(m.canvas().getAttribute('aria-label')).toBe(`场景预览：${source.id}`)
  expect(m.host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')?.disabled).toBe(false)
})
