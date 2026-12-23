// @vitest-environment jsdom
import type { AuthorScriptLibrary } from '@type-pal/content'
import { compressGzip, encodeSpriteChunk } from '@type-pal/reforge'
import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { colorCensus, isBlank, opaqueBounds } from '../__tests__/canvas-pixels.js'
import { gatedFileSource } from '../__tests__/gated-file-source.js'
import {
  mountPreviewCanvas,
  previewCanvasProject,
  pumpPreviewRaf,
  readyPreviewCanvas,
  waitForPreviewAssets,
} from '../__tests__/preview-canvas-fixture.js'
import { pollUntil } from '../__tests__/preview-clock.js'
import { flowOf, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { UpdateActorCommand } from '../core/actor-commands.js'
import { sha256Hex } from '../core/binary-signature.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import type { MemoryProject } from './__tests__/authoring-project-fixture.js'

let legal: MemoryProject
let tilesetPath: string

beforeEach(async () => {
  legal = await previewCanvasProject('preview-assets')
  const record = legal.state.assetCatalog.assets['tileset.generated.starter']
  if (!record) throw new Error('Expected the starter tileset')
  tilesetPath = record.path
})

test('the mounted canvas stays blank while its tileset is in flight and paints after the read', async () => {
  const gated = gatedFileSource(legal.source)
  const held = gated.gate(tilesetPath)
  try {
    const raf = vi.spyOn(window, 'requestAnimationFrame')
    const session = await mountPreviewCanvas(legal, {
      source: gated.source,
      hint: '请选择要预览的脚本',
    })
    await pollUntil(() => gated.calls.includes(tilesetPath), 'tileset read entered')
    expect(gated.completed).not.toContain(tilesetPath)
    expect(session.host.textContent).toContain('加载资产')
    expect(isBlank(session.canvas())).toBe(true)
    expect(raf).not.toHaveBeenCalled()

    held.resolve()
    await waitForPreviewAssets(session)
    await pumpPreviewRaf(4)
    const canvas = session.canvas()
    const painted = opaqueBounds(canvas)
    expect(gated.completed).toContain(tilesetPath)
    expect(painted?.count ?? 0).toBeGreaterThan(50)
    expect(canvas.width).toBeGreaterThanOrEqual(80)
    expect(session.host.textContent).toContain('请选择要预览的脚本')
    expect(session.host.querySelector('[aria-label="演出预览控制"]')).not.toBeNull()
    await pumpPreviewRaf(4)
    expect(opaqueBounds(canvas)).toEqual(painted)
  } finally {
    held.resolve()
  }
})

test('a failed read leaves the canvas blank and replacing its source recovers the same mount', async () => {
  const failure = '瓦片集字节被拒绝'
  const healthyRead = vi.spyOn(legal.source, 'readBytes')
  const failing = {
    ...legal.source,
    readBytes: async (path: string, signal?: AbortSignal) => {
      if (path === tilesetPath) throw new Error(failure)
      return legal.source.readBytes(path, signal)
    },
  }
  const raf = vi.spyOn(window, 'requestAnimationFrame')
  const session = await mountPreviewCanvas(legal, { source: failing })
  await pollUntil(
    () => session.host.querySelector('.preview-tip.err')?.textContent?.includes(failure) === true,
    'read failure surfaced',
  )
  const canvas = session.canvas()
  expect(isBlank(canvas)).toBe(true)
  expect(raf).not.toHaveBeenCalled()
  expect(healthyRead.mock.calls.map(([path]) => path)).not.toContain(tilesetPath)

  await session.changeSource(legal.source)
  await waitForPreviewAssets(session)
  await pumpPreviewRaf(4)
  expect(session.canvas()).toBe(canvas)
  expect(session.host.textContent).not.toContain(failure)
  expect(healthyRead.mock.calls.map(([path]) => path)).toContain(tilesetPath)
  expect(opaqueBounds(canvas)?.count ?? 0).toBeGreaterThan(100)
})

test('framing the same ready scene leaves the loaded tileset in place', async () => {
  const reads = vi.spyOn(legal.source, 'readBytes')
  const session = await mountPreviewCanvas(legal, { sceneFraming: true })
  await waitForPreviewAssets(session)
  await pumpPreviewRaf(4)
  const canvas = session.canvas()
  const before = reads.mock.calls.filter(([path]) => path === tilesetPath).length
  expect(before).toBeGreaterThan(0)
  expect(opaqueBounds(canvas)?.count ?? 0).toBeGreaterThan(50)

  await session.frameScene(false)
  await pumpPreviewRaf(4)
  expect(session.canvas()).toBe(canvas)
  expect(opaqueBounds(canvas)?.count ?? 0).toBeGreaterThan(50)
  expect(reads.mock.calls.filter(([path]) => path === tilesetPath)).toHaveLength(before)
})

test('a missing shared script leaves an unresolved path instead of loading inherited data', async () => {
  // In-progress script edit, not a project that would pass the save preflight.
  const session = await mountPreviewCanvas(legal, {
    flow: flowOf([{ kind: 'callScript', script: 'constructor' }]),
  })
  await waitForPreviewAssets(session)
  expect(session.host.querySelector('[aria-label="移动轨迹"]')?.getAttribute('title')).toContain(
    '共享脚本 constructor 缺失',
  )
})

// Palette index 10 is absent from the starter scene. Use a real encoded replacement.
function hasCostumePixel(canvas: HTMLCanvasElement) {
  return colorCensus(canvas).opaque.has('200,84,68,255')
}

async function registerCostume(colors = [10]) {
  const width = 12
  const height = 16
  const encoded = await compressGzip(
    encodeSpriteChunk(
      colors.map((color) => ({
        width,
        height,
        pixels: new Uint8Array(width * height).fill(color),
        opaque: new Uint8Array(width * height).fill(1),
      })),
    ),
  )
  const bytes = Uint8Array.from(encoded).buffer
  const asset = 'sprite.story-costume'
  const costume = 'story-costume'
  const path = 'assets/authored/sprites/story-costume.rle'
  legal.disk.set(path, bytes)
  legal.state.assetCatalog.assets[asset] = {
    kind: 'sprite',
    path,
    mediaType: 'application/vnd.type-pal.rle',
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
    origin: { kind: 'authored' },
  }
  legal.state.sprites = [
    ...(legal.state.sprites ?? []),
    { id: costume, label: 'Story costume', asset, layout: { kind: 'static' } },
  ]
  return { costume, path }
}

test('a static strip advances on animEntity and returns to its standing pose on movement', async () => {
  const { costume } = await registerCostume([8, 10, 10, 10])
  const scene = legal.state.scenes[0]!
  const target = { scene: scene.id, entity: 'guest' }
  scene.entities.push({ id: target.entity, sprite: costume, pos: { ...scene.entry.pos } })
  assertProjectSaveValid(legal.state)
  const session = await readyPreviewCanvas(legal, {
    focusEntityId: target.entity,
    flow: flowOf([
      { kind: 'stepEntity', target, dir: 'left' },
      { kind: 'animEntity', target },
      { kind: 'stepEntity', target, dir: 'right' },
      { kind: 'wait', ms: 100 },
    ]),
  })
  const step = session.host.querySelector<HTMLButtonElement>('button[aria-label="单步"]')
  if (!step) throw new Error('Expected the preview step button')
  await pumpPreviewRaf()
  expect(hasCostumePixel(session.canvas())).toBe(false)
  for (const [i, visible] of [false, true, false].entries()) {
    await act(async () => {
      step.click()
      await settle()
    })
    await pumpPreviewRaf()
    expect(session.sessionPlayback.stepNumber).toBe(i + 1)
    expect(hasCostumePixel(session.canvas())).toBe(visible)
  }
})

test('changing the actor sprite updates the same scene without reopening the preview', async () => {
  const { costume } = await registerCostume()
  const scene = legal.state.scenes[0]!
  scene.entities.push({ id: 'guest', actor: 'hero', pos: { ...scene.entry.pos }, facing: 'down' })
  assertProjectSaveValid(legal.state)
  const session = await readyPreviewCanvas(legal)
  await pumpPreviewRaf()
  const canvas = session.canvas()
  expect(hasCostumePixel(canvas)).toBe(false)
  legal.state = new UpdateActorCommand('hero', { spriteId: costume }).apply(legal.state)
  assertProjectSaveValid(legal.state)
  expect(legal.state.scenes[0]).toBe(scene)
  await session.render()
  await waitForPreviewAssets(session)
  await pumpPreviewRaf()
  expect(session.canvas()).toBe(canvas)
  expect(hasCostumePixel(canvas)).toBe(true)
})

test('an authored shared costume is ready before playback and appears after the command', async () => {
  const { costume, path } = await registerCostume()
  const change: AuthorScriptLibrary[string] = {
    name: 'Costume change',
    self: 'none',
    body: [{ kind: 'setActorSprite', actor: 'hero', sprite: costume }],
  }
  legal.state.sharedScripts = { ...legal.state.sharedScripts, constructor: change }
  assertProjectSaveValid(legal.state)

  const gated = gatedFileSource(legal.source)
  const held = gated.gate(path)
  try {
    const session = await mountPreviewCanvas(legal, {
      source: gated.source,
      flow: flowOf([
        { kind: 'callScript', script: 'constructor' },
        { kind: 'wait', ms: 2_000 },
      ]),
    })
    await pollUntil(() => gated.calls.includes(path), 'the authored costume read starts')
    expect(session.host.textContent).toContain('加载资产')
    expect(gated.completed).not.toContain(path)
    held.resolve()
    await waitForPreviewAssets(session)
    await pumpPreviewRaf()

    const canvas = session.canvas()
    expect(hasCostumePixel(canvas)).toBe(false)
    const play = session.host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')
    if (!play) throw new Error('Expected the preview play button')
    await act(async () => {
      play.click()
      await settle()
    })
    await pumpPreviewRaf()
    expect(session.sessionPlayback.mode).toBe('running')
    expect(session.sessionPlayback.view.player.spriteId).toBe(costume)
    expect(hasCostumePixel(canvas)).toBe(true)
  } finally {
    held.resolve()
  }
})

test('unmount cancels the next drawing frame', async () => {
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrame = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback)
    return nextFrame
  })
  const cancel = vi.fn((frame: number) => {
    frames.delete(frame)
  })
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const session = await mountPreviewCanvas(legal)
  await waitForPreviewAssets(session)
  expect(frames.size).toBe(1)
  await act(async () => {
    for (const [id, run] of [...frames]) {
      frames.delete(id)
      run(performance.now() + 16)
    }
  })
  expect(opaqueBounds(session.canvas())?.count ?? 0).toBeGreaterThan(50)
  expect(frames.size).toBe(1)
  const [scheduled] = frames.keys()

  await session.unmount()
  expect(cancel).toHaveBeenCalledWith(scheduled)
  expect(frames.size).toBe(0)
})
