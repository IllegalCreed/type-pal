import type { RuntimeCommand, RuntimeScriptFlow } from '@type-pal/content'
import { expect, test } from 'vitest'
import { type AutoCase, patrolKeys, scenariosFor, streetAutos } from './__tests__/pal-auto-cases.js'
import { autos, boundedAutoEffects, hash, observe } from './__tests__/pal-auto-trace.js'

// L_7267 and L_7284 hold eight and four beats. The following slow
// stride waits for the eligible world parity, adding one beat to each hold.
async function verifyCityPatrol(entry: AutoCase, flow: RuntimeScriptFlow) {
  const previous = structuredClone(flow)
  const loop = previous.stages[0]?.body[0]
  if (loop?.kind !== 'loop') throw new Error(entry.key)
  const first = loop.body[0]
  if (first?.kind !== 'moveEntity') throw new Error(entry.key)
  const father = entry.key === 's022/e410/auto/default'
  const original = father ? 520 : 360
  const pause = father ? 900 : 500
  expect(loop.body[1]).toEqual({ kind: 'wait', ms: pause })
  loop.body[1] = { kind: 'wait', ms: original }
  const old = await observe(previous, entry)
  expect(old.hash).toBe(entry.expected)
  let shift = 0
  const expected = old.trace.map((row) => {
    const at = row.at + shift
    const command = row.command
    if (
      command?.kind === 'moveEntity' &&
      command.to.col === first.to.col &&
      command.to.row === first.to.row
    )
      shift += pause - original
    return { ...row, at }
  })
  // Keep every original effect even when the new stops cross the host's 30 s limit.
  const actual = await observe(flow, { ...entry, milliseconds: 30_000 + shift })
  expect(actual.trace).toEqual(expected)
}

// L_36477–36489. The migrated script repeated one pose on each taken
// branch. Game jumps immediately and repeats the entire idle or bark cycle.
function cityDogTrace(seed: number, migrated: boolean) {
  const target = { scene: 's023', entity: 'e460' }
  const rows: unknown[] = []
  let at = 0
  let effects = 0
  let random = seed
  const emit = (command: RuntimeCommand, ms: number) => {
    if (effects >= boundedAutoEffects) return
    rows.push({ at, command })
    effects++
    at += ms
  }
  const roll = (chance: number) => {
    if (effects >= boundedAutoEffects) return false
    random ^= random << 13
    random ^= random >>> 17
    random ^= random << 5
    const result = ((random >>> 0) / 2 ** 32) * 100 < chance
    rows.push({ at, chance, result })
    return result
  }
  const pose = (frame: number, ms: number) => emit({ frame, kind: 'setEntityFrame', target }, ms)
  const bark = (tail: number) => {
    pose(0, 100)
    for (const ms of [100, 100, tail]) emit({ kind: 'animEntity', target }, ms)
  }
  if (migrated) {
    pose(0, 140)
    pose(1, 140)
    if (roll(69)) pose(0, 100)
    at += 100
    bark(140)
  }
  while (effects < boundedAutoEffects) {
    if (migrated) {
      if (roll(51)) bark(100)
    } else {
      do {
        pose(0, 200)
        pose(1, 200)
      } while (roll(69))
      at += 100
      do {
        bark(200)
      } while (roll(51))
    }
    at += 100
    emit(
      {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch', range: 3 } },
      },
      100,
    )
    if (migrated) pose(0, 140)
  }
  return rows
}

