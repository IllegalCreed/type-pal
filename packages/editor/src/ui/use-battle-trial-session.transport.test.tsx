// @vitest-environment jsdom
import type { BattleTrialConfig } from '@type-pal/reforge'
import { battleTrialRevision, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { battleTrialProjectFiles, fixtureSource } from '../core/__tests__/battle-trial-project.js'
import { observeAuthorSource } from '../core/author-disk-baseline.js'
import {
  parseBattleSimulatorLibrary,
  resolveBattleSimulatorPlan,
} from '../core/battle-simulator-library.js'
import { parseBattleTrialLocation } from '../core/battle-trial-launch.js'
import { EditSession } from '../core/edit-session.js'
import { toEditorState } from '../core/project-io.js'
import { ProjectLeaveGuard } from '../core/project-leave-guard.js'
import { ScriptEditSession } from '../core/script-editor.js'
import { type BattleTrialSession, useBattleTrialSession } from './use-battle-trial-session.js'

const origin = window.location.origin

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

let project: Awaited<ReturnType<typeof loadCurrentProjectFrom>>
let capturingSource: ReturnType<typeof observeAuthorSource>['source']
let baseline: Awaited<ReturnType<ReturnType<typeof observeAuthorSource>['finish']>>
let main: EditSession
let script: ScriptEditSession
let guard: ProjectLeaveGuard
let identity: { projectId: string; workspaceId: string; source: 'http' }
let config: BattleTrialConfig

let disconnectGuard: (() => void) | undefined

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  const files = await battleTrialProjectFiles()
  const observed = observeAuthorSource(fixtureSource(files))
  project = await loadCurrentProjectFrom(observed.source)
  baseline = await observed.finish(project)
  capturingSource = observed.source
  const scenes = await loadAllAuthorScenes(project)
  main = new EditSession(toEditorState(project, scenes, {}, {}, []))
  script = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  guard = new ProjectLeaveGuard(main, script)
  // App 挂载时连接守卫；未连接的守卫 blocked() 恒真，试打会被拒绝。
  disconnectGuard = guard.connect()
  identity = {
    projectId: project.manifest.id,
    workspaceId: '11111111-1111-4111-8111-111111111111',
    source: 'http',
  }
  config = resolveBattleSimulatorPlan(
    parseBattleSimulatorLibrary(files['editor/battle-simulator.json']),
    'basic',
  )
})

let host: HTMLDivElement
let root: Root | undefined
let popupFrame: HTMLIFrameElement | undefined
const transferredPorts = new Set<MessagePort>()
let latest: BattleTrialSession | undefined

function Harness() {
  latest = useBattleTrialSession({
    main,
    script,
    projectGuard: guard,
    projectSource: capturingSource,
    playIdentity: identity,
    getLocalDirectory: () => null,
    getAuthorBaseline: () => baseline,
    onResult: () => undefined,
  })
  return createElement('output', null, 'trial-session')
}

async function mount(): Promise<void> {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  const mounted = root
  await act(async () => mounted.render(createElement(Harness)))
}

interface CapturedPost {
  data: Record<string, unknown>
  port: MessagePort | undefined
}

function popup() {
  popupFrame = document.createElement('iframe')
  document.body.append(popupFrame)
  const child = popupFrame.contentWindow!
  const posts: CapturedPost[] = []
  vi.spyOn(child, 'postMessage').mockImplementation(
    (data: unknown, target?: string | WindowPostMessageOptions, transfer?: Transferable[]) => {
      expect(target).toBe(origin)
      const port = transfer?.find((item): item is MessagePort => item instanceof MessagePort)
      if (port) transferredPorts.add(port)
      posts.push({ data: asRecord(data), port })
    },
  )
  const open = vi.spyOn(window, 'open').mockReturnValue(child)
  return { child, posts, open }
}

function sendFromChild(child: Window, data: unknown): void {
  window.dispatchEvent(new MessageEvent('message', { data, origin, source: child }))
}

