import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { inspectArenaDialogue } from './suzhou-arena-dialogue.mjs'
import { auditArenaDraws } from './suzhou-arena-draws.mjs'
import { ARENA_END, ARENA_SCENES, ARENA_STEP, readArenaStart } from './suzhou-arena-route.mjs'
import { assertArenaSave, verifyFreshDialogue } from './suzhou-arena-state.mjs'
import { verifyArenaAudio, verifyArenaWalk } from './suzhou-arena-walk.mjs'
import { checkInteractiveWaits, visibleLines } from './suzhou-dialogue-ink.mjs'
import { verifyRebuiltJinyuan } from './suzhou-jinyuan-compare.mjs'
import { JINYUAN_END } from './suzhou-jinyuan-route.mjs'
import {
  compareSuzhouPair,
  readContinuousSuzhouRecording,
  readSuzhouRecording,
} from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name)))
const fragment = '028'
const maps = { s026: 'map-036', s025: 'map-026', s023: 'map-023', s032: 'map-031' }
const lastEvent = 'before-arena-greeting'
export async function arenaSource() {
  const [events, locale, ...originals] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    ...ARENA_SCENES.map((s) => read(`data/extracted/data/scene/${Number(s.slice(1))}.json`)),
  ])
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's026', first: 6969, last: 6990, initialSlot: 'bottom' },
    { scene: 's023', first: 6866, last: 6940, initialSlot: 'top' },
  ])
  const scenes = Object.fromEntries(ARENA_SCENES.map((id, i) => [id, originals[i]]))
  return { commands, locale, groups, scenes, atlas: new Map() }
}

// The clock may carry overshoot to the next wait. Check authored time and
// the first due frame separately so frame rounding can't hide a missing beat.
export function inspectArenaWaits(story, starts) {
  const expected = [
    [starts[0], [8, 1]],
    [starts[2], Array(12).fill(1)],
    [starts[4], [1, 4, 2, 1, 1, 1, 1, 1, 1, 6, 1, 1, 1, 1, 1]],
  ]
  return checkInteractiveWaits(story, expected)
}

export { visibleLines }

export function inspectArenaEvidence(ctx, source) {
  const { r, rows, reloaded, save, story, fresh, recording, steps, side } = ctx
  const { engine } = r
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    inspectArenaWaits(story, steps.starts)
  }
  const continuous = r.mode === 'continuous'
  const { contacts, music } = verifyArenaAudio(
    recording.events,
    engine,
    rows,
    continuous ? ctx.priorSide.battle.tracks : null,
  )
  const { pages, fades, witnesses } = inspectArenaDialogue(ctx, source)
  const {
    shared: movements,
    witnesses: gestures,
    ...cast
  } = auditArenaDraws(
    rows,
    reloaded,
    pages,
    source.commands,
    engine,
    story,
    source.scenes,
    fresh,
    r.hashes,
    continuous,
  )
  const state = assertArenaSave(engine, save)
  const { end } = r.markers
  return {
    shared: {
      contacts,
      music,
      ...movements,
      dialogues: pages.map((p) => [p.ids, p.slot, p.scene, p.camera, visibleLines(p.ink)]),
    },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      battle: { pages: [] },
      music,
      state,
      fades,
      witnesses: [...witnesses, ...gestures, { id: lastEvent, frame: end.frameId }],
    },
  }
}

export async function inspectArenaRecording(
  path,
  engine,
  source,
  findings,
  reader = readSuzhouRecording,
) {
  const ctx = await reader(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-arena',
    traceConfig: 'scripts/e2e/suzhou-arena.config.mts',
    start: JINYUAN_END,
    end: ARENA_END,
    startEvent: 'jinyuan-farewell-control',
    endEvent: lastEvent,
    freshStep: ARENA_STEP,
    freshFacing: 'left',
    maps,
    readStart: readArenaStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyArenaWalk,
    verifyFreshDialogue,
  })
  const continuous = reader === readContinuousSuzhouRecording
  assert.equal(ctx.r.mode === 'continuous', continuous)
  if (continuous) assert.equal(ctx.priorSide.engine, engine)
  else if (ctx.r.predecessor.rebuilt) {
    const prior = await verifyRebuiltJinyuan(ctx.r.predecessor.report)
    assert.equal(prior.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectArenaEvidence(ctx, source)
}
export async function compareSuzhouArena(gamePath, reforgePath) {
  return compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    await arenaSource(),
    inspectArenaRecording,
  )
}

export async function compareContinuousSuzhouArena(game, reforge) {
  return compareSuzhouPair(
    fragment,
    game,
    reforge,
    await arenaSource(),
    (input, engine, source, findings) =>
      inspectArenaRecording(input, engine, source, findings, readContinuousSuzhouRecording),
  )
}
