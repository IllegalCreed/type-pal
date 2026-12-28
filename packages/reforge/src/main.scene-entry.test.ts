// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key, paintedText } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands } from './__tests__/runtime-shell/project.js'
import { advance, bootScenario, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker, sceneWithEntry } from './__tests__/runtime-shell/scene-entry.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

test('脚本切场景进入带 fade 入场契约的目标：入场事务显式 fade 揭幕后才执行 onEnter 正文', async () => {
  host = await installShellHost()
  const first = sceneWithCommands('a', [{ kind: 'loadScene', scene: 'b' }])
  const second = sceneWithEntry('b', { kind: 'fade', outMs: 260, inMs: 260 }, [
    { kind: 'giveMoney', delta: 9 },
  ])
  const run = await bootScenario(host, { first, second })
  // 完全遮黑和目标场景的渐入都必须可见，正文不得抢在揭幕结束前生效。
  let black = false
  let revealing = false
  await advance(host, () => {
    const { sceneId, renderDebug, script, world } = state()
    const opacity = renderDebug.fadeBlack
    if (opacity === 1) black = true
    if (sceneId === 'b' && opacity > 0 && opacity < 1) {
      expect(black).toBe(true)
      revealing = true
    }
    if (opacity > 0) expect(world.money).toBe(50)
    return sceneId === 'b' && !script.running && world.money === 59
  })
  expect(revealing).toBe(true)
  expect(state().renderDebug.fadeBlack).toBe(0)
  run.assertInputUnchanged()
})

test.each([100, 16])('并行淡入的首个可见帧保留入场站位，每帧 %i 毫秒', async (step) => {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const assemble = WorldScenePresentation.prototype.sprites
  const samples: number[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const sprites = assemble.call(this, input)
    const { sceneId, renderDebug } = state()
    if (sceneId === 'b' && renderDebug.fadeBlack < 1) samples.push(input.player.pos.col)
    return sprites
  })
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 200 },
    { kind: 'loadScene', scene: 'b' },
  ])
  const reveal = { kind: 'fade' as const, outMs: 200, inMs: 600, withBody: true as const }
  const second = sceneWithEntry(
    'b',
    reveal,
    [
      {
        kind: 'sceneTimeline',
        label: '出门',
        tracks: [
          {
            id: 'hero',
            label: '主角',
            cues: [
              { atMs: 100, body: [{ kind: 'nudgeParty', dx: 16, dy: 8 }] },
              { atMs: 300, body: [{ kind: 'nudgeParty', dx: 16, dy: 8 }] },
            ],
          },
        ],
      },
    ],
    [
      { kind: 'teleportParty', pos: { col: 3, row: 3, height: 0 } },
      { kind: 'nudgeParty', dx: 16, dy: 8 },
    ],
  )
  const run = await bootScenario(host, { first, second })
  for (let i = 0; i < 120 && (state().sceneId !== 'b' || state().script.running); i++) {
    await host.frame(step)
    await drain()
    await host.settleIO()
  }
  expect(state().script.running).toBe(false)
  expect(samples.filter((v, i) => v !== samples[i - 1])).toEqual([4, 5, 6])
  run.assertInputUnchanged()
})

