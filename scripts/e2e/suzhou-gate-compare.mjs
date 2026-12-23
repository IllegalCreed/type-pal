import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { foxSource, inspectFoxRecording } from './suzhou-fox-compare.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'
import { gateDialogue } from './suzhou-gate-dialogue.mjs'
import { auditGateDraws } from './suzhou-gate-draws.mjs'
import { GATE_END, GATE_STEP, readGateStart } from './suzhou-gate-route.mjs'
import { gateAudio, gateState } from './suzhou-gate-state.mjs'
import { verifyGateWalk } from './suzhou-gate-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const fragment = '036'
export async function gateSource() {
  const events = await read('data/extracted/events/all.json')
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's047', first: 9461, last: 9471 },
    { scene: 's047', first: 9452, last: 9460, initialSlot: 'top' },
    { scene: 's047', first: 9659, last: 9661 },
    { scene: 's048', first: 10713, last: 10747 },
  ])
  assert.equal(groups.length, 11)
  const source = { commands, groups, atlas: new Map(), scenes: {}, definitions: {}, terrain: {} }
  for (const id of ['s047', 's048']) {
    const scene = await read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)
    source.scenes[id] = scene
    source.definitions[id] = await read(`projects/pal/content/scenes/${id}.json`)
    source.terrain[scene.mapNum] = await read(`data/extracted/data/tilemap/${scene.mapNum}.json`)
  }
  for (const id of ['locale', 'items']) source[id] = await read(`projects/pal/content/${id}.json`)
  return source
}

export function readGateRecording(path, engine, source, findings) {
  return readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-gate',
    traceConfig: 'scripts/e2e/suzhou-gate.config.mts',
    start: FOX_END,
    end: GATE_END,
    startEvent: 'fox-defeated-control',
    endEvent: 'forest-farewell-control',
    freshStep: GATE_STEP,
    freshFacing: 'down',
    maps: { s047: 'map-043', s048: 'map-045' },
    readStart: readGateStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyGateWalk,
  })
}
export function inspectGateEvidence(ctx, source) {
  const { r, side, steps, rows } = ctx
  if (r.engine === 'reforge') verifyWorldCadence(ctx.story)
  const state = gateState(ctx)
  const { music, tracks, sounds } = gateAudio(ctx)
  const { pages, dialogues, witnesses, fades } = gateDialogue(ctx, source)
  const { shared, witnesses: actors, ...cast } = auditGateDraws(ctx, source)
  const key = rows.find((f) => f.atMs >= r.keyMenu.marker.atMs)
  assert(key && key.atMs <= steps.menu.at(-1).atMs + 30)
  const points = [...witnesses, ...actors, { id: 'key-selected', frame: key.id }].toSorted(
    (a, b) => a.frame - b.frame,
  )
  assert.equal(new Set(points.map((p) => p.id)).size, points.length)
  return {
    shared: { ...shared, state, music, dialogues },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      state,
      tracks,
      sounds,
      fades,
      battle: { pages: [] },
      witnesses: points,
    },
  }
}
export async function inspectGateRecording(path, engine, source, findings) {
  const ctx = await readGateRecording(path, engine, source, findings)
  if (ctx.r.mode !== 'continuous' && ctx.r.predecessor.rebuilt) {
    const { predecessor } = ctx.r
    const prior = await inspectFoxRecording(predecessor.report, engine, await foxSource(), findings)
    assert.equal(prior.side.originals[0].sha256, predecessor.reportSha256)
  }
  return inspectGateEvidence(ctx, source)
}
export async function compareSuzhouGate(game, reforge) {
  return compareSuzhouPair(fragment, game, reforge, await gateSource(), inspectGateRecording)
}
