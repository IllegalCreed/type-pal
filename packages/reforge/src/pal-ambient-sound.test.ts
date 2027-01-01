import { expect, test } from 'vitest'
import { duetCallers, sourceAmbientTrace, threeStageCallers } from './__tests__/pal-auto-cases.js'
import { forestSoundTrace } from './__tests__/pal-auto-miao.js'
import { autos, hash, library, observe, walkCommands } from './__tests__/pal-auto-trace.js'
import { expectDefined } from './defined.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }
import ambientOracle from './pal-unified-steps-ambient-oracle.json' with { type: 'json' }

test('shared sound routines are self-free and use only sound and local control', async () => {
  const soundIds = Object.keys(library).filter((id) => id.startsWith('environment-sound-'))
  expect(soundIds.sort()).toEqual(ledger.sharedSources.map((row) => row.id).sort())
  for (const row of ledger.sharedSources) {
    const definition = library[row.id]
    if (!definition) throw new Error(row.id)
    expect(definition.self).toBe('none')
    const kinds = new Set<string>()
    walkCommands(definition.body, (command) => kinds.add(command.kind))
    if (row.id === 'environment-sound-three-stage') {
      // The migrated loop retried after 40 ms. L38659 retries on the next world beat.
      expect(row.sourceCallers.map(({ key }) => key)).toEqual(threeStageCallers)
      expect([...kinds].sort()).toEqual(['branch', 'breakLoop', 'loop', 'playSound', 'wait'])
      expectThreeStageSource(definition.body)
    } else if (row.id === 'environment-sound-varied') {
      // The original L38674 random walk includes same-tick jumps and delayed retries.
      expect(await hash(definition.body)).toBe(
        '4a01e4b54916ef9c1f736e41704699e4a3697df995b2ed8d3101b3c8c09c295c',
      )
      expect([...kinds].sort()).toEqual([
        'branch',
        'breakLoop',
        'continueLoop',
        'loop',
        'playSound',
        'repeat',
        'wait',
      ])
    } else {
      const duet = row.id === 'environment-sound-duet'
      expect(await hash(definition.body)).toBe(
        duet ? '44ff42930b359cbef9fbb82fa841ef8409881beab3db317b0a172e31616f3365' : row.bodyHash,
      )
      expect([...kinds].sort()).toEqual(
        duet ? ['branch', 'continueLoop', 'loop', 'playSound', 'wait'] : row.kinds,
      )
    }
    expect(
      [...kinds].every((kind) =>
        ['playSound', 'wait', 'branch', 'loop', 'repeat', 'continueLoop', 'breakLoop'].includes(
          kind,
        ),
      ),
    ).toBe(true)
    const callers: string[] = []
    for (const [key, flow] of autos) {
      let invokes = false
      for (const stage of flow.stages)
        walkCommands(stage.body, (command) => {
          if (command.kind === 'callScript' && command.script === row.id) invokes = true
        })
      if (invokes) callers.push(key)
    }
    expect(callers.sort()).toEqual(row.sourceCallers.map((caller) => caller.key).sort())
    expect(new Set(row.sourceCallers.map((caller) => caller.flowHash)).size).toBe(1)
  }
})

// L38658–38672. A failed zero-target test retries after one tick; the
// other two tests jump immediately. Check even the branches a seed skips.
function expectThreeStageSource(body: Parameters<typeof walkCommands>[0]) {
  const retries: number[] = []
  const jumps: number[] = []
  const sounds: string[] = []
  walkCommands(body, (op) => {
    if (op.kind === 'wait') {
      expect(op.ms).toBeGreaterThan(0)
      expect(op.ms % 100).toBe(0)
    }
    if (op.kind === 'playSound') sounds.push(op.asset)
    if (op.kind === 'branch') {
      if (op.cond.kind !== 'chance') throw new Error('expected an ambient jump')
      jumps.push(op.cond.percent + 1)
    }
    if (op.kind === 'loop' && op.mode === 'while') {
      if (op.cond.kind !== 'not' || op.cond.cond.kind !== 'chance')
        throw new Error('expected an ambient retry')
      retries.push(op.cond.cond.percent + 1)
      expect(op.body).toEqual([{ kind: 'wait', ms: 100 }])
    }
  })
  expect(retries).toEqual([6, 10, 10, 4, 2])
  expect(jumps).toEqual([50, 30])
  expect(sounds).toEqual(['sound.pal.060', 'sound.pal.061', 'sound.pal.062'])
}

// The duet follows the original instruction clock. Its migrated hashes
// remain historical records. Both scene callers must drive the same routine.
const duetSeeds = ambientOracle.cases
  .filter((entry) => duetCallers.includes(entry.key))
  .map(({ key, seed }) => ({ key, seed }))