// L_7101–7236 on the bounded host. A movement slot costs one beat.
// 0x006c writes the offset and advances the gait in the *same* beat.
// Retain the historical trace hash, including the migrated split animation,
// then check both flights and the first step of the next circuit.
function porterTrip(entry: AutoCase, historical: boolean) {
  const target = { scene: 's025', entity: 'e480' }
  const rows: unknown[] = []
  const rolls: number[] = []
  let at = 0
  let effects = 0
  const emit = (command: RuntimeCommand, ms: number) => {
    if (!historical || effects < boundedAutoEffects) rows.push({ at, command })
    effects++
    at += ms
  }
  const pause = (chance: number) => {
    // Both original seeds hit both legacy gates. A hit consumed the
    // roll but skipped the backward jump. Exercise real retries now.
    const retries = historical ? 1 : Number(entry.environment) + (entry.seed === 1 ? 0 : 2)
    for (let i = 0; i < retries; i++) {
      rolls.push(chance)
      rows.push({ at, chance, result: true })
      if (!historical) at += 100
    }
    if (!historical) {
      rolls.push(chance + 1)
      rows.push({ at, chance, result: false })
    }
  }
  const walk = (col: number, row: number, wait = 100) =>
    emit({ kind: 'moveEntity', speed: 'slow', to: { col, height: 0, row }, target }, 100 + wait)
  const turn = (facing: 'down' | 'left', wait: number) => {
    emit({ facing, kind: 'setEntityFacing', target }, historical ? 100 : 0)
    emit({ frame: 0, kind: 'setEntityFrame', target }, wait)
  }
  const stairs = (down: boolean) => {
    for (let i = 0; i < 24; i++) {
      const dx = (down ? 1 : -1) * (i % 2 === 0 ? 5 : 3)
      emit({ dx, dy: dx, kind: 'nudgeEntity', target }, historical ? 100 : 0)
      // L_7155/7156 are consecutive. L_7226 is an empty beat.
      const tail = down && i >= 22
      const rest = tail ? (23 - i) * 100 : i === 23 ? 100 : 200
      emit({ kind: 'animEntity', target }, historical ? (tail ? 100 : 140) : rest)
    }
  }
  const first = () => {
    at += historical ? 40 : 100
    pause(91)
    at += 100
    walk(65, 5, historical ? 140 : 200)
  }
  first()
  turn('down', historical ? 480 : 700)
  walk(56, 5)
  walk(56, 9)
  walk(59, 9, historical ? 140 : 200)
  stairs(true)
  walk(72, 12)
  walk(72, 9)
  walk(77, 9)
  walk(77, 12, historical ? 140 : 200)
  pause(97)
  at += historical ? 360 : 400
  walk(78, 12)
  walk(78, 10)
  walk(72, 10)
  walk(72, 18)
  walk(69, 18)
  walk(69, 24)
  walk(62, 24)
  walk(62, 30)
  turn('left', historical ? 320 : 300)
  walk(69, 30)
  walk(69, 12)
  walk(68, 12)
  walk(67, 12, historical ? 140 : 200)
  stairs(false)
  walk(53, 9)
  walk(53, 24, 600)
  walk(54, 24, 1200)
  walk(54, 11)
  walk(56, 11)
  walk(56, 5)
  walk(77, 5, 200)
  if (!historical) first()
  return { rows, rolls, effects }
}

// L_7253/7257: the old branch consumed a roll but did not loop.
async function verifyShopWalk(entry: AutoCase, flow: RuntimeScriptFlow) {
  const previous = structuredClone(flow)
  const root = previous.stages[0]?.body[0]
  if (root?.kind !== 'loop') throw new Error(entry.key)
  const expected = [97, 97]
  const gates = []
  for (const [i, cmd] of root.body.entries()) {
    if (cmd.kind !== 'loop') continue
    if (cmd.mode !== 'while' || cmd.cond.kind !== 'chance') throw new Error(entry.key)
    expect(cmd.body).toEqual([{ kind: 'wait', ms: 100 }])
    gates.push(cmd.cond.percent)
    root.body[i] = { kind: 'branch', cond: cmd.cond, then: [] }
  }
  expect(gates).toEqual(expected)
  const old = await observe(previous, entry)
  expect(old.hash).toBe(entry.expected)
  const rolls: number[] = []
  const expanded = []
  let shift = 0
  for (const row of old.trace) {
    if (row.chance === undefined) {
      expanded.push({ ...row, at: row.at + shift })
      continue
    }
    const repeats = Number(entry.environment) + Number(row.result)
    for (let i = 0; i < repeats; i++) {
      rolls.push(row.chance)
      expanded.push({ at: row.at + shift, chance: row.chance, result: true })
      shift += 100
    }
    rolls.push(row.chance + 1)
    expanded.push({ at: row.at + shift, chance: row.chance, result: false })
  }
  const actual = await observe(flow, { ...entry, rolls, milliseconds: 30_000 + shift })
  expect(actual.trace).toEqual(expanded)
}

