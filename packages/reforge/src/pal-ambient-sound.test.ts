import { expect, test } from 'vitest'
import { duetCallers } from './__tests__/pal-auto-cases.js'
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
    expect(await hash(definition.body)).toBe(
      row.id === 'environment-sound-duet'
        ? '44ff42930b359cbef9fbb82fa841ef8409881beab3db317b0a172e31616f3365'
        : row.bodyHash,
    )
    const kinds = new Set<string>()
    walkCommands(definition.body, (command) => kinds.add(command.kind))
    expect([...kinds].sort()).toEqual(
      row.id === 'environment-sound-duet'
        ? ['branch', 'continueLoop', 'loop', 'playSound', 'wait']
        : row.kinds,
    )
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

// SSS 38641–38656, PAL_RunAutoScript and the original 10 fps world clock.
// An authored branch can run immediately; the source only advances free of
// charge on a nonzero jump, so compare both draw and sound clocks.
function sourceDuetTrace(seed: number): Record<string, unknown>[] {
  const opcodes = [
    [9, 8],
    [71, 66],
    [6, 60, 38648],
    [9, 6],
    [6, 20],
    [71, 66],
    [9, 8],
    [6, 8],
    [6, 33, 38641],
    [9, 20],
    [71, 73],
    [9, 20],
    [6, 70, 38641],
    [71, 73],
    [6, 2],
    [2, 38641],
  ] as const
  const trace: Record<string, unknown>[] = []
  let ip = 38641
  let at = 0
  let effects = 0
  let random = seed
  while (at < 180_000 && effects < 180) {
    const row = opcodes[ip - 38641]
    if (!row) throw new Error(`unexpected source entry ${ip}`)
    const [opcode, operand] = row
    if (opcode === 6) {
      random ^= random << 13
      random ^= random >>> 17
      random ^= random << 5
      const roll = 1 + Math.floor(((random >>> 0) / 2 ** 32) * 100)
      const result = roll < operand
      trace.push({ at, chance: operand - 1, result })
      if (result) ip++
      else if (row[2]) {
        ip = row[2]
        continue
      }
    } else if (opcode === 9) {
      at += operand * 100
      ip++
      continue
    } else if (opcode === 71) {
      trace.push({
        at,
        command: { kind: 'playSound', asset: `sound.pal.${String(operand).padStart(3, '0')}` },
      })
      effects++
      ip++
    } else {
      ip = operand
    }
    at += 100
  }
  return trace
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
  expect(actual.trace).toEqual(sourceDuetTrace(seed))
})
test.each(
  ambientOracle.cases.filter((entry) => !duetCallers.includes(entry.key)),
)('preserves long sound sequences and RNG: $key seed=$seed', async (entry) => {
  const flow = expectDefined(autos.get(entry.key))
  const actual = await observe(flow, { ...entry, effects: 180, milliseconds: 180000 })
  expect(actual.effects).toBe(entry.effects)
  expect(actual.hash).toBe(entry.expected)
})
test.each([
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
    milliseconds: 10_000,
    rolls,
  })
  expect(actual.trace.filter(({ command }) => command)).toEqual(
    cues.map(([at, asset]) => ({
      at,
      command: { kind: 'playSound', asset: `sound.pal.${String(asset).padStart(3, '0')}` },
    })),
  )
})
