// TEST-GLM-REFORGE-MAIN-HOST-BOUNDARIES-1 — main.ts 宿主编排残余合同（bootGame 级）。
// 只走公开 bootGame 入口与公开观测面（runtime-shell observation / renderDebug / 文本渲染
// 旁证 / 真实 IndexedDbSaveStore）；失败注入仅限外部 IO 边界（fixture 文件读取、浏览器
// canvas toBlob），不替换任何产品业务模块。覆盖轴：脚本切场景入场呈现事务、触发脚本
// 运行期错误恢复、?battle= 试打公开终局/错误回执、?battle-scene= 遭遇演出接线、
// F5 存档写失败的单调计数与写队列合同。
// @vitest-environment jsdom
import type { AuthorCommand, AuthorSceneDef } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { chromePng, installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key, observation, type ShellObservation } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { advance, bootScenario, session, state } from './__tests__/runtime-shell/scenarios.js'
import { IndexedDbSaveStore } from './save/store.js'

/** __reforge.renderDebug 的完整公开面（fadeBlack 属产品调试口现有字段，driver 类型未收全）。 */
interface FadeObservation extends ShellObservation {
  readonly renderDebug: { menuActive: boolean; inBattle: boolean; fadeBlack: number }
}
const fadeState = (): FadeObservation => observation() as FadeObservation

let host: ShellHost | undefined
afterEach(async () => {
  // 断言提前失败时也收口真实战斗会话，不悬挂 runner。
  try {
    if (host && state().renderDebug.inBattle) {
      const active = session()
      active.cancel()
      await active.done.catch(() => undefined)
      await drain()
    }
  } catch {
    // boot 未完成时无观测面可收口。
  }
  await host?.close()
  host = undefined
})

const spanText = (predicate: (text: string) => boolean): boolean =>
  (host?.text.mock.calls ?? []).some((call) => call[1].some((span) => predicate(span.text)))

/** 帧推进 + 微任务/宏任务双冲刷：切场景与战斗准备链都跨真实 IO 任务边界。 */
async function pumpFrames(frames: number, eachFrame?: () => void): Promise<void> {
  for (let i = 0; i < frames; i++) {
    host?.frame(100)
    eachFrame?.()
    await drain()
    await host?.settleIO()
  }
}

async function waitForHost(predicate: () => boolean): Promise<void> {
  await vi.waitFor(async () => {
    host!.frame()
    await host!.settleIO()
    expect(predicate()).toBe(true)
  })
}

/** 目标场景 onEnter 段显式入场契约：prepare 后按 reveal 呈现，再执行 body。 */
function sceneWithEntry(
  id: string,
  reveal: { kind: 'fade'; outMs: number; inMs: number },
  body: AuthorCommand[],
  prepare: AuthorCommand[] = [],
): AuthorSceneDef {
  const scene = shellScene(id)
  scene.hooks = {
    onEnter: {
      initial: 'main',
      variants: {
        main: {
          label: 'Entry',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 's0',
            stages: [{ id: 's0', entry: { prepare, reveal }, body }],
          },
        },
      },
    },
  }
  return scene
}

test('MHB-ENTRY-REVEAL-1 脚本切场景进入带 fade 入场契约的目标：入场事务显式 fade 揭幕后才执行 onEnter 正文', async () => {
  host = await installShellHost()
  const first = sceneWithCommands('a', [{ kind: 'loadScene', scene: 'b' }])
  const second = sceneWithEntry('b', { kind: 'fade', outMs: 260, inMs: 260 }, [
    { kind: 'giveMoney', delta: 9 },
  ])
  const h = await bootScenario(host, { first, second })
  // 入场事务先 fade-out 持有旧帧（峰值到达全黑）再提交；正文入账即证明 reveal 已按契约先行收口。
  let peakFade = 0
  await pumpFrames(80, () => {
    peakFade = Math.max(peakFade, fadeState().renderDebug.fadeBlack)
  })
  expect(state().sceneId).toBe('b')
  expect(state().world.money).toBe(59)
  expect(state().script.running).toBe(false)
  expect(fadeState().renderDebug.fadeBlack).toBe(0)
  expect(peakFade).toBeGreaterThanOrEqual(0.999)
  h.assertInputUnchanged()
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
        const { renderDebug, script } = fadeState()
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
  const fixture = await bootScenario(host, { first, second, withBattleMusic: true })
  expect(state().world.audio?.currentMusic).toBeUndefined()
  await advance(host, () => state().world.audio?.currentMusic === 'battle-music')
  expect(state().sceneId).toBe('b')
  expect(fadeState().renderDebug.fadeBlack).toBe(1)

  await advance(host, () => fadeState().renderDebug.fadeBlack === 0)
  expect(state().world.audio?.currentMusic).toBe('battle-music')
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
  expect(fadeState().renderDebug.fadeBlack).toBeGreaterThan(0)
  expect(fadeState().renderDebug.fadeBlack).toBeLessThan(1)
  expect(state().world.money).toBe(50)
  await advance(host, () => state().world.money === 57)
  expect(fadeState().renderDebug.fadeBlack).toBe(1)
  fixture.assertInputUnchanged()
})

