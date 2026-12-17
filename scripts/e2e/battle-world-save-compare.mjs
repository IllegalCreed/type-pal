import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readWorldSaveRuns } from './battle-world-save-report.mjs'
import { sha256 as hash, repoRoot } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { recordingDependencies } from './evidence-dependencies.mjs'

const comparator = 'scripts/e2e/battle-world-save-compare.mjs'
const git = (...args) => execFileSync('git', args, { cwd: repoRoot })

async function readReport(path, engine, profile, postWin) {
  const absolute = resolve(path)
  const bytes = await readFile(absolute)
  const report = JSON.parse(bytes)
  assert.equal(git('cat-file', '-t', report.revision).toString().trim(), 'commit')
  assert.deepEqual(
    [report.engine, report.status, report.profile, report.errors],
    [engine, 'passed', profile, []],
  )
  assert.equal(report.input.postWin === true, postWin)
  const { definition } = report.dependencies
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    [
      `scripts/e2e/battle-world-bee-${engine}.mjs`,
      `scripts/e2e/battle-world-save-${engine}.config.mts`,
      engine,
    ],
  )
  assert.deepEqual(await recordingDependencies(repoRoot, definition), report.dependencies)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  assert(Object.hasOwn(report.hashes, 'scripts/e2e/battle-world-save.mjs'))
  const changed = git('diff', '--name-only', '-z', report.revision, '--').toString().split('\0')
  assert.deepEqual(
    changed.filter((file) => Object.hasOwn(report.hashes, file)),
    [],
    'save proof source drift',
  )
  const runs = await readWorldSaveRuns(absolute, report, engine, profile, postWin)
  return { engine, path: absolute, sha256: hash(bytes), revision: report.revision, runs }
}

export async function comparePostBattleSave(
  gamePath,
  reforgePath,
  profile = 'verify',
  postWin = false,
) {
  assert(['verify', 'capture'].includes(profile))
  assert.notEqual(
    resolve(gamePath),
    resolve(reforgePath),
    'a second engine must have its own recording',
  )
  const judgeRevision = git('rev-parse', 'HEAD').toString().trim()
  const judgeSha256 = hash(await readFile(resolve(repoRoot, comparator)))
  assert.equal(
    judgeSha256,
    hash(git('show', `${judgeRevision}:${comparator}`)),
    'freeze comparator before review',
  )
  const contract = 'scripts/e2e/battle-world-save-contract.mjs'
  const contractSha256 = hash(await readFile(resolve(repoRoot, contract)))
  assert.equal(contractSha256, hash(git('show', `${judgeRevision}:${contract}`)))
  const [game, reforge] = await Promise.all([
    readReport(gamePath, 'game', profile, postWin),
    readReport(reforgePath, 'reforge', profile, postWin),
  ])
  assert.equal(game.revision, reforge.revision, 'use the same frozen candidate on both engines')
  const durable = ({ lifecycle: _lifecycle, ...world }) => world
  const project = ({ initial, saved, restored, fresh }) => [
    durable(initial),
    saved.map(({ world }) => durable(world)),
    durable(restored),
    ...(fresh ? [fresh.map(({ world }) => durable(world))] : []),
  ]
  for (const [index, run] of game.runs.entries()) {
    const other = reforge.runs[index]
    assert.deepEqual(project(run), project(other), 'cross-engine durable save state differs')
    if (postWin && profile === 'verify') {
      const path = ({
        fresh: [
          {
            respawn: { summary },
          },
        ],
      }) => {
        const { inView, revived, contact, spell } = summary
        return {
          inside: [inView.grid, inView.foot],
          outside: [revived.grid, revived.foot],
          contact: contact.grid,
          spell: [spell.id, spell.label, spell.mp, spell.enabled],
        }
      }
      assert.deepEqual(path(run), path(other), 'same respawn and spell path on both engines')
    }
    assert.equal(run.loadReveal.length, other.loadReveal.length)
    for (const [i, { revealMs }] of run.loadReveal.entries()) {
      const { revealMs: reforgeMs } = other.loadReveal[i]
      assert(
        Math.abs(revealMs - reforgeMs) <= 100,
        `cross-engine load fade ${revealMs} vs ${reforgeMs} ms`,
      )
    }
  }
  for (const side of [game, reforge]) {
    if (side.runs.length === 2) assert.deepEqual(project(side.runs[0]), project(side.runs[1]))
  }
  return {
    schemaVersion: 1,
    status: 'passed',
    producerRevision: game.revision,
    judgeRevision,
    judgeSha256,
    contractSha256,
    profile,
    ...(postWin && { postWin }),
    game,
    reforge,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [game, reforge, output, profile, scenario] = process.argv.slice(2)
  assert(
    game && reforge && output,
    'usage: node scripts/e2e/battle-world-save-compare.mjs GAME_REPORT REFORGE_REPORT NEW_JSON [verify|capture] [--post-win-save]',
  )
  assert(scenario === undefined || scenario === '--post-win-save')
  const result = await comparePostBattleSave(game, reforge, profile, scenario === '--post-win-save')
  console.log(await writeEvidenceArtifact(dirname(resolve(output)), basename(output), result))
}
