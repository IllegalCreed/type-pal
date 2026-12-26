// @vitest-environment jsdom
import { type AuthorCommand, type AuthorSceneDef, encodeFrameSequence } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import {
  projectData,
  sceneWithCommands,
  shellProject,
  shellScene,
} from './__tests__/runtime-shell/project.js'
import { advance, installShellHost, state } from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'
import { sha256Bytes } from './hash.js'
import { loadCurrentProjectFrom } from './project-loader.js'
import { IndexedDbSaveStore } from './save/store.js'
import type { ScriptHost } from './script-host.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
  vi.useRealTimers()
})

function movie() {
  const current: unknown = Reflect.get(window, '__reforge')
  if (
    !current ||
    typeof current !== 'object' ||
    !('renderDebug' in current) ||
    !('playFrameAnimation' in current) ||
    typeof current.playFrameAnimation !== 'function' ||
    !('clearFrameAnimation' in current) ||
    typeof current.clearFrameAnimation !== 'function'
  )
    throw new Error('actual movie host unavailable')
  const debug = current.renderDebug
  if (
    !debug ||
    typeof debug !== 'object' ||
    !('frameAnimationLayerMode' in debug) ||
    !('frameAnimationLayerVisible' in debug) ||
    !('fadeBlack' in debug)
  )
    throw new Error('actual movie observer unavailable')
  const play = current.playFrameAnimation
  const clear = current.clearFrameAnimation
  return {
    mode: debug.frameAnimationLayerMode,
    visible: debug.frameAnimationLayerVisible,
    black: debug.fadeBlack,
    play: (asset: string, opts?: Parameters<ScriptHost['playFrameAnimation']>[1]): Promise<void> =>
      play(asset, opts),
    clear: () => clear(),
  }
}

async function boot(body: AuthorCommand[] = [], second?: AuthorSceneDef) {
  host = await installShellHost()
  const fixture = await shellProject({ second })
  const catalog = structuredClone(fixture.project.assetCatalog)
  for (const [asset, value] of [
    ['movie-a', 17],
    ['movie-b', 29],
  ] as const) {
    const bytes = await encodeFrameSequence(
      {
        width: 1,
        height: 1,
        defaultFrameMs: 62.5,
        frames: [
          { rgba: new Uint8Array([value, 0, 0, 255]) },
          { rgba: new Uint8Array([value + 1, 0, 0, 255]) },
        ],
      },
      async (raw) =>
        new Uint8Array(
          await new Response(
            new Blob([raw.slice().buffer]).stream().pipeThrough(new CompressionStream('deflate')),
          ).arrayBuffer(),
        ),
    )
    const path = `assets/generated/${asset}.tpfs`
    fixture.binaries.set(path, bytes)
    catalog.assets[asset] = {
      kind: 'frame-animation',
      path,
      mediaType: 'application/vnd.type-pal.frame-sequence',
      bytes: bytes.length,
      sha256: await sha256Bytes(bytes),
      origin: { kind: 'generated' },
    }
  }
  fixture.files['assets/index.json'] = catalog
  fixture.files['content/scenes/a.json'] = sceneWithCommands('a', body)
  const before = structuredClone(fixture.files)
  const project = await loadCurrentProjectFrom(fixture.source)
  const input = structuredClone(projectData(project))
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await host.frame(100)
  await drain()
  return {
    h: host,
    fixture,
    unchanged() {
      expect(fixture.files).toEqual(before)
      expect(projectData(project)).toEqual(input)
    },
  }
}

