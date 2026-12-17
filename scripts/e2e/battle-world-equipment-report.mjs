import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { checkBattleCapture } from './battle-capture.mjs'
import { auditEquipmentRun } from './battle-world-equipment-rules.mjs'
import { room } from './battle-world-equipment-scenarios.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'

function validateGameCheckpoint(checkpoint, scenario) {
  const { gs } = checkpoint
  assert.deepEqual(
    [gs.wNumScene, gs.partyMembers, gs.party, gs.wNumMusic],
    [room.gameScene, scenario.party, { ...room.screen, facing: room.facing }, room.music],
  )
  assert.deepEqual(
    gs.camera,
    { x: room.screen.x - 160, y: room.screen.y - 112 },
    'checkpoint camera',
  )
  assert.deepEqual(
    gs.trail,
    Array.from({ length: 5 }, () => ({ ...room.screen, dir: room.facing })),
    'checkpoint trail',
  )
  assert.deepEqual(
    scenario.party.map((role) => gs.PlayerRolesRuntime.rgwEquipment.map((row) => row[role])),
    scenario.starting.map((gear) => gear.map(Number)),
  )
  assert.deepEqual(
    gs.inventory,
    scenario.stock.map((itemId) => ({ itemId: Number(itemId), count: 1, inUse: 0 })),
  )
}

function checkRestore(keys, engine, runId) {
  if (engine === 'reforge') {
    assert.equal(keys.length, 0, 'unexpected restore input for a URL fixture')
    return
  }
  // Each prelude video can add a skip. Loading slot one always takes the same last three keys.
  assert(
    keys.every(
      (a) =>
        a.phase === 'restore' &&
        a.context === runId &&
        a.scope === 'boundary' &&
        a.operation === undefined,
    ),
    'restore input owner',
  )
  const sequence = keys.map(({ step, key }) => [step, key])
  assert(
    sequence.slice(0, -3).every(([step, key]) => step === 'title-prelude' && key === 'Enter'),
    'restore prelude',
  )
  assert.deepEqual(
    sequence.slice(-3),
    [
      ['select-old-memories', 'ArrowDown'],
      ['open-slot-list', 'Enter'],
      ['load-slot-one', 'Enter'],
    ],
    'restore slot one',
  )
}

async function checkFixture(directory, report, scenario, { event, save }) {
  assert.equal(report.fixture.path, 'input.json', 'fixture path')
  const { value: fixture, binding } = await readEvidenceArtifact(directory, report.fixture)
  assert.equal(binding.status, 'verified')
  assert.deepEqual([fixture.event, fixture.scenario], [event, scenario])
  if (report.engine === 'game') validateGameCheckpoint(fixture.checkpoint, scenario)
  else assert.deepEqual(fixture.checkpoint, save)
}

function appearanceSamples(steps) {
  return steps.flatMap(({ id, first, preview, swapped }) =>
    Object.entries({ first, preview, swapped })
      .filter(([, draw]) => draw)
      .map(([stage, draw]) => ({
        step: id,
        stage,
        selected: draw.selected,
        order: draw.order,
        atMs: draw.atMs,
        sample: draw.frame.appearance ?? null,
      })),
  )
}

function assertJourney(report, engine, profile, scenario) {
  const mode = profile === 'counter' ? 'wrong-slot' : profile
  assert.equal(report.lane, 'Q2', 'equipment lane')
  assert.equal(report.name, `q2-equipment-${scenario.id}-${engine}-${mode}`, 'equipment journey')
  assert.equal(report.scenario, scenario.id)
  assert.deepEqual(
    [report.engine, report.profile, report.counter, report.repeats, report.status],
    [
      engine,
      profile === 'capture' ? 'capture' : 'verify',
      scenario.wrongSlot ? 'body-slot' : 'none',
      profile === 'verify' ? 2 : 1,
      'passed',
    ],
  )
  assert.match(report.revision, /^[0-9a-f]{40}$/u)
  assert.deepEqual(report.errors, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const ids = Array.from({ length: report.repeats }, (_, i) => `world-equip-${i + 1}`)
  assert.deepEqual(
    report.contexts,
    (engine === 'game' ? ['fixture', ...ids] : ids).map((label) => ({
      label,
      initialDatabases: [],
    })),
  )
  assert.deepEqual(
    report.cases.map(({ runId }) => runId),
    ids,
  )
}

export async function readEquipmentReport(
  { path: absolute, value: report, sha256 },
  { engine, profile, inputs, catalogue, scenario, fixture: fixtureData },
) {
  const directory = dirname(absolute)
  assertJourney(report, engine, profile, scenario)
  await checkFixture(directory, report, scenario, fixtureData)
  if (profile === 'capture') {
    const [{ runId, initial, final }] = report.cases
    assert.equal(report.fragment, `q2-equipment-${scenario.id}`, 'equipment fragment')
    assert.deepEqual(report.predecessor, { kind: 'world-equip-fixture', ...report.fixture })
    await checkBattleCapture(
      directory,
      report,
      { event: 'before-world-equipment', runId, state: initial },
      { event: 'world-equipment-finished', runId, state: final },
    )
  }
  const { actions } = report
  assert(
    actions.every((action) => action.kind === 'press'),
    'unexpected equipment input kind',
  )
  const runs = []
  let nextInput = 0
  for (const row of report.cases) {
    assert(!Object.hasOwn(row, 'failure'), 'failed equipment case')
    assert.deepEqual(row.resourceErrors, [])
    assert.equal(row.trace.path, `${row.runId}-trace.json`, 'equipment trace path')
    const { value: trace, binding } = await readEvidenceArtifact(directory, row.trace)
    assert.equal(binding.status, 'verified')
    // The producer closes each page before opening the next. Renaming a copied trace
    // does not create a second page or a fresh dispatch window.
    if (nextInput > 0) {
      assert(
        trace.timeOrigin > actions[nextInput - 1].execution.completedAtMs,
        'expected independent equipment page',
      )
    }
    const audit = auditEquipmentRun({ engine, scenario, row, trace, actions, inputs, catalogue })
    // The audit covers contiguous per-step ranges and their owners. Account for every
    // input between cases, including Game's separate title and slot selection.
    const begin = row.steps[0].inputs[0]
    assert(begin >= nextInput, 'overlapping equipment cases')
    checkRestore(actions.slice(nextInput, begin), engine, row.runId)
    assert(actions[nextInput].atMs >= trace.timeOrigin - 2, 'equipment input predates page')
    nextInput = row.steps.at(-1).inputs[1]
    assert(
      actions.slice(begin, nextInput).every((a) => a.scope === 'story'),
      'equipment input scope',
    )
    runs.push({
      runId: row.runId,
      trace: row.trace,
      ...audit,
      appearance: appearanceSamples(row.steps),
    })
  }
  assert.equal(nextInput, actions.length, 'unbound equipment input')
  return { engine, revision: report.revision, report: absolute, sha256, runs, scenario }
}
