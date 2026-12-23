import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { checkAlarmDialogue } from './suzhou-alarm-dialogue.mjs'
import { auditAlarmDraws } from './suzhou-alarm-draws.mjs'
import { ALARM_END, ALARM_SCENES, ALARM_STEP, readAlarmStart } from './suzhou-alarm-route.mjs'
import { checkAlarmSave } from './suzhou-alarm-state.mjs'
import { verifyAlarmEvents, verifyAlarmWalk } from './suzhou-alarm-walk.mjs'
import { visibleLines } from './suzhou-dialogue-ink.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { inspectTournamentRecording, tournamentSource } from './suzhou-tournament-compare.mjs'
import { EAST_ROOM } from './suzhou-tournament-route.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const fragment = '030'
export async function alarmSource() {
  const [events, locale, garden, ...originals] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s035.json'),
    ...ALARM_SCENES.map((id) => read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)),
  ])
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's036', first: 8489, last: 8533 },
    { scene: 's035', first: 8543, last: 8633 },
    { scene: 's035', first: 8648, last: 8652, initialSlot: 'top' },
    { scene: 's034', first: 8656, last: 8758 },
  ])
  return {
    commands,
    locale,
    garden,
    groups,
    scenes: Object.fromEntries(ALARM_SCENES.map((s, i) => [s, originals[i]])),
    atlas: new Map(),
  }
}
export function inspectAlarmEvidence(ctx, source) {
  const { r, story, side, steps, save } = ctx
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const { contacts, music } = verifyAlarmEvents(ctx)
  const { pages, witnesses } = checkAlarmDialogue(ctx, source)
  const { shared, witnesses: gestures, ...cast } = auditAlarmDraws(ctx, source, pages)
  const state = checkAlarmSave(r.engine, save)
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
export async function inspectAlarmRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-alarm',
    traceConfig: 'scripts/e2e/suzhou-alarm.config.mts',
    start: EAST_ROOM,
    end: ALARM_END,
    startEvent: 'east-room-control',
    endEvent: 'hall-alarm-control',
    freshStep: ALARM_STEP,
    freshFacing: 'left',
    maps: { s038: 'map-034', s035: 'map-015', s036: 'map-051', s034: 'map-032' },
    readStart: readAlarmStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyAlarmWalk,
  })
  if (ctx.r.mode !== 'continuous' && ctx.r.predecessor.rebuilt) {
    const prior = await inspectTournamentRecording(
      ctx.r.predecessor.report,
      engine,
      await tournamentSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectAlarmEvidence(ctx, source)
}
export async function compareSuzhouAlarm(gamePath, reforgePath) {
  return compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    await alarmSource(),
    inspectAlarmRecording,
  )
}
