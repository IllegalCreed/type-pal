import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { expectedPoisonActions } from './battle-poison-outcomes.mjs'
import { makeSpec, poisonCases } from './battle-poison-scenarios.mjs'
import {
  poisonComparison as comparisonSource,
  poisonTrialSources,
  verifyPoisonSources,
} from './battle-poison-sources.mjs'
import { validateRecording } from './battle-recording.mjs'
import { assertBattleRevision } from './battle-recording-revision.mjs'
import { animationMatches, firstNumberDraws, validBattleFrames } from './battle-rendered-frames.mjs'
import { moveIdentity } from './battle-trace-values.mjs'
import { assertBattleInputs, assertBattleObservations } from './battle-trial-receipts.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertDependencyClosure,
  dependencyImpact,
  recordingDependencies,
} from './evidence-dependencies.mjs'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
const entry = 'scripts/e2e/battle-poison-items.mjs'
const describeCommand = (index, command) => `command ${index} ${command.itemId ?? command.skillId}`
const unitPoison = (unit) => unit.poisons ?? []
const itemCount = (state, itemId) =>
  state.inventory.find((row) => row.itemId === itemId)?.count ?? 0
const shown = ({ side, slot, value, tone }) => ({ side, slot, value, tone })

function checkDelayedTicks(label, rounds, check) {
  // The poison script advances on entry. The next calls happen at end of round.
  function ticks(units, slot, id, damage) {
    const observations = rounds.slice(0, damage.length).map(({ turn, before, after }) => {
      const source = before[units][slot]
      const target = after[units][slot]
      return [turn, source?.id, target?.id, source && target ? source.hp - target.hp : null]
    })
    check(
      'three-corpse round damage',
      observations,
      damage.map((value, i) => [i + 1, id, id, value]),
    )
  }
  if (label === 'three-corpse-ally-rounds') ticks('players', 1, 'zhao-linger', [0, 1])
  if (label === 'three-corpse-enemy-round') ticks('enemies', 0, 'foe-0', [111])
}

function checkOpening(state, scenario, premises, check) {
  const { team, hp } = scenario
  const source = premises.teams.find(({ id }) => id === team)
  check(
    'initial party',
    state.players.map(({ id }) => id),
    ['li-xiaoyao', 'zhao-linger', 'anu'],
  )
  check(
    'initial player HP',
    state.players.map(({ hp }) => hp),
    hp,
  )
  check('initial player poison', state.players.map(unitPoison), [[], [], []])
  const foes = state.enemies.filter(Boolean)
  check(
    'initial enemy slots',
    foes.map(({ id, slot }) => [id, slot]),
    source.objects.map((_, slot) => [`foe-${slot}`, slot]),
  )
  check(
    'initial enemy HP',
    foes.map(({ hp }) => hp),
    source.hp,
  )
  check(
    'initial enemy templates',
    foes.map(({ templateId }) => templateId),
    source.objects.map((id) => `enemy-${id}`),
  )
  check(
    'initial enemy poison',
    foes.map(unitPoison),
    source.objects.map(() => []),
  )
}

function checkBattlePlan(trace, { commands, focus }, expected, check) {
  // Lethal poison may skip later turns, but selection for a turn finishes before
  // its first action. A surviving action alone does not prove its command was submitted.
  const lastTurn = trace.actions.at(-1)?.turn ?? 0
  const submitted = commands.filter(({ turn }) => turn <= lastTurn)
  check('native committed commands', trace.commands.map(moveIdentity), submitted)
  check(
    'focused command indices',
    expected.map(({ index }) => index),
    focus,
  )
  for (const action of trace.actions) {
    const lastCommit = trace.commands.findLast(({ turn }) => turn === action.turn)
    if (!lastCommit || lastCommit.order >= action.order)
      check(
        `order ${action.order} after selection`,
        lastCommit?.order ?? null,
        `earlier turn ${action.turn} commit`,
      )
  }
  check(
    'victory settlement',
    [trace.terminal.result, trace.terminal.settlementCount],
    ['victory', 1],
  )
  for (const action of trace.actions)
    if (action.itemId) {
      const stock = itemCount(action.before, action.itemId)
      check(
        `order ${action.order} item consumed once`,
        [stock > 0, itemCount(action.after, action.itemId)],
        [true, stock - 1],
      )
    }
}

