import { buildBlankProjectMap, paintProjectMapTiles } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { selectAllMapContent } from './map-selection.js'
import { buildStampTemplateFromSelection } from './stamp-template.js'

test('最大作者画布的全选能保存成完整组合', () => {
  const width = 256
  const height = 256
  const rows = height * 2
  const map = paintProjectMapTiles(
    buildBlankProjectMap(width, height, 'starter'),
    Array.from({ length: width * rows }, (_, index) => ({
      layerId: 'floor',
      row: Math.floor(index / width),
      col: index % width,
      tileId: index === width * rows - 1 ? 3 : 2,
      tilesetId: 'starter',
      height: 0,
    })),
  )
  const selection = selectAllMapContent(map, { activeLayerId: 'floor', hitScope: 'active-layer' })
  if (selection.kind !== 'cells') throw new Error('全选必须返回瓦片槽')
  expect(selection.visualSlots).toHaveLength(width * rows)

  const template = buildStampTemplateFromSelection({
    map,
    selection,
    id: 'full-map',
    name: '整幅地图',
    anchor: { row: 0, col: 0 },
    includeCollision: false,
  })

  expect(template).toMatchObject({ width, height, anchor: { row: 0, col: 0 } })
  expect(template.layers[0]?.tiles).toEqual(map.layers[0]?.tiles)
  expect(template.layers[0]?.sources[rows - 1]?.[width - 1]).toBe(0)
  expect(template.collision[rows - 1]?.[width - 1]).toBeNull()
})
