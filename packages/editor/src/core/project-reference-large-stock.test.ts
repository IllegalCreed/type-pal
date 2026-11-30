import { validateCurrentManifestStartup } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test('a large author stock keeps every repeated position in the item reference bucket', async () => {
  const stockSize = 160_000
  const { state } = await referenceProject((files) => {
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.shops = 'content/shops.json'
    files['manifest.json'] = manifest
    files['content/shops.json'] = [
      { id: 7, items: Array.from({ length: stockSize }, () => 'trial-herb') },
    ]
  })
  const references = Promise.resolve().then(() =>
    collectCurrentProjectReferenceIndex(state).referencesTo({ kind: 'item', id: 'trial-herb' }),
  )
  await expect(references).resolves.toHaveLength(stockSize)
  const edges = await references
  const wrongPosition = edges.findIndex(
    (edge, index) => edge.where !== `shops[0](7).items[${index}]`,
  )
  expect(wrongPosition).toBe(-1)
})
