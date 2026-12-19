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
import { branchInputs } from './suzhou-branch-inputs.mjs'
import { suzhouSources } from './suzhou-sources.mjs'

export function resources(payload) {
  const state = payload.gs ?? payload.world
  return {
    money: state.dwCash ?? state.money,
    inventory: Object.fromEntries(
      state.inventory.filter((x) => x.count > 0).map((x) => [String(x.itemId), x.count]),
    ),
  }
}

export async function inspectBranchEvidence(record, story, fresh, spec, findings) {
  const { report, engine, rendered } = record
  const { dependencies } = report
  assert.equal(dependencies.definition.entry, 'scripts/e2e/side-stories/play.mjs')
  assert.equal(dependencies.definition.traceConfig, `scripts/e2e/side-stories/${engine}.config.mts`)
  assert.equal(dependencies.definition.packageName, engine, 'wrong recording runtime')
  assert.deepEqual(report.hashes, dependencies.hashes)
  for (const path of suzhouSources(spec))
    assert(Object.hasOwn(report.hashes, path), `unbound Suzhou source ${path}`)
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
  for (const id of spec.scenes) {
    const path = `data/extracted/data/scene/${Number(id.slice(1))}.json`
    scenes[id] = JSON.parse(await readFile(resolve(repoRoot, path)))
  }
  const maps = Object.fromEntries(
    Object.entries(scenes).map(([id, scene]) => [
      id,
      `map-${String(scene.mapNum).padStart(3, '0')}`,
    ]),
  )
  await inspectDraws(rows, story, new Map(), issue, maps)
  return { rows, scenes, ...branchInputs(report, story, fresh, spec) }
}
