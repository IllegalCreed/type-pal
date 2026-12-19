import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectVillageTransfer } from './suzhou-arrival-compare.mjs'

function villageTransfer(mutate = () => {}) {
  const leader = {
    id: 'party',
    asset: 2,
    position: [1240, 900],
    facing: 'down',
    frame: 0,
    frameResourceId: 51,
    rect: [1234, 895, 12, 12],
  }
  const black = {
    id: 812,
    atMs: 16241,
    imageSample: [0],
    darkImage: true,
    darkBackdrop: true,
    effects: { paletteFade: 1 },
    world: { scene: 's003', camera: [1080, 788], cast: [leader] },
    slots: [],
    ink: [],
    painted: true,
  }
  const hidden = Array.from({ length: 12 }, (_, index) => ({
    ...black,
    id: 813 + index,
    atMs: 16260 + index * 19.7,
    world: { ...black.world, scene: 's004' },
  }))
  const reveal = Array.from({ length: 36 }, (_, index) => {
    const paletteFade = Math.max(0, 1 - (16.6 + index * 16.7) / 600)
    const luma = Math.round((1 - paletteFade) * 255)
    return {
      ...black,
      id: 825 + index,
      atMs: 16494.6 + index * 16.7,
      imageSample: [luma],
      darkImage: luma <= 7,
      darkBackdrop: luma <= 7,
      effects: { paletteFade },
      world: { ...black.world, scene: 's004' },
    }
  })
  const step = { id: 'load-village' }
  const begin = {
    order: 2,
    phase: 'presentation-start',
    effectId: 1,
    runId: 1,
    occurrence: step,
    presentation: { from: 0, to: 1, ms: 600, start: 15599.6 },
  }
  const complete = {
    ...begin,
    order: 3,
    phase: 'presentation-end',
    presentation: { value: 1, error: null },
    clock: { now: 16199.6 },
  }
  const wait = {
    order: 5,
    runId: 2,
    phase: 'wait-start',
    occurrence: {
      id: 'settle',
      path: ['initial', 'entry', 'prepare'],
      command: { command: { kind: 'wait', ms: 200 } },
    },
    clock: { now: 16199.6 },
  }
  const rows = [black, ...hidden, ...reveal]
  const causes = [
    begin,
    complete,
    wait,
    { ...wait, order: 6, phase: 'wait-end', clock: { now: 16399.6 } },
  ]
  const draws = new Map(
    rows.map(({ id }, index) => {
      const order = index * 2 + 11
      const sceneVisit = 2
      const clock = {
        frameId: id + 10,
        now: id <= 824 ? 16449.6 + (id - 824) * 16.7 : 16466.2 + (id - 825) * 16.7,
      }
      causes.push({ phase: 'clock', sceneVisit, order: order - 1, clock })
      return [id, { sceneVisit, order, causalFrame: { ...clock } }]
    }),
  )
  const findings = []
  mutate({ rows, draws, complete, hidden, reveal, prepared: causes[3] })
  const proof = inspectVillageTransfer(
    rows,
    reveal[1],
    black,
    draws,
    { order: 1, runId: 1, occurrence: step },
    { order: 4, runId: 2 },
    { causes },
    'reforge',
    (finding) => findings.push(finding),
  )
  return { findings, proof }
}

// On the sixth tick the same 600 ms fade can still be pending
// when the script runs, yet be black by the time the renderer samples it.
function gameVillage(endedAt, mutate) {
  const ticks = endedAt === 600 ? 6 : 7
  const tick = (i) => ({ engine: 'game', frameId: i, now: i * 100 })
  const causes = []
  const emit = (event) => {
    const row = { order: causes.length, ...event }
    causes.push(row)
    return row
  }
  const actor = { phase: 'command', runId: 421, channel: 'trigger', actor: 44, tick: 0 }
  const transfer = emit({ ...actor, ip: 1650 })
  const fade = emit({
    ...actor,
    ip: 1651,
    atMs: 0,
    command: { op: 'raw', opcode: 80, operands: [0, 0, 0] },
  })
  const clock = (i) => emit({ phase: 'clock', tick: i, clock: tick(i) })
  for (let i = 0; i <= ticks; i++) clock(i)
  const end = emit({
    ...actor,
    ip: 1652,
    tick: ticks,
    clock: tick(ticks),
    atMs: endedAt,
    command: { op: 'end' },
  })
  const entry = clock(ticks + 1)
  const call = emit({
    phase: 'command',
    tick: entry.tick,
    clock: entry.clock,
    ip: 3531,
    runId: 422,
    sceneVisit: 5,
  })
  const prep = emit({
    ...call,
    order: causes.length,
    phase: 'wait-start',
    ip: 3532,
    type: 'frames',
    frames: 1,
    occurrence: { command: { op: 'raw', opcode: 9, operands: [0, 0, 0] } },
  })
  const dark = {
    order: causes.length,
    scene: 's004',
    sceneVisit: 5,
    tick: entry.tick,
    causalFrame: entry.clock,
  }
  emit({ phase: 'dialogue-presentation', slots: [] })
  const light = clock(ticks + 2)
  const village = { scene: 's004', camera: [1080, 788], cast: [] }
  const black = {
    id: 0,
    atMs: 601,
    imageSample: [0],
    world: { scene: 's003' },
    slots: [],
    ink: [],
    painted: false,
    effects: { held: true, paletteFade: ticks === 6 ? null : 'out' },
  }
  // Only a pending fade keeps producing frames between the two logic ticks.
  const rows = [black]
  if (ticks === 7)
    rows.push({ ...black, id: 1, atMs: endedAt + 1, effects: { held: true, paletteFade: null } })
  const frozen = rows.at(-1)
  const incoming = {
    ...black,
    id: rows.length,
    atMs: endedAt + 102,
    world: village,
    painted: true,
    effects: { held: false, paletteFade: null },
  }
  rows.push(incoming)
  const draws = new Map([[incoming.id, dark]])
  const firstLight = rows.length
  for (let i = 0; i <= 35; i++) {
    const id = i + firstLight
    rows.push({
      ...black,
      id,
      atMs: endedAt + 216 + (i * 1000) / 60,
      painted: true,
      darkImage: i === 0,
      darkBackdrop: i === 0,
      world: village,
      imageSample: [3 + i * 7],
      effects: { paletteFade: i === 35 ? null : 'in' },
    })
    draws.set(id, {
      order: causes.length + i,
      scene: 's004',
      sceneVisit: 5,
      tick: light.tick,
      causalFrame: light.clock,
    })
  }
  mutate?.({ fade, end, black, frozen, incoming, firstLight, prep, draws, causes })
  const issues = []
  const proof = inspectVillageTransfer(
    rows,
    rows[firstLight + 1],
    black,
    draws,
    transfer,
    call,
    { causes },
    'game',
    (issue) => issues.push(issue),
  )
  return { proof, issues }
}

