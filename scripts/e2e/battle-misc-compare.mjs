import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { battleFoundationScenario, battleLaunchSpec } from './battle-foundation-scenarios.mjs'
import { battleMiscSources } from './battle-misc-sources.mjs'
import { projectBattleBusinessTrace, validateRecording } from './battle-trace-contract.mjs'
import { repoRoot } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertDependencyClosure,
  hashRepositoryFiles,
  recordingDependencies,
} from './evidence-dependencies.mjs'
import { assertInputLedger } from './input-ledger.mjs'

const [gamePath, reforgePath, gameCapture, reforgeCapture, ...extra] = process.argv.slice(2)
assert(
  gamePath && reforgePath && Boolean(gameCapture) === Boolean(reforgeCapture) && !extra.length,
  'usage: battle-misc-compare.mjs GAME_VERIFY REFORGE_VERIFY [GAME_CAPTURE REFORGE_CAPTURE]',
)
const scenario = battleFoundationScenario('party-lanterns')
const spec = battleLaunchSpec(scenario)
const party = spec.party.map(({ id }) => id)
const [first, next, last] = spec.enemies.map(({ id }) => id)
const expectedTargets = [last, first, next]

const sources = await battleMiscSources(repoRoot, spec.party.slice(0, 2))

async function checkSources(report, engine) {
  const { definition } = report.dependencies
  assert.equal(definition.entry, 'scripts/e2e/battle-misc.mjs')
  assert.equal(definition.packageName, engine)
  assert.equal(definition.traceConfig, 'scripts/e2e/battle-misc.config.mts')
  const declared = new Set(definition.declared)
  for (const path of sources) assert(declared.has(path), `missing status input: ${path}`)
  const current = await recordingDependencies(repoRoot, definition)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, current.hashes, 'misc source bytes changed')
  assert.deepEqual(
    report.dependencies.hashes,
    current.hashes,
    'misc dependency source bytes changed',
  )
}

function checkInputs(report, engine) {
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(
    report.inputExecution,
    { status: 'passed', actions: report.actions.length },
    'input execution receipt missing or inconsistent',
  )
  const ids = report.runs.map(({ runId }) => runId)
  for (const action of report.actions)
    assert(
      action.phase === 'battle' &&
        action.scope === 'story' &&
        action.kind === 'press' &&
        ids.includes(action.context),
      'unbound misc input',
    )

  // Game remembers the status row. Reforge reopens the menu at row zero.
  const route = [
    'Enter',
    'ArrowRight',
    'ArrowRight',
    'Enter',
    'ArrowDown',
    'Enter',
    'ArrowUp',
    'Enter',
    'ArrowRight',
    'Escape',
    'ArrowDown',
    'Enter',
    ...(engine === 'game' ? ['ArrowDown'] : []),
    'Enter',
    'Enter',
  ]
  assert.deepEqual(
    report.actions.map(({ context, key }) => [context, key]),
    ids.flatMap((id) => route.map((key) => [id, key])),
    'misc menu input sequence differs',
  )
  for (const [i, id] of ids.entries()) {
    const end = (i + 1) * route.length
    assert.deepEqual(
      report.actions.slice(end - 2, end).map(({ step }) => step),
      ['enable sustained auto attack', 'confirm settlement'],
      `${id} auto attack and settlement`,
    )
  }
}

async function checkCapture(directory, report) {
  const { media } = report
  assert.equal(media.status, 'passed')
  assert.equal(report.fragment, 'q2-battle-misc')
  assert.deepEqual(report.predecessor, { kind: 'battle-fixture', setup: spec })
  assert.equal(media.engine, report.engine)
  assert.equal(media.revision, report.revision)
  assert.equal(media.fragment, report.fragment)
  assert.deepEqual(media.input, report.predecessor)
  assert.deepEqual(media.sources, report.hashes)
  assert.equal(media.semanticStart.event, 'battle-fixture-ready')
  assert.equal(media.semanticEnd.event, 'battle-result')

  // The archive may move. Bind its own recording, never the original absolute path.
  assert.equal(basename(media.native.path), 'story.webm')
  const hashes = await hashRepositoryFiles(directory, ['story.webm'])
  assert.equal(hashes['story.webm'], media.native.sha256, 'native recording bytes changed')
}

