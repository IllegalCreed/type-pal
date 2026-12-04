export const RECOVERY_SCENES = ['s002', 's001']
export const PURPLE_PILL = '273'

export const RECOVERY_WALK = {
  id: 'face-aunt-li',
  scene: 's002',
  start: [86, 9],
  holds: [
    ['ArrowRight', 4],
    ['ArrowUp', 9],
    ['ArrowRight', 1],
  ],
  completion: { scene: 's002', position: [91, 0], mode: 'ready' },
}

export const RECOVERY_END = { scene: 's001', position: [58, -24] }

export const RECOVERY_FRESH_WALK = {
  id: 'prove-bedroom-control',
  scene: RECOVERY_END.scene,
  start: RECOVERY_END.position,
  holds: [['ArrowDown', 1]],
  completion: { scene: 's001', position: [58, -23], mode: 'ready' },
}
