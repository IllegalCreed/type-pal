import { readFileSync } from 'node:fs'

export const RETURN_ROUTE = JSON.parse(
  readFileSync(new URL('./return-to-inn-route.json', import.meta.url), 'utf8'),
)
export const RETURN_SCENES = RETURN_ROUTE.map(({ scene }) => scene)

export function returnLegCompletion(index) {
  const leg = RETURN_ROUTE[index]
  // The ferry conversation and the fresh-context step end on this map.
  // All other holds trigger a transfer and resolve at the next map's spawn.
  if (leg.actor === 'e201' || index === RETURN_ROUTE.length - 1)
    return { scene: leg.scene, position: leg.last, mode: 'ready' }
  const { scene, start: position } = RETURN_ROUTE[index + 1]
  return { scene, position, mode: 'ready' }
}
