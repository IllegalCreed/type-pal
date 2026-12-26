function coverCell([tileId, [left, top, width, height], depth], [cameraX, cameraY], map) {
  // All four PAL tilesets used for this exception have 32 × 15 bitmaps.
  // Shifting the top and changing the height can otherwise fake the same foot.
  const x = left + cameraX + 16
  const y = top + cameraY + height - 7
  const row = y / 8
  const half = row % 2
  const col = (x - 16 * half) / 32
  const layer = (depth - y - 7) % 8
  const tileHeight = map.layers[layer]?.heights?.[row]?.[col]
  if (
    width !== 32 ||
    height !== 15 ||
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    tileHeight < 1 ||
    depth !== y + 7 + layer + 8 * tileHeight ||
    map.layers[layer]?.tiles?.[row]?.[col] !== tileId
  )
    return null
  return { col, y: Math.trunc(row / 2), half, topDepth: y + tileHeight * 16 }
}

export function canCover(
  { id, position: [x, y], rect: [, , width, height] },
  cell,
  actors,
  partyLayer = 0,
) {
  const party = id === 'party' || id.startsWith('party-member-')
  const layer = party ? 6 + 8 * partyLayer : 2 + 8 * (actors[Number(id.slice(1))]?.sLayer ?? 0)
  const sx = x - Math.floor(width / 2) - Math.floor(layer / 2)
  const sy = y + (party ? 4 : 7)
  if (cell.topDepth < sy) return false
  const half = Number(sx % 32 !== 0)
  const widthRadius = Math.floor(width / 2)
  const start = Math.trunc((sx - widthRadius) / 32)
  const end = Math.trunc((sx + widthRadius) / 32)
  const row = cell.y - (cell.half !== half ? half : 0)
  if (row < Math.trunc((sy - height - 15) / 16) || row > Math.trunc(sy / 16)) return false
  if (cell.half === half) return cell.col >= start - 1 && cell.col <= end + 1
  const edge = cell.col + (half ? 0 : 1)
  return edge >= start && edge <= end + 1
}

export function comparePatrolCover(
  tile,
  observed,
  other,
  map,
  actors,
  patrolIds = new Set(['e76']),
) {
  const cell = coverCell(tile, observed.camera, map)
  if (!cell) return false
  const sources = observed.cast.filter((pose) => canCover(pose, cell, actors))
  return (
    sources.length === 1 &&
    patrolIds.has(sources[0].id) &&
    !other.cast.some((pose) => canCover(pose, cell, actors))
  )
}