test('target entry keeps the page action at its starting phase through the reveal', async () => {
  host = await installShellHost()
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const assemble = WorldScenePresentation.prototype.sprites
  const samples: { frame: number; opacity: number; scriptRunning: boolean }[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const sprites = assemble.call(this, input)
    if (input.entities.some(({ id }) => id === 'lantern')) {
      const frame = this.renderedEntityFrame('lantern')
      if (frame !== undefined) {
        const { renderDebug, script } = state()
        samples.push({ frame, opacity: renderDebug.fadeBlack, scriptRunning: script.running })
      }
    }
    return sprites
  })
  const first = sceneWithCommands('a', [{ kind: 'loadScene', scene: 'b' }])
  const second = sceneWithEntry(
    'b',
    { kind: 'fade', outMs: 260, inMs: 260 },
    [
      { kind: 'wait', ms: 500 },
      { kind: 'giveMoney', delta: 9 },
    ],
    [{ kind: 'wait', ms: 200 }],
  )
  second.entities = [
    {
      id: 'lantern',
      sprite: 'walker',
      pos: { col: 4, row: 4, height: 0 },
      initialPage: 'lit',
      pages: [
        {
          id: 'lit',
          label: 'Lit',
          animation: { sprite: 'walker', action: 'flicker', loop: true, startAtMs: 75 },
        },
      ],
    },
  ]
  const fixture = await bootScenario(host, {
    first,
    second,
    sprites: [
      {
        id: 'walker',
        label: 'Walker',
        asset: 'sprite',
        layout: { kind: 'static' },
        poses: {
          flicker: {
            label: 'Flicker',
            steps: [
              { frame: 0, durationMs: 100 },
              { frame: 1, durationMs: 1000 },
            ],
            loopFrom: 0,
          },
        },
      },
    ],
  })
  await advance(host, () => samples.some(({ opacity, frame }) => opacity === 0 && frame === 1))
  const firstClear = samples.findIndex(({ opacity }) => opacity === 0)
  const reveal = samples.slice(0, firstClear + 1)
  expect(reveal.some(({ opacity }) => opacity > 0 && opacity < 1)).toBe(true)
  expect(new Set(reveal.map(({ frame }) => frame))).toEqual(new Set([0]))
  expect(samples.at(-1)).toEqual({ frame: 1, opacity: 0, scriptRunning: true })
  await advance(host, () => !state().script.running && state().world.money === 59)
  fixture.assertInputUnchanged()
})

test('the authored arrival score is ready behind the curtain before the destination appears', async () => {
  host = await installShellHost()
  const first = sceneWithCommands('a', [{ kind: 'loadScene', scene: 'b' }])
  const second = sceneWithEntry(
    'b',
    { kind: 'fade', outMs: 260, inMs: 260 },
    [],
    [{ kind: 'playMusic', asset: 'battle-music' }],
  )
  // The selected entry owns the first cue, even when the map itself
  // requests silence. Observe both the transient stop and the final track.
  second.music = null
  const audio = await import('./audio/bgm.js')
  const create = audio.createBgmPlayer
  const stops = vi.fn()
  vi.spyOn(audio, 'createBgmPlayer').mockImplementation((...args) => {
    const player = create(...args)
    const stop = player.stop
    player.stop = (...params) => {
      stops()
      stop(...params)
    }
    return player
  })
  const fixture = await bootScenario(host, { first, second, withBattleMusic: true })
  expect(state().world.audio?.currentMusic).toBeUndefined()
  await advance(host, () => state().world.audio?.currentMusic === 'battle-music')
  expect(state().sceneId).toBe('b')
  expect(state().renderDebug.fadeBlack).toBe(1)

  await advance(host, () => state().renderDebug.fadeBlack === 0)
  expect(state().world.audio?.currentMusic).toBe('battle-music')
  expect(stops).not.toHaveBeenCalled()
  fixture.assertInputUnchanged()
})