async function readReport(path, engine, profile) {
  const directory = dirname(resolve(path))
  const reportArtifact = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = reportArtifact.value
  assert.equal(report.status, 'passed')
  assert.equal(report.lane, 'Q2')
  assert.match(report.revision, /^[a-f0-9]{40}$/u, 'invalid producer revision')
  assert.deepEqual(report.errors, [], 'recording errors')
  assert.equal(report.engine, engine)
  assert.equal(report.profile, profile)
  assert.deepEqual(report.fixture, spec)
  const count = profile === 'verify' ? 2 : 1
  assert.deepEqual(
    report.contexts,
    Array.from({ length: count }, (_, i) => ({
      label: `battle-misc-${i + 1}`,
      initialDatabases: [],
    })),
  )
  assert.equal(report.runs.length, count)
  checkInputs(report, engine)
  if (profile === 'capture') await checkCapture(directory, report)
  const runs = []
  for (const [i, run] of report.runs.entries()) {
    assert.equal(run.runId, report.contexts[i].label)
    const artifact = await readEvidenceArtifact(directory, run.trace)
    assert.equal(artifact.binding.status, 'verified')
    const { native, statusPaints } = artifact.value
    validateRecording(native, scenario)
    assert.equal(native.engine, engine)
    assert.equal(native.runId, run.runId)
    const business = projectBattleBusinessTrace(native)
    assert.deepEqual(business.start, scenario.expected.start)
    assert.deepEqual(business.terminal, scenario.expected.terminal)
    assert.deepEqual(
      business.commands,
      party.map((actorId) => ({
        turn: 1,
        actorId,
        kind: 'attack',
        targetId: last,
      })),
    )
    assert.deepEqual(
      business.actions.map(({ targetId }) => targetId),
      expectedTargets,
    )
    assert.deepEqual(
      statusPaints.map(({ id, hp, mp, portrait }) => ({ id, hp, mp, portrait })),
      spec.party.slice(0, 2).map((member, slot) => ({
        id: engine === 'game' ? member.gameRole : member.actorId,
        hp: member.hp,
        mp: scenario.expected.start.players[slot].mp,
        portrait: true,
      })),
    )
    const paintsBetweenCommands = [
      native.commands[0].atMs,
      ...statusPaints.map(({ atMs }) => atMs),
      native.commands[1].atMs,
    ]
    assert(paintsBetweenCommands.slice(1).every((at, index) => at > paintsBetweenCommands[index]))
    assert.deepEqual(
      run.status,
      statusPaints.map(({ hp, mp, portrait }, i) => ({ id: party[i], hp, mp, portrait })),
      'status summary differs from native draws',
    )
    assert.equal(run.before.statusOpen, false, 'status should be closed on entry')
    assert.equal(run.after.statusOpen, false, 'status did not resume command selection')
    assert.deepEqual(run.before.snapshot, scenario.expected.start, 'unexpected pre-status snapshot')
    const selected = run.before.selectingPlayerId
    assert.equal(selected, party[1])
    assert.equal(run.before.commandCount, 1)
    assert.equal(run.before.turn, 1)
    for (const key of ['selectingPlayerId', 'turn', 'commandCount', 'snapshot'])
      assert.deepEqual(run.after[key], run.before[key])
    assert.deepEqual(run.commands, business.commands)
    assert.deepEqual(
      run.performed,
      business.actions.map(({ turn, actorId, kind, targetId }) => ({
        turn,
        actorId,
        kind,
        targetId,
      })),
    )
    assert.equal(run.terminal, business.terminal.result)
    const random = native.randomDraws.map(({ index, purpose, value, queue, target }) => ({
      index,
      purpose,
      value,
      ...(queue && { queue }),
      ...(target && { target }),
    }))
    runs.push({ id: run.runId, nativeSha256: artifact.sha256, business, random })
  }
  await checkSources(report, engine)
  return {
    engine,
    profile,
    revision: report.revision,
    sha256: reportArtifact.sha256,
    runs,
    ...(profile === 'capture' && {
      nativeVideoSha256: report.media.native.sha256,
      status: report.media.status,
    }),
  }
}

const reports = await Promise.all([
  readReport(gamePath, 'game', 'verify'),
  readReport(reforgePath, 'reforge', 'verify'),
  ...(gameCapture
    ? [readReport(gameCapture, 'game', 'capture'), readReport(reforgeCapture, 'reforge', 'capture')]
    : []),
])
const [game, reforge] = reports
const reference = game.runs[0]
for (const report of reports) {
  assert.equal(report.revision, game.revision)
  if (report.profile === 'capture') assert.equal(report.status, 'passed')
  for (const run of report.runs) {
    assert.deepEqual(run.business, reference.business, `${report.engine}/${run.id} business`)
    assert.deepEqual(run.random, reference.random, `${report.engine}/${run.id} native draws`)
  }
}
console.log(
  JSON.stringify(
    {
      status: 'passed',
      revision: game.revision,
      fixture: spec.id,
      crossEnginePairs: 2,
      sameEngineRepeats: [game.engine, reforge.engine],
      statusPages: party.slice(0, 2),
      commands: reference.business.commands,
      performed: expectedTargets,
      terminal: reference.business.terminal,
      random: reference.random,
      inputs: reports.map(({ runs, ...report }) => ({
        ...report,
        nativeTraces: runs.map(({ id, nativeSha256 }) => ({ id, sha256: nativeSha256 })),
      })),
    },
    null,
    2,
  ),
)
