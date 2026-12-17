import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { publishBattleDialogue } from './battle-world-review-dialogue.mjs'
import { publishBattleSplit } from './battle-world-review-media.mjs'
import { savedPoses } from './battle-world-save-contract.mjs'
import { loadRevealBoundary } from './battle-world-save-report.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { recordingDependencies } from './evidence-dependencies.mjs'

const json = async (path) => JSON.parse(await readFile(path, 'utf8'))
const sha256 = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex')
function nativeVideoEnd(path) {
  const args = [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'packet=pts_time,duration_time',
    '-of',
    'json',
    path,
  ]
  const { packets } = JSON.parse(
    execFileSync('ffprobe', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }),
  )
  assert(packets.length > 0, 'native recording has no video frames')
  const end = packets.reduce(
    (latest, { pts_time, duration_time }) =>
      Math.max(latest, Number(pts_time) + Number(duration_time ?? 0)),
    0,
  )
  assert(Number.isFinite(end) && end > 0, 'invalid native video time')
  return end
}

function equipmentTimes(report, trace, videoEnd) {
  const first = report.actions.find(({ phase }) => phase === 'world-equip')
  const last = [...trace.paints, ...trace.equips, ...trace.removals].reduce(
    (latest, event) => Math.max(latest, event.atMs),
    -Infinity,
  )
  const started = report.media.browser.startedAt
  const inputSeconds = (first.atMs - trace.timeOrigin - started) / 1000
  const lastPresentedSeconds = (last - started) / 1000
  assert(inputSeconds >= 0 && lastPresentedSeconds > inputSeconds)
  assert(videoEnd - lastPresentedSeconds >= 0.5, 'equipment recording cuts off the final operation')
  return { inputSeconds, lastPresentedSeconds }
}

