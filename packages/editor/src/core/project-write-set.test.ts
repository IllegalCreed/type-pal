import { type AssetRecordV1, validateAssetCatalog } from '@type-pal/content'
import { compressGzip } from '@type-pal/reforge'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import { BATTLE_SIMULATOR_PATH, emptyBattleSimulatorLibrary } from './battle-simulator-library.js'
import { sha256Hex } from './binary-signature.js'
import { finishOpen } from './open-actions.js'
import { openLocalProject } from './open-local.js'
import {
  preflightProjectWriteSet,
  serializeProjectWithMapCopies,
  toEditorState,
  writeProject,
} from './project-io.js'
import { buildBlankProject } from './seed.js'
import { authorizeBoundWorkspaceTarget } from './workspace-persistence.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
afterEach(() => {
  authorSaveStorage.receipts.clear()
  vi.unstubAllGlobals()
})

const catalogPath = 'assets/index.json'
async function assetWriteSet(kind: 'sprite' | 'battle-sprite' | 'tileset') {
  const files = await buildBlankProject('asset-write-set')
  const catalog = validateAssetCatalog(files[catalogPath])
  const asset = Object.entries(catalog.assets).find(([, record]) => record.kind === kind)
  if (!asset) throw new Error(`seed has no ${kind} asset`)
  const [id, record] = asset
  const bytes = files[record.path]
  if (!(bytes instanceof ArrayBuffer)) throw new Error(`seed has no bytes for ${record.path}`)
  return { id, record, bytes, files }
}

async function openAssetProject(files: Record<string, unknown>) {
  const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
  return {
    author: toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps),
    source: opened.project.source,
  }
}

function withAssetRecord(files: Record<string, unknown>, id: string, record: AssetRecordV1) {
  const catalog = validateAssetCatalog(files[catalogPath])
  return { ...files, [catalogPath]: { ...catalog, assets: { ...catalog.assets, [id]: record } } }
}

test.each([
  'length',
  'digest',
] as const)('preflight checks the declared asset %s against the actual bytes', async (field) => {
  const { files, id, bytes, record } = await assetWriteSet('sprite')
  await expect(preflightProjectWriteSet(files)).resolves.toBeUndefined()
  const mismatch =
    field === 'length'
      ? { ...record, bytes: bytes.byteLength + 1 }
      : { ...record, sha256: 'f'.repeat(64) }
  await expect(preflightProjectWriteSet(withAssetRecord(files, id, mismatch))).rejects.toThrow(
    `资源二进制与 catalog 不符: ${record.path}`,
  )
})

test('the serializer requires a pending sprite path to be bound to its catalog record', async () => {
  const { files, record, bytes } = await assetWriteSet('sprite')
  const { author, source } = await openAssetProject(files)
  const id = 'sprite.authored.import'
  const path = 'assets/authored/sprites/import.rle'
  author.assetBlobs[path] = bytes
  await expect(serializeProjectWithMapCopies(author, source)).rejects.toThrow(
    `serializeProject: pending 资源未登记 catalog: ${path}`,
  )
  author.assetCatalog.assets[id] = { ...record, path, origin: { kind: 'authored' } }
  const expected = await serializeProjectWithMapCopies(author, source)
  expect(expected[path]).toEqual(bytes)
  expect(validateAssetCatalog(expected[catalogPath]).assets[id]?.path).toBe(path)
})

test('a pending tileset cannot overwrite a declared author content table', async () => {
  const { files, record, bytes } = await assetWriteSet('tileset')
  const { author, source } = await openAssetProject(files)
  author.tilesetBlobs[record.path] = bytes
  expect((await serializeProjectWithMapCopies(author, source))[record.path]).toEqual(bytes)

  const contentTable = author.manifest.content.actors!
  author.tilesetBlobs = { [contentTable]: bytes }
  await expect(serializeProjectWithMapCopies(author, source)).rejects.toThrow(
    `serializeProject: 输出路径冲突 "${contentTable}"`,
  )
})

test.each([
  'sprite',
  'battle-sprite',
] as const)('the bound writer rejects undecodable %s content with a consistent catalog signature', async (kind) => {
  const workspaceRecords = memoryWorkspaceRecords()
  workspaceRecords.install()
  const { files, id, record } = await assetWriteSet(kind)
  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  await expect(preflightProjectWriteSet(files)).resolves.toBeUndefined()
  const bytes = new Uint8Array(24).buffer
  const input = withAssetRecord({ ...files, [record.path]: bytes }, id, {
    ...record,
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
  })
  const target = await authorizeBoundWorkspaceTarget(
    opened.workspace,
    disk.dir,
    opened.authorBaseline,
  )
  const before = new Map(disk.files)
  disk.resetChanges()
  const error = kind === 'sprite' ? '精灵资源 RLE 损坏' : '战斗精灵资源 RLE 损坏'
  await expect(writeProject(target, input)).rejects.toThrow(`${error}: ${record.path}`)
  expect(disk.files).toEqual(before)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  expect(authorSaveStorage.receipts.size).toBe(0)
})

