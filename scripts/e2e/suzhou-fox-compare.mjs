import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { caveInputs, caveSource } from './suzhou-cave-compare.mjs'
import { foxBattle } from './suzhou-fox-battle.mjs'
import { foxDialogue } from './suzhou-fox-dialogue.mjs'
import { auditFoxDraws } from './suzhou-fox-draws.mjs'
import { FOX_END, FOX_STEP, readFoxStart } from './suzhou-fox-route.mjs'
import { foxState } from './suzhou-fox-state.mjs'
import { verifyFoxWalk } from './suzhou-fox-walk.mjs'
import { guardianSource, inspectGuardianRecording } from './suzhou-guardian-compare.mjs'
import { GUARDIAN_END } from './suzhou-guardian-route.mjs'
import { caveBossMusic } from './suzhou-guardian-state.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const fragment = '035'
const assets = {
  fields: 'projects/pal/content/battle-fields.json',
  battleSprites: 'projects/pal/content/battle-sprites.json',
}
export async function foxSource() {
  const source = await caveSource()
  const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name)))
  source.scenes.s047 = await read('data/extracted/data/scene/47.json')
  source.definitions.s047 = await read('projects/pal/content/scenes/s047.json')
  source.terrain[43] = await read('data/extracted/data/tilemap/43.json')
  for (const [key, name] of Object.entries(assets)) source[key] = await read(name)
  source.groups = sourceDialogueGroups(source.commands, [
    { scene: 's041', first: 9495, last: 9497 },
    { scene: 's047', first: 9417, last: 9423, initialSlot: 'top' },
    { scene: 's047', first: 9498, last: 9548, initialSlot: 'top' },
    { scene: 's047', first: 9559, last: 9589 },
  ])
  return source
}

export function inspectFoxEvidence(ctx, source) {
  const { r, story, steps, side } = ctx
  for (const name of Object.values({ ...caveInputs, ...assets })) {
    assert(
      r.dependencies.definition.declared.includes(name) && r.hashes[name],
      `missing fox input ${name}`,
    )
  }
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const state = foxState(ctx, source)
  const { music, tracks } = caveBossMusic(ctx, source, 9550)
  const { pages, notice, dialogues } = foxDialogue(ctx, source)
  const { shared, witnesses, ...cast } = auditFoxDraws(ctx, source)
  const battle = foxBattle(ctx, source)
  const points = [
    ...witnesses,
    ...pages.map(({ ids, frame }) => ({ id: `page-${ids[0]}`, frame })),
    { id: 'stone-key', frame: notice.frame },
    { id: 'stone-key-clear', frame: notice.clear },
    ...battle.witnesses,
  ].toSorted((a, b) => a.frame - b.frame)
  assert.equal(new Set(points.map((p) => p.id)).size, points.length)
  return {
    shared: { ...shared, state, music, dialogues, ...battle.shared },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      state,
      tracks,
      notice,
      battle: { ...battle.side, pages: [] },
      witnesses: points,
    },
  }
}

export async function inspectFoxRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-fox',
    traceConfig: 'scripts/e2e/suzhou-fox.config.mts',
    start: GUARDIAN_END,
    end: FOX_END,
    startEvent: 'guardian-defeated-control',
    endEvent: 'fox-defeated-control',
    freshStep: FOX_STEP,
    freshFacing: 'left',
    maps: { s041: 'map-131', s047: 'map-043' },
    readStart: readFoxStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyFoxWalk,
  })
  if (engine === 'reforge' && ctx.r.mode !== 'continuous') {
    const { predecessor } = ctx.r
    const prior = await inspectGuardianRecording(
      predecessor.report,
      engine,
      await guardianSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, predecessor.reportSha256)
  }
  return inspectFoxEvidence(ctx, source)
}

export async function compareSuzhouFox(gamePath, reforgePath) {
  return compareSuzhouPair(fragment, gamePath, reforgePath, await foxSource(), inspectFoxRecording)
}