// Expected world beats from SSS. The stub advances a movement slot on
// dispatch, whereas a turn or a frame write does not consume that slot.
async function verifyStreetAuto(entry: AutoCase, flow: RuntimeScriptFlow) {
  const [scene, entity] = entry.key.split('/')
  const target = { scene, entity }
  const rows: unknown[] = []
  const rolls: number[] = []
  let at = 0,
    effects = 0
  const emit = (command: Record<string, unknown>) => {
    if (at >= 30_000 || effects >= boundedAutoEffects) return
    rows.push({ at, command: { ...command, target } })
    effects++
  }
  const draw = (chance: number, result: boolean) => {
    if (at >= 30_000 || effects >= boundedAutoEffects) return
    rolls.push(chance + Number(!result))
    rows.push({ at, chance, result })
  }
  const pause = (chance: number) => {
    for (let j = 0; j < entry.seed; j++) {
      draw(chance, true)
      at += 100
    }
    draw(chance, false)
  }
  const frame = (value: number) => emit({ kind: 'setEntityFrame', frame: value })
  const turn = (facing: string) => {
    emit({ kind: 'setEntityFacing', facing })
    frame(0)
  }
  const walk = (dir: string, count: number, spacing = 100) => {
    for (let i = 0; i < count; i++) {
      emit({ kind: 'stepEntity', dir })
      at += spacing
    }
  }
  while (at < 30_000 && effects < boundedAutoEffects) {
    switch (entity) {
      case 'e408': {
        // L_36058–36122, two random stops, four quarter steps per tile.
        const three = (d: string) => {
          for (const delay of [100, 100, 200]) {
            walk(d, 4)
            at += delay
          }
        }
        emit({ kind: 'animEntity' })
        at += 140
        three('right')
        walk('down', 4)
        at += 100
        walk('down', 4)
        at += 100
        pause(81)
        at += 100
        walk('left', 4)
        at += 100
        walk('left', 4)
        walk('down', 4)
        at += 100
        pause(81)
        at += 100
        three('up')
        walk('left', 4)
        at += 100
        break
      }
      case 'e425':
        // L_7030 commits the eighth step, L_7035 turns five beats later.
        walk('down', 3, 200)
        walk('down', 4, 300)
        walk('down', 1)
        at += 500
        turn('right')
        draw(49, entry.environment)
        if (entry.environment) {
          at += 200
          pause(99)
          at += 100
        }
        walk('up', 2, 300)
        // L_7061 moves, L_7062 advances the cursor, L_7063 turns.
        // The movement stub has already consumed the first 100 ms.
        walk('up', 9, 200)
        walk('up', 1, 300)
        turn('left')
        at += 100
        walk('down', 4, 200)
        break
      case 'e482':
        // At L_35711 the taken arm immediately executes L_35715.
        frame(0)
        at += 100
        pause(96)
        at += 100
        draw(51, entry.environment)
        if (entry.environment) {
          frame(2)
          at += 800
          frame(3)
          at += 1700
          frame(2)
          at += 700
          frame(0)
          at += 600
        } else at += 100
        frame(1)
        at += 1100
        break
      case 'e524':
        // L_7329–7333, before the approach transfers control to the trigger.
        frame(0)
        at += 300
        frame(1)
        at += 300
        break
      case 'e409':
      case 'e427':
      case 'e434':
        // L_36124/36132, same delays and a different second heading.
        at += 100
        pause(96)
        at += 100
        turn('up')
        at += 200
        pause(93)
        at += 100
        turn(entity === 'e409' ? 'left' : 'right')
        at += 200
        break
      default:
        throw new Error(`unclaimed street route ${entry.key}`)
    }
  }
  const actual = await observe(flow, { ...entry, rolls })
  expect(actual.trace).toEqual(rows)
}