async function readSide({ comparison, reviewLoadReveal }, engine, relocatedReport) {
  const verified = comparison.engines ?? [comparison.game, comparison.reforge]
  const compare = verified.find((entry) => entry.engine === engine)
  assert(compare, `missing verified ${engine} capture`)
  const bossEntrance = comparison.kind === 'world-boss-entrance'
  const reportPath = resolve(relocatedReport ?? compare.path ?? compare.report)
  const reportSha256 = bossEntrance ? compare.reportSha256 : compare.sha256
  assert.equal(await sha256(reportPath), reportSha256)
  const report = await json(reportPath)
  assert.deepEqual(
    [report.engine, report.status, report.errors],
    [engine, 'passed', []],
    'capture identity',
  )
  assert.equal(report.revision, compare.revision, 'capture revision')
  if (!bossEntrance) assert.equal(report.revision, comparison.producerRevision, 'producer revision')
  assert.equal(report.cases.length, 1, 'one case per capture')
  if (bossEntrance && report.input.sceneRoute?.visits?.length)
    assert(compare.foregroundCoverage?.length, 'the foreground route needs a coverage receipt')
  let comparisonSourceChange
  if (compare.foregroundCoverage) {
    const root = fileURLToPath(new URL('../../', import.meta.url))
    const current = await recordingDependencies(root, report.dependencies.definition)
    const recorded = report.dependencies
    if (!isDeepStrictEqual(recorded, current)) {
      const path = 'scripts/e2e/boss-entrances/dali-altar-presentation.mjs'
      assert.equal(comparison.scenario, 'dali-earth-beast')
      // Its original bytes are pinned, and the real dependency groups prove
      // this checker did not participate in execution, recording or inputs.
      for (const sources of [recorded, current])
        assert.deepEqual(
          Object.keys(sources.groups).filter((group) => sources.groups[group].includes(path)),
          ['declared'],
        )
      assert.match(report.revision, /^[a-f0-9]{40}$/u)
      const original = execFileSync('git', ['show', `${report.revision}:${path}`], { cwd: root })
      assert.equal(createHash('sha256').update(original).digest('hex'), recorded.hashes[path])
      assert.deepEqual(
        { ...recorded, hashes: { ...recorded.hashes, [path]: current.hashes[path] } },
        current,
        'current execution sources differ from the recording',
      )
      comparisonSourceChange = {
        path,
        recorded: recorded.hashes[path],
        rechecked: current.hashes[path],
      }
    }
  }
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  const recording = resolve(dirname(reportPath), 'story.webm')
  assert.equal(await sha256(recording), report.media.native.sha256)
  const [run] = report.cases
  const videoEnd = nativeVideoEnd(recording)
  const identity = {
    engine,
    recording,
    recordingSha256: report.media.native.sha256,
    revision: report.revision,
    report: reportPath,
    reportSha256,
    videoEnd,
    ...(comparisonSourceChange && { comparisonSourceChange }),
  }
  const equipment = comparison.kind === 'world-equipment'
  const rawReference = equipment ? run.trace : run.raw
  if (equipment) {
    assert.equal(report.scenario, comparison.scenario)
    assert(!reviewLoadReveal, 'equipment footage starts with the first physical menu input')
    assert.deepEqual(rawReference, compare.runs[0].trace)
  }
  const {
    path: rawPath,
    value: raw,
    binding,
  } = await readEvidenceArtifact(dirname(reportPath), rawReference)
  assert.equal(binding.status, 'verified', 'capture requires an intact trace')
  if (equipment) return { ...identity, ...equipmentTimes(report, raw, videoEnd) }
  if (bossEntrance) {
    assert(!reviewLoadReveal && !comparison.failures.length)
    assert.deepEqual(rawReference, compare.raw)
    const { events } = raw
    const contact =
      events.find(({ kind }) => kind === 'entrance-trigger') ??
      events.find(({ kind }) => kind === 'trigger' || kind === 'item-trigger')
    const successor = events.find(({ kind }) => kind === 'successor-drawn')
    const scriptedReturn = events.find(({ kind }) => kind === 'scripted-return-drawn')
    const endingHandoff = events.find(({ kind }) => kind === 'ending-handoff')
    const directHandoff = successor && compare.clips.returnMs === successor.atMs
    const battleEnd = events.find(({ kind }) => kind === 'battle-finished')
    const returned =
      endingHandoff ??
      scriptedReturn ??
      (directHandoff ? successor : undefined) ??
      (successor
        ? events.find(
            ({ kind, order, scene, colors }) =>
              kind === 'world-drawn' &&
              order > battleEnd.order &&
              scene === (report.input.sceneRoute?.item ? report.input.scene : contact.scene) &&
              colors.some(([r, g, b]) => r || g || b),
          )
        : events.find(({ kind }) => kind === 'world-control'))
    assert(returned, `${engine} missing actual return frame`)
    const exit =
      endingHandoff ??
      scriptedReturn ??
      successor ??
      events.find(({ kind, order }) => kind === 'move' && order > returned.order)
    const { contactMs, returnMs, exitMs } = compare.clips
    assert.deepEqual([contact.atMs, returned.atMs, exit.atMs], [contactMs, returnMs, exitMs])
    const start = report.media.browser.startedAt
    const contactSeconds = (contactMs - start) / 1000
    const returnSeconds = (returnMs - start) / 1000
    const exitSeconds = (exitMs - start) / 1000
    assert(contactSeconds >= 0 && returnSeconds > contactSeconds)
    assert(
      scriptedReturn || directHandoff || endingHandoff
        ? exitSeconds === returnSeconds
        : exitSeconds > returnSeconds,
    )
    assert(videoEnd - exitSeconds >= 0.45, `${engine} recording cuts off the return to control`)
    return {
      ...identity,
      contactSeconds,
      returnSeconds,
      exitSeconds,
      ...(compare.foregroundCoverage && {
        coverage: compare.foregroundCoverage,
        startedAt: start,
        rawPath,
      }),
      ...(compare.dali && { rainPixels: compare.dali.rainPixels }),
      ...(compare.baiyue && { endingPixels: compare.baiyue.rainPixels }),
    }
  }
  const [verifiedRun] = compare.runs
  assert.deepEqual(
    rawReference,
    run.postBattleSave ? verifiedRun.nativeBattle : verifiedRun.raw,
    'combat trace',
  )
  if (run.postBattleSave) assert.deepEqual(run.postBattleSave.raw, verifiedRun.raw, 'save trace')
  const handoff = raw.native?.handoff ?? raw.handoff
  const contact =
    engine === 'game'
      ? handoff.find(({ stage }) => stage === 'contact')
      : raw.events.find(({ kind }) => kind === 'contact')
  assert(contact, 'missing real contact for split alignment')
  const started = report.media.browser.startedAt
  const contactSeconds = (contact.atMs - started) / 1000
  assert(contactSeconds >= 0 && contactSeconds < videoEnd, 'contact outside the native video')
  const returned = handoff.find(({ stage }) => stage === 'world-ready')
  assert(returned, 'missing actual world return')
  const returnSeconds = (returned.atMs - started) / 1000
  if (comparison.outcome)
    assert(
      videoEnd - returnSeconds >= 0.5,
      `${engine} recording must show the returned field for at least 500 ms`,
    )
  assert(
    returnSeconds > contactSeconds && returnSeconds < videoEnd,
    'world return outside recording',
  )
  let loadRevealSeconds
  if (reviewLoadReveal) {
    const reveal = verifiedRun.loadReveal?.[0]
    assert(run.postBattleSave && reveal, `missing ${engine} verified load reveal`)
    const boundary = loadRevealBoundary(run.postBattleSave.loadPaint, savedPoses[0].grid, engine)
    assert.deepEqual(reveal, boundary, 'load reveal must match the recorded paint sequence')
    loadRevealSeconds = (reveal.blackAtMs - started) / 1000
    assert(loadRevealSeconds >= 0 && loadRevealSeconds < videoEnd)
    assert(
      videoEnd - (reveal.readyAtMs - started) / 1000 >= 0.5,
      `${engine} recording ends before the loaded field can be reviewed`,
    )
  }
  return {
    ...identity,
    contactSeconds,
    returnSeconds,
    ...(loadRevealSeconds !== undefined && { loadRevealSeconds }),
  }
}

