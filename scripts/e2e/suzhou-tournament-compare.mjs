import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { arenaSource, inspectArenaRecording } from './suzhou-arena-compare.mjs'
import { ARENA_END } from './suzhou-arena-route.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { tournamentBattle } from './suzhou-tournament-battle.mjs'
import { tournamentDialogue } from './suzhou-tournament-dialogue.mjs'
import { auditTournamentDraws, tournamentCamera } from './suzhou-tournament-draws.mjs'
import {
  EAST_ROOM,
  ROOM_STEP,
  readTournamentStart,
  TOURNAMENT_SCENES,
} from './suzhou-tournament-route.mjs'
import { verifyTournamentWalk } from './suzhou-tournament-walk.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name)))
const fragment = '029'
const lastEvent = 'east-room-control'
export async function tournamentSource() {
  const [events, locale, ...originals] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    ...TOURNAMENT_SCENES.map((s) => read(`data/extracted/data/scene/${Number(s.slice(1))}.json`)),
  ])
  const { commands } = events.segments.find((s) => s.name === 'all')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's032', first: 7703, last: 8022 },
    { scene: 's032', first: 8024, last: 8118 },
    { scene: 's034', first: 8212, last: 8451 },
    { scene: 's038', first: 8459, last: 8482, initialSlot: 'top' },
  ])
  const battle = sourceDialogueGroups(commands, [{ scene: 's032', first: 41386, last: 41411 }])
  const scenes = Object.fromEntries(TOURNAMENT_SCENES.map((id, i) => [id, originals[i]]))
  return { commands, locale, groups, battle, scenes, atlas: new Map() }
}

export function inspectTournamentEvidence(ctx, source) {
  const { r, steps, story, side } = ctx
  if (r.engine === 'reforge') verifyWorldCadence(story)
  const { pages, opener } = tournamentDialogue(ctx, source)
  const { shared, witnesses, ...cast } = auditTournamentDraws(ctx, source)
  const battle = tournamentBattle(ctx)
  const all = [...pages.slice(0, 35), ...opener, ...pages.slice(35)]
  // Ink was checked per draw, including portrait sizes and cursor ownership.
  // Top and bottom slots can be submitted in opposite order.
  const dialogues = all.map(({ ids, slot, scene, camera, ink }) => [
    ids,
    slot,
    scene,
    camera,
    ink.filter(([kind]) => kind === 'text').sort((a, b) => a[3] - b[3]),
  ])
  return {
    shared: { ...shared, dialogues, ...battle.shared },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      battle: { ...battle.side, pages: opener },
      witnesses: [
        ...all.map(({ ids, frame }) => ({ id: `page-${ids[0]}`, frame })),
        ...witnesses,
        { id: lastEvent, frame: r.markers.end.frameId },
      ],
    },
  }
}

export async function inspectTournamentRecording(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-tournament',
    traceConfig: 'scripts/e2e/suzhou-tournament.config.mts',
    start: ARENA_END,
    end: EAST_ROOM,
    startEvent: 'before-arena-greeting',
    endEvent: lastEvent,
    freshStep: ROOM_STEP,
    freshFacing: 'left',
    maps: { s032: 'map-031', s034: 'map-032', s038: 'map-034' },
    cameraOk: tournamentCamera,
    readStart: readTournamentStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyTournamentWalk,
  })
  if (ctx.r.mode !== 'continuous' && engine === 'reforge') {
    const { predecessor } = ctx.r
    const prior = await inspectArenaRecording(
      predecessor.report,
      engine,
      await arenaSource(),
      findings,
    )
    assert.equal(prior.side.originals[0].sha256, predecessor.reportSha256)
  }
  return inspectTournamentEvidence(ctx, source)
}

export async function compareSuzhouTournament(gamePath, reforgePath) {
  return compareSuzhouPair(
    fragment,
    gamePath,
    reforgePath,
    await tournamentSource(),
    inspectTournamentRecording,
  )
}