test('MHB-SCRIPT-ERR-1 触发脚本运行期资源失败：公开脚本错误回执、runner 槽释放、世界保持原状，修复后同一公开入口重试成功', async () => {
  host = await installShellHost()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const first = sceneWithCommands('a', [])
  first.entities = [
    {
      id: 'gate',
      sprite: 'walker',
      pos: { col: 2, row: 3, height: 0 },
      facing: 'down',
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          trigger: 'go',
          triggerActivation: { on: 'interact', range: 1 },
        },
      ],
      initialPage: 'normal',
      behaviors: {
        trigger: {
          go: {
            label: 'Go',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 's0',
              stages: [{ id: 's0', body: [{ kind: 'loadScene', scene: 'b' }] }],
            },
          },
        },
      },
    },
  ]
  const h = await bootScenario(host, { first })
  // 先等 boot 入口脚本收尾再注入失败；空 onEnter 立即完成。
  await advance(host, () => !state().script.running)
  const before = structuredClone(state().world)
  let failures = 0
  h.fixture.hooks.read = (path) => {
    if (path === 'content/maps/b.json') {
      failures++
      throw new Error('source offline')
    }
  }
  await key(host, ' ')
  await waitForHost(
    // 外部读取错误经装载器携带资产路径上下文；回执前缀钉住错误来源。
    () => spanText((text) => text.startsWith('脚本错误: Error: content/maps/b.json')),
  )
  expect(failures).toBe(1)
  expect(state().script.running).toBe(false)
  expect(state().sceneId).toBe('a')
  expect(state().world).toEqual(before)
  expect(fadeState().renderDebug.fadeBlack).toBe(0)
  // 修复外部源后，同一公开交互入口重试成功，证明错误收口未留下悬挂状态。
  h.fixture.hooks.read = undefined
  await key(host, ' ')
  await pumpFrames(80)
  expect(state().sceneId).toBe('b')
  expect(error.mock.calls).toEqual([
    [
      '[script]',
      'gate',
      expect.objectContaining({
        message: expect.stringMatching(/^content\/maps\/b\.json ——.*；source offline$/),
      }),
    ],
  ])
  h.assertInputUnchanged()
})

test('MHB-TRIAL-DONE-1 ?battle= 试打开场：跳过入口 onEnter 演出，真实战斗经公开宿主启动，终局试打结束回执且战果入账', async () => {
  host = await installShellHost('?battle=encounter')
  const first = sceneWithCommands('a', [{ kind: 'giveMoney', delta: 5 }])
  const h = await bootScenario(host, { first })
  await advance(host, () => state().renderDebug.inBattle)
  // 试打入口不得重放入口 onEnter（否则 money=55）。
  expect(state().world.money).toBe(50)
  for (let i = 0; i < 100 && state().renderDebug.inBattle; i++) {
    await key(host, 'Enter', 100)
    await host.settleIO()
  }
  expect(state().renderDebug.inBattle).toBe(false)
  await waitForHost(() => spanText((text) => text === '试打结束:victory'))
  // 真实结算入账：敌 cash 7 恰好一次写入世界。
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  h.assertInputUnchanged()
})

test('MHB-TRIAL-ERROR-1 ?battle= 非法敌队：试打失败公开回执、零战斗会话、宿主保持可操作', async () => {
  host = await installShellHost('?battle=missing-team')
  const h = await bootScenario(host, {})
  await waitForHost(() =>
    spanText((text) => text.startsWith('试打失败:') && text.includes('敌队没有有效敌人')),
  )
  expect(state().renderDebug.inBattle).toBe(false)
  const before = structuredClone(state().world)
  await key(host, 'Escape')
  expect(state().renderDebug.menuActive).toBe(true)
  expect(state().world).toEqual(before)
  h.assertInputUnchanged()
})

