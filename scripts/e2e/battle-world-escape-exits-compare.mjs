import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { isDirectCommand } from '../direct-command.mjs'
import { identifyBattleJudge } from './battle-recording-revision.mjs'
import { readBeeReport } from './battle-world-bee-report.mjs'
import { beeEscapeCases, beeEscapeExits, beeWorldInput } from './battle-world-bee-scenario.mjs'
import { repoRoot } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

const judge = 'scripts/e2e/battle-world-escape-exits-compare.mjs'
const grid = ({ col, row }) => [col, row]
const gameGrid = ([x, y]) => [(x / 16 + y / 8) / 2, (y / 8 - x / 16) / 2]
const observedRecontact = { ArrowRight: 1, ArrowLeft: 2, ArrowUp: 1, ArrowDown: 1 }

function judgeExit(engine, trace, { exitKey, exitSteps, exitGrid, departureStart }) {
  const isGame = engine === 'game'
  const route = isGame ? trace.moves : trace.events.filter(({ kind }) => kind === 'move')
  const finish = (point) => (isGame ? gameGrid(point) : grid(point))
  const [, approachSteps] = beeWorldInput.hold[0]
  const returned = (isGame ? trace.native : trace).handoff.find(
    ({ stage }) => stage === 'world-ready',
  )
  assert(returned?.pixels?.nonBlack > 0)
  assert.deepEqual(isGame ? returned.grid : grid(returned.position), beeWorldInput.stop)
  const contact = isGame
    ? trace.native.handoff.find(({ stage }) => stage === 'contact')
    : trace.events.find(({ kind }) => kind === 'contact')
  assert.deepEqual(
    isGame ? [contact.entityId, contact.grid] : [contact.entity, grid(contact.player)],
    [beeWorldInput.enemy, beeWorldInput.stop],
  )
  for (let i = 0; i < approachSteps; i++) {
    const [col, row] = beeWorldInput.start
    assert.deepEqual(
      [finish(route[i].from), finish(route[i].to)],
      [
        [col + i, row],
        [col + i + 1, row],
      ],
      'unbroken approach route',
    )
  }
  const departure = route.slice(approachSteps)
  assert.equal(departure.length, exitSteps, `${exitKey}: unexpected number of moves`)
  assert.deepEqual(
    departure.map(({ from }) => finish(from)),
    [beeWorldInput.stop, ...departure.slice(0, -1).map(({ to }) => finish(to))],
    'unbroken departure route',
  )
  const path = departure.map(({ to }) => finish(to))
  const delta = exitGrid.map((target, axis) => (target - beeWorldInput.stop[axis]) / exitSteps)
  assert.deepEqual(
    path,
    Array.from({ length: exitSteps }, (_, index) =>
      beeWorldInput.stop.map((start, axis) => start + (index + 1) * delta[axis]),
    ),
  )
  const { samples, secondContact, afterExpiry } = trace.cooldown
  assert(
    departureStart.remaining >= 10 && departureStart.atMs < departure[0].atMs,
    'departure during early cooldown',
  )
  assert.deepEqual(
    departureStart,
    samples[15 - departureStart.remaining],
    'departure cooldown witness',
  )
  assert.deepEqual(departureStart.grid, beeWorldInput.stop, 'departure origin')
  for (const point of afterExpiry)
    assert.deepEqual([point.grid, point.remaining], [exitGrid, 0], 'departure after cooldown')
  const start = samples[0]
  const zero = samples.at(-1)
  assert.deepEqual(start.grid, beeWorldInput.stop)
  assert.deepEqual(start.enemy, [98.25, 45])
  assert(samples.every(({ visible, contacts }) => visible && contacts === 1))
  assert(
    samples
      .slice(0, -1)
      .every(({ enemy }) => enemy[0] === start.enemy[0] && enemy[1] === start.enemy[1]),
  )
  assert(returned.atMs < departure[0].atMs && departure.at(-1).atMs < zero.atMs)
  assert.deepEqual(zero.grid, exitGrid)
  const contactTick = secondContact ? secondContact.tick - zero.tick : null
  const expectedTick = exitSteps === 1 ? observedRecontact[exitKey] : null
  assert.equal(contactTick, expectedTick, `${exitKey}: second contact after expiry`)
  if (secondContact) {
    assert(secondContact.atMs > zero.atMs)
    assert.deepEqual([secondContact.entity, secondContact.grid], [beeWorldInput.enemy, exitGrid])
  }
  assert.deepEqual(
    afterExpiry.map(({ tick }) => tick - zero.tick),
    Array.from({ length: (expectedTick ?? 4) - 1 }, (_, i) => i + 1),
  )
  assert(afterExpiry.every(({ visible, contacts }) => visible && contacts === 1))
  return {
    key: exitKey,
    path,
    cooldownDurationMs: zero.atMs - start.atMs,
    recontactTicksAfterExpiry: contactTick,
  }
}

function readReport(path, engine) {
  const success = beeEscapeCases.find((entry) => entry.escape === 'success')
  const specs = beeEscapeExits.map((exit) => ({ ...success, ...exit }))
  return readBeeReport(path, engine, 'q2-world-escape-exits', specs, (side, trace, row) => ({
    ...judgeExit(side, trace, row),
    context: row.label,
    raw: row.raw,
  }))
}

if (isDirectCommand(import.meta.url)) {
  const [gamePath, reforgePath, out, ...extra] = process.argv.slice(2)
  assert(
    gamePath && reforgePath && out && !extra.length,
    'usage: battle-world-escape-exits-compare.mjs GAME REFORGE OUTPUT',
  )
  const { judgeRevision, judgeHashes } = await identifyBattleJudge(repoRoot, judge)
  const judgeSha256 = judgeHashes[judge]
  const [game, reforge] = await Promise.all([
    readReport(gamePath, 'game'),
    readReport(reforgePath, 'reforge'),
  ])
  assert.equal(game.revision, reforge.revision)
  const project = ({ key, path, recontactTicksAfterExpiry }) => ({
    key,
    path,
    recontactTicksAfterExpiry,
  })
  assert.deepEqual(game.runs.map(project), reforge.runs.map(project))
  const result = {
    status: 'passed',
    judgeRevision,
    judgeSha256,
    judgeHashes,
    producerRevision: game.revision,
    engines: [game, reforge],
    exits: game.runs.map(project),
  }
  await writeEvidenceArtifact(dirname(resolve(out)), basename(out), result)
  console.log(JSON.stringify({ status: result.status, exits: result.exits }))
}
