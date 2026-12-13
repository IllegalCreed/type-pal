// @vitest-environment jsdom
/**
 * TEST-GLM-EDITOR-UI-WAVE-1 U4b：PreviewCanvas 残差。
 * 去重：PreviewCanvas.test.tsx 已证 startPlayback 代理路径、确认控件键盘合同、
 * 倍速选择——本文件只补当前公开入口仍未证明的业务交互：
 * 无 startPlayback 时的播放/单步内部 play 实参与重置可用性、运行态暂停/继续/停止、
 * 引擎试玩 deep link 的精确 URL（含 focus 实体落点）、对话行的说话人解析与继续回调。
 */

// @ts-expect-error Node test-host bridge only.
import { Blob as NodeBlob } from 'node:buffer'
// @ts-expect-error Node test-host bridge only.
import { webcrypto } from 'node:crypto'
import type { AssetCatalogV1, Locale, MapIndexV1, SceneDef, ScriptStage } from '@type-pal/content'
import { checkAuthorDialogueCue, validateAuthorScenes } from '@type-pal/content'
import type { AssetBase, ProjectMap, TilesetDef } from '@type-pal/reforge'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { createEditorAssetReader, type EditorAssetReader } from '../core/editor-asset-reader.js'
import { Playback } from '../core/playback.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { PreviewCanvas } from './PreviewCanvas.js'

vi.mock('./scene-stage.js', () => ({
  drawGridBlocked: vi.fn(),
  drawTriggerHighlight: vi.fn(),
  useSceneAssets: () => ({
    status: 'loading',
    err: '',
    loadedRef: { current: null },
  }),
  useStageSize: () => ({ w: 640, h: 360 }),
  useViewZoomPan: () => ({
    view: { zoom: 2, panX: 0, panY: 0 },
    viewRef: { current: { zoom: 2, panX: 0, panY: 0 } },
    setView: vi.fn(),
  }),
}))

// 正式工程身份与合法阶段：同一 loadLegalUiProject 工程的 manifest/场景/目录/资源。
let scene: SceneDef
let legalStages: ScriptStage[]
let previewLocale: Record<string, string> = {}
let legalCatalog: AssetCatalogV1
let legalMaps: Record<string, ProjectMap>
let legalMapIndex: MapIndexV1
let legalTilesets: readonly TilesetDef[]
let legalAssetBase: AssetBase
let legalReader: EditorAssetReader
let legalProjectId: string
let stateSprites: SceneDef['entities'] extends never
  ? never
  : import('@type-pal/content').SpriteDef[]
let stateActors: Record<string, import('@type-pal/content').ActorDef>

// Node test-host bridge（模块级一次性）：blank seed 的 gzip 依赖 Node Blob.stream；
// jsdom 的 Blob 缺该能力。文件内所有用例均为 jsdom+React，桥接全局安全。
vi.stubGlobal('Blob', NodeBlob)
vi.stubGlobal('crypto', webcrypto)
afterAll(() => {
  vi.unstubAllGlobals()
})

beforeAll(async () => {
  const { source, state, assetBase } = await loadLegalUiProject('glm-ui-wave-preview')
  legalCatalog = state.assetCatalog
  legalMaps = state.maps ?? {}
  legalMapIndex = state.mapIndex
  legalTilesets = state.tilesets ?? []
  legalAssetBase = assetBase
  legalReader = createEditorAssetReader(source, () => state)
  legalProjectId = state.manifest.id
  scene = structuredClone(state.scenes![0]!)
  scene.entities = [
    {
      id: 'npc-a',
      sprite: state.sprites?.[0]?.id ?? 'npc',
      pos: { col: 3, row: 4, height: 0 },
      facing: 'down',
    },
  ] as SceneDef['entities']
  const cue = {
    identity: {
      kind: 'actor' as const,
      actor: 'hero',
      portrait: { kind: 'expression' as const, expression: 'normal', side: 'left' as const },
    },
    slot: 'bottom' as const,
    rows: [{ text: 'r1' }],
  }
  checkAuthorDialogueCue(cue, 'preview.stage')
  legalStages = [{ body: [{ kind: 'dialog', cue }] as never }]
  previewLocale = { ...(state.locale ?? {}) } as Record<string, string>
  stateSprites = [...(state.sprites ?? [])]
  stateActors = Object.fromEntries((state.actors ?? []).map((a) => [a.id, a]))
  expect(legalStages.length).toBe(1)
})

