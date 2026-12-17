import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { equipmentCatalogue } from './battle-equipment-catalogue.mjs'
import { authoredBeadSemantics } from './battle-world-equipment-effects.mjs'
import { readEquipmentReport } from './battle-world-equipment-report.mjs'
import { equipmentAppearanceFindings } from './battle-world-equipment-rules.mjs'
import {
  equipmentScenario,
  loadEquipmentInputs,
  makeEquipmentFixture,
  worldEquipmentSources,
} from './battle-world-equipment-scenarios.mjs'
import { repoRoot } from './browser-journey.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'

const producer = 'scripts/e2e/battle-weapon-world.mjs'
const config = 'scripts/e2e/battle-weapon-world.config.mts'
const git = (...args) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' })

async function checkEquipmentSources(report, engine, inputs, sources) {
  assert.match(report.revision, /^[0-9a-f]{40}$/u)
  const { definition } = report.dependencies
  assert.deepEqual(
    [definition.entry, definition.packageName, definition.traceConfig],
    [producer, engine, config],
  )
  for (const source of sources)
    assert(definition.declared.includes(source), `missing source ${source}`)
  const closure = await recordingDependencies(repoRoot, definition)
  assertDependencyClosure(report.dependencies, closure)
  assert.deepEqual(report.hashes, closure.hashes, 'recording source bytes changed')
  const changedSources = git('diff', '--name-only', '-z', report.revision, '--')
    .split('\0')
    .filter((file) => Object.hasOwn(closure.hashes, file))
  let itemDraft
  if (changedSources.length) {
    const path = 'projects/pal/content/items.json'
    assert.deepEqual(changedSources, [path], 'producer revision differs from loaded source')
    const { sha256, value: loaded } = await readEvidenceArtifact(repoRoot, {
      path,
      sha256: closure.hashes[path],
    })
    assert.deepEqual(loaded, inputs.palItems)
    const committed = JSON.parse(git('show', `${report.revision}:${path}`))
    assert.deepEqual(
      loaded.map(({ id }) => id),
      committed.map(({ id }) => id),
      'item IDs/order changed',
    )
    const changedItems = loaded.filter((item, index) => !same(item, committed[index]))
    assert(changedItems.length > 0, 'unexplained item file difference')
    assert(
      changedItems.every(
        ({ id, equip }) => !equip && !committed.find((item) => item.id === id)?.equip,
      ),
      'draft changed equipment definitions',
    )
    itemDraft = { path, sha256, ids: changedItems.map(({ id }) => id) }
  }
  return itemDraft
}

function actualCoverage(runs, scenario, findings) {
  if (!scenario.id.startsWith('catalogue-') || findings.length) return []
  const steps = runs.flatMap(({ runs: side }) => side.map((run) => run.steps))
  return scenario.covered.map((item) => {
    assert(
      steps.every((rows) => {
        const verified = rows.filter((row) => row.verified)
        return (
          verified.some((row) => row.kind === 'equip' && row.item === item && !row.previous) &&
          verified.some((row) => row.kind === 'equip' && row.item === item && row.previous) &&
          verified.some((row) => row.kind === 'equip' && row.previous === item) &&
          verified.some((row) => row.kind === 'remove' && row.item === item)
        )
      }),
      `missing actual empty-slot/equip replacement/unequip for ${item}`,
    )
    return item
  })
}

const [gamePath, reforgePath, output, profile = 'verify', ...extra] = process.argv.slice(2)
assert(
  gamePath &&
    reforgePath &&
    output &&
    !extra.length &&
    ['verify', 'probe', 'capture', 'counter'].includes(profile),
  'usage: node scripts/e2e/battle-weapon-world-compare.mjs GAME_REPORT REFORGE_REPORT NEW_JSON [verify|probe|capture|counter]',
)
const judgeRevision = git('rev-parse', 'HEAD').trim()
for (const judge of [
  'battle-weapon-world-compare.mjs',
  'battle-world-equipment-effects.mjs',
  'battle-world-equipment-rules.mjs',
]) {
  const file = `scripts/e2e/${judge}`
  assert.equal(
    await readFile(resolve(repoRoot, file), 'utf8'),
    git('show', `${judgeRevision}:${file}`),
  )
}
const inputs = await loadEquipmentInputs()
const sources = await worldEquipmentSources(inputs)
const catalogue = equipmentCatalogue(inputs)
const artifacts = await Promise.all(
  [gamePath, reforgePath].map((path) =>
    readEvidenceArtifact(dirname(resolve(path)), { path: basename(resolve(path)) }),
  ),
)
const scenario = equipmentScenario(artifacts[0].value.scenario, catalogue, profile === 'counter')
const fixture = await makeEquipmentFixture(inputs, scenario)
const [game, reforge] = await Promise.all(
  artifacts.map(async (artifact, index) => {
    const engine = index === 0 ? 'game' : 'reforge'
    const itemDraft = await checkEquipmentSources(artifact.value, engine, inputs, sources)
    const side = await readEquipmentReport(artifact, {
      engine,
      profile,
      inputs,
      catalogue,
      scenario,
      fixture,
    })
    return { ...side, itemDraft }
  }),
)
assert.equal(game.revision, reforge.revision)
assert.deepEqual(game.scenario, reforge.scenario)
const findings = [game, reforge].flatMap(({ engine, runs }) =>
  runs.flatMap(({ runId, findings: rows }) =>
    rows.map((finding) => ({ engine, runId, ...finding })),
  ),
)
const paired = game.runs.map((run, i) => ({
  runId: run.runId,
  matched: same(run.steps, reforge.runs[i].steps),
}))
const appearanceKeys = (draws) => draws.map(({ step, stage, selected }) => [step, stage, selected])
for (const [index, run] of game.runs.entries()) {
  const other = reforge.runs[index]
  if (!same(appearanceKeys(run.appearance), appearanceKeys(other.appearance))) {
    findings.push({ rule: 'same-equipment-appearance-sequence', runId: run.runId })
    continue
  }
  for (const [i, { step, stage, selected, sample }] of run.appearance.entries()) {
    for (const finding of equipmentAppearanceFindings(sample, other.appearance[i].sample)) {
      findings.push({ runId: run.runId, step, stage, selected, ...finding })
    }
  }
}
const repeats =
  profile === 'verify'
    ? [game, reforge].map(({ engine, runs }) => ({
        engine,
        matched: same(runs[0].steps, runs[1].steps),
      }))
    : []
if (![...paired, ...repeats].every(({ matched }) => matched))
  findings.push({ rule: 'same-equipment-sequence-outputs' })
const status = findings.length ? 'rejected' : 'passed'
const receipt = await writeEvidenceArtifact(dirname(resolve(output)), basename(output), {
  schemaVersion: 2,
  kind: 'world-equipment',
  status,
  scenario: game.scenario.id,
  profile,
  judgeRevision,
  producerRevision: game.revision,
  engines: [game, reforge],
  paired,
  repeats,
  covered: actualCoverage([game, reforge], game.scenario, findings),
  beadSemantics: authoredBeadSemantics,
  findings,
})
console.log(JSON.stringify({ ...receipt, status, findings: findings.length }))
if (status === 'rejected') process.exitCode = 1