test('foreground camera and actor cues reach the same rendered frames during a fade', async () => {
  host = await installShellHost()
  const { WorldCamera } = await import('./world-camera.js')
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const pan = vi.spyOn(WorldCamera.prototype, 'pan')
  const assemble = WorldScenePresentation.prototype.sprites
  const beats: { camera: number; guard: number; facing: string | undefined; frame: number }[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const sprites = assemble.call(this, input)
    const actor = input.entities.find(({ id }) => id === 'guard')
    const frame = this.renderedEntityFrame('guard')
    if (actor && frame !== undefined) {
      const controller = pan.mock.contexts.at(-1)
      const camera = controller instanceof WorldCamera ? controller.offset.x : 0
      const previous = beats.at(-1)
      if (!previous || previous.camera !== camera || previous.guard !== actor.pos.col) {
        beats.push({ camera, guard: actor.pos.col, facing: actor.facing, frame })
      }
    }
    return sprites
  })
  const first = sceneWithCommands('a', [
    { kind: 'wait', ms: 200 },
    {
      kind: 'sceneTimeline',
      label: '城门演出',
      tracks: [
        {
          id: 'curtain',
          label: '幕布',
          cues: [{ atMs: 0, body: [{ kind: 'fade', dir: 'out', ms: 400, color: 'red' }] }],
        },
        {
          id: 'camera',
          label: '镜头',
          cues: [
            {
              atMs: 0,
              body: [{ kind: 'cameraPan', dx: 4, dy: 2, frames: 3, startImmediately: true }],
            },
          ],
        },
        {
          id: 'guard',
          label: '守卫',
          target: { scene: 'a', entity: 'guard' },
          cues: [
            {
              atMs: 0,
              repeat: { count: 3, intervalMs: 100 },
              body: [
                { kind: 'nudgeEntity', dx: -16, dy: -8 },
                { kind: 'setEntityFacing', facing: 'left' },
                { kind: 'setEntityFrame', frame: 2 },
              ],
            },
            { atMs: 300, body: [{ kind: 'releaseEntity' }] },
          ],
        },
      ],
    },
    { kind: 'giveMoney', delta: 7 },
  ])
  first.entities = [
    { id: 'guard', sprite: 'walker', pos: { col: 6, row: 2, height: 0 }, facing: 'down' },
  ]
  const fixture = await bootScenario(host, { first })
  await advance(host, () => beats.length >= 4)
  expect(beats).toEqual([
    { camera: 0, guard: 6, facing: 'down', frame: 0 },
    { camera: 4, guard: 5, facing: 'left', frame: 2 },
    { camera: 8, guard: 4, facing: 'left', frame: 2 },
    { camera: 12, guard: 3, facing: 'left', frame: 2 },
  ])
  expect(state().renderDebug.fadeBlack).toBeGreaterThan(0)
  expect(state().renderDebug.fadeBlack).toBeLessThan(1)
  expect(state().world.money).toBe(50)
  await advance(host, () => state().world.money === 57)
  expect(state().renderDebug.fadeBlack).toBe(1)
  fixture.assertInputUnchanged()
})

test('触发脚本运行期资源失败：公开脚本错误回执、runner 槽释放、世界保持原状，修复后同一公开入口重试成功', async () => {
  host = await installShellHost()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const first = sceneWithCommands('a', [])
  first.entities = [interactiveWalker('gate', 1, [{ kind: 'loadScene', scene: 'b' }])]
  const run = await bootScenario(host, { first })
  // 先等 boot 入口脚本收尾再注入失败；空 onEnter 立即完成。
  await advance(host, () => !state().script.running)
  const before = structuredClone(state().world)
  let failures = 0
  run.fixture.hooks.read = (path) => {
    if (path === 'content/maps/b.json') {
      failures++
      throw new Error('source offline')
    }
  }
  await key(host, ' ')
  await advance(
    host,
    // 外部读取错误经装载器携带资产路径上下文；回执前缀钉住错误来源。
    () => paintedText(run.h, (text) => text.startsWith('脚本错误: Error: content/maps/b.json')),
  )
  expect(failures).toBe(1)
  expect(state().script.running).toBe(false)
  expect(state().sceneId).toBe('a')
  expect(state().world).toEqual(before)
  expect(state().renderDebug.fadeBlack).toBe(0)
  // 修复外部源后，同一公开交互入口重试成功，证明错误收口未留下悬挂状态。
  run.fixture.hooks.read = undefined
  await key(host, ' ')
  await advance(host, () => state().sceneId === 'b' && !state().script.running)
  expect(state().renderDebug.fadeBlack).toBe(0)
  expect(error.mock.calls).toEqual([
    [
      '[script]',
      'gate',
      expect.objectContaining({
        message: expect.stringMatching(/^content\/maps\/b\.json ——.*；source offline$/),
      }),
    ],
  ])
  run.assertInputUnchanged()
})
