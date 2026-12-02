// @vitest-environment jsdom
import {
  type AuthorCommand,
  type AuthorSceneDef,
  validateAssetCatalog,
  validateCurrentManifestStartup,
} from '@type-pal/content'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { encodeWavPcm16, SINGLE_NOTE_MIDI } from '../__tests__/audio-fixtures.js'
import { readPackagedSoundfont } from '../__tests__/packaged-soundfont.js'
import { pngRgba, solidRgba } from '../__tests__/png-fixtures.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { mp4AudioBytes, mp4SilentBytes } from '../__tests__/video-fixtures.js'
import { collectEditorAssetDiagnostics } from '../core/asset-diagnostics.js'
import { sha256Hex } from '../core/binary-signature.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { collectEditorAssetReferences } from '../core/editor-asset-references.js'
import type { ProjectReferenceEdge } from '../core/project-reference.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { buildBlankProject } from '../core/seed.js'
import { loadLegalUiProjectFiles } from './__tests__/authoring-project-fixture.js'
import {
  installCutsceneHardwarePorts,
  restoreCutsceneHardwarePorts,
} from './__tests__/cutscene-resource-fixtures.js'
import { CutsceneTab } from './CutsceneTab.js'
import { ImageTab } from './ImageTab.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'
import { MusicTab } from './MusicTab.js'
import { SoundTab } from './SoundTab.js'

const workbenches = { portrait: ImageTab, music: MusicTab, sound: SoundTab, video: CutsceneTab }

async function loadProject(portraitId = 'portrait.test') {
  const files = await buildBlankProject('asset-inspectors')
  const catalog = validateAssetCatalog(files['assets/index.json'])
  const assets = [
    ['music', 'test', '测试音乐', 'mid', 'audio/midi', SINGLE_NOTE_MIDI],
    ['soundfont', 'test', '测试音色库', 'sf3', 'audio/sf3', await readPackagedSoundfont()],
    ['sound', 'test', '测试音效', 'wav', 'audio/wav', encodeWavPcm16([0, 48, -48, 0])],
    ['sound', 'unused', '未使用音效', 'wav', 'audio/wav', encodeWavPcm16([0, 96, -96, 0])],
    [
      'portrait',
      'test',
      '测试立绘',
      'png',
      'image/png',
      pngRgba(2, 2, solidRgba(2, 2, [71, 20, 0, 255])),
    ],
    [
      'portrait',
      'unused',
      '未使用立绘',
      'png',
      'image/png',
      pngRgba(2, 2, solidRgba(2, 2, [0, 90, 40, 255])),
    ],
    ['video', 'test', '测试视频', 'mp4', 'video/mp4', mp4SilentBytes()],
    ['video', 'unused', '未使用视频', 'mp4', 'video/mp4', mp4AudioBytes()],
  ] as const
  for (const [kind, key, label, extension, mediaType, bytes] of assets) {
    const path = `assets/authored/${kind}/${key}.${extension}`
    const id = kind === 'portrait' && key === 'test' ? portraitId : `${kind}.${key}`
    catalog.assets[id] = {
      kind,
      path,
      mediaType,
      label,
      bytes: bytes.byteLength,
      sha256: await sha256Hex(bytes),
      origin: { kind: 'authored' },
    }
    files[path] = Uint8Array.from(bytes).buffer
  }
  files['assets/index.json'] = catalog
  const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
  Object.assign(manifest.assets.roles, {
    'audio.midiSoundfont': 'soundfont.test',
    'audio.defaultBattleMusic': 'music.test',
    'audio.bossVictoryMusic': 'music.test',
    'audio.normalVictoryMusic': 'music.test',
    'audio.openingMenuMusic': 'music.test',
  })
  files['manifest.json'] = manifest
  const commands = [
    { kind: 'playMusic', asset: 'music.test' },
    { kind: 'playSound', asset: 'sound.test' },
    {
      kind: 'dialog',
      cue: {
        identity: { kind: 'unbound', portrait: { asset: portraitId, side: 'left' } },
        rows: [{ text: 'text.preview' }],
      },
    },
    { kind: 'playVideo', asset: 'video.test' },
  ] satisfies AuthorCommand[]
  files['content/locale.json'] = { 'name.hero': '主角', 'text.preview': '预览台词' }
  files['content/scenes/start.json'] = {
    id: 'start',
    mapId: 'start',
    entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
    entities: [],
    music: 'music.test',
    hooks: {
      onEnter: {
        initial: 'media',
        variants: {
          media: {
            label: '演出',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'play',
              // Two locations can point to the same asset. Both appear in the inspector.
              stages: [{ id: 'play', body: [...commands, ...structuredClone(commands)] }],
            },
          },
        },
      },
    },
  } satisfies AuthorSceneDef
  return loadLegalUiProjectFiles(files)
}

