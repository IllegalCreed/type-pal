import { ISLAND_RETURN_END } from './island-return-route.mjs'

export const PALACE_FAREWELL_SCENES = ['s019', 's020']
export const PALACE_FAREWELL_START = ISLAND_RETURN_END
export const PALACE_FAREWELL_ENTRY = { scene: 's020', position: [111, 79], facing: 'up' }
export const PALACE_AFTERMATH_END = { scene: 's020', position: [108, 58], facing: 'up' }
export const PALACE_FAREWELL_END = { scene: 's019', position: [68, -21], facing: 'left' }

export const PALACE_FAREWELL_LEGS = [
  {
    id: 'enter-palace',
    scene: 's019',
    start: PALACE_FAREWELL_START.position,
    holds: [['ArrowUp', 2]],
    completion: {
      scene: PALACE_FAREWELL_ENTRY.scene,
      position: PALACE_FAREWELL_ENTRY.position,
      mode: 'ready',
    },
  },
  {
    id: 'approach-aftermath',
    scene: 's020',
    start: PALACE_FAREWELL_ENTRY.position,
    holds: [['ArrowUp', 15]],
    completion: { scene: 's020', position: [111, 60], mode: 'dialogue' },
  },
  {
    id: 'approach-grandmother',
    scene: 's020',
    start: PALACE_AFTERMATH_END.position,
    holds: [
      ['ArrowRight', 3],
      ['ArrowUp', 14],
    ],
    completion: { scene: 's020', position: [111, 44], mode: 'dialogue' },
  },
]

export const PALACE_FAREWELL_FRESH = {
  id: 'restored-control',
  scene: 's019',
  start: PALACE_FAREWELL_END.position,
  holds: [['ArrowLeft', 1]],
  completion: { scene: 's019', position: [67, -21], mode: 'ready' },
}