// Queue rolls belong to initiative. Only draws between that queue and the native
// action (or after the previous action or round boundary) belong to this item.
function actionDraws(trace, actionIndex) {
  const actual = trace.actions[actionIndex]
  const predecessor = trace.actions[actionIndex - 1]
  const previousBoundary = trace.rounds?.findLast(
    ({ order }) => order < actual.order && order > (predecessor?.order ?? 0),
  )
  const beforeOrder = previousBoundary?.order ?? predecessor?.order ?? trace.start.order
  const lastQueue = trace.randomDraws.findLast(
    ({ order, purpose }) =>
      order > beforeOrder && order < actual.order && purpose === 'queue-dexterity',
  )
  const last = lastQueue?.order ?? beforeOrder
  const draws = trace.randomDraws.filter(({ order }) => order > last && order < actual.order)
  return { beforeOrder, draws }
}

function checkPoisonRolls(draws, label, command, { index, side, slot, roll }, check) {
  const location = describeCommand(index, command)
  // This was the historical instrumentation name for exactly the same opcode sample.
  const purpose = ({ purpose }) =>
    purpose === 'enemy-equivalent-poison-script' ? 'player-poison-resistance' : purpose
  const expectedDraws =
    command.itemId === '137' && command.kind === 'throw' ? ['spell-damage-variance'] : roll
  check(`${location} RNG purpose/order`, draws.map(purpose), expectedDraws)
  for (const { target, index } of draws) {
    if (target) check(`${location} RNG target ${index}`, target, { turn: command.turn, side, slot })
  }
  if (label === 'garlic-resistance')
    check(
      `${location} resistance roll`,
      draws.map(({ value }) => 1 + Math.floor(value * 100)),
      [24],
    )
  if (label === 'throw-lethal-after-resist')
    check(
      `${location} sorcery roll`,
      draws
        .filter((entry) => entry.purpose === 'poison-resistance')
        .map(({ value }) => Math.floor(value * 10)),
      [index === 0 ? 6 : 3],
    )
}

// A later action or the next poison tick can display the very same damage.
function checkDamageNumbers(
  { trace, animated, firstDraws },
  actionIndex,
  { side, slot, damage },
  location,
  check,
) {
  const actual = trace.actions[actionIndex]
  const nextAnimation = animated.slice(actionIndex + 1).find(Boolean)
  const nextRound = trace.rounds?.find(({ order }) => order > actual.order)
  const startFrame = animated[actionIndex]
  check(`${location} native animation`, Boolean(startFrame), true)
  const through = Math.min(
    nextAnimation?.order ?? Infinity,
    nextRound?.order ?? Infinity,
    trace.terminal.order,
  )
  const feedback = firstDraws.filter(
    ({ frame, number }) =>
      frame.order >= (startFrame?.order ?? actual.order) &&
      frame.order < through &&
      number.side === side &&
      number.slot === slot,
  )
  if (damage !== undefined) {
    check(
      `${location} drawn blue damage`,
      feedback.map(({ number }) => shown(number)),
      [{ side, slot, value: damage, tone: 'blue' }],
    )
  } else
    check(
      `${location} draws no damage`,
      feedback.map(({ number }) => shown(number)),
      [],
    )
  return { feedback, through }
}

