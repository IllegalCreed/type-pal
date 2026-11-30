import { validateActors, validateCurrentManifestStartup } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { battleTrialProjectFiles } from './__tests__/battle-trial-project.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import { finishOpen, saveProjectAs } from './open-actions.js'
import { openLocalProject } from './open-local.js'
import {
  projectFileSnapshot,
  serializeProjectWithMapCopies,
  toEditorState,
  writeProject,
} from './project-io.js'
import { buildBlankProject } from './seed.js'
import { authorizeBoundWorkspaceTarget } from './workspace-persistence.js'

vi.mock('./author-save-store.js', async (importOriginal) =>
  memoryAuthorSaveStore(await importOriginal<typeof import('./author-save-store.js')>()),
)
afterEach(() => {
  vi.unstubAllGlobals()
  authorSaveStorage.receipts.clear()
})

async function projectWithLocalePath(path: string) {
  const files = await buildBlankProject('author-file-names')
  const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
  const locale = files['content/locale.json']
  delete files['content/locale.json']
  files['manifest.json'] = { ...manifest, content: { ...manifest.content, locale: path } }
  return memoryAuthorDirectory(Object.fromEntries([...Object.entries(files), [path, locale]]))
}

test('a registered root-level locale filename is always emitted as its own file', async () => {
  memoryWorkspaceRecords().install()
  const path = '__proto__'
  const disk = await projectWithLocalePath(path)
  const opened = await finishOpen(disk.dir)
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  state.locale = { 'name.hero': '修订主角' }
  const output = await serializeProjectWithMapCopies(state, opened.project.source)
  expect(Object.hasOwn(output, path)).toBe(true)
  await writeProject(
    await authorizeBoundWorkspaceTarget(opened.workspace, disk.dir, opened.authorBaseline),
    output,
  )
  expect(disk.json(path)).toEqual(state.locale)
  expect((await openLocalProject(disk.dir)).project.locale).toEqual(state.locale)
})

test('renaming a root-level locale filename removes the previous file on bound save', async () => {
  const storage = memoryWorkspaceRecords()
  storage.install()
  const oldPath = 'constructor'
  const disk = await projectWithLocalePath(oldPath)
  const opened = await finishOpen(disk.dir)
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  const oldFiles = await serializeProjectWithMapCopies(state, opened.project.source)
  const prevSnapshot = await projectFileSnapshot(oldFiles)
  expect(prevSnapshot.has(oldPath)).toBe(true)
  const next = {
    ...state,
    manifest: {
      ...state.manifest,
      content: { ...state.manifest.content, locale: 'content/locale.json' },
    },
  }
  const changes = await serializeProjectWithMapCopies(next, opened.project.source)
  await writeProject(
    await authorizeBoundWorkspaceTarget(opened.workspace, disk.dir, opened.authorBaseline),
    changes,
    { prevSnapshot },
  )
  expect(disk.files.has(oldPath)).toBe(false)
  expect((await openLocalProject(disk.dir)).project.locale).toEqual({ 'name.hero': '主角' })
})

test('serializing an untouched project retains the authored order of numeric-looking actor ids', async () => {
  const files = await buildBlankProject('actor-file-order')
  const [hero] = validateActors(files['content/actors.json'])
  if (!hero) throw new Error('missing blank project hero')
  files['content/actors.json'] = [hero, { ...hero, id: '10' }, { ...hero, id: '2' }]
  const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  const output = await serializeProjectWithMapCopies(state, opened.project.source)
  expect(validateActors(output['content/actors.json']).map(({ id }) => id)).toEqual([
    'hero',
    '10',
    '2',
  ])
})

test('save and reopen retain ordered skill, sprite, battle sprite and enemy team tables', async () => {
  memoryWorkspaceRecords().install()
  const files = await battleTrialProjectFiles()
  const seeded = await openLocalProject(memoryAuthorDirectory(files).dir)
  const fixture = seeded.project
  const table = <T extends { id: string }>(first: T) => [
    first,
    { ...first, id: '10' },
    { ...first, id: '2' },
  ]
  files['content/sprites.json'] = table(fixture.spritesById.hero!)
  files['content/battle-sprites.json'] = [
    ...table(fixture.battleSpritesById['starter-fighter']!),
    fixture.battleSpritesById['dummy-fighter']!,
  ]
  files['content/enemy-teams.json'] = table(fixture.enemyTeamsById.practice!)
  files['content/skills.json'] = {
    skills: table(fixture.skills['trial-spark']!),
    levelUp: fixture.levelUp,
  }

  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  const output = await serializeProjectWithMapCopies(state, opened.project.source)
  await writeProject(
    await authorizeBoundWorkspaceTarget(opened.workspace, disk.dir, opened.authorBaseline),
    output,
  )
  const reopened = await openLocalProject(disk.dir)
  const loaded = toEditorState(reopened.project, reopened.scenes, {}, {}, reopened.stamps)
  expect(loaded.sprites.map(({ id }) => id)).toEqual(['hero', '10', '2'])
  expect(loaded.battleSprites.map(({ id }) => id)).toEqual([
    'starter-fighter',
    '10',
    '2',
    'dummy-fighter',
  ])
  expect(loaded.enemyTeams?.map(({ id }) => id)).toEqual(['practice', '10', '2'])
  expect(loaded.skills.map(({ id }) => id)).toEqual(['trial-spark', '10', '2'])
  expect(reopened.project.skills['10']?.id).toBe('10')
})

test('save as copies a root-level ancillary file with its exact original bytes', async () => {
  memoryWorkspaceRecords().install()
  const path = 'constructor'
  const source = memoryAuthorDirectory(await buildBlankProject('author-copy-name'))
  const bytes = Uint8Array.from([0, 0xff, 0x38]).buffer
  source.set(path, bytes)
  const opened = await finishOpen(source.dir)
  const target = memoryAuthorDirectory()
  vi.stubGlobal('window', {
    isSecureContext: true,
    location: { origin: 'http://localhost' },
    showDirectoryPicker: async () => target.dir,
  })
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  const saved = await saveProjectAs(
    opened.workspace,
    () => serializeProjectWithMapCopies(state, opened.project.source),
    source.dir,
    [],
    { source: opened.project.source, authorBaseline: opened.authorBaseline },
  )
  expect(saved?.workspace.workspaceId).not.toBe(opened.workspace.workspaceId)
  expect(target.files.get(path)).toEqual(bytes)
  expect(source.files.get(path)).toEqual(bytes)
})
