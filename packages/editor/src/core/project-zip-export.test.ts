import { type AssetCatalogV1, validateAssetCatalog } from '@type-pal/content'
import { fsaSource, loadCurrentProjectFrom } from '@type-pal/reforge'
import { describe, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { readZip } from './__tests__/zip-archive-reader.js'
import { sha256Hex } from './binary-signature.js'
import { collectProjectZipEntries, validateProjectZipEntries } from './export-zip.js'
import { buildBlankProject } from './seed.js'
import { buildZip, type ZipEntry } from './zip.js'

vi.mock('./handle-store.js', async (original) => ({
  ...(await original<typeof import('./handle-store.js')>()),
  findWorkspaceRecordByHandle: async () => null,
}))

async function archiveAssetFixture() {
  const files = await buildBlankProject('zip-asset-validation')
  const disk = memoryAuthorDirectory(files)
  const entries = await collectProjectZipEntries(disk.dir)
  const catalogPath = 'assets/index.json'
  const catalog = validateAssetCatalog(disk.json(catalogPath))
  const asset = (kind: 'tileset' | 'battle-sprite') => {
    const [id, record] =
      Object.entries(catalog.assets).find(([, entry]) => entry.kind === kind) ?? []
    if (!id || !record) throw new Error(`Fixture lacks ${kind}`)
    const original = entries.find((entry) => entry.path === record.path)?.data
    if (!original) throw new Error(`Fixture lacks asset bytes for ${id}`)
    const withoutAsset = entries.filter((entry) => entry.path !== record.path)
    const withBytes = async (data: Uint8Array): Promise<ZipEntry[]> => {
      const updated = { ...record, bytes: data.byteLength, sha256: await sha256Hex(data) }
      const nextCatalog: AssetCatalogV1 = {
        ...catalog,
        assets: { ...catalog.assets, [id]: updated },
      }
      const nextEntries = withoutAsset.map((entry) =>
        entry.path === catalogPath
          ? { path: catalogPath, data: new TextEncoder().encode(JSON.stringify(nextCatalog)) }
          : entry,
      )
      nextEntries.push({ path: record.path, data })
      return nextEntries
    }
    return { original, path: record.path, withoutAsset, withBytes }
  }
  return { entries, asset }
}

describe('project ZIP byte collection and validation', () => {
  test('保留当前共享脚本的作者元数据及命令正文原字节', async () => {
    const disk = memoryAuthorDirectory(await buildBlankProject('zip-shared-script'))
    const path = 'content/shared-scripts.json'
    disk.set(path, {
      greeting: { name: '客栈问候', self: 'none', body: [{ kind: 'wait', ms: 125 }] },
    })
    const loaded = await loadCurrentProjectFrom(fsaSource(disk.dir))
    expect(loaded.authorContent.sharedScripts.greeting?.body).toEqual([{ kind: 'wait', ms: 125 }])
    const files = await collectProjectZipEntries(disk.dir)
    await expect(validateProjectZipEntries(files)).resolves.toBeUndefined()
    expect(readZip(await buildZip(files)).get(path)).toEqual(new Uint8Array(disk.files.get(path)!))
  })

  test('项目导出采集保留 map index 与零引用地图', async () => {
    const disk = memoryAuthorDirectory(await buildBlankProject('zip-unused-map'))
    const index = disk.json('content/maps/index.json')
    index.maps.push({ id: 'unused', name: '未引用地图', path: 'content/maps/unused.json' })
    disk.set('content/maps/index.json', index)
    disk.set('content/maps/unused.json', disk.json('content/maps/start.json'))
    const files = await collectProjectZipEntries(disk.dir)
    await expect(validateProjectZipEntries(files)).resolves.toBeUndefined()
    const archive = readZip(await buildZip(files))
    expect(archive.get('content/maps/index.json')).toEqual(
      new Uint8Array(disk.files.get('content/maps/index.json')!),
    )
    expect(archive.get('content/maps/unused.json')).toEqual(
      new Uint8Array(disk.files.get('content/maps/unused.json')!),
    )
  })

  test('沙盒 marker 作为目录身份旁车随原样 ZIP 导出并逐字节 roundtrip', async () => {
    const marker =
      '{"kind":"type-pal-editor-workspace","version":1,"mode":"sandbox","workspaceId":"44444444-4444-4444-8444-444444444444","projectId":"pal","source":"ui-samples"}\n'
    const disk = memoryAuthorDirectory(await buildBlankProject('pal'))
    disk.set('.type-pal/workspace.json', marker)
    const entries = await collectProjectZipEntries(disk.dir)
    await expect(validateProjectZipEntries(entries)).resolves.toBeUndefined()
    const back = readZip(await buildZip(entries))
    expect(new TextDecoder().decode(back.get('.type-pal/workspace.json'))).toBe(marker)
  })

  test('恢复暂存子树不读取不入包，除此之外逐字节保留包括相似用户路径', async () => {
    const disk = memoryAuthorDirectory({
      'manifest.json': '{"id":"pal"}',
      '.type-pal/save-state.json': {
        kind: 'type-pal-author-save',
        version: 1,
        operationId: '11111111-1111-4111-8111-111111111111',
        phase: 'committed',
        planHash: 'a'.repeat(64),
      },
      '.type-pal/workspace.json': 'sandbox identity bytes\n',
      '.type-pal/pal-development.json': 'PAL identity bytes\n',
      '.type-pal/save-recovery/operation/plan.json': 'private plan',
      '.type-pal/save-recovery/operation/blobs/bytes': new Uint8Array([1, 2, 255]).buffer,
      '.type-pal/save-recovery-notes.txt': 'user file, not recovery',
      'notes/.type-pal/save-recovery/example.txt': 'nested user path, not root recovery',
    })
    const before = new Map(disk.files)
    const reads: string[] = []
    disk.hooks.afterRead = (path) => {
      reads.push(path)
    }
    const entries = await collectProjectZipEntries(disk.dir)
    const back = readZip(await buildZip(entries))
    const published = [...disk.files].filter(
      ([path]) => !path.startsWith('.type-pal/save-recovery/'),
    )
    expect([...back.keys()].sort()).toEqual(published.map(([path]) => path).sort())
    for (const [path, bytes] of published) expect(back.get(path)).toEqual(new Uint8Array(bytes))
    expect(reads.some((path) => path.startsWith('.type-pal/save-recovery/'))).toBe(false)
    expect(disk.files).toEqual(before)
    expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  })

  test.each([
    'tileset',
    'battle-sprite',
  ] as const)('%s must be present with the exact bytes recorded in the catalog', async (kind) => {
    const fixture = await archiveAssetFixture()
    const { original, path, withoutAsset } = fixture.asset(kind)
    await expect(validateProjectZipEntries(fixture.entries)).resolves.toBeUndefined()
    await expect(validateProjectZipEntries(withoutAsset)).rejects.toThrow('ZIP 资源缺失')
    const bad = new Uint8Array(original)
    bad[3] = (bad[3] ?? 0) ^ 0xff
    const tampered = fixture.entries.map((entry) =>
      entry.path === path ? { path, data: bad } : entry,
    )
    await expect(validateProjectZipEntries(tampered)).rejects.toThrow('ZIP 资源 bytes/sha256 不符')
  })

  test('a matching catalog digest does not make a bare tileset stream canonical', async () => {
    const { original, withBytes } = (await archiveAssetFixture()).asset('tileset')
    await expect(validateProjectZipEntries(await withBytes(original.slice(2)))).rejects.toThrow(
      'ZIP tileset 非 canonical gzip',
    )
  })

  test('a matching catalog digest and gzip header cannot hide invalid battle sprite frames', async () => {
    const { withBytes } = (await archiveAssetFixture()).asset('battle-sprite')
    const junkGzip = new Uint8Array(
      await new Response(
        new Blob([new Uint8Array([1, 2, 3])]).stream().pipeThrough(new CompressionStream('gzip')),
      ).arrayBuffer(),
    )
    await expect(validateProjectZipEntries(await withBytes(junkGzip))).rejects.toThrow(
      'ZIP battle-sprite 非 canonical',
    )
  })

  test('the closed catalog rejects an extracted asset copy', async () => {
    const fixture = await archiveAssetFixture()
    await expect(
      validateProjectZipEntries([
        ...fixture.entries,
        { path: 'assets/extracted/data/tileset/1.rle', data: fixture.asset('tileset').original },
      ]),
    ).rejects.toThrow('ZIP 含 catalog 外的 extracted 资源副本')
  })
})