function compareCase(trace, scenario, premises) {
  validateRecording(trace, {
    id: `poison-${scenario.label}`,
    random: { algorithm: 'mulberry32', seed: scenario.seed },
  })
  const rounds = trace.rounds ?? []
  const findings = []
  const check = (name, actual, expected) => {
    if (!same(actual, expected)) findings.push({ name, expected, actual })
  }
  const { label, commands } = scenario
  const expected = expectedPoisonActions(label)
  checkOpening(trace.start.state, scenario, premises, check)
  checkBattlePlan(trace, scenario, expected, check)
  const frames = trace.presentations.filter(({ kind }) => kind === 'battle-frame')
  const receipts = []
  if (!validBattleFrames(frames, trace.engine, scenario.hp.length)) {
    check('native rendered frame stream', false, true)
    return { label, status: 'rejected', findings, receipts }
  }
  const firstDraws = firstNumberDraws(frames)
  const animated = trace.actions.map((action, index) => {
    const priorOrder = trace.actions[index - 1]?.order ?? trace.start.order
    const lastCommit = trace.commands.findLast(({ turn }) => turn === action.turn)?.order
    const lower = Math.max(priorOrder, lastCommit ?? priorOrder)
    const upper = trace.actions[index + 1]?.order ?? trace.terminal.order
    return frames.find(
      (frame) => frame.order > lower && frame.order <= upper && animationMatches(frame, action),
    )
  })
  const presentation = { trace, animated, firstDraws }
  for (const witness of expected) {
    const { index, side, slot, hp: expectedHp, poisons: expectedPoisons } = witness
    const command = commands[index]
    const location = describeCommand(index, command)
    const actionIndex = trace.actions.findIndex((action) => same(moveIdentity(action), command))
    if (actionIndex === -1) {
      check(location, 'missing native action', command)
      continue
    }
    const actual = trace.actions[actionIndex]
    const units = side === 'player' ? 'players' : 'enemies'
    const before = actual.before[units][slot],
      after = actual.after[units][slot]
    check(`${location} target`, [before?.id, after?.id], [command.targetId, command.targetId])
    if (!before || !after) continue
    const observedHp = [before.hp, after.hp]
    const observedPoison = [unitPoison(before), unitPoison(after)]
    check(`${location} HP`, observedHp, expectedHp)
    check(`${location} active poison`, observedPoison, expectedPoisons)
    for (const group of ['players', 'enemies']) {
      const unrelated = (state) =>
        state[group].filter((unit, index) => unit && (group !== units || index !== slot))
      check(`${location} other ${group}`, unrelated(actual.after), unrelated(actual.before))
    }
    const { beforeOrder, draws } = actionDraws(trace, actionIndex)
    checkPoisonRolls(draws, label, command, witness, check)
    const { feedback, through } = checkDamageNumbers(
      presentation,
      actionIndex,
      witness,
      location,
      check,
    )
    receipts.push({
      command,
      orders: { first: beforeOrder, last: through },
      actionOrder: actual.order,
      hp: observedHp,
      poisons: observedPoison,
      draws: draws.map(({ index, value, purpose: rawPurpose }) => ({
        index,
        value,
        purpose: rawPurpose,
      })),
      numbers: feedback.map(({ frame, number }) => ({ order: frame.order, ...shown(number) })),
    })
  }
  checkDelayedTicks(label, rounds, check)
  return { label, status: findings.length ? 'rejected' : 'passed', findings, receipts }
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const git = (args) => execFileSync('git', args, { cwd: repoRoot })

function verifyProducerHashes(report, current) {
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const originalJudge = sha256(git(['show', `${report.revision}:${comparisonSource}`]))
  assert.equal(
    report.hashes[comparisonSource],
    originalJudge,
    'recorded judge differs from its Git revision',
  )
  assert.equal(dependencyImpact(report.dependencies, comparisonSource), 'declared-oracle')
  assert.equal(dependencyImpact(current, comparisonSource), 'declared-oracle')
  const expected = { ...current.hashes, [comparisonSource]: originalJudge }
  assert.deepEqual(report.hashes, expected, 'a producer or unrelated declared source changed')
  assertBattleRevision(
    repoRoot,
    report.revision,
    Object.keys(expected).filter((path) => path !== comparisonSource),
  )
  return { recorded: originalJudge, current: current.hashes[comparisonSource] }
}

function compareFocusedActions(game, reforge) {
  const projection = ({ command, hp, poisons, draws, numbers }) => ({
    command,
    hp,
    poisons,
    draws: draws.map(({ purpose, value }) => ({ purpose, value })),
    numbers: numbers.map(shown),
  })
  const results = []
  for (const [index, { label, receipts }] of game.results.entries()) {
    const left = receipts.map(projection)
    const right = reforge.results[index].receipts.map(projection)
    const differences = []
    for (let focus = 0; focus < Math.max(left.length, right.length); focus++) {
      if (!same(left[focus], right[focus]))
        differences.push({
          focus,
          command: (left[focus] ?? right[focus]).command,
          game: left[focus] ?? null,
          reforge: right[focus] ?? null,
        })
    }
    results.push({ label, status: differences.length ? 'rejected' : 'passed', differences })
  }
  return results
}

async function readPoisonTrials(report, directory, scenarios, premises) {
  assert.deepEqual(
    report.cases.map(({ label }) => label),
    scenarios.map(({ label }) => label),
  )
  const results = []
  const runs = []
  for (const [index, scenario] of scenarios.entries()) {
    const { label, commands } = scenario
    const result = report.cases[index]
    assert.deepEqual(result.configured, makeSpec(scenario, premises))
    assert.deepEqual(result.planned, commands)
    assert.deepEqual(
      result.focus,
      scenario.focus,
      `${label}: focus differs from the poison scenario`,
    )
    const { binding, value: trace } = await readEvidenceArtifact(directory, result.trace)
    assert.equal(binding.status, 'verified')
    assert.equal(trace.engine, report.engine)
    assert.equal(trace.runId, label)
    const verdict = compareCase(trace, scenario, premises)
    assert.equal(result.initial?.engine, report.engine, `wrong initial page: ${label}`)
    assertBattleObservations(trace, result.initial, result.terminal)
    runs.push({ runId: label, commands: commands.slice(0, trace.commands.length) })
    results.push({ ...verdict, trace: result.trace })
  }
  assertBattleInputs(report, runs)
  return results
}

/** A changed comparison may rejudge original bytes only when the native source closure still matches. */
export async function comparePoisonReports(gamePath, reforgePath, selector = 'all') {
  const scenarios = poisonCases(selector)
  const premises = await verifyPoisonSources(repoRoot)
  const judgeRevision = git(['rev-parse', 'HEAD']).toString().trim()
  const judgeSha = sha256(await readFile(resolve(repoRoot, comparisonSource)))
  assert.equal(
    judgeSha,
    sha256(git(['show', `${judgeRevision}:${comparisonSource}`])),
    'commit the comparator before rejudging',
  )
  let producerRevision
  const commonSources = await poisonTrialSources(repoRoot)
  const engines = []
  for (const [engine, path] of [
    ['game', gamePath],
    ['reforge', reforgePath],
  ]) {
    const absolute = resolve(path)
    const bytes = await readFile(absolute)
    const report = JSON.parse(bytes)
    assert.equal(report.engine, engine)
    assert.match(report.revision, /^[a-f0-9]{40}$/u, 'invalid producer revision')
    if (producerRevision === undefined) producerRevision = report.revision
    assert.equal(
      report.revision,
      producerRevision,
      'the two recordings have different producer revisions',
    )
    assert.equal(report.selector, selector)
    assert.equal(report.profile, 'verify', 'verify reports are distinct from review recordings')
    assert.equal(report.counter, 'none')
    assert.equal(report.status, 'passed', 'the native journey did not finish')
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.premises, premises)
    assert.equal(report.dependencies.definition.entry, entry)
    assert.equal(report.dependencies.definition.packageName, engine)
    assert.equal(
      report.dependencies.definition.traceConfig,
      `scripts/e2e/battle-${engine}.config.mts`,
    )
    for (const source of commonSources)
      assert(
        report.dependencies.definition.declared.includes(source),
        `missing source binding ${source}`,
      )
    const current = await recordingDependencies(repoRoot, report.dependencies.definition)
    const judge = verifyProducerHashes(report, current)
    assert.equal(judge.current, judgeSha)
    const results = await readPoisonTrials(report, dirname(absolute), scenarios, premises)
    engines.push({
      engine,
      report: absolute,
      sha256: sha256(bytes),
      judge,
      results,
    })
  }
  const paired = compareFocusedActions(...engines)
  const rejected = [
    ...engines.flatMap(({ engine, results }) =>
      results.filter(({ status }) => status === 'rejected').map(({ label }) => ({ engine, label })),
    ),
    ...paired
      .filter(({ status }) => status === 'rejected')
      .map(({ label }) => ({ engine: 'paired', label })),
  ]
  return {
    schemaVersion: 1,
    producerRevision,
    judgeRevision,
    judgeSha,
    selector,
    status: rejected.length ? 'rejected' : 'passed',
    rejected,
    engines,
    paired,
  }
}

if (isDirectCommand(import.meta.url)) {
  const [, , game, reforge, output, selector] = process.argv
  assert(
    game && reforge && output && process.argv.length <= 6,
    'usage: node scripts/e2e/battle-poison-compare.mjs game/report.json reforge/report.json output-directory [all|GROUP|CASE[,CASE]]',
  )
  const report = await comparePoisonReports(game, reforge, selector)
  await mkdir(output, { recursive: true })
  console.log(JSON.stringify(await writeEvidenceArtifact(output, 'comparison.json', report)))
  assert.equal(report.status, 'passed', JSON.stringify(report.rejected))
}
