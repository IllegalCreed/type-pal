import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as same } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { identifyBattleJudge } from './battle-recording-revision.mjs'
import { drewBattleNarration } from './battle-rendered-frames.mjs'
import { checkStatusRules } from './battle-status-rules.mjs'
import { battleStatusCases } from './battle-status-scenarios.mjs'
import { readBattleStatusSources } from './battle-status-sources.mjs'
import { projectBattleBusinessTrace } from './battle-trace-contract.mjs'
import {
  assertTrialOrder,
  assertTrialProfile,
  checkTrialSources,
  readTrialTrace,
} from './battle-trial-reports.mjs'
import { readEvidenceArtifact, writeEvidenceArtifact } from './evidence-artifact.mjs'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
const judge = 'scripts/e2e/battle-status-compare.mjs'
const entry = 'scripts/e2e/battle-status.mjs'
const rng = ({ index, value, purpose, queue, target }) => ({ index, value, purpose, queue, target })

function firstDifference(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right)) return { expected: left, actual: right }
  for (let index = 0; index < Math.max(left.length, right.length); index++)
    if (!same(left[index], right[index]))
      return { index, expected: left[index] ?? null, actual: right[index] ?? null }
}

function checkWindDraws(draws, check) {
  // SSS 43105 sets blow to -3. FIRE44 has 16 frames and two repeats.
  // Displacement consumes one unlabelled draw per frame before either hit.
  check(
    'wind displacement before damage',
    [
      ...Array(3).fill('queue-dexterity'),
      ...Array(48).fill(undefined),
      'spell-damage-variance',
      'spell-damage-variance',
      'cast-growth',
    ],
    draws.map(({ purpose }) => purpose),
  )
  check(
    'wind damage targets',
    [0, 1],
    draws
      .filter(({ purpose }) => purpose === 'spell-damage-variance')
      .map(({ target }) => target?.slot),
  )
}

function comparePair(first, second) {
  const repeat = first.trace.engine === second.trace.engine
  assert(!repeat || first.trace.runId !== second.trace.runId, 'replay reused one context')
  const l = projectBattleBusinessTrace(first.trace)
  const r = projectBattleBusinessTrace(second.trace)
  const findings = []
  const observations = []
  const check = (rule, left, right) => {
    if (!same(left, right)) findings.push({ rule, ...firstDifference(left, right) })
  }
  for (const key of ['start', 'commands', 'actions', 'rounds']) check(key, l[key], r[key])
  check('equipped starting stats', first.initialPlayers, second.initialPlayers)
  check('battle random draw order', first.gameplayDraws, second.gameplayDraws)
  if (!repeat && first.id === 'confused-enemy-draws-self') {
    // The original bees have a separate post-battle script at SSS 41027.
    // Require its exact result while keeping the full settlement visible in the receipt.
    const { inventory, ...after } = l.terminal.after
    const rewardNotice = first.trace.presentations.some(
      (frame) =>
        frame.payload?.phase === 'won' &&
        drewBattleNarration(frame, first.trace.engine, '获得一个蜂巢'),
    )
    // Standalone Reforge trials do not execute the scene's onDefeated script.
    const trialNotice = second.trace.presentations.some(
      ({ payload }) =>
        Array.isArray(payload?.dialogue) &&
        payload.dialogue.some(
          (draw) => Array.isArray(draw?.lines) && draw.lines.includes('获得一个蜂巢'),
        ),
    )
    check(
      'bee reward follow-up',
      [[{ itemId: '115', count: 1 }], []],
      [inventory, r.terminal.after.inventory],
    )
    check('bee reward notice', [true, false], [rewardNotice, trialNotice])
    check(
      'terminal outside bee reward',
      { ...l.terminal, after: { ...after, inventory: [] } },
      r.terminal,
    )
    observations.push({
      rule: 'bee post-battle loot',
      game: inventory,
      reforge: r.terminal.after.inventory,
      source: 'SSS 41027–41031',
    })
  } else {
    check('terminal', l.terminal, r.terminal)
  }
  if (repeat) {
    const native = (trace) => trace.actions.map(({ native: detail, guard }) => ({ detail, guard }))
    check('native repeat actions', native(first.trace), native(second.trace))
    check('repeat rewards random draw order', first.rewardDraws, second.rewardDraws)
    // Menus can receive a repeated poll before a physical press is consumed. Compare
    // the native commands and the specific key contracts in checkStatusRules.
    observations.push({
      rule: 'recorded physical press counts',
      first: first.inputs.length,
      second: second.inputs.length,
    })
  } else {
    if (first.id === 'wind-god-summon') checkWindDraws(first.gameplayDraws, check)
    const expected = new Map([
      ['confused-enemy-draws-self', [35, 6]],
      ['confused-enemy-strikes-ally', [54, 80]],
      // Seed 1, after 3 queue, 48 displacement, 2 damage and 1 growth draws.
      ['wind-god-summon', [31, 68]],
      ['steal-item', [35]],
    ]).get(first.id)
    if (expected) {
      check(
        'Game post-battle script random draws',
        expected,
        first.rewardDraws
          .filter(({ purpose }) => purpose === 'battle-script-chance')
          .map(({ value }) => 1 + Math.floor(value * 100)),
      )
      check(
        'settlement growth random draws',
        first.rewardDraws.filter(({ purpose }) => purpose !== 'battle-script-chance'),
        second.rewardDraws,
      )
    } else {
      check('settlement growth random draws', first.rewardDraws, second.rewardDraws)
    }
  }
  return {
    case: first.id,
    firstEngine: first.trace.engine,
    secondEngine: second.trace.engine,
    first: first.trace.runId,
    second: second.trace.runId,
    findings,
    observations,
  }
}