async function main(args) {
  const reviewLoadReveal = args.at(-1) === '--load-reveal'
  if (reviewLoadReveal) args.pop()
  const [comparisonPath, target, gameReport, reforgeReport] = args
  assert(
    comparisonPath && target && (args.length === 2 || args.length === 4),
    'usage: battle-world-review-split.mjs COMPARE OUTPUT [GAME_REPORT REFORGE_REPORT] [--load-reveal]',
  )
  assert(Boolean(gameReport) === Boolean(reforgeReport), 'supply both relocated reports')
  let comparison = await json(comparisonPath)
  assert.equal(comparison.status, 'passed')
  if (comparison.kind === 'world-boss-entrance') {
    const verifier = fileURLToPath(new URL('./boss-entrances/compare.mjs', import.meta.url))
    const original = [comparison.game, comparison.reforge]
    const paths = [gameReport, reforgeReport].map((relocated, i) =>
      resolve(relocated ?? original[i].report),
    )
    const replay = spawnSync(process.execPath, [verifier, comparison.scenario, ...paths], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    })
    if (replay.error) throw replay.error
    assert(replay.stdout, replay.stderr || 'the offline comparison produced no receipt')
    const recomputed = JSON.parse(replay.stdout)
    assert(
      replay.status === 0 && recomputed.status === 'passed',
      JSON.stringify(
        recomputed.failures.map(({ engine, phase, issue, path, cue, rows, error }) => ({
          engine,
          phase,
          issue,
          path,
          cue: cue ?? rows?.[0]?.id,
          error,
        })),
      ),
    )
    assert.deepEqual(
      [recomputed.game, recomputed.reforge].map(({ reportSha256 }) => reportSha256),
      original.map(({ reportSha256 }) => reportSha256),
      'recomputed evidence must be the same reports named by the original comparison',
    )
    comparison = { ...recomputed, recheckedBy: await sha256(verifier) }
  }
  const review = { comparison, reviewLoadReveal }
  const sides = await Promise.all([
    readSide(review, 'game', gameReport),
    readSide(review, 'reforge', reforgeReport),
  ])
  assert.equal(sides[0].revision, sides[1].revision, 'mixed capture revisions')

  if (sides.every(({ coverage }) => coverage)) {
    await publishBattleDialogue(comparison, sides, target)
    console.log(`${target} ${await sha256(target)}`)
  } else {
    const receipt = await publishBattleSplit(
      comparisonPath,
      sides,
      target,
      reviewLoadReveal ? 0.9 : 1.35,
    )
    console.log(`${target} ${receipt.sha256} ${receipt.media.format.duration}s`)
  }
}

if (isDirectCommand(import.meta.url)) await main(process.argv.slice(2))
