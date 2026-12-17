import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { identifyBattleJudge } from './battle-recording-revision.mjs'
import { readBeeReport } from './battle-world-bee-report.mjs'
import { beeEscapeCases } from './battle-world-bee-scenario.mjs'
import { judgeWorldEscape } from './battle-world-escape-outcome.mjs'
import { repoRoot } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

const judge = 'scripts/e2e/battle-world-escape-compare.mjs'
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

function readReport(path, engine, spec) {
  return readBeeReport(
    path,
    engine,
    'q2-world-player-escape',
    [spec],
    (side, trace, row, _spec, keys) => judgeWorldEscape(side, trace, row, keys),
  )
}

export async function compareWorldEscapeReports(outcome, gamePath, reforgePath) {
  const spec = beeEscapeCases.find((entry) => entry.escape === outcome)
  assert(spec, 'unknown world escape case')
  const { judgeRevision, judgeHashes } = await identifyBattleJudge(repoRoot, judge)
  const judgeSha256 = judgeHashes[judge]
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
    judgeHashes,
    producerRevision: game.revision,
    engines: [game, reforge],
    paired,
    repeated,
    findings,
  }
}

if (isDirectCommand(import.meta.url)) {
  const [outcome, game, reforge, out, ...extra] = process.argv.slice(2)
  assert(
    outcome && game && reforge && out && !extra.length,
    'usage: battle-world-escape-compare.mjs success|failure GAME REFORGE OUTPUT',
  )
  const result = await compareWorldEscapeReports(outcome, game, reforge)
  await writeEvidenceArtifact(dirname(resolve(out)), basename(out), result)
  console.log(
    JSON.stringify({ status: result.status, findings: result.findings, paired: result.paired }),
  )
  if (result.status !== 'passed') process.exitCode = 1
}