let root: Root
let host: HTMLDivElement
let restoreAct: () => void

beforeEach(() => {
  restoreAct = installReactActEnvironment()
  installCutsceneHardwarePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    restoreCutsceneHardwarePorts()
    vi.unstubAllGlobals()
    restoreAct()
  }
})

async function mountInspector({
  portraitId,
  onOpenReference,
}: {
  portraitId?: string
  onOpenReference?: (reference: ProjectReferenceEdge) => void
} = {}) {
  const { state, source, assetBase } = await loadProject(portraitId)
  const session = new EditSession(state)
  const reader = createEditorAssetReader(source, () => session.getState())
  const referenceIndex = collectCurrentProjectReferenceIndex(state)
  const assetDiagnostics = collectEditorAssetDiagnostics(
    state.assetCatalog,
    collectEditorAssetReferences(state),
  )
  return {
    session,
    async focus(kind: keyof typeof workbenches, focusObjectId: string): Promise<void> {
      const Inspector = workbenches[kind]
      await act(async () =>
        root.render(
          <Inspector
            assetBase={assetBase}
            catalog={state.assetCatalog}
            reader={reader}
            session={session}
            focusObjectId={focusObjectId}
            referenceIndex={referenceIndex}
            referenceStatus="current"
            getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
            assetDiagnostics={assetDiagnostics}
            onOpenReference={onOpenReference}
          />,
        ),
      )
    },
  }
}

async function showPanel(name: string): Promise<HTMLElement> {
  const tab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (candidate) => candidate.textContent?.trim() === name,
  )
  if (!tab) throw new Error(`检查器没有标签 ${name}`)
  await act(async () => tab.click())
  const panel = document.getElementById(tab.getAttribute('aria-controls') ?? '')
  if (!panel || panel.hidden) throw new Error(`检查器没有显示面板 ${name}`)
  return panel
}

test.each([
  { kind: 'portrait', label: '图片检查器', properties: ['属性'], referenceCount: 2 },
  { kind: 'music', label: '音乐检查器', properties: [], referenceCount: 7 },
  { kind: 'sound', label: '音效检查器', properties: [], referenceCount: 2 },
  { kind: 'video', label: '过场资源检查器', properties: ['属性'], referenceCount: 2 },
] as const)('$label displays the expected reference locations and a clean diagnostic pane', async ({
  kind,
  label,
  properties,
  referenceCount,
}) => {
  const inspector = await mountInspector()
  await inspector.focus(kind, `${kind}.test`)
  const referenceLabel = `引用 ${referenceCount}`
  await verifyInspectorTabs(host, label, [...properties, referenceLabel, '诊断 0'], {
    identity: 'workbench-hero',
  })
  const references = await showPanel(referenceLabel)
  expect(references.querySelectorAll('article.ds-reference-row')).toHaveLength(referenceCount)
  const diagnostics = await showPanel('诊断 0')
  expect(diagnostics.querySelector('.ds-diagnostic-panel')?.getAttribute('data-state')).toBe(
    'clear',
  )
})

