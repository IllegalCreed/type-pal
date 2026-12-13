import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inspectDealerLanding,
  inspectPaintedSuzhouRide,
  inspectVillageTransfer,
} from './suzhou-arrival-compare.mjs'

const source = {
  3501: { operands: [39, 75, 0] },
  3510: { opcode: 0x3f, operands: [30, 66, 0] },
}

function beat(index) {
  const position = [1248 - index * 4, 1200 - index * 2]
  return {
    id: index,
    atMs: index === 0 ? 0 : 300 + 100 * index,
    painted: true,
    darkBackdrop: false,
    darkImage: false,
    effects: { held: false, blackHold: false },
    ink: [],
    slots: [],
    world: {
      scene: 's005',
      camera: [position[0] - 160, position[1] - 112],
      cast: [
        { id: 'e126', asset: 231, position, frame: 0, facing: 'down' },
        {
          id: 'party',
          asset: 232,
          position: [...position],
          frame: 0,
          facing: index ? 'left' : 'down',
        },
      ],
    },
  }
}

function verify(mutate = () => {}) {
  const rows = Array.from({ length: 72 }, (_, index) => beat(index))
  const native = new Map(rows.map((row) => [row.id, { renderId: row.id + 1, order: row.id + 2 }]))
  const findings = []
  mutate(rows, native)
  const ride = inspectPaintedSuzhouRide(rows, native, source, (issue) => findings.push(issue))
  return { findings, ride }
}

test('the visible voyage ends one beat before the committed source landing', () => {
  const { findings, ride } = verify()
  assert.deepEqual(findings, [])
  assert.deepEqual(ride.points.at(-1).position, [964, 1058])
  assert.deepEqual(ride.goal, [960, 1056])
  const added = verify((rows, native) => {
    rows.push(beat(72))
    native.set(72, { renderId: 73, order: 74 })
  })
  assert(added.findings.includes('missing-or-wrong-painted-suzhou-boat-steps'))
})

test('an individual rendered beat needs its original time, actor seat and native submission', () => {
  const individualPose = verify((rows) => {
    rows[30].world.cast[0].position = [1120, 1140]
    rows[50].atMs += 60
  })
  assert(individualPose.findings.includes('wrong-painted-suzhou-boat-seat-or-world'))
  assert(individualPose.findings.includes('wrong-painted-suzhou-boat-cadence'))
  const detached = verify((_rows, native) => native.delete(25))
  assert(detached.findings.includes('missing-or-wrong-painted-suzhou-boat-steps'))
})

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

// 024. On the sixth tick the same 600 ms fade can still be pending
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
  const dark = { order: causes.length, sceneVisit: 5, tick: entry.tick, causalFrame: entry.clock }
  emit({ phase: 'dialogue-presentation', slots: [] })
  const light = clock(ticks + 2)
  const village = { scene: 's004', camera: [1080, 788], cast: [] }
  const black = { id: 0, atMs: 601, imageSample: [0], world: { scene: 's003' }, slots: [], ink: [] }
  const rows = [
    black,
    { ...black, id: 1, atMs: endedAt + 102, world: village },
    { ...black, id: 2, atMs: endedAt + 204, world: village },
  ]
  const draws = new Map([[1, dark]])
  for (let i = 0; i <= 35; i++) {
    const id = i + 3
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
      sceneVisit: 5,
      tick: light.tick,
      causalFrame: light.clock,
    })
  }
  mutate?.({ fade, end, black, prep, draws, causes })
  const issues = []
  const proof = inspectVillageTransfer(
    rows,
    rows[4],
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
      ({ draws }) => {
        draws.delete(1)
      },
      ({ draws }) => {
        draws.get(3).tick++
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

function verifyDealerLanding(change = () => {}) {
  const input = {
    commit: { order: 4, atMs: 100, tick: 10, sceneVisit: 2 },
    turn: { order: 8, atMs: 198, tick: 11, sceneVisit: 2 },
    keydown: { order: 2 },
  }
  const row = {
    id: 101,
    atMs: 104,
    painted: true,
    darkBackdrop: false,
    darkImage: false,
    effects: { held: false, blackHold: false },
    slots: [],
    ink: [],
    world: {
      scene: 's005',
      camera: [960, 1120],
      cast: [
        { id: 'party', asset: 2, position: [1120, 1232], facing: 'up', frame: 6 },
        { id: 'party-member-1', asset: 3, position: [1072, 1256], facing: 'up', frame: 6 },
        { id: 'e125', asset: 40, position: [1168, 1208], facing: 'right', frame: 3 },
      ],
    },
  }
  const draw = { order: 6, tick: 10, sceneVisit: 2 }
  const rows = [row]
  change({ input, row, draw, rows })
  const findings = []
  const receipt = inspectDealerLanding(rows, new Map([[row.id, draw]]), input, (issue) =>
    findings.push(issue),
  )
  return { findings, receipt }
}

test('024 retains the same original dealer pose in a native landing frame before the next world tick', () => {
  const { findings, receipt } = verifyDealerLanding()
  assert.deepEqual(findings, [])
  assert.deepEqual(receipt.frames, [{ frame: 101, atMs: 104, drawOrder: 6 }])
})

test('024 rejects skipping the landing, turning too early, or delaying the turn two ticks', () => {
  for (const mutate of [
    ({ rows }) => rows.pop(),
    ({ row }) => Object.assign(row.world.cast[2], { facing: 'down', frame: 0 }),
    ({ input }) => {
      input.turn.tick = 10
    },
    ({ input }) => {
      input.turn.tick = 12
    },
    ({ draw }) => {
      // Even one extra old pose after the beat advanced is wrong, regardless of wall time.
      draw.tick = 11
    },
  ]) {
    assert.deepEqual(verifyDealerLanding(mutate).findings, [
      'missing-or-wrong-dealer-landing-before-turn',
    ])
  }
})

test('024 rejects a misplaced, obscured, or unbound dealer landing submission', () => {
  for (const mutate of [
    ({ row }) => {
      row.world.cast[0].position = [1104, 1240]
    },
    ({ row }) => {
      row.world.camera = [944, 1128]
    },
    ({ row }) => {
      row.world.cast[1].frame = 7
    },
    ({ row }) => {
      row.effects.blackHold = true
    },
    ({ row }) => {
      row.slots = [{ slot: 'top' }]
    },
    ({ draw }) => {
      draw.sceneVisit = 1
    },
    ({ draw }) => {
      draw.order = 3
    },
    ({ input }) => {
      input.keydown = null
    },
  ]) {
    assert.deepEqual(verifyDealerLanding(mutate).findings, [
      'missing-or-wrong-dealer-landing-before-turn',
    ])
  }
})