function launchedId(open: { mock: { calls: unknown[][] } }): string {
  const url = new URL(String(open.mock.calls[0]![0]), origin)
  return parseBattleTrialLocation(url.searchParams)!.launchId
}

function configPost(posts: readonly CapturedPost[]): CapturedPost {
  const hit = posts.find((post) => post.data.kind === 'config')
  expect(hit, 'config packet').toBeDefined()
  return hit!
}

async function fullHandshake(
  child: Window,
  posts: readonly CapturedPost[],
  open: { mock: { calls: unknown[][] } },
): Promise<void> {
  sendFromChild(child, {
    protocol: 'type-pal-battle-trial',
    kind: 'ready',
    launchId: launchedId(open),
  })
  await vi.waitFor(() => expect(posts.some((post) => post.data.kind === 'config')).toBe(true))
}

afterEach(async () => {
  await unmount()
  disconnectGuard?.()
  disconnectGuard = undefined
  for (const port of transferredPorts) port.close()
  transferredPorts.clear()
  popupFrame?.remove()
  popupFrame = undefined
  host?.remove()
  latest = undefined
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function unmount() {
  await act(async () => root?.unmount())
  root = undefined
}

describe('battle trial session transport', () => {
  test('the editor sends the admitted configuration and waits for acknowledgement', async () => {
    await mount()
    const { child, posts, open } = popup()
    const started = latest!.start(config)
    let settled = false
    const observeSettlement = () => {
      settled = true
    }
    void started.then(observeSettlement, observeSettlement)
    await fullHandshake(child, posts, open)
    const received = configPost(posts)
    const packet = asRecord(received.data.packet)
    // URL 只携带身份三元组，配置永不过 URL。
    expect([...new URL(String(open.mock.calls[0]![0]), origin).searchParams.keys()]).toEqual([
      'project',
      'save-workspace',
      'battle-trial',
    ])
    expect(packet.launchId).toBe(launchedId(open))
    expect(packet.identity).toEqual(identity)
    expect(packet.config).toEqual(config)
    expect(packet.revision).toMatch(/^[a-f0-9]{64}$/)
    expect(packet.revision).toBe(await battleTrialRevision(project))
    expect(packet.sourceToken).toEqual(expect.any(String))
    expect(settled).toBe(false)
    received.port!.postMessage({ kind: 'ack' })
    await expect(started).resolves.toBeUndefined()
  })

  test('a blocked popup leaves the editor free to start another trial', async () => {
    await mount()
    const blocked = vi.spyOn(window, 'open').mockImplementation(() => null)
    await expect(latest!.start(config)).rejects.toThrow('浏览器阻止了试玩窗口，请允许弹窗后重试')
    blocked.mockRestore()
    // 失败尝试未占用独占槽位：同一会话可再次发起并完成完整握手。
    const { child, posts, open } = popup()
    const started = latest!.start(config)
    await fullHandshake(child, posts, open)
    configPost(posts).port!.postMessage({ kind: 'ack' })
    await expect(started).resolves.toBeUndefined()
  })

  test('unmount aborts the popup and rejects an unacknowledged start', async () => {
    await mount()
    const { child, posts, open } = popup()
    // 立即挂上处理器：超时/卸载路径的拒绝不得成为未处理拒绝。
    const outcome: Promise<unknown> = latest!.start(config).then(
      () => 'done',
      (error: unknown) => error,
    )
    await fullHandshake(child, posts, open)
    const received = configPost(posts)
    const aborted = new Promise<string>((resolve) => {
      const port = received.port
      if (!port) throw new Error('config packet 缺端口')
      port.onmessage = (event) => resolve(String(asRecord(event.data).kind))
    })
    await unmount()
    expect(await aborted).toBe('abort')
    await expect(outcome).resolves.toMatchObject({ name: 'AbortError', message: '试打已关闭' })
  })
})