test('the 600 ms reveal precedes the first 62.5 ms frame interval and the last frame holds until clear', async () => {
  const { h, unchanged } = await boot()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  const { FrameAnimationPresentationState } = await import('./frame-animation-presentation.js')
  const frames = vi.spyOn(FrameAnimationPresentationState.prototype, 'present')
  const playing = movie().play('movie-a', { initialFadeInMs: 600, holdLastFrame: true })
  await drain()
  expect(movie().black).toBe(1)
  // Native decompression completion is an IO condition, not an event-loop turn budget.
  await vi.waitFor(async () => {
    await h.settleIO()
    await drain()
    expect(frames.mock.calls.map((call) => call[0].rgba[0])).toEqual([17])
  })
  expect(movie().visible).toBe(true)
  for (let turn = 0; turn < 5; turn++) {
    await h.frame(100)
    await drain()
  }
  expect(frames).toHaveBeenCalledTimes(1)
  expect(movie().black).toBeGreaterThan(0)
  await h.frame(100)
  await drain()
  expect(movie().black).toBe(0)
  await vi.advanceTimersByTimeAsync(61)
  expect(frames).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(2)
  expect(frames.mock.calls.map((call) => call[0].rgba[0])).toEqual([17, 18])
  await vi.advanceTimersByTimeAsync(63)
  await playing
  expect(movie().mode).toBe('held')
  expect(movie().visible).toBe(true)
  movie().clear()
  expect(movie().mode).toBe('idle')
  expect(movie().visible).toBe(false)
  unchanged()
})

// 中止播放会先拒绝播放器的 Promise，底层 TPFS 容器读取仍会继续。
// 取回真实 sequence Promise，放行后等解析和后续微任务完成再核画面。
async function holdMovieRead(fixture: Awaited<ReturnType<typeof shellProject>>) {
  const { FrameSequenceReader } = await import('./frame-animation-player.js')
  const { FrameAnimationPresentationState } = await import('./frame-animation-presentation.js')
  const sequences = vi.spyOn(FrameSequenceReader.prototype, 'sequence')
  const presented = vi.spyOn(FrameAnimationPresentationState.prototype, 'present')
  const gate = deferred()
  let entered = false
  fixture.hooks.read = (path) => {
    if (path.endsWith('movie-a.tpfs')) {
      entered = true
      return gate.promise
    }
  }
  return {
    waitForRead: () => vi.waitFor(() => expect(entered).toBe(true)),
    samples: () => presented.mock.calls.map(([frame]) => frame.rgba[0]),
    async finish() {
      gate.resolve()
      const request = expectDefined(sequences.mock.results[0])
      if (request.type !== 'return') throw new Error('TPFS 读取没有返回 Promise')
      await request.value
      await drain()
    },
  }
}

test('首帧阻塞时已震屏的整幅快照不二次震屏，解码末帧保持原偏移', async () => {
  const { h, fixture, unchanged } = await boot([
    { kind: 'shakeScreen', frames: 90, level: 4 },
    { kind: 'wait', ms: 2500 },
  ])
  const shift = async () => {
    const start = h.draws.length
    await h.frame(100)
    return h.draws.slice(start).flatMap(({ method, args, canvas }) => {
      const source = args[0]
      return method === 'drawImage' &&
        source === canvas &&
        args.length === 3 &&
        args[1] === 0 &&
        args[2] !== 0
        ? [Number(args[2])]
        : []
    })
  }
  const [first] = await shift()
  expect(Math.abs(expectDefined(first))).toBeGreaterThan(0)
  const slow = await holdMovieRead(fixture)
  const playing = movie().play('movie-a', { holdLastFrame: true })
  try {
    await slow.waitForRead()
    expect(movie().visible).toBe(true)
    expect(await shift()).toEqual([])
    expect(await shift()).toEqual([])
  } finally {
    await slow.finish()
    await playing
  }
  expect(slow.samples()).toEqual([17, 18])
  expect(movie().mode).toBe('held')
  expect(await shift()).toEqual([first])
  unchanged()
})

test('a late container read cannot repaint or hide the newer held frame', async () => {
  const { fixture, unchanged } = await boot()
  const oldRead = await holdMovieRead(fixture)
  try {
    const old = movie().play('movie-a', { holdLastFrame: true })
    const rejected = expect(old).rejects.toMatchObject({ name: 'AbortError' })
    await oldRead.waitForRead()
    const next = movie().play('movie-b', { holdLastFrame: true })
    await rejected
    await next
    expect(movie().mode).toBe('held')
    expect(oldRead.samples()).toEqual([29, 30])
  } finally {
    await oldRead.finish()
  }
  expect(movie().mode).toBe('held')
  expect(movie().visible).toBe(true)
  expect(oldRead.samples()).toEqual([29, 30])
  unchanged()
})

