import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { checkBattleCapture } from '../battle-capture.mjs'
import { assertBattleRevision } from '../battle-recording-revision.mjs'
import { assertInputInterval, assertSlotOne, checkLogicAdvances } from '../battle-world-inputs.mjs'
import { repoRoot, sha256 } from '../browser-journey.mjs'
import { readEvidenceArtifact } from '../evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from '../evidence-dependencies.mjs'
import { assertInputLedger } from '../input-ledger.mjs'
import { departingPosition, observesForeground } from './scenarios.mjs'

function assertTimeline(actions, origin) {
  assert(Number.isFinite(origin) && origin > 0, 'missing page time origin')
  let ready = origin - 2
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    ready = assertInputInterval(action, ready)
    if (action.kind === 'press') continue
    // The committed move can release a hold before Playwright acknowledges
    // keydown. The next move still waits for both promises.
    const release = actions[++i]
    assert.deepEqual(
      [action.kind, release?.kind, release?.phase, release?.key],
      ['down', 'up', action.phase, action.key],
      'one held step per movement',
    )
    ready = Math.max(ready, assertInputInterval(release, action.atMs))
  }
}

function storyInputs(actions, engine) {
  const game = engine === 'game'
  const start = actions.findIndex((a) => a.scope === 'story')
  assert(start > 0, 'expected boundary keys before the story')
  const boundary = actions.slice(0, start)
  if (game) assertSlotOne(boundary)
  else
    assert.deepEqual(
      boundary.map((a) => [a.scope, a.phase, a.kind, a.key]),
      [['boundary', 'bootstrap', 'press', 'KeyD']],
      'Reforge audio gesture',
    )
  const story = actions.slice(start)
  assert(
    story.every((a) => a.scope === 'story'),
    'boss story scope',
  )
  return story
}

function assertPresses(story, game, spec, source, raw) {
  const confirm = game ? 'Space' : 'Enter'
  const dialogue = new Set(['before-dialogue', 'after-dialogue', 'settlement'])
  if (spec.interact || source.tian) dialogue.add('interact')
  if (spec.revisit) dialogue.add('revisit-dialogue')
  if (source.tian) dialogue.add('open-jar-confirm')
  const finished = raw.events.find(({ kind }) => kind === 'battle-finished')
  assert(finished, 'missing battle finish')
  const selection = new Set([confirm, 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'Escape'])
  if (game) selection.add('KeyE')
  else selection.add('ArrowDown')
  for (const { phase, kind, key, atMs } of story) {
    if (kind !== 'press') continue
    if (dialogue.has(phase)) {
      assert.equal(key, confirm, 'boss dialogue key')
      // The palace can show another pre-battle prompt after the first victory.
      // Allow for the page's fractional time origin and integral host receipts.
      const sinceFinish = atMs - raw.timeOrigin - finished.atMs
      if (phase === 'after-dialogue')
        assert(sinceFinish >= -2, 'post-battle dialogue before finish')
      if (!source.serial && phase === 'before-dialogue')
        assert(sinceFinish <= 2, 'pre-battle dialogue after finish')
    } else if (phase === 'battle-select') assert(selection.has(key), 'battle selection key')
    else if (source.tian && phase === 'open-jar-highlight') assert.equal(key, 'ArrowRight')
    else if (spec.sceneRoute?.item && phase === 'item-entrance-menu')
      assert(
        game ? key === 'KeyE' : ['Escape', 'Enter', 'ArrowDown'].includes(key),
        'item menu key',
      )
    else if (spec.sceneRoute?.item && phase === 'item-entrance-use') assert.equal(key, 'Enter')
    else assert.fail(`unexpected boss input phase: ${phase}`)
  }
}