test.each([
  ['?battle=encounter&battle-scene=b', true],
  ['?battle=encounter', false],
])('trial %s only runs choreography from an explicitly requested scene', async (url, hasChoreography) => {
  host = await installShellHost(url)
  const trial = await bootScenario(host, {
    second: sceneWithCommands('b', [{ kind: 'callScript', script: 'trial-intro' }]),
    sharedScripts: {
      'trial-intro': {
        name: 'Trial introduction',
        self: 'none',
        body: [
          {
            kind: 'startBattle',
            enemyTeamId: 'encounter',
            choreography: [
              {
                at: 'battleStart',
                body: [{ kind: 'endBattle', result: 'terminate' }],
              },
            ],
          },
        ],
      },
    },
  })
  if (hasChoreography) {
    await waitForHost(() => spanText((text) => text === '试打结束:terminated'))
    expect(state().renderDebug.inBattle).toBe(false)
  } else {
    await advance(host, () => state().renderDebug.inBattle)
    await pumpFrames(40)
    expect(session().debugReadiness().phase).toBe('menu')
    expect(spanText((text) => text.startsWith('试打结束:'))).toBe(false)
  }
  trial.assertInputUnchanged()
})

test('MHB-SAVE-FAIL-1 F5 缩略图外部 IO 失败：存档失败公开回执、savedTimes 不消费、写队列不毒化，重试成功得首号', async () => {
  host = await installShellHost()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const fixture = await shellProject()
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  host.frame()
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  // 缩略图走浏览器 canvas toBlob 外部 IO；失败形状（null 回调）是同一外部边界的合法结果。
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
  toBlob.mockImplementation((callback: BlobCallback) => {
    callback(null)
  })
  await key(host, 'F5')
  await waitForHost(() => spanText((text) => text === '存档失败'))
  expect(await store.getPayload('quick')).toBeNull()
  toBlob.mockImplementation((callback: BlobCallback) => {
    callback(new Blob([chromePng().slice().buffer], { type: 'image/png' }))
  })
  await key(host, 'F5')
  await pumpFrames(40)
  expect(await store.getPayload('quick')).not.toBeNull()
  const metas = await store.listMeta()
  expect(metas.map((meta) => [meta.slotId, meta.savedTimes])).toEqual([['quick', 1]])
  expect(observation().renderDebug.inBattle).toBe(false)
  expect(error.mock.calls).toEqual([
    ['[save] 存档失败:', expect.objectContaining({ message: 'thumbnail: toBlob null' })],
  ])
})

const directionalPartySprite = {
  id: 'walker',
  label: 'Walker',
  asset: 'sprite',
  layout: { kind: 'directional' as const, framesPerDir: 3 },
}

interface PartyWorldPaint {
  scene: string
  opacity: number
  position: [number, number]
  facing: string
  walking: boolean
  phase: number
  members: Array<{ frame: number; foot: [number, number] }>
}

async function observePartyWorldPaint(): Promise<PartyWorldPaint[]> {
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const assemble = WorldScenePresentation.prototype.sprites
  const paint = WorldScenePresentation.prototype.renderWorld
  const assembled = new WeakMap<object, PartyWorldPaint>()
  const draws: PartyWorldPaint[] = []
  vi.spyOn(WorldScenePresentation.prototype, 'sprites').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const result = assemble.call(this, input)
    const { player } = input
    const members = result
      .filter(({ occlusionTrigger }) => occlusionTrigger)
      .map(({ frame, worldX, worldY }, index) => {
        const member = input.party[index]
        if (!member) throw new Error('painted party slot is missing')
        const sprite = input.partyVisual(member)
        const frameIndex = sprite?.frames.frames.indexOf(frame)
        if (frameIndex === undefined || frameIndex < 0)
          throw new Error('painted party frame is absent from its sprite')
        return { frame: frameIndex, foot: [worldX, worldY] as [number, number] }
      })
    assembled.set(result, {
      scene: state().sceneId,
      opacity: fadeState().renderDebug.fadeBlack,
      position: [player.pos.col, player.pos.row],
      facing: player.facing,
      walking: player.walking,
      phase: player.stepFrame,
      members,
    })
    return result
  })
  vi.spyOn(WorldScenePresentation.prototype, 'renderWorld').mockImplementation(function (
    this: InstanceType<typeof WorldScenePresentation>,
    input,
  ) {
    const result = paint.call(this, input)
    const snapshot = assembled.get(input.sprites)
    if (snapshot) draws.push(snapshot)
    return result
  })
  return draws
}

