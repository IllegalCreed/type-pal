// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { encodeWavPcm16 } from '../__tests__/audio-fixtures.js'
import { mp4SilentBytes } from '../__tests__/video-fixtures.js'
import { SetStartupEntriesCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  createAssetSeedCommand,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import { installProjectWorkbench } from './__tests__/project-workbench-fixture.js'

const ui = installProjectWorkbench()

const title = () => ui.host.querySelector('.ds-object-hero__title')?.textContent

test('entry focus follows valid addresses, retains selection on a stale address, and resets when cleared', async () => {
  const session = new EditSession(ui.state())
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
  await ui.render('entrypoint', session)
  expect(title()).toBe('新的故事')
  await ui.render('entrypoint', session, { focusObjectId: 'entry-2' })
  expect(title()).toBe('序章线')
  await ui.render('entrypoint', session, { focusObjectId: 'missing-entry' })
  expect(title()).toBe('序章线')
  await ui.render('entrypoint', session)
  expect(title()).toBe('新的故事')
  const selected = ui.host.querySelector(
    '.project-entry-list .ds-catalog-row[data-selected="true"]',
  )
  expect(selected?.querySelector('.ds-catalog-row__meta')?.textContent).toBe(first.id)
  expect(session.getState()).toBe(editingState)
  expect(session.getHistoryVersion()).toBe(history)
})

test('an incoming diagnostic address opens its actual group and a stale address preserves it', async () => {
  const session = new EditSession(ui.state())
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

  await ui.render('advanced', session)
  expect(title()).toBe('未引用资源 · 音效')
  await ui.render('advanced', session, { focusObjectId: 'diagnostic:warn:unused-asset:video' })
  expect(title()).toBe('未引用资源 · 视频')
  expect(ui.host.querySelector('#project-issue-detail')?.textContent).toContain('未引用片')
  await ui.render('advanced', session, { focusObjectId: 'diagnostic:warn:unknown:all' })
  expect(title()).toBe('未引用资源 · 视频')
  expect(session.getState()).toBe(editingState)
  expect(session.getHistoryVersion()).toBe(history)
  assertProjectSaveValid(session.getState())
})
