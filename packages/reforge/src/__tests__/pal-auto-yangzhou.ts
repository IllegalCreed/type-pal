import { sourceAmbientTrace } from './pal-auto-cases.js'
import { boundedAutoEffects } from './pal-auto-trace.js'

export const resting = 's093/e1757/auto/resting'
export const yangzhouWrites = new Map([
  ['s086/e1632/auto/default', { previous: 26, current: 20 }],
  ['s086/e1633/auto/default', { previous: 4, current: 3 }],
  ['s089/e1659/auto/default', { previous: 2, current: 4 }],
  ['s093/e1739/auto/default', { previous: 25, current: 20 }],
])

// Native world beats, with a single slot for each movement dispatch in
// the bounded host. The E2E evidence checks the actual steps separately.
export function yangzhouTrace(key: string, seed: number) {
  const [scene, entity] = key.split('/')
  const target = { scene, entity }
  const trace: Record<string, unknown>[] = []
  const emit = (tick: number, command: Record<string, unknown>) => {
    if (tick < 300 && trace.length < boundedAutoEffects) trace.push({ at: tick * 100, command })
  }
  const frame = (tick: number, frame: number, who = target) =>
    emit(tick, { kind: 'setEntityFrame', frame, target: who })
  function turn(tick: number, facing: string, pose = 0, who = target) {
    emit(tick, { kind: 'setEntityFacing', facing, target: who })
    frame(tick, pose, who)
  }
  const shift = (tick: number, dx: number, dy: number) =>
    emit(tick, { kind: 'nudgeEntity', dx, dy, target })
  const step = (tick: number, col: number, row: number, speed = 'run') =>
    emit(tick, { kind: 'moveEntity', speed, target, to: { col, row, height: 0 } })
  const state = (tick: number, state: number, who = target) =>
    emit(tick, { kind: 'setEntityState', state, target: who })
  const animate = (tick: number) => emit(tick, { kind: 'animEntity', target })
  const sound = (tick: number, id: number) =>
    emit(tick, { kind: 'playSound', asset: `sound.pal.0${id}` })
  const end = (tick: number) => ({ trace, now: tick * 100 })
  function repeat(interval: number, fn: (tick: number) => void, start = 0) {
    for (let t = start; t < 300 && trace.length < boundedAutoEffects; t += interval) fn(t)
    return { trace }
  }
  switch (key) {
    case resting:
      frame(0, 16)
      return end(0)
    case 's081/e1519/auto/legacy-001':
      turn(0, 'left')
      shift(1, 0, -8)
      for (let t = 2; t <= 5; t++) {
        animate(t)
        shift(t, -4, -2)
      }
      animate(6)
      return end(7)
    case 's081/e1538/auto/legacy-001':
      return repeat(
        5,
        (t) => {
          turn(t, 'down', 1)
          turn(t + 2, 'down', 2)
          turn(t + 3, 'down')
        },
        10,
      )
    case 's081/e1539/auto/legacy-001':
    case 's081/e1540/auto/legacy-001':
      turn(0, 'down', 1)
      return repeat(
        10,
        (t) => {
          turn(t, 'down', 2)
          turn(t + 5, 'down', 3)
          sound(t + 6, 92)
        },
        entity === 'e1539' ? 4 : 8,
      )
    // L13272 and L13274 begin on the opposite corners of the same route.
    case 's082/e1553/auto/default':
    case 's082/e1554/auto/default':
      return repeat(1, (t) => {
        const edge = (t + (entity === 'e1553' ? 0 : 2)) % 4
        step(t, edge < 2 ? 100 : 102, edge === 0 || edge === 3 ? 42 : 44, 'normal')
      })
    case 's082/e1557/auto/default':
      return repeat(2, animate)
    case 's082/e1568/auto/default':
      return repeat(28, (t) => {
        frame(t, 0)
        frame(t + 2, 1)
        frame(t + 7, 0)
        frame(t + 10, 2)
        frame(t + 13, 0)
        frame(t + 15, 3)
        frame(t + 21, 0)
        frame(t + 23, 2)
      })
    case 's082/e1569/auto/default': {
      // L13507 retries immediately on rolls 40..100. The authoring
      // condition encodes that 61% edge as the taken branch.
      let random = seed
      for (let t = 0, effects = 0; t < 300 && effects < boundedAutoEffects; ) {
        trace.push({ at: t * 100, command: { kind: 'setEntityFrame', frame: 0, target } })
        t++
        if (++effects === boundedAutoEffects || t >= 300) break
        random ^= random << 13
        random ^= random >>> 17
        random ^= random << 5
        const result = Math.floor(((random >>> 0) / 2 ** 32) * 100) < 61
        trace.push({ at: t * 100, chance: 61, result })
        if (result) continue
        t += 14
        if (t < 300)
          trace.push({ at: t * 100, command: { kind: 'setEntityFrame', frame: 1, target } })
        effects++
        t += 3
      }
      return { trace }
    }
    case 's084/e1593/auto/legacy-001':
    case 's084/e1598/auto/legacy-001':
    case 's084/e1599/auto/legacy-001':
      return repeat(2, (t) => turn(t, entity === 'e1598' ? 'down' : 'right'))
    case 's084/e1614/auto/legacy-001':
      step(0, 64, -12)
      step(1, 52, -12)
      step(2, 52, -8)
      step(3, 24, -8)
      step(4, 24, -2)
      turn(6, 'up')
      return end(6)
    case 's085/e1622/auto/legacy-001':
      step(0, 39, -6)
      step(1, 24, -6)
      emit(3, {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch', range: 2 } },
      })
      return end(3)
    case 's085/e1622/auto/legacy-002':
      step(0, 58, -6)
      step(1, 58, -13, 'normal')
      turn(5, 'down', 16)
      return end(5)
    case 's101/e1848/auto/default':
    case 's102/e1881/auto/default':
    case 's103/e1907/auto/default':
    case 's104/e1928/auto/default':
      return { trace: sourceAmbientTrace('mountain', seed) }
    case 's085/e1623/auto/default':
    case 's086/e1634/auto/default':
    case 's087/e1645/auto/default':
      return { trace: sourceAmbientTrace('night', seed) }
    case 's086/e1631/auto/legacy-001':
      step(0, 24, 4)
      step(1, 26, 4)
      turn(2, 'up')
      return end(2)
    case 's086/e1631/auto/legacy-002':
      step(0, 24, 4)
      step(1, 24, 1)
      frame(2, 2)
      shift(3, 48, -8)
      turn(3, 'up')
      turn(4, 'right')
      return end(4)
    case 's086/e1632/auto/default':
      step(0, 39, 2, 'slow')
      step(1, 34, 2, 'slow')
      turn(8, 'down')
      turn(9, 'right')
      turn(15, 'down')
      turn(20, 'right')
      turn(21, 'up')
      state(25, 1, { scene, entity: 'e1633' })
      state(26, 0)
      return end(26)
    case 's086/e1633/auto/default':
      step(0, 38, 2, 'normal')
      step(1, 38, 7, 'normal')
      state(3, 0)
      return end(3)
    case 's089/e1659/auto/default':
      step(1, 101, 53)
      step(2, 102, 54)
      state(4, 0)
      return end(4)
    // L13579, L13585 and L13591, three staggered entrances.
    case 's093/e1735/auto/default':
    case 's093/e1736/auto/default':
    case 's093/e1737/auto/default': {
      const start = entity === 'e1735' ? 5 : entity === 'e1736' ? 8 : 3
      const next = entity === 'e1735' ? 8 : entity === 'e1736' ? 12 : 5
      frame(start, 1)
      frame(next, 2)
      sound(next + 1, 93)
      return end(next + 2)
    }
    case 's093/e1739/auto/default':
      step(6, 54, 8, 'slow')
      step(8, 61, 8, 'slow')
      turn(10, 'up')
      for (const [offset, id] of ['e1753', 'e1754'].entries()) {
        const actor = { scene, entity: id }
        state(11 + offset, 1, actor)
        turn(11 + offset, 'down', 1, actor)
      }
      step(13, 61, 6, 'slow')
      state(15, 2, { scene: 's097', entity: 'e1784' })
      state(16, 0)
      return end(16)
    case 's097/e1782/auto/c8-aa132f81f20b':
      step(0, 68, -19, 'normal')
      state(2, 0, { scene, entity: 'e1783' })
      step(4, 68, -12, 'normal')
      state(6, 0)
      return end(6)
    // L21371–21377. The foreground assigns the route after this
    // tick's actor pass. An explicit frame reset shares its turn's tick.
    case 's101/e1847/auto/legacy-001':
      turn(1, 'right')
      turn(2, 'up')
      step(3, 83, 24, 'fast')
      return end(5)
    case 's101/e1847/auto/legacy-002':
      turn(1, 'up')
      step(2, 83, 22, 'fast')
      state(4, 0)
      return end(4)
  }
}
