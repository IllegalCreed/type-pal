import assert from 'node:assert/strict'
import { dirname } from 'node:path'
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
    scenario.party.map((role) => gs.PlayerRolesRuntime.rgwEquipment.map((row) => row[role])),
    scenario.starting.map((gear) => gear.map(Number)),
  )
  assert.deepEqual(
    gs.inventory,
    scenario.stock.map((itemId) => ({ itemId: Number(itemId), count: 1, inUse: 0 })),
  )
}

export async function readEquipmentReport(
  { path: absolute, value: report, sha256 },
  { engine, profile, inputs, catalogue, scenario, fixture: fixtureData },
) {
  const directory = dirname(absolute)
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
  const { event, save } = fixtureData
  const { value: fixture, binding } = await readEvidenceArtifact(directory, report.fixture)
  assert.equal(binding.status, 'verified')
  assert.deepEqual([fixture.event, fixture.scenario], [event, scenario])
  if (engine === 'game') validateGameCheckpoint(fixture.checkpoint, scenario)
  else assert.deepEqual(fixture.checkpoint, save)
  if (profile === 'capture') {
    assert.equal(report.media.status, 'passed')
    assert.deepEqual(report.predecessor, { kind: 'world-equip-fixture', ...report.fixture })
    assert.equal(report.media.semanticStart.event, 'before-world-equipment')
    assert.equal(report.media.semanticEnd.event, 'world-equipment-finished')
  }
  const seenInput = new Set()
  const runs = await Promise.all(
    report.cases.map(async (row) => {
      const { value: trace, binding: traceBinding } = await readEvidenceArtifact(
        directory,
        row.trace,
      )
      assert.equal(traceBinding.status, 'verified')
      assert.deepEqual(row.resourceErrors, [])
      const audit = auditEquipmentRun({
        engine,
        scenario,
        row,
        trace,
        actions: report.actions,
        inputs,
        catalogue,
      })
      for (const {
        inputs: [start, end],
      } of row.steps)
        for (let index = start; index < end; index++) {
          assert(!seenInput.has(index), 'physical input assigned twice')
          seenInput.add(index)
        }
      return {
        runId: row.runId,
        trace: row.trace,
        ...audit,
        appearance: row.steps.flatMap(({ id, first, preview, swapped }) =>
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
        ),
      }
    }),
  )
  const equipmentInputs = report.actions.filter(({ phase }) => phase === 'world-equip')
  assert.equal(seenInput.size, equipmentInputs.length, 'unbound physical equip input')
  assert(
    report.actions.every(
      ({ phase, context }) =>
        ids.includes(context) &&
        (phase === 'world-equip' || (engine === 'game' && phase === 'restore')),
    ),
  )
  return { engine, revision: report.revision, report: absolute, sha256, runs, scenario }
}
