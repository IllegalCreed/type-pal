import { boundedAutoEffects } from './pal-auto-trace.js'

// L36568–97. The original jumps back unless a 1..100 roll is below 3.
// Compute the dispatch schedule separately from the authored nested loops.
function bubbles(target: { scene: string; entity: string }, seed: number) {
  const trace: Record<string, unknown>[] = []
  let ip = 36568
  let effects = 0
  for (let beat = 0; beat < 300 && effects < boundedAutoEffects; beat++) {
    if (ip === 36569) {
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      const result = 1 + Math.floor(((seed >>> 0) / 2 ** 32) * 100) < 3
      trace.push({ at: beat * 100, chance: 2, result })
      if (result) ip++
      continue
    }
    // Empty instructions on odd addresses and the extra pause at 36584.
    if (ip % 2 === 0 && ip !== 36584) {
      const frame = (ip - 36568) / 2 - Number(ip > 36584)
      trace.push({ at: beat * 100, command: { kind: 'setEntityFrame', target, frame } })
      effects++
    }
    ip = ip === 36597 ? 36568 : ip + 1
  }
  return { trace }
}

// In the bounded runner a move dispatch consumes one beat. Actual arrival
// times and on-screen poses are checked on the native clock in 157.
export function shushanTrace(key: string, seed: number) {
  const [scene = '', entity = ''] = key.split('/')
  const target = { scene, entity }
  const trace: Record<string, unknown>[] = []
  const emit = (tick: number, command: object) => trace.push({ at: tick * 100, command })
  const frame = (tick: number, frame: number) =>
    emit(tick, { kind: 'setEntityFrame', target, frame })
  const turn = (tick: number, facing: string, pose: number) => {
    emit(tick, { kind: 'setEntityFacing', target, facing })
    frame(tick, pose)
  }
  const walk = (tick: number, col: number, row: number, speed = 'slow') =>
    emit(tick, { kind: 'moveEntity', target, speed, to: { col, row, height: 0 } })
  const end = (tick: number) => ({ trace, now: tick * 100 })
  const id = Number(entity.slice(1))
  if (
    scene === 's156' &&
    key.endsWith('/legacy-001') &&
    ((id >= 2522 && id <= 2523) || (id >= 2527 && id <= 2530) || (id >= 2534 && id <= 2537))
  ) {
    // L36513. The switch sets the automatic address after this beat's scan.
    for (let tick = 1; tick <= 4; tick++) frame(tick, 4 - tick)
    return end(4)
  }
  if (
    key.endsWith('/default') &&
    ((scene === 's156' && id >= 2541 && id <= 2552) ||
      (scene === 's168' && id >= 2824 && id <= 2848))
  )
    return bubbles(target, seed)
  switch (key) {
    case 's150/e2466/auto/default':
      // L24991–96 accelerates for four beats, then repeats the last vector.
      for (let tick = 1; tick <= boundedAutoEffects; tick++)
        emit(tick, {
          kind: 'nudgeEntity',
          target,
          dx: Math.min(12, 4 + 2 * tick),
          dy: Math.max(-4, 1 - tick),
        })
      return { trace }
    case 's173/e2866/auto/legacy-001':
      // L27737 resets the cursor immediately after every animation command.
      for (let tick = 0; tick < boundedAutoEffects; tick++)
        emit(tick, { kind: 'animEntity', target })
      return { trace }
    case 's174/e2874/auto/legacy-001':
      // L27767–74. The three 0x09 operands are 16, 10 and 4.
      turn(17, 'down', 0)
      turn(28, 'right', 0)
      walk(33, 61, 12, 'fast')
      walk(35, 61, 20, 'fast')
      return end(37)
    case 's195/e3337/auto/default':
      // L28705–16 starts the lamp between the two gestures.
      walk(0, 78, 9)
      turn(2, 'right', 0)
      turn(3, 'down', 12)
      emit(7, {
        kind: 'selectEntityBehavior',
        channel: 'auto',
        target: { scene, entity: 'e3340' },
        selection: { kind: 'use', value: 'legacy-001' },
      })
      turn(20, 'right', 0)
      walk(24, 77, 9)
      walk(26, 77, 10)
      turn(28, 'left', 0)
      return end(29)
    case 's195/e3340/auto/legacy-001':
      // L35650–53 repeats three consecutive poses.
      for (let tick = 0; trace.length < boundedAutoEffects; tick++)
        turn(tick, 'down', 1 + (tick % 3))
      return { trace }
    case 's196/e3344/auto/default':
      // L28737. This move changes direction without resetting the leg pose.
      walk(0, 91, 36)
      emit(1, { kind: 'setEntityFacing', target, facing: 'right' })
      return end(2)
    default:
      return undefined
  }
}