test('the bound write set rejects arbitrary files in the private metadata directory', async () => {
  const workspaceRecords = memoryWorkspaceRecords()
  workspaceRecords.install()
  const disk = memoryAuthorDirectory(await buildBlankProject('private-write-set'))
  const opened = await finishOpen(disk.dir)
  const target = await authorizeBoundWorkspaceTarget(
    opened.workspace,
    disk.dir,
    opened.authorBaseline,
  )
  disk.resetChanges()
  await expect(writeProject(target, { '.type-pal/extra.json': { note: true } })).rejects.toThrow(
    '.type-pal/extra.json',
  )
  expect(disk.files.has('.type-pal/extra.json')).toBe(false)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test.each([
  'invalid gzip',
  'invalid RLE',
] as const)('preflight rejects tiles with %s even with a matching catalog signature', async (kind) => {
  const { files, id, record } = await assetWriteSet('tileset')
  await expect(preflightProjectWriteSet(files)).resolves.toBeUndefined()
  const bytes =
    kind === 'invalid gzip'
      ? new Uint8Array(32).fill(0xff).buffer
      : Uint8Array.from(await compressGzip(new Uint8Array(32))).buffer
  const input = withAssetRecord({ ...files, [record.path]: bytes }, id, {
    ...record,
    bytes: bytes.byteLength,
    sha256: await sha256Hex(bytes),
  })
  const diagnostic =
    kind === 'invalid gzip' ? '瓦片集资源不是 canonical gzip' : '瓦片集资源 RLE 损坏'
  await expect(preflightProjectWriteSet(input)).rejects.toThrow(`${diagnostic}: ${record.path}`)
})

test('a catalog still binding an asset prevents preflight from removing its file', async () => {
  const { files, id, record } = await assetWriteSet('sprite')
  delete files[record.path]
  await expect(preflightProjectWriteSet(files)).resolves.toBeUndefined()
  await expect(preflightProjectWriteSet(files, [record.path])).rejects.toThrow(
    `保存不能删除当前 catalog 仍引用的资源：${record.path}`,
  )
  const catalog = validateAssetCatalog(files[catalogPath])
  const assets = Object.fromEntries(Object.entries(catalog.assets).filter(([key]) => key !== id))
  // This function validates the write set against the catalog. Cross-content references have their own gate.
  await expect(
    preflightProjectWriteSet({ ...files, [catalogPath]: { ...catalog, assets } }, [record.path]),
  ).resolves.toBeUndefined()
})

test('an ancillary binary is allowed without a catalog asset record', async () => {
  const { files } = await assetWriteSet('sprite')
  files['assets/raw-notes/extra.bin'] = new Uint8Array(16).fill(0xab).buffer
  await expect(preflightProjectWriteSet(files)).resolves.toBeUndefined()
})

test.each([
  'legal',
  'wrong byte count',
] as const)('the bound writer handles a %s asset write set before staging metadata', async (kind) => {
  const workspaceRecords = memoryWorkspaceRecords()
  workspaceRecords.install()
  const { files, bytes, record } = await assetWriteSet('sprite')
  const disk = memoryAuthorDirectory(files)
  const opened = await finishOpen(disk.dir)
  const author = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  const id = 'sprite.authored.copy'
  const path = 'assets/authored/sprites/copy.rle'
  const copy = { ...record, path, origin: { kind: 'authored' } } satisfies AssetRecordV1
  author.assetCatalog.assets[id] = copy
  author.assetBlobs[path] = bytes
  const legal = await serializeProjectWithMapCopies(author, opened.project.source)
  expect(legal[path]).toEqual(bytes)
  const input =
    kind === 'legal' ? legal : withAssetRecord(legal, id, { ...copy, bytes: bytes.byteLength + 1 })
  const target = await authorizeBoundWorkspaceTarget(
    opened.workspace,
    disk.dir,
    opened.authorBaseline,
  )
  const before = new Map([...disk.files].map(([name, data]) => [name, data.slice(0)]))
  disk.resetChanges()
  if (kind === 'legal') {
    await writeProject(target, input)
    expect(disk.files.get(path)).toEqual(bytes)
    expect(disk.json('.type-pal/save-state.json').phase).toBe('committed')
  } else {
    await expect(writeProject(target, input)).rejects.toThrow(`资源二进制与 catalog 不符: ${path}`)
    expect(disk.files).toEqual(before)
    expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
    expect(authorSaveStorage.receipts.size).toBe(0)
  }
})

describe('private author metadata preflight', () => {
  test('valid trial library text passes and a foreign format is rejected', async () => {
    const catalogFree = { 'manifest.json': { assets: {} } }
    await expect(
      preflightProjectWriteSet({
        ...catalogFree,
        [BATTLE_SIMULATOR_PATH]: JSON.stringify(emptyBattleSimulatorLibrary()),
      }),
    ).resolves.toBeUndefined()
    await expect(
      preflightProjectWriteSet({
        ...catalogFree,
        [BATTLE_SIMULATOR_PATH]: JSON.stringify({ kind: 'other', version: 1 }),
      }),
    ).rejects.toThrow(BATTLE_SIMULATOR_PATH)
  })

  test('malformed trial library text reports the parse error', async () => {
    await expect(
      preflightProjectWriteSet({
        'manifest.json': { assets: {} },
        [BATTLE_SIMULATOR_PATH]: '{not-json',
      }),
    ).rejects.toBeInstanceOf(SyntaxError)
  })

  test('write and remove entries cannot target workspace identity metadata', async () => {
    await expect(preflightProjectWriteSet({ '.type-pal/workspace.json': '{}' })).rejects.toThrow(
      'workspace identity 旁车',
    )
    await expect(preflightProjectWriteSet({}, ['.type-pal/workspace.json'])).rejects.toThrow(
      'workspace identity 旁车',
    )
  })
})