test('the music inspector opens the authored scene music field', async () => {
  const opened: ProjectReferenceEdge[] = []
  const inspector = await mountInspector({
    onOpenReference(reference) {
      opened.push(reference)
    },
  })
  await inspector.focus('music', 'music.test')
  const sceneReference = host.querySelector<HTMLButtonElement>(
    'button[aria-label="打开引用：场景 start"]',
  )
  expect(sceneReference?.textContent ?? '').toContain('scenes[0].music')
  await act(async () => sceneReference?.click())
  expect(opened).toMatchObject([
    {
      target: { kind: 'asset', id: 'music.test' },
      source: { owner: { kind: 'scene', id: 'start' } },
      locator: { kind: 'object', object: { kind: 'scene', id: 'start' }, section: 'music' },
      where: 'scenes[0].music',
    },
  ])
})

test.each([
  { kind: 'portrait', label: '立绘' },
  { kind: 'sound', label: '音效' },
  { kind: 'video', label: '视频' },
] as const)('$label shows only diagnostics belonging to the focused asset', async ({
  kind,
  label,
}) => {
  const inspector = await mountInspector()
  await inspector.focus(kind, `${kind}.unused`)
  const pane = await showPanel('诊断 1')
  const rows = [...pane.querySelectorAll('article.ds-diagnostic-row')]
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringContaining(`未使用${label}（ID：${kind}.unused）当前未被使用`),
  ])
  expect(rows[0]?.textContent).not.toMatch(/AssetId|unused-asset|assets\[/)
  expect(rows[0]?.querySelector('.ds-diagnostic-row__code, .ds-diagnostic-row__path')).toBeNull()
  await inspector.focus(kind, `${kind}.test`)
  const clear = await showPanel('诊断 0')
  expect(clear.querySelectorAll('.ds-diagnostic-row')).toHaveLength(0)
  expect(clear.querySelector('.ds-diagnostic-panel')?.getAttribute('data-state')).toBe('clear')
})

test.each([
  { kind: 'music', label: '测试音乐' },
  { kind: 'sound', label: '测试音效' },
] as const)('$kind restores a valid focus without replacing a missing target', async ({
  kind,
  label,
}) => {
  const { session, focus } = await mountInspector()
  const history = session.getHistoryVersion()
  await focus(kind, `${kind}.missing`)
  const missing = [...host.querySelectorAll('[role="alert"]')].find((message) =>
    message.textContent?.includes(`引用目标 AssetId“${kind}.missing”不在项目 catalog`),
  )
  expect(missing?.textContent).toContain('不会跳到其他资源')
  expect(host.querySelector('.ds-object-hero')).toBeNull()
  await focus(kind, `${kind}.test`)
  expect(host.textContent).not.toContain('不在项目 catalog')
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe(label)
  expect(session.getHistoryVersion()).toBe(history)
})

test('the cutscene inspector starts at its first video after a foreign focus and follows a later video focus', async () => {
  const { session, focus } = await mountInspector()
  const history = session.getHistoryVersion()
  await focus('video', 'portrait.test')
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('测试视频')
  expect(host.textContent).not.toContain('portrait.test')
  await focus('video', 'video.unused')
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('未使用视频')
  expect(session.getHistoryVersion()).toBe(history)
})

test('the image inspector reports a missing focus unless the project actually defines that ID', async () => {
  const missing = await mountInspector()
  await missing.focus('portrait', 'constructor')
  expect(host.querySelector('.image-missing-target')?.textContent).toEqual(
    expect.stringContaining('AssetId“constructor”'),
  )
  expect(host.querySelector('.ds-object-hero')).toBeNull()
  expect(missing.session.isDirty()).toBe(false)

  const defined = await mountInspector({ portraitId: 'constructor' })
  await defined.focus('portrait', 'constructor')
  expect(host.querySelector('.image-missing-target')).toBeNull()
  expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('测试立绘')
  expect(defined.session.isDirty()).toBe(false)
})
