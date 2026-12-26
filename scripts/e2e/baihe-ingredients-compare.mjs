import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { ingredientsDraws } from './baihe-ingredients-draws.mjs'
import {
  INGREDIENTS_END,
  INGREDIENTS_STEP,
  readIngredientsStart,
} from './baihe-ingredients-route.mjs'
import { ingredientsState, verifyWalk } from './baihe-ingredients-state.mjs'
import { inspectPrescription, prescriptionSource } from './baihe-prescription-compare.mjs'
import { PRESCRIPTION_END } from './baihe-prescription-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const maps = { s049: 'map-046', s052: 'map-047', s048: 'map-045', s051: 'map-048' }
const read = async (name) => JSON.parse(await readFile(new URL(`../../${name}`, import.meta.url)))
export async function ingredientsSource() {
  const { commands } = (await read('data/extracted/events/all.json')).segments.find(
    (s) => s.name === 'all',
  )
  const groups = sourceDialogueGroups(commands, [
    { scene: 's051', first: 9825, last: 9844, initialSlot: 'top' },
    { scene: 's051', first: 9845, last: 9849, initialSlot: 'top' },
    { scene: 's048', first: 10433, last: 10438, initialSlot: 'top' },
    { scene: 's052', first: 10831, last: 10836, initialSlot: 'top' },
    { scene: 's052', first: 10837, last: 10840, initialSlot: 'top' },
    { scene: 's052', first: 10841, last: 10842, initialSlot: 'top' },
    { scene: 's052', first: 10281, last: 10285, initialSlot: 'top' },
    { scene: 's052', first: 10289, last: 10291, initialSlot: 'top' },
    { scene: 's052', first: 10297, last: 10299, initialSlot: 'top' },
  ])
  assert.equal(groups.length, 12)
  // Consecutive script addresses belong to separate visits, with two
  // intervening map transfers and fishing between borrowing and returning.
  groups[4].visit = 2
  const source = {
    commands,
    groups,
    atlas: new Map(),
    scenes: {},
    definitions: {},
    terrain: {},
    locale: await read('projects/pal/content/locale.json'),
  }
  for (const id of Object.keys(maps)) {
    const scene = await read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)
    source.scenes[id] = scene
    source.definitions[id] = await read(`projects/pal/content/scenes/${id}.json`)
    source.terrain[scene.mapNum] = await read(`data/extracted/data/tilemap/${scene.mapNum}.json`)
  }
  return source
}

export async function inspectIngredients(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment: '039',
    entry: 'baihe-ingredients',
    traceConfig: 'scripts/e2e/baihe-ingredients.config.mts',
    start: PRESCRIPTION_END,
    end: INGREDIENTS_END,
    startEvent: 'courtyard-solo-control',
    endEvent: 'six-spirit-pill-control',
    freshStep: INGREDIENTS_STEP,
    freshFacing: 'right',
    maps,
    readStart: readIngredientsStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk,
  })
  const { r, story, fresh, side, steps, recording } = ctx
  if (r.predecessor?.rebuilt) {
    const prior = await inspectPrescription(
      r.predecessor.report,
      engine,
      await prescriptionSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const state = ingredientsState(ctx)
  const tracks = recording.events.filter(
    (e) => e.kind.startsWith('music-') || e.kind.startsWith('sfx-'),
  )
  const intro =
    engine === 'game'
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : []
  assert.deepEqual(
    tracks.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    [...intro, ['music-start', 12]].map((pair) => [...pair, 'running']),
  )
  for (const row of [...ctx.rows, ...ctx.reloaded]) assert.equal(asset(row.effects.music), 12)
  assert.deepEqual(
    tracks.filter((e) => e.kind.startsWith('sfx-')).map((e) => [e.kind, e.asset, e.cue, e.context]),
    [
      ['sfx-request', 14, 1, undefined],
      ['sfx-start', 14, 1, 'running'],
    ],
  )
  const { shared, ...visual } = ingredientsDraws(ctx, source)
  return {
    shared: { ...shared, state },
    side: { ...side, ...visual, steps: steps.steps, state, tracks, battle: { pages: [] } },
  }
}

export async function compareBaiheIngredients(game, reforge) {
  return compareSuzhouPair('039', game, reforge, await ingredientsSource(), inspectIngredients)
}
