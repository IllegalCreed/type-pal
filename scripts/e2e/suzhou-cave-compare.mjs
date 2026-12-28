import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { auditCaveDraws } from './suzhou-cave-draws.mjs'
import { compareCavePursuit } from './suzhou-cave-pursuit-pair.mjs'
import { CAVE_END, CAVE_SCENES, CAVE_STEP, readCaveStart } from './suzhou-cave-route.mjs'
import { checkCaveSave, verifyFreshDialogue } from './suzhou-cave-state.mjs'
import { verifyCaveWalk } from './suzhou-cave-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { inspectXiaohuiRecording, xiaohuiSource } from './suzhou-xiaohui-compare.mjs'
import { XIAOHUI_END } from './suzhou-xiaohui-route.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const fragment = '033'
export const caveInputs = {
  positions: 'data/extracted/data/enemy-pos.json',
  items: 'projects/pal/content/items.json',
  expTable: 'data/extracted/data/level-up-exp.json',
  magicTable: 'data/extracted/data/level-up-magic.json',
  actors: 'projects/pal/content/actors.json',
  skills: 'projects/pal/content/skills.json',
  enemies: 'projects/pal/content/enemies.json',
  teams: 'projects/pal/content/enemy-teams.json',
  locale: 'projects/pal/content/locale.json',
}
export async function caveSource(
  visits = CAVE_SCENES,
  dialogue = [{ scene: 's041', first: 9472, last: 9476 }],
) {
  const events = await read('data/extracted/events/all.json')
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, dialogue)
  const source = { scenes: {}, definitions: {}, terrain: {} }
  for (const s of visits) {
    const original = await read(`data/extracted/data/scene/${Number(s.slice(1))}.json`)
    source.scenes[s] = original
    source.definitions[s] = await read(`projects/pal/content/scenes/${s}.json`)
    source.terrain[original.mapNum] = await read(
      `data/extracted/data/tilemap/${original.mapNum}.json`,
    )
  }
  for (const [name, path] of Object.entries(caveInputs)) source[name] = await read(path)
  for (const scene of new Set(groups.map((g) => g.scene))) {
    const selected = groups.filter((g) => g.scene === scene && g.speaker)
    if (selected.length) bindActorTitles(source, scene, selected)
  }
  return { ...source, commands, groups, atlas: new Map() }
}

// Actor-bound cues publish an actor name key (or an explicit override).
// Anchor each one to its authored scene and message, while preserving the
// original title text and the exact observed key as separate assertions.
function bindActorTitles(source, scene, groups) {
  function visit(value) {
    if (!value || typeof value !== 'object') return
    if (value.kind === 'dialog' && value.cue.identity.kind === 'actor') {
      const { identity, rows } = value.cue
      for (const g of groups) {
        if (g.rows[0].id !== rows[0].text) continue
        const actor = source.actors.find((a) => a.id === identity.actor)
        assert(actor, `unknown speaker ${identity.actor}`)
        const key = identity.speakerOverride ?? actor.name
        assert.equal(source.locale[key], g.speaker)
        if (g.speakerKey) assert.equal(g.speakerKey, key)
        g.speakerKey = key
      }
    } else for (const child of Object.values(value)) visit(child)
  }
  visit(source.definitions[scene])
}
export function inspectCaveEvidence(ctx, source) {
  const { r, story, side, steps } = ctx
  for (const name of Object.values(caveInputs)) {
    assert(
      r.dependencies.definition.declared.includes(name) && r.hashes[name],
      `missing cave input ${name}`,
    )
  }
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const { shared, music, gestures, cast } = auditCaveDraws(ctx, source)
  const { encounters, receipts, witnesses } = verifyCaveBattles(ctx, source)
  const state = checkCaveSave(ctx, source)
  return {
    shared: {
      ...shared,
      music,
      encounters,
      cash: state.cash,
      experience: state.experience,
      learned: state.learned,
    },
    side: {
      ...side,
      steps: steps.steps,
      pages: [],
      cast,
      battle: { pages: [], receipts },
      music,
      state,
      witnesses: [...gestures, ...witnesses].toSorted((a, b) => a.frame - b.frame),
    },
  }
}
export async function inspectCaveRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-cave',
    traceConfig: 'scripts/e2e/suzhou-cave.config.mts',
    start: XIAOHUI_END,
    end: CAVE_END,
    startEvent: 'cave-entrance-control',
    endEvent: 'serpent-approach-control',
    freshStep: CAVE_STEP,
    freshFacing: 'left',
    maps: { s044: 'map-040', s046: 'map-070', s045: 'map-041', s040: 'map-042', s041: 'map-131' },
    readStart: readCaveStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: (report, story, fresh) => verifyCaveWalk(report, story, fresh, source),
    verifyFreshDialogue,
  })
  if (ctx.r.mode !== 'continuous' && ctx.r.predecessor.rebuilt) {
    const prior = await inspectXiaohuiRecording(
      ctx.r.predecessor.report,
      engine,
      await xiaohuiSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectCaveEvidence(ctx, source)
}
export async function compareSuzhouCave(gamePath, reforgePath) {
  const source = await caveSource()
  const verdict = await compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    source,
    inspectCaveRecording,
  )
  verdict.comparison.pursuit = compareCavePursuit(verdict.recordings, source)
  return verdict
}
