import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { assertActorRecording } from '../actor-recording-contract.mjs'
import { repoRoot } from '../browser-journey.mjs'
import { assertDependencyClosure, recordingDependencies } from '../evidence-dependencies.mjs'
import { displayRows, inspectDraws } from '../inn-ambush-compare.mjs'
import { inspectOrdinaryPlayerStride, inspectStoryWalkCycle } from '../ordinary-player-stride.mjs'
import { assertNoUnplannedYield } from '../route-yield.mjs'
import { inspectStoryActorDraws } from '../story-actor-draws.mjs'

export function resources(payload) {
  const state = payload.gs ?? payload.world
  return {
    money: state.dwCash ?? state.money,
    inventory: Object.fromEntries(
      state.inventory.filter((x) => x.count > 0).map((x) => [String(x.itemId), x.count]),
    ),
  }
}

export async function inspectBranchEvidence(record, story, fresh, ids, findings) {
  const { report, engine, rendered } = record
  const { dependencies } = report
  assert.equal(dependencies.definition.entry, 'scripts/e2e/side-stories/play.mjs')
  assert.equal(dependencies.definition.traceConfig, `scripts/e2e/side-stories/${engine}.config.mts`)
  assert.deepEqual(report.hashes, dependencies.hashes)
  assertDependencyClosure(
    dependencies,
    await recordingDependencies(repoRoot, dependencies.definition),
  )
  for (const trace of [story, fresh]) {
    assertActorRecording(trace, engine)
    assertNoUnplannedYield(trace, engine)
  }
  const rows = displayRows(rendered, {
    startAtMs: report.storyStart,
    endAtMs: rendered.frames.at(-1).atMs,
  })
  const issue = (name, row, detail = {}) =>
    findings.push({ engine, issue: name, frame: row?.id, ...detail })
  inspectStoryActorDraws(rows, story, engine, issue)
  for (const inspect of [inspectStoryWalkCycle, inspectOrdinaryPlayerStride]) {
    for (const f of inspect(report, story, rendered).findings) findings.push({ engine, ...f })
  }
  const scenes = {}
  for (const id of ids) {
    const path = `data/extracted/data/scene/${id}.json`
    assert(report.hashes[path])
    scenes[`s0${id}`] = JSON.parse(await readFile(resolve(repoRoot, path)))
  }
  const maps = Object.fromEntries(
    Object.entries(scenes).map(([id, scene]) => [
      id,
      `map-${String(scene.mapNum).padStart(3, '0')}`,
    ]),
  )
  await inspectDraws(rows, story, new Map(), issue, maps)
  const keys = story.inputs
    .filter((e) => e.atMs >= report.storyStart && e.atMs <= report.storyEnd && e.type === 'keydown')
    .map((e) => e.key)
  assert.deepEqual(
    keys,
    report.actions
      .filter((a) => a.scope === 'story' && a.context !== 'terminal-restore' && a.kind !== 'up')
      .map((a) => a.key),
  )
  return { rows, scenes, keys }
}