test('village light needs the native two-tick handoff, even when fade and script finish together', () => {
  for (const elapsed of [600, 700]) {
    const { proof, issues } = gameVillage(elapsed)
    assert.deepEqual(issues, [])
    assert.equal(proof.handoff.handoffMs, 216)
    assert.equal(proof.holdMs, elapsed - 385)
    for (const corrupt of [
      ({ fade }) => {
        fade.command.opcode = 81
      },
      ({ black }) => {
        black.atMs += 75
      },
      ({ end }) => {
        end.atMs -= 105
      },
      ({ prep }) => {
        prep.frames = 2
      },
      ({ draws, incoming }) => {
        draws.delete(incoming.id)
      },
      ({ draws, firstLight }) => {
        draws.get(firstLight).tick++
      },
      ({ causes }) => {
        causes.splice(3, 1)
      },
    ])
      assert.deepEqual(gameVillage(elapsed, corrupt).issues, [
        'wrong-village-reveal-pixels-or-native-clocks',
      ])
  }
})

test('black samples cannot replace the frozen inn and the native village preparation', () => {
  for (const corrupt of [
    ({ black }) => {
      black.world = { scene: 's002' }
    },
    ({ frozen }) => {
      frozen.effects.paletteFade = 'out'
    },
    ({ incoming, black }) => {
      incoming.world = black.world
    },
  ])
    assert.deepEqual(gameVillage(700, corrupt).issues, [
      'wrong-village-reveal-pixels-or-native-clocks',
    ])
})

test('measure the village black hold on its bound native clock and keep the first nonzero frame', () => {
  const { findings, proof } = villageTransfer()
  assert.deepEqual(findings, [])
  assert.deepEqual([proof.firstLight, proof.firstLightLuma, proof.firstVisible], [825, 7, 826])
  assert.equal(Math.round(proof.holdMs * 10), 2536)
  assert.equal(Math.round(proof.holdClockMs * 10), 2666)
  const short = villageTransfer(({ complete }) => {
    complete.clock.now += 20
  })
  assert.deepEqual(short.findings, ['wrong-village-reveal-pixels-or-native-clocks'])
  const shortPrepare = villageTransfer(({ prepared }) => {
    prepared.clock.now -= 0.1
  })
  assert.deepEqual(shortPrepare.findings, ['wrong-village-reveal-pixels-or-native-clocks'])
  const detached = villageTransfer(({ draws }) => {
    draws.get(825).causalFrame.frameId++
  })
  assert.deepEqual(detached.findings, ['wrong-village-reveal-pixels-or-native-clocks'])
})

test('a weak early frame and remaining ink or black pixels in the reveal cannot be skipped', () => {
  const firstWeak = villageTransfer(({ hidden }) => {
    hidden.at(-1).imageSample = [1]
    hidden.at(-1).world = { ...hidden.at(-1).world, camera: [1096, 788] }
  })
  assert.equal(firstWeak.proof.firstLight, 824)
  assert.deepEqual(firstWeak.findings, ['wrong-village-reveal-pixels-or-native-clocks'])
  const uncleared = villageTransfer(({ hidden }) => {
    hidden.at(-1).ink = [['text', 'residue']]
  })
  assert.deepEqual(uncleared.findings, ['wrong-village-reveal-pixels-or-native-clocks'])
  const blackAgain = villageTransfer(({ reveal }) => {
    reveal[10].imageSample = [0]
  })
  assert.deepEqual(blackAgain.findings, ['wrong-village-reveal-pixels-or-native-clocks'])
})
