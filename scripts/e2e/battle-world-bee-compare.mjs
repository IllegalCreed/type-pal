import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'
import { judgeBeeVictory } from './battle-world-bee-outcome.mjs'
import { beeCases, beeWorldInput, honeycombText } from './battle-world-bee-scenario.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { recordingDependencies } from './evidence-dependencies.mjs'
import { assertInputLedger } from './input-ledger.mjs'

const git = (...args) => execFileSync('git', args, { cwd: repoRoot })
const judge = 'scripts/e2e/battle-world-bee-compare.mjs'
async function verifySources() {
  const paths = [
    'data/extracted/events/all.json',
    'data/extracted/data/enemy-objects.json',
    'projects/pal/content/enemies.json',
    'projects/pal/content/scenes/s006.json',
    'projects/pal/content/enemy-teams.json',
    'projects/pal/manifest.json',
  ]
  const [script, objects, enemies, scene, teams, manifest] = await Promise.all(
    paths.map(async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))),
  )
  const rows = script.segments.find(({ name }) => name === 'all').commands
  assert.deepEqual(
    [rows[41027].opcode, rows[41027].operands, rows[41028].itemId, rows[41030].text],
    [6, [12, 0, 0], 115, honeycombText],
  )
  assert.equal(objects.find(({ objectIndex }) => objectIndex === 403).scriptOnBattleEnd, 41027)
  const bee = enemies.find(({ id }) => id === 'enemy-403')
  const [branch] = bee.onDefeated
  assert.deepEqual(
    [branch.cond, branch.then[0].itemId, branch.then[1].cue.rows[0].text],
    [{ kind: 'chance', percent: 11 }, '115', 'dlg.13119'],
  )
  assert.deepEqual(teams.find(({ id }) => id === 'team-4').slots, ['enemy-403', 'enemy-403'])
  assert.equal(scene.battleFieldId, 12)
  const contact = scene.entities.find(({ id }) => id === 'e154')
  assert.deepEqual(
    [contact.hostile.enemyTeamId, contact.hostile.onVictory, contact.hostile.victoryTransition],
    ['team-4', { kind: 'hide', ticks: 800 }, undefined],
  )
  assert.equal(manifest.hostileVictoryTransition, 'fade')
  assert.deepEqual(
    [rows[41142].operands, rows[41143].to, rows[41127].opcode, rows[41128].opcode],
    [[4, 41075, 41073], 'L_41127', 0x52, 0x50],
  )
  assert.deepEqual(
    rows.slice(38641, 38652).map(({ opcode, operands }) => [opcode, operands.slice(0, 2)]),
    [
      [9, [8, 0]],
      [0x47, [66, 0]],
      [6, [60, 38648]],
      [9, [6, 0]],
      [6, [20, 0]],
      [0x47, [66, 0]],
      [9, [8, 0]],
      [6, [8, 0]],
      [6, [33, 38641]],
      [9, [20, 0]],
      [0x47, [73, 0]],
    ],
  )
}

