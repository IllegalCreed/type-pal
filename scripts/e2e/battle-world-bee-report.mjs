import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { checkBattleCapture } from './battle-capture.mjs'
import { assertBattleRevision } from './battle-recording-revision.mjs'
import { beeEscapeParty, beeSources, beeWorldInput } from './battle-world-bee-scenario.mjs'
import { assertBeeEscapeTrace, assertBeeVictoryTrace } from './battle-world-bee-trace.mjs'
import { assertWorldBattleInputs } from './battle-world-inputs.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { recordingDependencies } from './evidence-dependencies.mjs'
import { assertInputLedger } from './input-ledger.mjs'

async function checkSources(report, engine) {
  const { definition } = report.dependencies
  assert.deepEqual(
    [definition.entry, definition.packageName, definition.traceConfig],
    [
      `scripts/e2e/battle-world-bee-${engine}.mjs`,
      engine,
      `scripts/e2e/battle-world-bee-${engine}.config.mts`,
    ],
  )
  for (const path of beeSources[engine])
    assert(definition.declared.includes(path), `missing recording input: ${path}`)
  if (report.fragment !== 'q2-world-bee') {
    const sound =
      engine === 'game'
        ? 'data/extracted/sounds/45.wav'
        : 'projects/pal/assets/migrated/sounds/045.wav'
    assert(definition.declared.includes(sound), 'missing escape sound input')
  }
  assert.deepEqual(await recordingDependencies(repoRoot, definition), report.dependencies)
  assertBattleRevision(repoRoot, report.revision, Object.keys(report.hashes))
}

async function load(dir, reference) {
  const { binding, value } = await readEvidenceArtifact(dir, reference)
  assert.equal(binding.status, 'verified')
  return value
}

// A new checksum attests to a file's bytes but cannot establish that the run
// started in s006 with the registered party and no battle rewards.
function checkCheckpoint(saved, engine, roster) {
  const {
    scene,
    start: [col, row],
  } = beeWorldInput
  if (engine === 'game') {
    const { gs } = saved
    assert.deepEqual(
      [saved.format, saved.version, gs.wNumScene, gs.dwCash, gs.inventory],
      ['type-pal-save', 1, 7, 0, []],
      'Game checkpoint',
    )
    assert.deepEqual(
      gs.party,
      { x: (col - row) * 16, y: (col + row) * 8, facing: 'right' },
      'Game checkpoint position',
    )
    assert.deepEqual(
      gs.partyMembers,
      roster.map(({ role }) => role),
      'Game checkpoint slots',
    )
    const r = gs.PlayerRolesRuntime
    for (const { role, hp, mp, maxHP, maxMP, level, weapon } of roster) {
      assert.deepEqual(
        [
          r.rgwHP[role],
          r.rgwMP[role],
          r.rgwMaxHP[role],
          r.rgwMaxMP[role],
          r.rgwLevel[role],
          r.rgwEquipment[3][role],
          gs.Exp.rgPrimaryExp[role].wExp,
        ],
        [hp, mp, maxHP, maxMP, level, weapon, 0],
        'Game checkpoint party',
      )
    }
    return
  }
  const { world } = saved
  assert.deepEqual(
    [saved.projectId, saved.version, world.money, world.inventory],
    ['pal', 12, 0, []],
    'Reforge checkpoint',
  )
  assert.deepEqual(
    saved.position,
    { sceneId: scene, pos: { col, row, height: 0 }, facing: 'right' },
    'Reforge checkpoint position',
  )
  assert.deepEqual(
    world.party.map(({ id, template, hp, mp, maxHP, maxMP, level, equipment, exp }) => [
      id,
      template,
      hp,
      mp,
      maxHP,
      maxMP,
      level,
      equipment.weapon,
      exp,
    ]),
    roster.map(({ id, hp, mp, maxHP, maxMP, level, weapon }) => [
      id,
      id,
      hp,
      mp,
      maxHP,
      maxMP,
      level,
      String(weapon),
      0,
    ]),
    'Reforge checkpoint party',
  )
}

