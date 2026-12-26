import { readCourtyardStart as readRepeatStart } from './jade-courtyard-route.mjs'
import { JADE_END } from './jade-gate-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'

export const REPEAT_END = { scene: 's056', position: [129, 70], facing: 'down' }
export const REPEAT_LEG = {
  id: 'intercept-monk',
  scene: 's056',
  start: JADE_END.position,
  holds: [
    ['ArrowRight', 2],
    ['ArrowDown', 11],
    ['ArrowRight', 7],
    ['ArrowUp', 5],
    ['ArrowRight', 11],
    ['ArrowDown', 2],
    ['ArrowRight', 6],
    ['ArrowDown', 24],
  ],
  completion: { scene: 's056', position: REPEAT_END.position, mode: 'ready' },
}
export const REPEAT_STEP = {
  id: 'resume-at-fork',
  scene: 's056',
  start: REPEAT_END.position,
  holds: [['ArrowUp', 1]],
  completion: { scene: 's056', position: [129, 69], mode: 'ready' },
}
export const repeatOptions = {
  fragment: '042-monk',
  name: 'jade-repeat',
  start: JADE_END,
  startEvent: 'jade-gate-control',
  endEvent: 'repeat-monk-control',
  freshFacing: 'up',
  traceConfig: 'scripts/e2e/jade-gate.config.mts',
  readStart: readRepeatStart,
  verifyStart: (engine, trace, bytes) => verifyTempleRestore(engine, trace, JSON.parse(bytes)),
}
