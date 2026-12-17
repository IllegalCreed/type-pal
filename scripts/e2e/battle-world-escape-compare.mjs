import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { beeEscapeCases, beeEscapeParty, beeWorldInput } from './battle-world-bee-scenario.mjs'
import { judgeWorldEscape } from './battle-world-escape-outcome.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import { recordingDependencies } from './evidence-dependencies.mjs'
import { assertInputLedger } from './input-ledger.mjs'

const judge = 'scripts/e2e/battle-world-escape-compare.mjs'
const git = (...args) => execFileSync('git', args, { cwd: repoRoot })
async function verifyPremises() {
  const load = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
  const [raw, scene, teams, enemies] = await Promise.all([
    load('data/extracted/events/all.json'),
    load('projects/pal/content/scenes/s006.json'),
    load('projects/pal/content/enemy-teams.json'),
    load('projects/pal/content/enemies.json'),
  ])
  const [original] = raw.segments
  const start = original.commands[41142]
  const flee = original.commands[41073]
  assert.deepEqual([start.opcode, start.operands], [7, [4, 41075, 41073]])
  assert.equal(flee.opcode, 0x4b)
  assert.deepEqual(scene.entities.find(({ id }) => id === 'e154').hostile.onPlayerFlee, {
    kind: 'suspend',
    ticks: 15,
  })
  assert.deepEqual(teams.find(({ id }) => id === 'team-4').slots, ['enemy-403', 'enemy-403'])
  const { level, fleeRate } = enemies.find(({ id }) => id === 'enemy-403').stats
  assert.equal(2 * (fleeRate + (level + 6) * 4), 60)
}

async function readReport(path, engine, spec) {
  const absolute = resolve(path)
  const bytes = await readFile(absolute)
  const report = JSON.parse(bytes)
  assert.deepEqual(
    [report.engine, report.status, report.fragment, report.errors],
    [engine, 'passed', 'q2-world-player-escape', []],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.match(report.revision, /^[a-f0-9]{40}$/u)
  assert.deepEqual(report.input, { ...beeWorldInput, party: beeEscapeParty, battleInput: ['KeyQ'] })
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
  )
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const count = report.profile === 'verify' ? 2 : 1
  const expectedContexts = Array.from({ length: count }, (_, i) => `seed-${spec.seed}-run-${i + 1}`)
  assert.deepEqual(report.contexts, [
    ...(engine === 'game' ? [{ label: 'canonical-scene-baseline', initialDatabases: [] }] : []),
    ...expectedContexts.map((label) => ({ label, initialDatabases: [] })),
  ])
  assert.deepEqual(
    report.cases.map(({ label }) => label),
    expectedContexts,
  )
  const save = await readEvidenceArtifact(dirname(absolute), report.save)
  assert.equal(save.binding.status, 'verified')
  let cursor = 0
  const runs = []
  for (const row of report.cases) {
    assert.deepEqual([row.escape, row.seed, row.attempts], [spec.escape, spec.seed, spec.attempts])
    if (engine === 'game') assert.equal(row.slotReadback, save.sha256)
    const { start, end } = row.actionRange
    assert(start === cursor && end > start && end <= report.actions.length, 'unbound action range')
    const inputs = report.actions.slice(start, end)
    assert(inputs.every(({ context }) => context === row.label))
    cursor = end
    const raw = await readEvidenceArtifact(dirname(absolute), row.raw)
    assert.equal(raw.binding.status, 'verified')
    runs.push(judgeWorldEscape(engine, raw.value, row, inputs))
  }
  assert.equal(cursor, report.actions.length)
  return {
    engine,
    profile: report.profile,
    report: absolute,
    sha256: sha256(bytes),
    revision: report.revision,
    runs,
  }
}

export async function compareWorldEscapeReports(outcome, gamePath, reforgePath) {
  const spec = beeEscapeCases.find((entry) => entry.escape === outcome)
  assert(spec, 'unknown world escape case')
  const judgeRevision = git('rev-parse', 'HEAD').toString().trim()
  const judgeSha256 = sha256(await readFile(resolve(repoRoot, judge)))
  assert.equal(
    judgeSha256,
    sha256(git('show', `${judgeRevision}:${judge}`)),
    'freeze escape comparator',
  )
  await verifyPremises()
  const [game, reforge] = await Promise.all([
    readReport(gamePath, 'game', spec),
    readReport(reforgePath, 'reforge', spec),
  ])
  assert.equal(game.revision, reforge.revision)
  assert.equal(game.profile, reforge.profile)
  const compare = (from, to) => ({
    findings: Object.keys(from.facts).filter(
      (key) => !isDeepStrictEqual(from.facts[key], to.facts[key]),
    ),
    timingMs: from.timings.map((ms, index) => Math.abs(ms - to.timings[index])),
  })
  const paired = game.runs.map((run, i) => compare(run, reforge.runs[i]))
  const repeated =
    game.profile === 'verify' ? [game, reforge].map(({ runs }) => compare(...runs)) : []
  const findings = [game, reforge].flatMap(({ engine, runs }) =>
    runs.flatMap(({ findings, context }) =>
      findings.map((finding) => ({ engine, context, ...finding })),
    ),
  )
  const errors = [...paired, ...repeated].some(
    (row) => row.findings.length > 0 || row.timingMs.some((ms) => !Number.isFinite(ms) || ms > 85),
  )
  return {
    status: findings.length || errors ? 'rejected' : 'passed',
    outcome,
    judgeRevision,
    judgeSha256,
    producerRevision: game.revision,
    engines: [game, reforge],
    paired,
    repeated,
    findings,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [outcome, game, reforge, out] = process.argv.slice(2)
  assert(
    outcome && game && reforge && out,
    'usage: battle-world-escape-compare.mjs success|failure GAME REFORGE OUTPUT',
  )
  const result = await compareWorldEscapeReports(outcome, game, reforge)
  await writeEvidenceArtifact(dirname(resolve(out)), basename(out), result)
  console.log(
    JSON.stringify({ status: result.status, findings: result.findings, paired: result.paired }),
  )
  if (result.status !== 'passed') process.exitCode = 1
}
