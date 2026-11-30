import { type AssetRecordV1, validateAssetCatalog } from '@type-pal/content'
import { compressGzip } from '@type-pal/reforge'
import { afterEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import { sha256Hex } from './binary-signature.js'
import { finishOpen } from './open-actions.js'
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
async function assetWriteSet(kind: 'sprite' | 'tileset') {
  const files = await buildBlankProject('asset-write-set')
  const catalog = validateAssetCatalog(files[catalogPath])
  const asset = Object.entries(catalog.assets).find(([, record]) => record.kind === kind)
  if (!asset) throw new Error(`seed has no ${kind} asset`)
  const [id, record] = asset
  const bytes = files[record.path]
  if (!(bytes instanceof ArrayBuffer)) throw new Error(`seed has no bytes for ${record.path}`)
  return { id, record, bytes, files }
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