test.each([
  ...duetSeeds,
  { key: 's007/e173/auto/default', seed: 4 },
])('original duet timing at $key seed=$seed', async ({ key, seed }) => {
  const flow = expectDefined(autos.get(key))
  const actual = await observe(flow, {
    seed,
    environment: false,
    effects: 180,
    milliseconds: 180000,
  })
  expect(actual.trace).toEqual(sourceAmbientTrace('duet', seed, 180_000, 180))
})
test.each(
  ambientOracle.cases.filter((entry) => !duetCallers.includes(entry.key)),
)('preserves long sound sequences and RNG: $key seed=$seed', async (entry) => {
  const flow = expectDefined(autos.get(entry.key))
  const actual = await observe(flow, { ...entry, effects: 180, milliseconds: 180000 })
  if (entry.key === 's176/e2930/auto/default') {
    const expected = forestSoundTrace(entry.key, entry.seed)
    expect(actual.trace).toStrictEqual(expected)
    expect(actual.effects).toBe(expected.filter(({ command }) => command).length)
  } else if (threeStageCallers.includes(entry.key)) {
    // Keep all 32 historical seeds and their full horizon. Use SSS for
    // each random draw, cue and timestamp after the timing correction.
    const expected = sourceAmbientTrace('three-stage', entry.seed, 180_000, 180)
    expect(actual.trace).toEqual(expected)
    expect(actual.effects).toBe(expected.filter(({ command }) => command).length)
  } else {
    expect(actual.effects).toBe(entry.effects)
    expect(actual.hash).toBe(entry.expected)
  }
})
test.each([
  {
    caller: threeStageCallers[1],
    label: '50 skips 61 and draws for 62 on the same beat',
    rolls: [5, 50, 9],
    cues: [
      [2100, 60],
      [3800, 62],
    ],
  },
  {
    caller: threeStageCallers[2],
    label: '30 loops the tail, 29 exits and reset takes a separate beat',
    rolls: [6, 5, 49, 10, 9, 10, 9, 4, 3, 30, 50, 9, 3, 29, 2, 1, 5],
    cues: [
      [2200, 60],
      [4100, 61],
      [5600, 62],
      [8000, 62],
      [12700, 60],
    ],
  },
  {
    caller: duetCallers[0],
    label: '60 and 33 jump without an extra frame',
    rolls: [60, 7, 33],
    cues: [
      [800, 66],
      [1800, 66],
    ],
  },
  {
    caller: duetCallers[0],
    label: '59 plays the second 66, after a failed 20',
    rolls: [59, 20, 19],
    cues: [
      [800, 66],
      [1800, 66],
    ],
  },
  {
    caller: duetCallers[0],
    label: '8 retries and 7 reaches the 73 branch',
    rolls: [60, 8, 7, 32],
    cues: [
      [800, 66],
      [3200, 73],
    ],
  },
  {
    caller: duetCallers[0],
    label: '70 restarts instead of replaying 73',
    rolls: [60, 7, 32, 70],
    cues: [
      [800, 66],
      [3100, 73],
      [6000, 66],
    ],
  },
  {
    caller: duetCallers[1],
    label: '69 plays a second 73',
    rolls: [60, 7, 32, 69],
    cues: [
      [800, 66],
      [3100, 73],
      [5300, 73],
    ],
  },
  {
    caller: duetCallers[1],
    label: '2 retries without replaying the sound',
    rolls: [60, 7, 32, 69, 2, 100, 1],
    cues: [
      [800, 66],
      [3100, 73],
      [5300, 73],
      [6600, 66],
    ],
  },
  {
    caller: duetCallers[1],
    label: '1 succeeds and reset consumes its own tick',
    rolls: [60, 7, 32, 69, 1],
    cues: [
      [800, 66],
      [3100, 73],
      [5300, 73],
      [6400, 66],
    ],
  },
  {
    caller: duetCallers[1],
    label: 'a second 66 keeps the entire next wait',
    rolls: [59, 20, 19, 8, 7, 32],
    cues: [
      [800, 66],
      [1800, 66],
      [5000, 73],
    ],
  },
])('PAL ambient source boundary: $label', async ({ caller, rolls, cues }) => {
  const flow = autos.get(caller ?? '')
  if (!flow) throw new Error(`missing ambient caller ${caller}`)
  const actual = await observe(flow, {
    seed: 1,
    environment: false,
    effects: cues.length,
    milliseconds: caller === threeStageCallers[2] ? 13_000 : 10_000,
    rolls,
  })
  expect(actual.trace.filter(({ command }) => command)).toEqual(
    cues.map(([at, asset]) => ({
      at,
      command: { kind: 'playSound', asset: `sound.pal.${String(asset).padStart(3, '0')}` },
    })),
  )
})
