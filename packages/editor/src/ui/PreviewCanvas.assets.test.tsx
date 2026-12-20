// @vitest-environment jsdom
import { compressGzip, encodeSpriteChunk } from '@type-pal/reforge'
import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { isBlank, opaqueBounds, requireRealCanvas2d } from '../__tests__/canvas-pixels.js'
import { installJsdomStageSemantics } from '../__tests__/canvas-stage-test-ports.js'
import { gatedFileSource } from '../__tests__/gated-file-source.js'
import {
  type MountedPreviewCanvas,
  mountPreviewCanvas,
  pumpPreviewRaf,
} from '../__tests__/preview-canvas-fixture.js'
import { pollUntil } from '../__tests__/preview-clock.js'
import { flowOf, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { sha256Hex } from '../core/binary-signature.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { loadLegalUiProject, type MemoryProject } from './__tests__/authoring-project-fixture.js'

let mounted: MountedPreviewCanvas | undefined
let legal: MemoryProject
let tilesetPath: string

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  installJsdomStageSemantics()
  requireRealCanvas2d()
  legal = await loadLegalUiProject('preview-assets')
  const record = legal.state.assetCatalog.assets['tileset.generated.starter']
  if (!record) throw new Error('Expected the starter tileset')
  tilesetPath = record.path
})

afterEach(async () => {
  await mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function waitReady(session: MountedPreviewCanvas): Promise<void> {
  await pollUntil(
    () =>
      session.host.textContent?.includes('就绪') === true &&
      !session.host.querySelector('.preview-tip.err') &&
      !session.host.textContent.includes('加载资产'),
    'Preview canvas assets ready',
  )
}

test('the mounted canvas stays blank while its tileset is in flight and paints after the read', async () => {
  const gated = gatedFileSource(legal.source)
  const held = gated.gate(tilesetPath)
  try {
    const raf = vi.spyOn(window, 'requestAnimationFrame')
    mounted = await mountPreviewCanvas(legal, {
      source: gated.source,
      hint: '请选择要预览的脚本',
    })
    const session = mounted
    await pollUntil(() => gated.calls.includes(tilesetPath), 'tileset read entered')
    expect(gated.completed).not.toContain(tilesetPath)
    expect(session.host.textContent).toContain('加载资产')
    expect(isBlank(session.canvas())).toBe(true)
    expect(raf).not.toHaveBeenCalled()

    held.resolve()
    await waitReady(session)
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
  mounted = await mountPreviewCanvas(legal, { source: failing })
  const session = mounted
  await pollUntil(
    () => session.host.querySelector('.preview-tip.err')?.textContent?.includes(failure) === true,
    'read failure surfaced',
  )
  const canvas = session.canvas()
  expect(isBlank(canvas)).toBe(true)
  expect(raf).not.toHaveBeenCalled()
  expect(healthyRead.mock.calls.map(([path]) => path)).not.toContain(tilesetPath)

  await session.changeSource(legal.source)
  await waitReady(session)
  await pumpPreviewRaf(4)
  expect(session.canvas()).toBe(canvas)
  expect(session.host.textContent).not.toContain(failure)
  expect(healthyRead.mock.calls.map(([path]) => path)).toContain(tilesetPath)
  expect(opaqueBounds(canvas)?.count ?? 0).toBeGreaterThan(100)
})

test('framing the same ready scene leaves the loaded tileset in place', async () => {
  const reads = vi.spyOn(legal.source, 'readBytes')
  mounted = await mountPreviewCanvas(legal, { sceneFraming: true })
  await waitReady(mounted)
  await pumpPreviewRaf(4)
  const canvas = mounted.canvas()
  const before = reads.mock.calls.filter(([path]) => path === tilesetPath).length
  expect(before).toBeGreaterThan(0)
  expect(opaqueBounds(canvas)?.count ?? 0).toBeGreaterThan(50)

  await mounted.frameScene(false)
  await pumpPreviewRaf(4)
  expect(mounted.canvas()).toBe(canvas)
  expect(opaqueBounds(canvas)?.count ?? 0).toBeGreaterThan(50)
  expect(reads.mock.calls.filter(([path]) => path === tilesetPath)).toHaveLength(before)
})

test('an authored shared costume is ready before playback and appears after the command', async () => {
  // Index 10 of the starter palette is red; its grass tiles never use it.
  const color = [200, 84, 68, 255] as const
  const width = 12
  const height = 16
  const encoded = await compressGzip(
    encodeSpriteChunk([
      {
        width,
        height,
        pixels: new Uint8Array(width * height).fill(10),
        opaque: new Uint8Array(width * height).fill(1),
      },
    ]),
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
  legal.state.sharedScripts = {
    ...legal.state.sharedScripts,
    'costume-change': {
      name: 'Costume change',
      self: 'none',
      body: [{ kind: 'setActorSprite', actor: 'hero', sprite: costume }],
    },
  }
  assertProjectSaveValid(legal.state)

  const gated = gatedFileSource(legal.source)
  const held = gated.gate(path)
  try {
    mounted = await mountPreviewCanvas(legal, {
      source: gated.source,
      flow: flowOf([
        { kind: 'callScript', script: 'costume-change' },
        { kind: 'wait', ms: 2_000 },
      ]),
    })
    const session = mounted
    await pollUntil(() => gated.calls.includes(path), 'the authored costume read starts')
    expect(session.host.textContent).toContain('加载资产')
    expect(gated.completed).not.toContain(path)
    held.resolve()
    await waitReady(session)
    await pumpPreviewRaf()

    const canvas = session.canvas()
    const hasCostumePixel = () => {
      const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
      if (!pixels) throw new Error('Expected the real preview canvas')
      return pixels.some(
        (value, index) =>
          index % 4 === 0 &&
          value === color[0] &&
          pixels[index + 1] === color[1] &&
          pixels[index + 2] === color[2] &&
          pixels[index + 3] === color[3],
      )
    }
    expect(hasCostumePixel()).toBe(false)
    const play = session.host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')
    if (!play) throw new Error('Expected the preview play button')
    await act(async () => {
      play.click()
      await settle()
    })
    await pumpPreviewRaf()
    expect(session.sessionPlayback.mode).toBe('running')
    expect(session.sessionPlayback.view.player.spriteId).toBe(costume)
    expect(hasCostumePixel()).toBe(true)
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
  mounted = await mountPreviewCanvas(legal)
  const session = mounted
  await waitReady(session)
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
  mounted = undefined
  expect(cancel).toHaveBeenCalledWith(scheduled)
  expect(frames.size).toBe(0)
})
