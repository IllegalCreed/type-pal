// @vitest-environment jsdom
import type { AuthorSceneDef } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key, observation } from './__tests__/runtime-shell/driver.js'
import { projectData, shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { seedShellSlot } from './__tests__/runtime-shell/saved-game.js'
import { advance } from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'
import { sha256Bytes } from './hash.js'
import { loadCurrentProjectFrom } from './project-loader.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

interface VideoFixtureOptions {
  first?: AuthorSceneDef
  introVideoId?: string
  startupRoles?: { trademark: string; splash: string }
}

/** 在合法 fixture 上补登视频资产后走正式装载器重载(经守卫,不绕过校验)。 */
async function projectWithVideos(options: VideoFixtureOptions = {}) {
  const fixture = await shellProject({ first: options.first })
  const catalog = structuredClone(fixture.project.assetCatalog)
  const manifest = structuredClone(fixture.project.manifest)
  const videos = new Map<string, string>()
  const register = async (assetId: string): Promise<void> => {
    const bytes = new TextEncoder().encode(`fixture-video:${assetId}`)
    const path = `assets/generated/${assetId}.mp4`
    catalog.assets[assetId] = {
      kind: 'video',
      path,
      mediaType: 'video/mp4',
      bytes: bytes.length,
      sha256: await sha256Bytes(bytes),
      origin: { kind: 'generated' },
    }
    fixture.binaries.set(path, bytes)
    videos.set(assetId, path)
  }
  if (options.introVideoId) await register(options.introVideoId)
  if (options.startupRoles) {
    await register(options.startupRoles.trademark)
    await register(options.startupRoles.splash)
    manifest.assets.roles['video.startupTrademark'] = options.startupRoles.trademark
    manifest.assets.roles['video.startupSplash'] = options.startupRoles.splash
  }
  if (options.introVideoId) {
    const entry = manifest.entryPoints[0]
    if (!entry) throw new Error('fixture entry missing')
    entry.introVideo = options.introVideoId
  }
  fixture.files['manifest.json'] = manifest
  fixture.files['assets/index.json'] = catalog
  const project = await loadCurrentProjectFrom(fixture.source)
  return { ...fixture, project, videos }
}

function installVideoIo(): string[] {
  const plays: string[] = []
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLVideoElement,
  ) {
    plays.push(this.src)
    return Promise.resolve()
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  return plays
}

/** 放映实体:开机自动走一遍 [playVideo, giveMoney] 的 auto 行为(不占全局 runner 槽)。 */
function cinemaScene(): AuthorSceneDef {
  const scene = shellScene('a')
  scene.entities = [
    {
      id: 'cinema',
      sprite: 'walker',
      pos: { col: 4, row: 4, height: 0 },
      facing: 'down',
      pages: [{ id: 'normal', label: 'Normal', auto: 'show' }],
      initialPage: 'normal',
      behaviors: {
        auto: {
          show: {
            label: 'Show',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 's0',
              stages: [
                {
                  id: 's0',
                  body: [
                    { kind: 'playVideo', asset: 'video.intro' },
                    { kind: 'giveMoney', delta: 5 },
                  ],
                  next: { kind: 'complete' },
                },
              ],
            },
          },
        },
      },
    },
  ]
  return scene
}

const liveVideo = (): HTMLVideoElement | null => document.querySelector('video')

async function waitForOpeningPhase(host: ShellHost, phase: 'menu' | 'load') {
  await vi.waitFor(async () => {
    await host.frame()
    const probe: unknown = Reflect.get(window, '__tpObserve')
    if (
      !probe ||
      typeof probe !== 'object' ||
      !('readBoot' in probe) ||
      typeof probe.readBoot !== 'function'
    ) {
      throw new Error('boot observation unavailable')
    }
    expect(probe.readBoot()).toMatchObject({ opening: { phase } })
  })
}

async function endLiveVideo(): Promise<void> {
  const video = liveVideo()
  if (!video) throw new Error('no live video to end')
  video.dispatchEvent(new Event('ended'))
  await drain()
}

async function bootAndAwait(
  h: ShellHost,
  fixture: {
    project: Parameters<typeof import('./main.js').bootGame>[0]
  },
) {
  const { bootGame } = await import('./main.js')
  const pending = bootGame(fixture.project, { kind: 'project', projectId: 'shell-project' })
  // 全程等待 boot 收口(输入口在 __reforge 注册之后才接线),再进一帧。
  await pending
  await h.frame()
}

test('标题读档入口:标题菜单选读档后从真实存档完成开局', async () => {
  host = await installShellHost('?menu&skip-startup=1')
  await seedShellSlot('quick', 'b', 77)
  const plays = installVideoIo()
  const fixture = await projectWithVideos({ introVideoId: 'video.intro' })
  const input = structuredClone(projectData(fixture.project))
  const { bootGame } = await import('./main.js')
  const pending = bootGame(fixture.project, { kind: 'project', projectId: 'shell-project' })
  await waitForOpeningPhase(host, 'menu')
  // 从首项向上环绕到最后的读档项。
  await key(host, 'ArrowUp')
  await key(host, 'Enter')
  await waitForOpeningPhase(host, 'load')
  // cursor 0=auto(空,确认无效)→ 下移到 quick 后确认读取。
  await key(host, 'ArrowDown')
  await key(host, 'Enter')
  await pending
  await host.frame()
  expect(observation().sceneId).toBe('b')
  expect(observation().world.money).toBe(77)
  expect(plays).toEqual([])
  expect(projectData(fixture.project)).toEqual(input)
})