async function readReport(path, engine) {
  const absolute = resolve(path)
  const bytes = await readFile(absolute)
  const report = JSON.parse(bytes)
  assert.match(report.revision, /^[a-f0-9]{40}$/u)
  assert.equal(git('cat-file', '-t', report.revision).toString().trim(), 'commit')
  assert.deepEqual(
    [report.engine, report.status, report.fragment, report.profile, report.errors],
    [engine, 'passed', 'q2-world-bee', 'verify', []],
  )
  assert.deepEqual(report.input, beeWorldInput)
  const { definition } = report.dependencies
  assert.deepEqual(
    [definition.entry, definition.packageName, definition.traceConfig],
    [
      `scripts/e2e/battle-world-bee-${engine}.mjs`,
      engine,
      `scripts/e2e/battle-world-bee-${engine}.config.mts`,
    ],
  )
  assert.deepEqual(await recordingDependencies(repoRoot, definition), report.dependencies)
  const changed = git('diff', '--name-only', '-z', report.revision, '--').toString().split('\0')
  assert.deepEqual(
    changed.filter((file) => Object.hasOwn(report.dependencies.hashes, file)),
    [],
    'recording dependency drift from candidate',
  )
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const cases = beeCases.flatMap((spec) => [1, 2].map((repetition) => ({ spec, repetition })))
  const labels = cases.map(({ spec, repetition }) => `seed-${spec.seed}-run-${repetition}`)
  assert.deepEqual(report.contexts, [
    ...(engine === 'game' ? [{ label: 'canonical-scene-baseline', initialDatabases: [] }] : []),
    ...labels.map((label) => ({ label, initialDatabases: [] })),
  ])
  assert.deepEqual(
    report.cases.map(({ label }) => label),
    labels,
  )
  const save = await readEvidenceArtifact(dirname(absolute), report.save)
  assert.equal(save.binding.status, 'verified')
  let cursor = 0
  const runs = []
  for (const [index, row] of report.cases.entries()) {
    const { spec, repetition } = cases[index]
    assert.deepEqual(
      [row.seed, row.repetition, row.rolls, row.grants],
      [spec.seed, repetition, spec.rolls, spec.grants],
    )
    if (engine === 'game') assert.equal(row.slotReadback, save.sha256)
    const { start, end } = row.actionRange
    assert(start === cursor && end > start && end <= report.actions.length, 'unbound input range')
    const inputs = report.actions.slice(start, end)
    assert(
      inputs.every(({ context }) => context === row.label),
      'input context differs',
    )
    cursor = end
    const raw = await readEvidenceArtifact(dirname(absolute), row.raw)
    assert.equal(raw.binding.status, 'verified')
    runs.push({ ...judgeBeeVictory(engine, raw.value, row, spec, inputs), artifact: row.raw })
  }
  assert.equal(cursor, report.actions.length, 'unused input receipts')
  return { report: absolute, sha256: sha256(bytes), revision: report.revision, engine, runs }
}

export async function compareWorldBeeReports(gameReport, reforgeReport) {
  const revision = git('rev-parse', 'HEAD').toString().trim()
  const judgeSha256 = sha256(await readFile(resolve(repoRoot, judge)))
  assert.equal(
    judgeSha256,
    sha256(git('show', `${revision}:${judge}`)),
    'freeze world comparator first',
  )
  await verifySources()
  const [game, reforge] = await Promise.all([
    readReport(gameReport, 'game'),
    readReport(reforgeReport, 'reforge'),
  ])
  assert.equal(game.revision, reforge.revision, 'expected one frozen candidate for both recordings')
  const compare = (left, right) => {
    const differences = Object.keys(left.facts).filter(
      (key) => !same(left.facts[key], right.facts[key]),
    )
    const allowances = { entryMs: 120, outMs: 65, blackHandoffMs: 55, inMs: 65 }
    const timing = Object.fromEntries(
      Object.entries(allowances).map(([key, allowedMs]) => {
        const differenceMs = Math.abs(left.handoff[key] - right.handoff[key])
        if (!Number.isFinite(differenceMs) || differenceMs > allowedMs) differences.push(key)
        return [
          key,
          {
            gameOrFirstMs: left.handoff[key],
            reforgeOrSecondMs: right.handoff[key],
            differenceMs,
            allowedMs,
          },
        ]
      }),
    )
    return { seed: left.seed, left: left.repetition, right: right.repetition, differences, timing }
  }
  const paired = game.runs.map((run, index) => compare(run, reforge.runs[index]))
  const repeated = [game, reforge].flatMap(({ engine, runs }) =>
    runs
      .filter((_, index) => index % 2 === 0)
      .map((run, index) => ({ engine, ...compare(run, runs[index * 2 + 1]) })),
  )
  const findings = [...game.runs, ...reforge.runs].flatMap((run) => run.findings)
  return {
    schemaVersion: 1,
    status:
      findings.length || [...paired, ...repeated].some(({ differences }) => differences.length)
        ? 'rejected'
        : 'passed',
    producerRevision: game.revision,
    judgeRevision: revision,
    judgeSha256,
    engines: [game, reforge],
    paired,
    repeated,
    findings,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [game, reforge, output] = process.argv.slice(2)
  assert(
    game && reforge && output,
    'usage: node scripts/e2e/battle-world-bee-compare.mjs GAME_REPORT REFORGE_REPORT NEW_OUTPUT',
  )
  const result = await compareWorldBeeReports(game, reforge)
  await writeEvidenceArtifact(dirname(resolve(output)), basename(output), result)
  console.log(
    JSON.stringify({
      status: result.status,
      findings: result.findings,
      paired: result.paired,
      repeated: result.repeated,
    }),
  )
  if (result.status !== 'passed') process.exitCode = 1
}