let root: Root
let host: HTMLDivElement

function playbackStub(mode: string): Playback {
  const playback = {
    get presentation() {
      return { scene, view: playback.view }
    },
    view: { dialog: null, heldDialog: null, confirm: null },
    mode,
    speed: 1,
    pause: vi.fn(),
    resume: vi.fn(),
    play: vi.fn(),
    step: vi.fn(),
    stop: vi.fn(),
    confirmDialog: vi.fn(),
    answerConfirm: vi.fn(),
    toggleConfirm: vi.fn(),
    submitConfirm: vi.fn(),
  } as unknown as Playback
  return playback
}

async function renderPreview(
  playback: Playback,
  options: {
    focusEntityId?: string
    locale?: Locale
    startPlayback?: (paused: boolean) => void
  } = {},
): Promise<void> {
  await act(async () => {
    root.render(
      <PreviewCanvas
        scene={scene}
        stages={legalStages}
        sourceKey={`scene:${scene.id}:onEnter:default`}
        playIdentity={{
          projectId: legalProjectId,
          workspaceId: '11111111-1111-4111-8111-111111111111',
          source: 'http',
        }}
        focusEntityId={options.focusEntityId}
        sprites={stateSprites}
        actorsById={stateActors}
        leaderSpriteId={undefined}
        assetBase={legalAssetBase}
        assetCatalog={legalCatalog}
        assetReader={legalReader}
        projectMaps={legalMaps}
        mapIndex={legalMapIndex}
        tilesets={legalTilesets}
        locale={options.locale ?? previewLocale}
        playback={playback}
        startPlayback={options.startPlayback}
      />,
    )
    await Promise.resolve()
  })
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

describe('U4b PreviewCanvas 委派与防御（回放控制器局部合同，非完整工作流正控）', () => {
  test('初次单步按钮直接驱动真实canonical首条命令，恢复播放仍是同一按钮', async () => {
    const playback = new Playback(scene)
    const authorScene = {
      id: scene.id,
      mapId: scene.mapId,
      entry: structuredClone(scene.entry),
      entities: [],
    }
    validateAuthorScenes([authorScene])
    // The production startPlayback delegate is supplied by SceneScriptWorkspace.
    const startPlayback = (paused: boolean) =>
      playback.playCanonical(
        'ui:steps',
        {
          kind: 'stages',
          initial: 'start',
          stages: [
            {
              id: 'start',
              body: [
                { kind: 'setPartyFacing', facing: 'left' },
                { kind: 'setPartyFacing', facing: 'up' },
              ],
            },
          ],
        },
        { scene: authorScene, sharedScripts: {}, actorsById: {}, paused },
      )
    try {
      await renderPreview(playback, { startPlayback })
      await act(async () => {
        host.querySelector<HTMLButtonElement>('button[aria-label="单步"]')!.click()
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(playback.view.player.facing).toBe('left')
      expect(playback.mode).toBe('paused')
      expect(playback.activePath).toBe('start/0')
      await renderPreview(playback, { startPlayback })
      const buttons = host.querySelectorAll('[role="toolbar"] .ds-toolbar__group button')
      expect(buttons).toHaveLength(4)
      expect(host.textContent).toContain('当前第 1 条指令')
      expect(host.querySelector('[aria-label="播放"]')).toBeNull()
      await act(async () => {
        host.querySelector<HTMLButtonElement>('button[aria-label="恢复播放"]')!.click()
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
      expect(playback.view.player.facing).toBe('up')
      expect(playback.mode).toBe('done')
    } finally {
      playback.stop()
    }
  })

  test('无 startPlayback 时播放/单步调用内部 play；运行态暂停/继续/重置走 playback API', async () => {
    const playback = playbackStub('idle')
    await renderPreview(playback)
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="播放"]')?.click()
    })
    expect(playback.play).toHaveBeenCalledWith(`scene:${scene.id}:onEnter:default`, legalStages, {
      ownerId: undefined,
      paused: false,
    })
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="单步"]')?.click()
    })
    expect(playback.play).toHaveBeenLastCalledWith(
      `scene:${scene.id}:onEnter:default`,
      legalStages,
      { ownerId: undefined, paused: true },
    )

    const running = playbackStub('running')
    await renderPreview(running)
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="暂停"]')?.click()
    })
    expect(running.pause).toHaveBeenCalledTimes(1)
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="重置"]')?.click()
    })
    expect(running.stop).toHaveBeenCalledTimes(1)

    const paused = playbackStub('paused')
    await renderPreview(paused)
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="恢复播放"]')?.click()
    })
    expect(paused.resume).toHaveBeenCalledTimes(1)
  })

  test('引擎试玩 deep link 携带 focus 实体落点（row+1, facing=up）', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const playback = playbackStub('idle')
    await renderPreview(playback, { focusEntityId: 'npc-a' })
    await act(async () => {
      host.querySelector<HTMLButtonElement>('button[aria-label="引擎试玩"]')?.click()
    })
    expect(open).toHaveBeenCalledTimes(1)
    const url = open.mock.calls[0]![0] as string
    expect(url).toContain(`play.html?project=${legalProjectId}`)
    expect(url).toContain(`scene=${scene.id}`)
    expect(url).toContain('pos=3,5')
    expect(url).toContain('facing=up')
  })

  test('预演对白绘制颜色标记，保留行分隔、字面文字和奖励行', async () => {
    const playback = playbackStub('running')
    playback.view.dialog = {
      cue: {
        rows: [
          { text: 'preview.night' },
          { text: 'preview.replies' },
          { reward: { kind: 'item', itemName: 'preview.item', count: 2 } },
        ],
      },
      resolve: vi.fn(),
    }
    await renderPreview(playback, {
      locale: {
        'preview.night': '<yellow>门外传来哭泣声．．</yellow>　<未识别>',
        'preview.replies': '怎么了？<cyan>说话</cyan><red>退开</red><redAlt>快走</redAlt>',
        'preview.item': '灵山仙芝',
      },
    })

    const text = host.querySelector('.preview-dialog .txt')
    expect(text?.textContent).toBe(
      '门外传来哭泣声．．　<未识别>\n怎么了？说话退开快走\n获得灵山仙芝 × 2',
    )
    expect(
      [...(text?.querySelectorAll('span') ?? [])].map((span) => [
        span.textContent,
        span.style.color,
      ]),
    ).toEqual([
      ['门外传来哭泣声．．', 'rgb(255, 223, 134)'],
      ['说话', 'rgb(121, 219, 186)'],
      ['退开', 'rgb(190, 73, 60)'],
      ['快走', 'rgb(150, 32, 24)'],
    ])
  })

  test('对话行解析说话人并经继续按钮 confirmDialog', async () => {
    const playback = playbackStub('running')
    ;(playback as unknown as { view: Record<string, unknown> }).view = {
      ...playback.view,
      dialog: {
        cue: {
          speaker: 'hero',
          identity: { kind: 'narration' },
          rows: [{ text: 'r1' }],
        },
        resolve: vi.fn(),
      },
    }
    await renderPreview(playback)
    const dialog = host.querySelector('.preview-dialog')
    expect(dialog, 'preview dialog').not.toBeNull()
    const speakerText = dialog?.querySelector('.spk')?.textContent
    expect(speakerText).toBe(previewLocale.hero ?? 'hero')
    await act(async () => {
      ;[...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.trim() === '下一句')!
        .click()
    })
    expect(playback.confirmDialog).toHaveBeenCalledTimes(1)
  })
})