function checkCase(row, spec, repetition) {
  assert.equal(row.repetition, repetition, 'case repetition')
  const { seed, exitKey, exitSteps } = spec
  assert.equal(
    row.label,
    `seed-${seed}-run-${repetition}${exitKey ? `-${exitKey}-${exitSteps}` : ''}`,
    'case label',
  )
  for (const [field, value] of Object.entries(spec))
    assert.deepEqual(row[field], value, `case ${field}`)
  assert.equal(row.raw.path, `${row.label}-trace.json`, 'trace path')
}

export async function readBeeReport(path, engine, fragment, specs, judge) {
  const absolute = resolve(path)
  const dir = dirname(absolute)
  const bytes = await readFile(absolute)
  const report = JSON.parse(bytes)
  const { profile, revision, cases, actions, save } = report
  const escaping = fragment !== 'q2-world-bee'
  assert.deepEqual(
    [report.engine, report.status, report.fragment, report.errors],
    [engine, 'passed', fragment, []],
  )
  assert(
    profile === 'verify' || (fragment === 'q2-world-player-escape' && profile === 'capture'),
    'unsupported bee recording profile',
  )
  const input = escaping
    ? { ...beeWorldInput, party: beeEscapeParty, battleInput: ['KeyQ'] }
    : beeWorldInput
  assert.deepEqual(report.input, input, 'bee input plan')
  assert.deepEqual(report.hashes, report.dependencies.hashes, 'recording hashes')
  await checkSources(report, engine)
  assertInputLedger(actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: actions.length })
  assert.deepEqual(
    report.predecessor,
    { kind: 'canonical-world-save-fixture', ...save },
    'save predecessor',
  )
  assert.equal(save.path, `${engine}-input.json`, 'checkpoint path')
  checkCheckpoint(await load(dir, save), engine, input.party)
  const repeat = profile === 'verify' && fragment !== 'q2-world-escape-exits' ? 2 : 1
  assert.equal(cases.length, specs.length * repeat, 'bee run count')
  const contexts = cases.map(({ label }) => label)
  if (engine === 'game') contexts.unshift('canonical-scene-baseline')
  assert.deepEqual(
    report.contexts,
    contexts.map((label) => ({ label, initialDatabases: [] })),
    'isolated bee pages',
  )

  const runs = []
  let cursor = 0
  for (const [index, row] of cases.entries()) {
    const spec = specs[Math.floor(index / repeat)]
    checkCase(row, spec, (index % repeat) + 1)
    if (engine === 'game') assert.equal(row.slotReadback, save.sha256, 'Game checkpoint readback')
    const { start, end } = row.actionRange
    assert(
      start === cursor && Number.isSafeInteger(end) && end > start && end <= actions.length,
      'unbound input range',
    )
    const keys = actions.slice(start, end)
    cursor = end
    const trace = await load(dir, row.raw)
    assert.equal(trace.seed, spec.seed, 'trace seed')
    assertWorldBattleInputs(keys, {
      engine,
      context: row.label,
      origin: (engine === 'game' ? trace.native : trace).timeOrigin,
      storyLength: escaping ? 4 + spec.attempts : 6,
    })
    if (escaping) assertBeeEscapeTrace(trace, engine, keys, row)
    else assertBeeVictoryTrace(trace, engine, keys)
    runs.push(judge(engine, trace, row, spec, keys))
  }
  assert.equal(cursor, actions.length, 'unused input receipts')
  if (profile === 'capture') {
    const [{ seed }] = specs
    await checkBattleCapture(
      dir,
      report,
      { event: 'before-world-movement', seed, scene: input.scene, grid: input.start },
      {
        event: 'standing-in-the-field-during-escape-cooldown',
        seed,
        scene: input.scene,
        grid: input.stop,
      },
    )
  }
  return { engine, report: absolute, sha256: sha256(bytes), revision, profile, runs }
}