export async function readBossRecording(path, report, engine, spec, source) {
  const game = engine === 'game'
  assert.equal(report.engine, engine)
  assert.equal(report.fragment, spec.id)
  assert.deepEqual(report.input, spec)
  assert.equal(report.status, 'passed', report.failure)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.cleanupErrors ?? [], [])
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.name, `q2-${spec.id}-${engine}-${report.profile}`)
  assert.match(report.revision, /^(?!0{40}$)[0-9a-f]{40}$/u, 'invalid boss recording revision')
  assert.deepEqual(report.hashes, report.dependencies.hashes, 'recording hashes')
  assert.deepEqual(report.contexts, [
    ...(game ? [{ label: 'canonical-boot', initialDatabases: [] }] : []),
    { label: spec.id, initialDatabases: [] },
  ])
  assert.equal(report.cases.length, 1, 'one boss case')
  const [run] = report.cases
  assert.equal(run.context, spec.id, 'boss case context')
  assert.equal(report.save.path, 'input.json')
  assert.equal(run.raw.path, 'trace.json')
  if (!game) assert.equal(run.slotReadback.path, 'readback.json')
  if (observesForeground(spec)) assert.equal(run.renderedDialogue.path, 'rendered-dialogue.json')
  const { bootSHA, ...predecessor } = report.predecessor
  if (game) assert.match(bootSHA, /^[0-9a-f]{64}$/u, 'canonical boot digest')
  else assert.equal(bootSHA, undefined)
  assert.deepEqual(predecessor, {
    kind: 'canonical-world-save-fixture',
    path: 'input.json',
    sha256: report.save.sha256,
    byteLength: report.save.byteLength,
  })
  const read = async (ref) => {
    const binding = await readEvidenceArtifact(dirname(path), ref)
    assert.equal(binding.binding.status, 'verified')
    return binding.value
  }
  const [saved, raw] = await Promise.all([read(report.save), read(run.raw)])
  const { actions } = report
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: actions.length })
  assertInputLedger(actions, { requireReceipts: true })
  assert(
    actions.every((action) => action.context === spec.id),
    'boss input context',
  )
  assertTimeline(actions, raw.timeOrigin)
  assertPresses(storyInputs(actions, engine), game, spec, source, raw)
  checkLogicAdvances(actions, engine)
  if (report.profile === 'capture') {
    await checkBattleCapture(
      dirname(path),
      report,
      {
        event: 'before-world-boss-contact',
        scene: spec.entrance?.scene ?? spec.sceneRoute?.checkpoint ?? spec.scene,
        grid: spec.entrance?.start ?? spec.revisit?.checkpoint ?? spec.start,
      },
      captureEnd(spec, run),
    )
  } else assert.equal(report.media, undefined, 'unexpected capture in verify run')
  return { run, read, saved, raw }
}

function captureEnd(spec, run) {
  const { handoff, scriptedReturn, finale } = spec.world
  const { scene } = spec
  if (finale) return { event: 'world-boss-ending-handoff', scene, world: run.returned.state }
  if (handoff || scriptedReturn)
    return {
      event: handoff ? 'world-boss-scene-handoff' : 'world-boss-scripted-return',
      scene: handoff?.scene ?? scene,
      world: run.returned.state,
    }
  return {
    event: 'world-boss-departure',
    scene,
    grid: departingPosition(spec),
    world: run.departure.state,
  }
}

export async function checkBossSources(report, paths) {
  const recorded = report.dependencies
  const { definition } = recorded
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    [
      'scripts/e2e/boss-entrances/run.mjs',
      'scripts/e2e/boss-entrances/vite.config.mts',
      report.engine,
    ],
  )
  for (const name of paths)
    assert(definition.declared.includes(name), `missing boss source: ${name}`)
  const current = await recordingDependencies(repoRoot, definition)
  assertDependencyClosure(recorded, current)
  let change
  if (!isDeepStrictEqual(recorded.hashes, current.hashes)) {
    // The Dali comparison has one independently pinned, declared-only judge.
    // It cannot be part of an execution, capture or input group.
    const path = 'scripts/e2e/boss-entrances/dali-altar-presentation.mjs'
    assert.equal(report.fragment, 'dali-earth-beast', 'boss recording sources changed')
    assert.deepEqual(
      Object.keys(current.groups).filter((group) => current.groups[group].includes(path)),
      ['declared'],
    )
    const original = execFileSync('git', ['show', `${report.revision}:${path}`], { cwd: repoRoot })
    assert.equal(sha256(original), recorded.hashes[path])
    assert.deepEqual({ ...recorded.hashes, [path]: current.hashes[path] }, current.hashes)
    change = { path, recorded: recorded.hashes[path], rechecked: current.hashes[path] }
  }
  assertBattleRevision(
    repoRoot,
    report.revision,
    Object.keys(current.hashes).filter((path) => path !== change?.path),
  )
  return change
}