// L_7039 starts midway through the street circuit. A bounded prefix alone
// would also accept a bystander who walks north forever after the prediction.
async function verifyFortuneReturn(entry: AutoCase, flow: RuntimeScriptFlow) {
  const target = { scene: 's023', entity: 'e425' }
  const step = (at: number, dir: string) => ({ at, command: { kind: 'stepEntity', target, dir } })
  const expected = [
    step(0, 'up'),
    step(300, 'up'),
    ...Array.from({ length: 10 }, (_, i) => step(600 + i * 200, 'up')),
    { at: 2700, command: { kind: 'setEntityFacing', target, facing: 'left' } },
    { at: 2700, command: { kind: 'setEntityFrame', target, frame: 0 } },
    ...Array.from({ length: 4 }, (_, i) => step(2800 + i * 200, 'down')),
    {
      at: 3600,
      command: {
        kind: 'selectEntityBehavior',
        target,
        channel: 'auto',
        selection: { kind: 'use', value: 'default' },
      },
    },
  ]
  // This host runs one flow and has no owner coordinator. Stop on the
  // actual binding write, then resolve its target for the random patrol.
  const actual = await observe(flow, { ...entry, effects: expected.length })
  expect(actual.trace).toEqual(expected)
  expect(actual.now).toBe(3600)
  const change = actual.trace.at(-1)?.command
  if (change?.kind !== 'selectEntityBehavior' || change.selection.kind !== 'use')
    throw new Error('missing patrol activation')
  const resumed = autos.get(
    `${change.target.scene}/${change.target.entity}/${change.channel}/${change.selection.value}`,
  )
  if (!resumed) throw new Error('missing return to the street circuit')
  // Both random arms and their repeat counts are governed by the resumed route.
  await verifyStreetAuto(entry, resumed)
}

// In these directed routes the environment bit selects a gate outcome or
// retry count. The dog draws only a seed. The walkers at e410/e411/e524
// never consult either input.
const patrols = [...patrolKeys].flatMap((key) => {
  const scenarios = scenariosFor(key)
  if (
    ['s022/e410/auto/default', 's022/e411/auto/default', 's028/e524/auto/default'].includes(key)
  ) {
    if (new Set(scenarios.map((row) => row.expected)).size !== 1) throw new Error(key)
    return scenarios.slice(0, 1)
  }
  if (key === 's023/e425/auto/default' || key === 's023/e425/auto/legacy-001') {
    // Only the right-turn arm reaches the repeated chance gate.
    return scenarios.filter((row) => row.environment || row.seed === 1)
  }
  if (
    key === 's025/e482/auto/default' ||
    key === 's025/e480/auto/default' ||
    key === 's023/e429/auto/default'
  )
    return scenarios
  return scenarios.filter((row) => !row.environment)
})
test.each(patrols)('Suzhou street circuit $key seed=$seed env=$environment', async (entry) => {
  const flow = autos.get(entry.key)
  if (!flow || !entry.expected) throw new Error(`missing oracle case ${entry.key}`)

  if (entry.key === 's022/e410/auto/default' || entry.key === 's022/e411/auto/default')
    return verifyCityPatrol(entry, flow)
  if (entry.key === 's023/e460/auto/default') {
    expect(await hash(cityDogTrace(entry.seed, true))).toBe(entry.expected)
    const actual = await observe(flow, entry)
    expect(actual.trace).toEqual(cityDogTrace(entry.seed, false))
    return
  }
  if (entry.key === 's023/e425/auto/legacy-001') return verifyFortuneReturn(entry, flow)
  if (streetAutos.has(entry.key)) return verifyStreetAuto(entry, flow)
  if (entry.key === 's025/e480/auto/default') {
    expect(await hash(porterTrip(entry, true).rows)).toBe(entry.expected)
    const { rows, effects, rolls } = porterTrip(entry, false)
    const actual = await observe(flow, { ...entry, effects, rolls })
    expect(actual.trace).toEqual(rows)
    return
  }
  if (entry.key === 's023/e429/auto/default') return verifyShopWalk(entry, flow)

  throw new Error(`missing patrol ${entry.key}`)
})