function sceneWithTouch(col: number, row: number, body: AuthorCommand[]): AuthorSceneDef {
  const scene = shellScene('a')
  scene.entities = [
    {
      id: 'touch',
      zone: true,
      pos: { col, row, height: 0 },
      initialPage: 'active',
      pages: [
        {
          id: 'active',
          label: 'Active',
          trigger: 'touch',
          triggerActivation: { on: 'touch', range: 0 },
        },
      ],
      behaviors: {
        trigger: {
          touch: {
            label: 'Touch',
            order: 0,
            flow: { kind: 'stages', initial: 'landing', stages: [{ id: 'landing', body }] },
          },
        },
      },
    },
  ]
  return scene
}

test.each([
  { startPhase: 0, firstMemberFrame: 2 },
  { startPhase: 2, firstMemberFrame: 1 },
])('024 touch load presents the departure and carries phase $startPhase through the entry nudge', async ({
  startPhase,
  firstMemberFrame,
}) => {
  host = await installShellHost()
  const first = sceneWithTouch(4, 4, [
    {
      kind: 'loadScene',
      scene: 'b',
      transition: {
        kind: 'source',
        outMs: 260,
        inMs: 260,
        color: 'black',
        evidenceId: 'pal-load-scene-1650',
      },
    },
  ])
  first.entry.pos = { col: 4, row: 2, height: 0 }
  const second = sceneWithEntry(
    'b',
    { kind: 'fade', outMs: 260, inMs: 260 },
    [{ kind: 'wait', ms: 300 }],
    [{ kind: 'nudgeParty', dx: -8, dy: 4 }],
  )
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    first,
    second,
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => {
    const last = draws.at(-1)
    return last?.scene === 'a' && last.phase === startPhase && !last.walking
  })
  host.key('ArrowDown')
  await host.frame(100)
  await host.frame(100)
  host.release('ArrowDown')
  await drain()
  expect(state().player.pos).toEqual({ col: 4, row: 4, height: 0 })
  expect(state().script.running).toBe(true)
  await advance(host, () => draws.some(({ scene, opacity }) => scene === 'b' && opacity < 1))
  const departure = draws.find(
    ({ scene, position, opacity }) =>
      scene === 'a' && position[0] === 4 && position[1] === 4 && opacity === 0,
  )
  expect(departure).toMatchObject({ walking: true, phase: (startPhase + 2) % 4, facing: 'down' })
  expect(departure?.members.map(({ frame }) => frame)).toEqual([0, 0])
  const arrival = draws.find(({ scene, opacity }) => scene === 'b' && opacity < 1)
  expect(arrival).toMatchObject({ walking: true, phase: (startPhase + 3) % 4, facing: 'down' })
  expect(arrival?.members.map(({ frame }) => frame)).toEqual([firstMemberFrame, firstMemberFrame])
  expect(arrival?.members[0]?.foot).toEqual([8, 60])
  fixture.assertInputUnchanged()
})

test('024 a physical direction handoff keeps the last drawn step until the next native beat', async () => {
  host = await installShellHost()
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => draws.at(-1)?.phase === 0)
  await key(host, 'ArrowRight')
  const last = draws.at(-1)!
  expect(last).toMatchObject({ walking: true, facing: 'right' })
  expect(last.members).toHaveLength(2)
  expect(last.members[0]?.frame).toBe(10)
  await host.frame(16)
  expect(draws.at(-1)).toEqual(last)
  host.key('ArrowUp')
  await host.frame(16)
  expect(draws.at(-1)).toEqual(last)
  await host.frame(100)
  host.release('ArrowUp')
  expect(draws.at(-1)).toMatchObject({ walking: true, facing: 'up', phase: (last.phase + 1) % 4 })
  const moved = draws.at(-1)!
  expect(moved.position).not.toEqual(last.position)
  await host.frame(100)
  expect(draws.at(-1)).toMatchObject({
    walking: false,
    facing: 'up',
    position: moved.position,
    phase: (moved.phase & 2) ^ 2,
  })
  fixture.assertInputUnchanged()
})

test.each([
  'pose',
  'stair',
] as const)('a static touch retains its actual landing until native dispatch (%s)', async (action) => {
  host = await installShellHost()
  const scene = sceneWithTouch(3, 2, [
    { kind: 'setPartyFacing', facing: 'right' },
    ...(action === 'stair' ? [{ kind: 'nudgeParty' as const, dx: 16, dy: 8 }] : []),
    { kind: 'wait', ms: 100 },
  ])
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, { first: scene, sprites: [directionalPartySprite] })
  await advance(host, () => {
    const draw = draws.at(-1)
    return draw?.phase === 0 && !draw.walking
  })
  host.key('ArrowRight')
  await host.frame(100)
  host.release('ArrowRight')
  const contact = draws.at(-1)
  expect(contact).toMatchObject({ position: [3, 2], facing: 'right', walking: true, phase: 1 })
  expect(contact?.members[0]?.frame).toBe(10)
  expect(state().script.running).toBe(true)

  // Presentation frames in the first beat cannot age the claimed contact.
  await host.frame(16)
  expect(draws.at(-1)).toEqual(contact)
  await host.frame(84)
  expect(draws.at(-1)).toEqual(contact)

  const beforeNativeDispatch = draws.length
  await host.frame(100)
  const [first] = draws.slice(beforeNativeDispatch)
  if (action === 'pose') {
    expect(first).toMatchObject({ position: [3, 2], facing: 'right', walking: false })
    expect(first?.members[0]?.frame).toBe(9)
  } else {
    expect(first).toMatchObject({ position: [4, 2], facing: 'right', walking: true, phase: 2 })
    expect(first?.members[0]?.frame).toBe(9)
  }
  fixture.assertInputUnchanged()
})

