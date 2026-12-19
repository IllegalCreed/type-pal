import assert from 'node:assert/strict'

export const cityShops = 'projects/pal/content/shops.json'
export const streetTilesets = [
  'data/extracted/data/tileset/23.rle',
  'projects/pal/assets/migrated/tilesets/023.rle',
]

// Both the collector and the verifier need the route's sources. Deriving the
// required list from an incoming report would let it omit a file on both sides.
export function suzhouSources(spec) {
  if (!spec.city && !spec.suzhou) return []
  const paths = new Set()
  if (spec.city || spec.shopId) {
    paths.add('data/extracted/data/stores.json')
    paths.add('data/extracted/data/items.json')
  }
  if (spec.city) paths.add(cityShops)
  if (spec.scenes.includes('s023')) for (const path of streetTilesets) paths.add(path)
  for (const id of spec.scenes) {
    const scene = Number(id.slice(1))
    const map = [18, 23, 23, 38, 26, 36, 37, 27, 28, 29, 30, 31][scene - 21]
    assert(map, `missing Suzhou map for ${id}`)
    paths.add(`data/extracted/data/scene/${scene}.json`)
    paths.add(`data/extracted/data/tilemap/${map}.json`)
    paths.add(`projects/pal/content/maps/map-${String(map).padStart(3, '0')}.json`)
  }
  return [...paths]
}
