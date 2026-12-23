import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { visibleLines } from './suzhou-dialogue-ink.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { inspectSerpentRecording, serpentSource } from './suzhou-serpent-compare.mjs'
import { SERPENT_END } from './suzhou-serpent-route.mjs'
import { checkXiaohuiDialogue } from './suzhou-xiaohui-dialogue.mjs'
import { auditXiaohuiDraws } from './suzhou-xiaohui-draws.mjs'
import {
  readXiaohuiStart,
  XIAOHUI_END,
  XIAOHUI_SCENES,
  XIAOHUI_STEP,
} from './suzhou-xiaohui-route.mjs'
import { checkXiaohuiSave } from './suzhou-xiaohui-state.mjs'
import { verifyXiaohuiContacts, verifyXiaohuiWalk } from './suzhou-xiaohui-walk.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const fragment = '032'
export async function xiaohuiSource() {
  const [events, locale, hill, exterior, cave, ...originals] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s039.json'),
    read('projects/pal/content/scenes/s042.json'),
    read('projects/pal/content/scenes/s044.json'),
    ...XIAOHUI_SCENES.map((id) => read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)),
  ])
  const terrain = Object.fromEntries(
    await Promise.all(
      originals.map(async ({ mapNum }) => [
        mapNum,
        await read(`data/extracted/data/tilemap/${mapNum}.json`),
      ]),
    ),
  )
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's043', first: 9277, last: 9292 },
    { scene: 's043', first: 9293, last: 9312 },
    { scene: 's043', first: 9313, last: 9317 },
    { scene: 's042', first: 9139, last: 9180 },
  ])
  return {
    commands,
    locale,
    hill,
    exterior,
    cave,
    terrain,
    groups,
    scenes: Object.fromEntries(XIAOHUI_SCENES.map((s, i) => [s, originals[i]])),
    atlas: new Map(),
  }
}
export function inspectXiaohuiEvidence(ctx, source) {
  const { r, story, side, steps } = ctx
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const contacts = verifyXiaohuiContacts(ctx)
  const { pages, witnesses } = checkXiaohuiDialogue(ctx, source)
  const { shared, music, gestures, cast } = auditXiaohuiDraws(ctx, source)
  const state = checkXiaohuiSave({ ...ctx, engine: r.engine })
  return {
    shared: {
      contacts,
      music,
      ...shared,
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
      witnesses: [...witnesses, ...gestures],
    },
  }
}
export async function inspectXiaohuiRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-xiaohui',
    traceConfig: 'scripts/e2e/suzhou-xiaohui.config.mts',
    start: SERPENT_END,
    end: XIAOHUI_END,
    startEvent: 'hillside-partners-control',
    endEvent: 'cave-entrance-control',
    freshStep: XIAOHUI_STEP,
    freshFacing: 'left',
    maps: { s039: 'map-035', s042: 'map-039', s043: 'map-044', s044: 'map-040' },
    readStart: readXiaohuiStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyXiaohuiWalk,
  })
  if (ctx.r.mode === 'continuous') {
    const prior = path.prior.r
    const track = await readEvidenceArtifact(path.directory, prior.battleTrace)
    assert.equal(track.binding.status, 'verified')
    assert.deepEqual([prior.fragment, track.value.engine], ['031', engine])
    const hillside = { events: track.value.events, parked: prior.framePark.media }
    return inspectXiaohuiEvidence(ctx, { ...source, hillside })
  }
  if (ctx.r.predecessor.rebuilt) {
    const prior = await inspectSerpentRecording(
      ctx.r.predecessor.report,
      engine,
      await serpentSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectXiaohuiEvidence(ctx, source)
}
export async function compareSuzhouXiaohui(gamePath, reforgePath) {
  return compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    await xiaohuiSource(),
    inspectXiaohuiRecording,
  )
}
