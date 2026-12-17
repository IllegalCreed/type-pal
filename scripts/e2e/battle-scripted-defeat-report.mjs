import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { defeatScenario as spec } from './battle-scripted-defeat-scenario.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'

export const startParty = [[spec.player, spec.hp, spec.mp, 150, 100, 1, 0, '166']]
export const party = (state) =>
  state?.party?.map(({ id, hp, mp, maxHP, maxMP, level, exp, weapon }) => [
    id,
    hp,
    mp,
    maxHP,
    maxMP,
    level,
    exp,
    weapon,
  ])

export async function readDefeatRecording(absolute, report, engine, profile) {
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const count = profile === 'verify' ? 2 : 1
  assert.equal(report.cases.length, count)
  const save = await readEvidenceArtifact(dirname(absolute), report.save)
  assert.equal(save.binding.status, 'verified')
  const contexts = Array.from({ length: count }, (_, index) => `${spec.id}-${index + 1}`)
  assert.deepEqual(report.contexts, [
    ...(engine === 'game' ? [{ label: 'canonical-boot', initialDatabases: [] }] : []),
    ...contexts.map((label) => ({ label, initialDatabases: [] })),
  ])
  let cursor = 0
  const runs = []
  for (const [index, row] of report.cases.entries()) {
    assert.deepEqual([row.context, row.repetition], [contexts[index], index + 1])
    const { start, end } = row.actionRange
    assert(start === cursor && end > start && end <= report.actions.length, 'unbound input range')
    const actions = report.actions.slice(start, end)
    assert(
      actions.every((item) => item.context === row.context),
      'unexpected action context',
    )
    assert.deepEqual(party(row.initial), startParty)
    assert.deepEqual(
      [row.initial.scene, row.initial.position, row.initial.inventory, row.initial.cash],
      [spec.scene, [...spec.route.start, 0], spec.inventory, spec.money],
    )
    if (engine === 'game') assert.equal(row.slotReadback, save.sha256)
    else assert.equal(row.initial.checkpoint, 'loaded')
    const raw = await readEvidenceArtifact(dirname(absolute), row.raw)
    assert.equal(raw.binding.status, 'verified')
    assert(
      raw.value.events.some(({ kind }) => kind === 'entry-source'),
      'missing native battle entry',
    )
    runs.push({ trace: raw.value, actions, artifact: row.raw })
    cursor = end
  }
  assert.equal(cursor, report.actions.length, 'unused receipts outside the cases')
  return runs
}
