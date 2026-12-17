import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { identifyBattleJudge } from './battle-recording-revision.mjs'
import { judgeBeeVictory } from './battle-world-bee-outcome.mjs'
import { readBeeReport } from './battle-world-bee-report.mjs'
import { beeCases, honeycombText } from './battle-world-bee-scenario.mjs'
import { repoRoot } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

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

function readReport(path, engine) {
  return readBeeReport(path, engine, 'q2-world-bee', beeCases, (side, trace, row, spec, keys) => ({
    ...judgeBeeVictory(side, trace, row, spec, keys),
    artifact: row.raw,
  }))
}

export async function compareWorldBeeReports(gameReport, reforgeReport) {
  const { judgeRevision, judgeHashes } = await identifyBattleJudge(repoRoot, judge)
  const judgeSha256 = judgeHashes[judge]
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
    judgeRevision,
    judgeSha256,
    judgeHashes,
    engines: [game, reforge],
    paired,
    repeated,
    findings,
  }
}

if (isDirectCommand(import.meta.url)) {
  const [game, reforge, output, ...extra] = process.argv.slice(2)
  assert(
    game && reforge && output && !extra.length,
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