test('clear during a pending container read releases its black and discards the late result', async () => {
  const { fixture, unchanged } = await boot()
  const oldRead = await holdMovieRead(fixture)
  try {
    const old = movie().play('movie-a', { initialFadeInMs: 600, holdLastFrame: true })
    const rejected = expect(old).rejects.toMatchObject({ name: 'AbortError' })
    await oldRead.waitForRead()
    expect(movie().black).toBe(1)
    movie().clear()
    await rejected
    expect(movie().black).toBe(0)
  } finally {
    await oldRead.finish()
  }
  expect(oldRead.samples()).toEqual([])
  expect(movie().mode).toBe('idle')
  expect(movie().visible).toBe(false)
  unchanged()
})

test('superseding during first-frame fade cannot let the old fade callback or finally cancel the new fade', async () => {
  const { h, unchanged } = await boot()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  const { FrameAnimationPresentationState } = await import('./frame-animation-presentation.js')
  const frames = vi.spyOn(FrameAnimationPresentationState.prototype, 'present')
  const old = movie().play('movie-a', { initialFadeInMs: 600, holdLastFrame: true })
  const rejected = expect(old).rejects.toMatchObject({ name: 'AbortError' })
  await vi.waitFor(async () => {
    await h.settleIO()
    await drain()
    expect(frames.mock.calls.map((call) => call[0].rgba[0])).toEqual([17])
  })
  await h.frame(100)
  await drain()
  const next = movie().play('movie-b', { initialFadeInMs: 600, holdLastFrame: true })
  await rejected
  expect(movie().black).toBe(1)
  await vi.waitFor(async () => {
    await h.settleIO()
    await drain()
    expect(frames.mock.calls.map((call) => call[0].rgba[0])).toEqual([17, 29])
  })
  for (let i = 0; i < 6; i++) {
    await h.frame(100)
    await drain()
  }
  expect(movie().black).toBe(0)
  await vi.advanceTimersByTimeAsync(130)
  await next
  expect(movie().mode).toBe('held')
  expect(frames.mock.calls.at(-1)?.[0].rgba[0]).toBe(30)
  unchanged()
})

test('real author clear between movie and world does not leave a held layer through the following command', async () => {
  const { h, unchanged } = await boot([
    { kind: 'wait', ms: 200 },
    { kind: 'playFrameAnimation', asset: 'movie-a', endFrame: 0, holdLastFrame: true },
    { kind: 'wait', ms: 500 },
    { kind: 'clearFrameAnimation' },
    { kind: 'giveMoney', delta: 9 },
  ])
  await vi.waitFor(async () => {
    await h.frame(100)
    await h.settleIO()
    await drain()
    expect(movie().mode).toBe('held')
  })
  expect(movie().visible).toBe(true)
  expect(state().world.money).toBe(50)
  await advance(h, () => state().world.money === 59 && !state().script.running)
  expect(movie().mode).toBe('idle')
  expect(movie().visible).toBe(false)
  unchanged()
})

test('a SAVE12 restore clears the held cinematic layer', async () => {
  const { h, unchanged } = await boot()
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  await key(h, 'F5')
  await vi.waitFor(async () => expect(await store.getPayload('quick')).not.toBeNull())
  const start = structuredClone(state().player.pos)
  await key(h, 'ArrowRight')
  await advance(h, () => state().player.pos.col !== start.col)
  const playing = movie().play('movie-a', { holdLastFrame: true })
  await playing
  expect(movie().mode).toBe('held')
  await key(h, 'F9')
  await vi.waitFor(async () => {
    await h.frame(100)
    await h.settleIO()
    await drain()
    expect(movie().mode).toBe('idle')
  })
  expect(movie().visible).toBe(false)
  expect(state().player.pos).toStrictEqual(start)
  expect((await store.getPayload('quick'))?.version).toBe(12)
  unchanged()
})

