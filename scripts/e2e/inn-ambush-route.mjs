import { INN_DOOR_RETURN_END } from './inn-door-return-route.mjs'
import { TEMPLE_RETURN_FRESH } from './temple-return-route.mjs'

export const INN_AMBUSH_START = INN_DOOR_RETURN_END
export const INN_AMBUSH_END = { scene: 's001', position: [43, -2], facing: 'up' }
export const INN_AMBUSH_SCENES = ['s004', 's003', 's001']

export const INN_AMBUSH_ROUTES = [
  {
    id: 'approach-door',
    scene: 's004',
    start: INN_AMBUSH_START.position,
    holds: [
      ['ArrowLeft', 7],
      ['ArrowUp', 2],
    ],
    completion: { scene: 's004', position: [95, 16], mode: 'ready' },
  },
  {
    ...TEMPLE_RETURN_FRESH,
    completion: { ...TEMPLE_RETURN_FRESH.completion, mode: 'ready' },
  },
]

export const INN_AMBUSH_CONTACT = {
  id: 'approach-leader',
  scene: 's003',
  start: [137, 71],
  holds: [['ArrowUp', 3]],
  completion: { scene: 's003', position: [137, 68], mode: 'dialogue' },
}

export const INN_AMBUSH_FRESH = {
  id: 'guest-room-control',
  scene: INN_AMBUSH_END.scene,
  start: INN_AMBUSH_END.position,
  holds: [['ArrowDown', 1]],
  completion: { scene: INN_AMBUSH_END.scene, position: [43, -1], mode: 'ready' },
}
