import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectPaintedSuzhouRide, inspectVillageTransfer } from './suzhou-arrival-compare.mjs'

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
