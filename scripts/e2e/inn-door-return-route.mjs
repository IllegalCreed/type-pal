import { PALACE_FAREWELL_END } from './palace-farewell-route.mjs'
import { RETURN_ROUTE } from './return-to-inn-route.mjs'

export const INN_DOOR_RETURN_START = PALACE_FAREWELL_END
export const INN_DOOR_RETURN_END = { scene: 's004', position: [102, 18], facing: 'up' }

const existingLeg = (id, scene, to, position) => {
  const { start, holds } = RETURN_ROUTE.find((leg) => leg.scene === scene)
  return { id, scene, start, holds, completion: { scene: to, position, mode: 'ready' } }
}

export const INN_DOOR_RETURN_LEGS = [
  {
    id: 'leave-graveyard',
    scene: 's019',
    start: INN_DOOR_RETURN_START.position,
    holds: [
      ['ArrowLeft', 5],
      ['ArrowDown', 36],
      ['ArrowRight', 13],
      ['ArrowDown', 47],
    ],
    completion: { scene: 's016', position: [123, 10], mode: 'ready' },
  },
  existingLeg('leave-peach-grove', 's016', 's018', [89, -25]),
  existingLeg('leave-open-maze', 's018', 's015', [116, 4]),
  existingLeg('cross-island-entrance', 's015', 's014', [74, -14]),
  existingLeg('approach-zhang-si', 's014', 's014', [74, 29]),
  existingLeg('leave-village-pier', 's005', 's004', [140, 31]),
  {
    id: 'approach-wang-xiaohu',
    scene: 's004',
    start: [140, 31],
    holds: [
      ['ArrowDown', 10],
      ['ArrowLeft', 39],
      ['ArrowUp', 22],
      ['ArrowRight', 1],
      ['ArrowUp', 1],
    ],
    completion: { scene: 's004', position: INN_DOOR_RETURN_END.position, mode: 'ready' },
  },
]

export const INN_DOOR_RETURN_SCENES = INN_DOOR_RETURN_LEGS.map(({ scene }) => scene)

export const INN_DOOR_RETURN_FRESH = {
  id: 'inn-door-control',
  scene: INN_DOOR_RETURN_END.scene,
  start: INN_DOOR_RETURN_END.position,
  holds: [['ArrowDown', 1]],
  completion: { scene: INN_DOOR_RETURN_END.scene, position: [102, 19], mode: 'ready' },
}