test('movie fades on the last image and reveals only the prepared destination', async () => {
  const prepared = { col: 3, row: 2, height: 0 }
  const second: AuthorSceneDef = {
    ...shellScene('b'),
    hooks: {
      onEnter: {
        initial: 'main',
        variants: {
          main: {
            label: 'Entry',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'arrive',
              stages: [
                {
                  id: 'arrive',
                  entry: {
                    prepare: [{ kind: 'teleportParty', pos: prepared }],
                    reveal: { kind: 'fade', outMs: 0, inMs: 260 },
                  },
                  body: [],
                },
              ],
            },
          },
        },
      },
    },
  }
  const { h, unchanged } = await boot(
    [
      { kind: 'wait', ms: 200 },
      { kind: 'playFrameAnimation', asset: 'movie-a', endFrame: 0, holdLastFrame: true },
      { kind: 'fade', dir: 'out', ms: 260 },
      { kind: 'loadScene', scene: 'b' },
      { kind: 'giveMoney', delta: 9 },
    ],
    second,
  )
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const sprites = vi.spyOn(WorldScenePresentation.prototype, 'sprites')
  const sourceModes: unknown[] = []
  const fadedMovieFrames: boolean[] = []
  const visibleTargetPositions: (Readonly<typeof prepared> | undefined)[] = []
  await vi.waitFor(
    async () => {
      const drawStart = h.draws.length
      const spriteStart = sprites.mock.calls.length
      await h.frame(100)
      const cinematic = movie()
      const opacity = Number(cinematic.black)
      if (state().sceneId === 'a') {
        sourceModes.push(cinematic.mode)
        if (opacity > 0 && opacity < 1) {
          fadedMovieFrames.push(
            cinematic.mode === 'held' &&
              h.draws.slice(drawStart).some(({ method, args }) => {
                const image = args[0]
                return (
                  method === 'drawImage' &&
                  args.length === 5 &&
                  image instanceof HTMLCanvasElement &&
                  image.width === 1 &&
                  image.height === 1
                )
              }),
          )
        }
      }
      if (state().sceneId === 'b' && opacity < 1 && sprites.mock.calls.length > spriteStart)
        visibleTargetPositions.push(structuredClone(sprites.mock.lastCall?.[0].player.pos))
      await h.settleIO()
      await drain()
      expect(state().sceneId).toBe('b')
      expect(state().script.running).toBe(false)
    },
    { timeout: 4000 },
  )
  expect(sourceModes).not.toContain('buffered')
  expect(fadedMovieFrames.length).toBeGreaterThan(0)
  expect(fadedMovieFrames.every(Boolean)).toBe(true)
  expect(visibleTargetPositions.length).toBeGreaterThan(0)
  for (const position of visibleTargetPositions) expect(position).toEqual(prepared)
  expect(movie().mode).toBe('idle')
  expect(movie().visible).toBe(false)
  expect(movie().black).toBe(0)
  expect(state().world.money).toBe(59)
  unchanged()
})

test('author clear does not remove a later ordinary fade that belongs to the surrounding script', async () => {
  const { h, unchanged } = await boot([
    { kind: 'wait', ms: 200 },
    {
      kind: 'playFrameAnimation',
      asset: 'movie-a',
      endFrame: 0,
      holdLastFrame: true,
      initialFadeInMs: 0,
    },
    { kind: 'fade', dir: 'out', ms: 0 },
    { kind: 'clearFrameAnimation' },
    { kind: 'wait', ms: 500 },
    { kind: 'fade', dir: 'in', ms: 0 },
    { kind: 'giveMoney', delta: 9 },
  ])
  await vi.waitFor(async () => {
    await h.frame(100)
    await h.settleIO()
    await drain()
    expect(movie().mode).toBe('idle')
    expect(movie().black).toBe(1)
  })
  expect(movie().visible).toBe(false)
  expect(state().world.money).toBe(50)
  await advance(h, () => state().world.money === 59 && !state().script.running)
  expect(movie().black).toBe(0)
  unchanged()
})
