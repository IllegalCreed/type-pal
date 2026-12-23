import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { alarmSource, inspectAlarmRecording } from './suzhou-alarm-compare.mjs'
import { ALARM_END } from './suzhou-alarm-route.mjs'
import { visibleLines } from './suzhou-dialogue-ink.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifySerpentBattle } from './suzhou-serpent-battle.mjs'
import { checkSerpentDialogue } from './suzhou-serpent-dialogue.mjs'
import { auditSerpentDraws, serpentCamera } from './suzhou-serpent-draws.mjs'
import {
  readSerpentStart,
  SERPENT_END,
  SERPENT_SCENES,
  SERPENT_STEP,
} from './suzhou-serpent-route.mjs'
import { checkSerpentSave } from './suzhou-serpent-state.mjs'
import { verifySerpentContacts, verifySerpentWalk } from './suzhou-serpent-walk.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const fragment = '031'
export async function serpentSource() {
  const [events, locale, garden, hill, ...originals] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s035.json'),
    read('projects/pal/content/scenes/s039.json'),
    ...SERPENT_SCENES.map((id) => read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)),
  ])
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's035', first: 8766, last: 8839 },
    { scene: 's037', first: 8857, last: 9002 },
    { scene: 's039', first: 9201, last: 9276 },
  ])
  return {
    commands,
    locale,
    garden,
    hill,
    groups,
    scenes: Object.fromEntries(SERPENT_SCENES.map((s, i) => [s, originals[i]])),
    atlas: new Map(),
  }
}
export function inspectSerpentEvidence(ctx, source) {
  const { r, story, side, steps, save } = ctx
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const contacts = verifySerpentContacts(ctx)
  const { witnesses: flight, ...battle } = verifySerpentBattle(ctx, source)
  const field = { ...ctx, r: { ...r, pages: r.pages.filter((p) => p.id !== 'serpent-flight') } }
  const { pages, witnesses } = checkSerpentDialogue(field, source)
  const { shared, witnesses: gestures, ...cast } = auditSerpentDraws(field, source)
  const state = checkSerpentSave(r.engine, save)
  return {
    shared: {
      contacts,
      flight: battle.speech,
      state,
      ...shared,
      dialogues: pages.map((p) => [p.ids, p.slot, p.scene, p.camera, visibleLines(p.ink)]),
    },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      battle,
      state,
      witnesses: [...witnesses, ...flight, ...gestures],
    },
  }
}
export async function inspectSerpentRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-serpent',
    traceConfig: 'scripts/e2e/suzhou-serpent.config.mts',
    start: ALARM_END,
    end: SERPENT_END,
    startEvent: 'hall-alarm-control',
    endEvent: 'hillside-partners-control',
    freshStep: SERPENT_STEP,
    freshFacing: 'left',
    cameraOk: serpentCamera,
    maps: { s037: 'map-033', s039: 'map-035', s035: 'map-015', s036: 'map-051', s034: 'map-032' },
    readStart: readSerpentStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifySerpentWalk,
  })
  if (ctx.r.mode !== 'continuous' && ctx.r.predecessor.rebuilt) {
    const prior = await inspectAlarmRecording(
      ctx.r.predecessor.report,
      engine,
      await alarmSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectSerpentEvidence(ctx, source)
}
export async function compareSuzhouSerpent(gamePath, reforgePath) {
  return compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    await serpentSource(),
    inspectSerpentRecording,
  )
}
