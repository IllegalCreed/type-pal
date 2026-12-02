// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { encodeWavPcm16 } from '../__tests__/audio-fixtures.js'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { mp4SilentBytes } from '../__tests__/video-fixtures.js'
import { SetStartupEntriesCommand } from '../core/commands.js'
import { assertProjectSaveValid, collectProjectIssues } from '../core/project-diagnostics.js'
import {
  type AuthoringSessionFixture,
  createAssetSeedCommand,
  createAuthoringSession,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import { type ProjectWorkbenchPage, ProjectWorkbenchTab } from './ProjectWorkbenchTab.js'

let root: Root
let host: HTMLDivElement
let restoreAct: () => void

beforeEach(() => {
  installBrowserHardwarePorts()
  restoreAct = installReactActEnvironment()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    vi.unstubAllGlobals()
    restoreAct()
  }
})

async function renderFocused(
  { session, reader }: AuthoringSessionFixture,
  page: ProjectWorkbenchPage,
  focusObjectId?: string,
): Promise<void> {
  const state = session.getState()
  await act(async () =>
    root.render(
      <ProjectWorkbenchTab
        page={page}
        manifest={state.manifest}
        scenes={state.scenes}
        sceneIndex={state.sceneIndex}
        actors={state.actors}
        items={state.items}
        poisons={state.poisons ?? []}
        locale={state.locale}
        assetCatalog={state.assetCatalog}
        assetReader={reader}
        session={session}
        issues={collectProjectIssues(state)}
        diagnosticsStatus="current"
        focusObjectId={focusObjectId}
      />,
    ),
  )
}

const title = () => host.querySelector('.ds-object-hero__title')?.textContent

test('entry focus follows valid addresses, retains selection on a stale address, and resets when cleared', async () => {
  const fixture = await createAuthoringSession('startup-entry-focus')
  const { session } = fixture
  const manifest = session.getState().manifest
  const first = manifest.entryPoints.find(({ id }) => id === manifest.defaultEntryId)
  if (!first) throw new Error('Seed project has no default entry')
  session.dispatch(
    new SetStartupEntriesCommand({
      defaultEntryId: first.id,
      entryPoints: [first, { ...structuredClone(first), id: 'entry-2', label: '序章线' }],
    }),
  )
  const editingState = session.getState()
  const history = session.getHistoryVersion()
  await renderFocused(fixture, 'entrypoint')
  expect(title()).toBe('新的故事')
  await renderFocused(fixture, 'entrypoint', 'entry-2')
  expect(title()).toBe('序章线')
  await renderFocused(fixture, 'entrypoint', 'missing-entry')
  expect(title()).toBe('序章线')
  await renderFocused(fixture, 'entrypoint')
  expect(title()).toBe('新的故事')
  const selected = host.querySelector('.project-entry-list .ds-catalog-row[data-selected="true"]')
  expect(selected?.querySelector('.ds-catalog-row__meta')?.textContent).toBe(first.id)
  expect(session.getState()).toBe(editingState)
  expect(session.getHistoryVersion()).toBe(history)
})

test('an incoming diagnostic address opens its actual group and a stale address preserves it', async () => {
  const fixture = await createAuthoringSession('project-diagnostic-focus')
  const { session } = fixture
  const sound = await createAssetSeedCommand({
    id: 'sound.authored.issue',
    kind: 'sound',
    extension: 'wav',
    mediaType: 'audio/wav',
    directory: 'sounds',
    label: '未引用音',
    ref: 'unused.wav',
    bytes: encodeWavPcm16([0, 0], 22050),
  })
  const video = await createAssetSeedCommand({
    id: 'video.authored.issue',
    kind: 'video',
    extension: 'mp4',
    mediaType: 'video/mp4',
    directory: 'video',
    label: '未引用片',
    ref: 'unused.mp4',
    bytes: mp4SilentBytes(),
  })
  await dispatchFixtureCommands(session, [sound.command, video.command])
  const editingState = session.getState()
  const history = session.getHistoryVersion()

  await renderFocused(fixture, 'advanced')
  expect(title()).toBe('未引用资源 · 音效')
  await renderFocused(fixture, 'advanced', 'diagnostic:warn:unused-asset:video')
  expect(title()).toBe('未引用资源 · 视频')
  expect(host.querySelector('#project-issue-detail')?.textContent).toContain('未引用片')
  await renderFocused(fixture, 'advanced', 'diagnostic:warn:unknown:all')
  expect(title()).toBe('未引用资源 · 视频')
  expect(session.getState()).toBe(editingState)
  expect(session.getHistoryVersion()).toBe(history)
  assertProjectSaveValid(session.getState())
})
