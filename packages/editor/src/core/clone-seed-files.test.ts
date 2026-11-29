import { fsaSource, loadCurrentProjectFrom } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { cloneSeedManifest, enumerateSeedFiles } from './clone-seed-files.js'
import { buildBlankProject } from './seed.js'

async function seedInventory() {
  const disk = memoryAuthorDirectory(await buildBlankProject('inventory-source'))
  const manifest = disk.json('manifest.json')
  manifest.content.scenes = 'content/scenes'
  disk.set('manifest.json', manifest)
  const mapIndex = disk.json('content/maps/index.json')
  mapIndex.maps.push({ id: 'unused', name: 'Unused', path: 'content/maps/unused.json' })
  disk.set('content/maps/index.json', mapIndex)
  disk.set('content/maps/unused.json', disk.json('content/maps/start.json'))
  const project = await loadCurrentProjectFrom(fsaSource(disk.dir))
  return { disk, project }
}

test('cloning a current manifest preserves declared paths and owns a separate copy', async () => {
  const { project } = await seedInventory()
  const source = structuredClone(project.manifest)
  const copied = cloneSeedManifest(project.manifest)
  expect(copied).toEqual(source)
  copied.assets.roles['visual.standardColorTable'] = 'draft.color'
  copied.entryPoints[0].startWorld.party.length = 0
  expect(project.manifest).toEqual(source)
})

test('selects the complete registered seed, including an unreferenced map and exact catalog bytes', async () => {
  const { disk, project } = await seedInventory()
  const paths = [...disk.files.keys()].filter((path) => path !== 'manifest.json')
  disk.set('notes/unregistered.txt', 'kept locally, not part of the seed')
  const inventory = enumerateSeedFiles(
    project.manifest,
    project.sceneIndex,
    project.mapIndex,
    project.assetCatalog,
  )
  expect(inventory.map(({ rel }) => rel).sort()).toEqual(paths.sort())
  expect(inventory.findIndex(({ rel }) => rel === 'content/scenes/start.json')).toBeLessThan(
    inventory.findIndex(({ rel }) => rel === 'content/scenes/index.json'),
  )
  expect(inventory.find(({ rel }) => rel === 'content/actors.json')).toEqual({
    src: 'content/actors.json',
    rel: 'content/actors.json',
    kind: 'json',
    size: 0,
    commitPhase: 'content',
  })
  const id = 'sprite.generated.starter'
  const record = project.assetCatalog.assets[id]!
  expect(inventory.find(({ rel }) => rel === record.path)).toEqual({
    src: record.path,
    rel: record.path,
    kind: 'binary',
    size: record.bytes,
    commitPhase: 'binary',
    catalogAsset: { id, kind: 'sprite', bytes: record.bytes, sha256: record.sha256, record },
  })
})