test.each([
  true,
  false,
])('touch-turn timing after a late landing with explicit first beat = %s', async (lead) => {
  host = await installShellHost()
  const scene = sceneWithTouch(3, 2, [
    ...(lead ? [{ kind: 'wait' as const, ms: 100 }] : []),
    { kind: 'setEntityFacing', target: { scene: 'a', entity: 'touch' }, facing: 'down' },
    { kind: 'setEntityFrame', target: { scene: 'a', entity: 'touch' }, frame: 0 },
    { kind: 'wait', ms: 100 },
    { kind: 'giveMoney', delta: 7 },
  ])
  const contact = scene.entities[0]
  if (!contact) throw new Error('missing touch fixture')
  const { id, pos, initialPage, pages, behaviors } = contact
  scene.entities = [
    { id, pos, initialPage, pages, behaviors, sprite: 'walker', facing: 'right', collide: false },
  ]
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('missing game canvas')
  canvas.width = 1280
  canvas.height = 800
  const { WorldScenePresentation } = await import('./world-scene-presentation.js')
  const paints = vi.spyOn(WorldScenePresentation.prototype, 'renderWorld')
  const fixture = await bootScenario(host, { first: scene, sprites: [directionalPartySprite] })
  const pose = () => {
    const presentation = paints.mock.contexts.at(-1)
    if (presentation instanceof WorldScenePresentation)
      return presentation.renderedEntityFrame('touch')
  }
  await advance(host, () => pose() === 9)
  await host.frame(16.7)
  host.key('ArrowRight')
  await host.frame(100)
  host.release('ArrowRight')
  expect(state().player.pos.col).toBe(3)
  expect(pose()).toBe(9)
  await host.frame(83.2)
  expect(pose()).toBe(9)
  await host.frame(16.7)
  if (!lead) {
    // The automatic presentation hold starts at the first paint, not the field beat.
    expect(pose()).toBe(9)
    await host.frame(16.7)
  }
  expect(pose()).toBe(0)
  await host.frame(99)
  expect(state().world.money).toBe(50)
  await host.frame(1)
  expect(state().world.money).toBe(57)
  fixture.assertInputUnchanged()
})

test('a delayed touch party reorder starts its scripted walk from the landed trail', async () => {
  host = await installShellHost()
  const scene = sceneWithTouch(7, 3, [
    { kind: 'setParty', members: ['friend', 'hero'] },
    { kind: 'nudgeParty', dx: 8, dy: -4 },
    { kind: 'wait', ms: 100 },
  ])
  scene.entry.pos = { col: 7, row: 6, height: 0 }
  scene.entry.facing = 'up'
  const draws = await observePartyWorldPaint()
  const fixture = await bootScenario(host, {
    first: scene,
    party: ['hero', 'friend'],
    sprites: [directionalPartySprite],
  })
  await advance(host, () => draws.at(-1)?.position[1] === 6)
  host.key('ArrowUp')
  for (let i = 0; i < 3; i++) await host.frame(100)
  host.release('ArrowUp')
  const landing = draws.at(-1)
  expect(landing).toMatchObject({ position: [7, 3], facing: 'up', walking: true })
  expect(landing?.members[1]?.foot).toEqual([16, 104])
  await host.frame(100)
  expect(draws.at(-1)).toEqual(landing)

  await advance(host, () => draws.some(({ position }) => position[1] === 2.5))
  expect(state().world.party.map(({ id }) => id)).toEqual(['friend', 'hero'])
  const firstScriptStep = draws.find(({ position }) => position[1] === 2.5)
  expect(firstScriptStep).toMatchObject({ position: [7, 2.5], facing: 'up', walking: true })
  expect(firstScriptStep?.members[1]?.foot).toEqual([32, 96])
  fixture.assertInputUnchanged()
})