function checkProfile(report, engine, selector) {
  assertTrialProfile(report, engine, selector, `q2-status-${engine}-verify`, 2)
  assert.equal(report.profile, 'verify')
  assert.equal(report.counter, 'none')
}

async function readTrialCases(absolute, report, scenarios, engine, prepare) {
  assertTrialOrder(report, scenarios)
  const runs = []
  for (const [index, result] of report.cases.entries()) {
    const scenario = scenarios[Math.floor(index / 2)]
    const configured = prepare(scenario)
    assert.equal(result.id, scenario.id)
    const { trace, players: initialPlayers } = await readTrialTrace(
      absolute,
      engine,
      result,
      configured,
      scenario.seed,
    )
    const inputs = report.actions.filter(({ context }) => context === result.runId)
    const lastAction = trace.actions.at(-1).order
    const gameplayDraws = trace.randomDraws.filter(({ order }) => order < lastAction).map(rng)
    const rewardDraws = trace.randomDraws.filter(({ order }) => order > lastAction).map(rng)
    const rules = checkStatusRules(trace, scenario, configured, inputs, result.silenceMenuProbe)
    runs.push({
      id: scenario.id,
      trace,
      inputs,
      initialPlayers,
      gameplayDraws,
      rewardDraws,
      rules,
      binding: result.trace,
    })
  }
  return runs
}

async function readReport(path, engine, selector, scenarios, prepare, commonSources) {
  const absolute = resolve(path)
  const { value: report, sha256 } = await readEvidenceArtifact(dirname(absolute), {
    path: basename(absolute),
  })
  checkProfile(report, engine, selector)
  await checkTrialSources(repoRoot, report, entry, commonSources)
  const runs = await readTrialCases(absolute, report, scenarios, engine, prepare)
  return { report: absolute, sha256, revision: report.revision, engine, runs }
}

export async function compareStatusReports(gamePath, reforgePath, selector) {
  const scenarios = battleStatusCases(selector)
  const { prepare, sourcesFor } = await readBattleStatusSources(repoRoot)
  const { judgeRevision, judgeHashes } = await identifyBattleJudge(repoRoot, judge)
  const sources = await sourcesFor(scenarios)
  const [game, reforge] = await Promise.all([
    readReport(gamePath, 'game', selector, scenarios, prepare, sources),
    readReport(reforgePath, 'reforge', selector, scenarios, prepare, sources),
  ])
  assert.equal(game.revision, reforge.revision, 'two recordings use different producer revisions')
  const paired = game.runs.map((run, index) => comparePair(run, reforge.runs[index]))
  const repeated = [game, reforge].flatMap(({ engine, runs }) =>
    runs
      .filter((_, index) => index % 2 === 0)
      .map((run, index) => ({
        engine,
        ...comparePair(run, runs[index * 2 + 1]),
      })),
  )
  const engines = [game, reforge].map(({ runs, ...report }) => ({
    ...report,
    runs: runs.map(({ id, trace, gameplayDraws, rewardDraws, rules, binding }) => ({
      id,
      runId: trace.runId,
      trace: binding,
      gameplayDraws: gameplayDraws.length,
      rewardDraws,
      ...rules,
    })),
  }))
  const findings = [
    ...engines.flatMap(({ engine, runs }) =>
      runs.flatMap(({ runId, findings: problems }) =>
        problems.map((problem) => ({ engine, runId, ...problem })),
      ),
    ),
    ...paired.flatMap(({ first, findings: problems }) =>
      problems.map((problem) => ({ runId: first, ...problem })),
    ),
    ...repeated.flatMap(({ engine, first, findings: problems }) =>
      problems.map((problem) => ({ engine, runId: first, ...problem })),
    ),
  ]
  return {
    schemaVersion: 1,
    selector,
    producerRevision: game.revision,
    judgeRevision,
    judgeHashes,
    status: findings.length ? 'rejected' : 'passed',
    engines,
    paired,
    repeated,
    findings,
  }
}

if (isDirectCommand(import.meta.url)) {
  const [selector, game, reforge, path] = process.argv.slice(2)
  assert(
    selector && game && reforge && path && process.argv.length === 6,
    'usage: node scripts/e2e/battle-status-compare.mjs SELECTOR GAME_REPORT REFORGE_REPORT NEW_OUTPUT',
  )
  const result = await compareStatusReports(game, reforge, selector)
  const receipt = await writeEvidenceArtifact(dirname(resolve(path)), basename(path), result)
  console.log(
    JSON.stringify({ ...receipt, status: result.status, findings: result.findings.length }),
  )
  if (result.status !== 'passed') process.exitCode = 1
}