test('标题入口视频:选中入口先播 intro 视频再进世界', async () => {
  host = await installShellHost('?menu&skip-startup=1')
  const plays = installVideoIo()
  const fixture = await projectWithVideos({ introVideoId: 'video.intro' })
  const { bootGame } = await import('./main.js')
  const pending = bootGame(fixture.project, { kind: 'project', projectId: 'shell-project' })
  await waitForOpeningPhase(host, 'menu')
  await key(host, 'Enter') // 选中 start(带 introVideo)
  await vi.waitFor(() => expect(liveVideo()).toBeTruthy())
  expect(plays).toEqual([`https://fixture.invalid/${fixture.videos.get('video.intro')}`])
  await endLiveVideo()
  await pending
  await host.frame()
  expect(liveVideo()).toBe(null)
  expect(observation().sceneId).toBe('a')
})

test('启动视频序列:无 skip-startup 时按 manifest 角色顺序播完两段再进标题菜单', async () => {
  host = await installShellHost('?menu')
  const plays = installVideoIo()
  const fixture = await projectWithVideos({
    startupRoles: { trademark: 'video.trademark', splash: 'video.splash' },
  })
  const { bootGame } = await import('./main.js')
  const pending = bootGame(fixture.project, { kind: 'project', projectId: 'shell-project' })
  await vi.waitFor(() => expect(liveVideo()).toBeTruthy())
  await endLiveVideo()
  await vi.waitFor(() => expect(liveVideo()).toBeTruthy())
  await endLiveVideo()
  expect(plays).toEqual([
    `https://fixture.invalid/${fixture.videos.get('video.trademark')}`,
    `https://fixture.invalid/${fixture.videos.get('video.splash')}`,
  ])
  // 两段播完后标题菜单接管帧循环。
  await waitForOpeningPhase(host, 'menu')
  expect(Reflect.has(window, '__reforge')).toBe(false)
  await key(host, 'Escape')
  await key(host, 'Enter')
  await pending
  expect(observation().sceneId).toBe('a')
})

test('播放中快速读档:中止在途视频并恢复后重启自动动作,奖励只结算一次', async () => {
  host = await installShellHost()
  await seedShellSlot('quick', 'a', 39)
  const plays = installVideoIo()
  const scene = cinemaScene()
  const fixture = await projectWithVideos({ first: scene, introVideoId: 'video.intro' })
  await bootAndAwait(host, fixture)
  await vi.waitFor(() => expect(liveVideo()).toBeTruthy())
  expect(plays).toHaveLength(1)
  const previous = expectDefined(liveVideo())
  expect(observation().world.money).toBe(50)
  await key(host, 'F9')
  // auto 行为不占 runner 槽;完成信号 = 快速读档落定 + 行为恢复后重启自动动作一次。
  await advance(host, () => plays.length === 2)
  await host.settleIO()
  expect(previous.isConnected).toBe(false)
  expect(liveVideo()).not.toBe(previous)
  expect(observation().world.money).toBe(39)
  expect(observation().sceneId).toBe('a')
  // 重放的视频播完后,后续奖励恰好结算一次(中止的那次不得结算)。
  await endLiveVideo()
  await advance(host, () => observation().world.money === 44)
  await host.frame()
  expect(observation().world.money).toBe(44)
  expect(liveVideo()).toBeNull()
  expect(plays).toHaveLength(2)
})

test('资源解析中取消:视频 urlFor 返回后不再创建视频层,重放才首次开播', async () => {
  host = await installShellHost()
  // Distinct from the entry's 50: observing 40 proves the real restore has replaced the world.
  await seedShellSlot('quick', 'a', 40)
  const plays = installVideoIo()
  const scene = cinemaScene()
  const fixture = await projectWithVideos({ first: scene, introVideoId: 'video.intro' })
  const videoPath = expectDefined(fixture.videos.get('video.intro'))
  const oldRead = deferred()
  const oldReturned = deferred()
  let reads = 0
  fixture.hooks.read = async (path) => {
    if (path !== videoPath) return
    reads++
    if (reads === 1) {
      await oldRead.promise
      oldReturned.resolve()
    }
  }
  try {
    await bootAndAwait(host, fixture)
    await advance(host, () => reads === 1)
    expect(observation().world.money).toBe(50)
    expect(plays).toEqual([])
    await key(host, 'F9')
    await advance(host, () => reads === 2 && plays.length === 1)
    expect(observation().world.money).toBe(40)
    const replay = expectDefined(liveVideo())
    oldRead.resolve()
    await oldReturned.promise
    await host.settleIO()
    expect(liveVideo()).toBe(replay)
    expect(plays).toEqual([`https://fixture.invalid/${videoPath}`])
    await endLiveVideo()
    await advance(host, () => observation().world.money === 45)
    expect(liveVideo()).toBeNull()
    expect(plays).toHaveLength(1)
  } finally {
    oldRead.resolve()
    if (reads > 0) await oldReturned.promise
    await host.settleIO()
  }
})
