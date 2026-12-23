import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { verifyRebuiltEncounter } from './suzhou-encounter-compare.mjs'
import { encounterEnd } from './suzhou-encounter-route.mjs'
import { gatePrefix } from './suzhou-jinyuan-handoff.mjs'
import {
  compareSuzhouPair,
  readContinuousSuzhouRecording,
  readSuzhouRecording,
} from './suzhou-recording.mjs'
import { verifyRescueBattle } from './suzhou-rescue-battle.mjs'
import { inspectRescueDialogue, rescueDialogueGroups } from './suzhou-rescue-dialogue.mjs'
import { inspectRescueCast } from './suzhou-rescue-draws.mjs'
import { CITY, CITY_STEP, readRescueStart, sword, swordReadback } from './suzhou-rescue-route.mjs'
import { verifyRescueWalk } from './suzhou-rescue-walk.mjs'

const fragment = '026'
const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name)))

async function sourceFacts() {
  const [{ segments }, locale, scene, enemies] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s021.json'),
    read('projects/pal/content/enemies.json'),
  ])
  const { commands } = segments.find((s) => s.name === 'all')
  const groups = rescueDialogueGroups(commands)
  const owner = scene.entities.find((e) => e.id === 'e403')
  const { body } = owner.behaviors.trigger['legacy-002'].flow.stages.find((s) => s.id === 'initial')
  const encounter = body.find((c) => c.kind === 'startBattle')
  assert.deepEqual(
    [encounter.enemyTeamId, encounter.fieldId, encounter.choreography.length],
    ['team-22', 7, 1],
  )
  const [intro] = encounter.choreography
  assert.deepEqual([intro.at, intro.once], ['battleStart', true])
  assert.deepEqual(
    intro.body.map((c) => c.kind),
    ['dialog', 'dialog', 'clearDialog', 'dialog', 'dialog'],
  )
  assert.deepEqual(commands[41279].operands, [454, 0, 0])
  const bandit = enemies.find((e) => e.id === 'enemy-454')
  assert.equal(bandit.ai.hooks?.turnStart, undefined)
  assert.deepEqual(bandit.ai.fallback, {
    action: { kind: 'cast', skillId: '388' },
    chancePercent: 40,
  })
  return { commands, locale, groups, body, atlas: new Map() }
}

function pagePicture(p) {
  const actors = p.cast
    .map(({ id, asset, position, frame, rect }) => {
      const stride = (id === 'party' || id === 'party-member-1') && asset !== 228
      return [
        id,
        asset,
        ...position,
        stride ? Math.floor(frame / 3) : frame,
        ...(stride ? [] : rect),
      ]
    })
    .sort()
  return [p.ids, p.scene, p.map, p.camera, p.music, actors, p.occlusion]
}

async function inspectRecording(
  path,
  engine,
  source,
  findings,
  beforeGate = false,
  reader = readSuzhouRecording,
) {
  const endEvent = beforeGate ? 'sword-control' : 'suzhou-gate-control'
  const {
    r,
    story,
    fresh,
    recording,
    priorSide,
    original,
    save,
    rows,
    reloaded,
    issue,
    side,
    steps: { steps, delivered },
  } = await reader(path, engine, source, findings, {
    fragment: beforeGate ? '026-revival' : fragment,
    entry: beforeGate ? 'suzhou-revival' : 'suzhou-rescue',
    start: encounterEnd(engine),
    end: beforeGate ? sword : CITY,
    startEvent: 'bound-yueru-control',
    endEvent,
    freshStep: beforeGate ? swordReadback : CITY_STEP,
    freshFacing: beforeGate ? 'left' : 'up',
    maps: { s021: 'map-018', s022: 'map-023' },
    verifyStart: (e, trace, bytes) => verifyTempleRestore(e, trace, JSON.parse(bytes)),
    readStart: readRescueStart,
    verifyWalk: verifyRescueWalk,
  })
  const continuous = reader === readContinuousSuzhouRecording
  assert.equal(r.mode === 'continuous', continuous)
  if (continuous) assert(!beforeGate && priorSide.engine === engine)
  const prior = continuous
    ? priorSide
    : r.predecessor.rebuilt
      ? await verifyRebuiltEncounter(r.predecessor.report)
      : undefined
  if (prior && !continuous) assert.equal(prior.originals[0].sha256, r.predecessor.reportSha256)
  const inherited = prior
    ? { leader: prior.battle.finalStats[0], hive: prior.battle.hive.length }
    : undefined
  const { menu, won, shared, ...battle } = verifyRescueBattle(
    r,
    recording,
    save,
    story,
    original,
    source,
    inherited,
  )
  const { pages, opening, blanks } = inspectRescueDialogue(
    r,
    rows,
    source,
    delivered,
    menu,
    won,
    issue,
  )
  const {
    shared: movement,
    witnesses,
    ...cast
  } = inspectRescueCast(
    rows,
    reloaded,
    pages,
    source.commands,
    engine,
    story,
    beforeGate,
    fresh,
    continuous,
  )
  const samples = [...pages, ...opening]
    .filter((p) => p.frame !== undefined)
    .map((p) => ({ id: `page-${p.ids[0]}`, frame: p.frame }))
  return {
    shared: { ...shared, ...movement, pictures: pages.filter((p) => p.cast).map(pagePicture) },
    side: {
      ...side,
      ...(continuous && { gate: gatePrefix(story, engine === 'game', save) }),
      steps,
      cast,
      pages,
      battle: { ...battle, pages: opening },
      witnesses: [
        ...samples,
        ...blanks,
        ...witnesses,
        { id: endEvent, frame: r.markers.end.frameId },
      ],
    },
  }
}

export async function verifyRebuiltRescue(path) {
  const findings = []
  const { side } = await inspectRecording(path, 'reforge', await sourceFacts(), findings)
  assert.deepEqual(findings, [])
  assert.equal(side.profile, 'verify')
  assert.equal(side.predecessor.rebuilt, true)
  return side
}

export async function compareSuzhouRescue(gamePath, reforgePath) {
  return compareSuzhouPair(fragment, gamePath, reforgePath, await sourceFacts(), inspectRecording)
}

export async function verifySwordStart(path, engine) {
  const findings = []
  const result = await inspectRecording(path, engine, await sourceFacts(), findings, true)
  assert.deepEqual(findings, [])
  assert.equal(result.side.profile, 'verify')
  return result
}

export async function compareContinuousSuzhouRescue(game, reforge) {
  return compareSuzhouPair(
    fragment,
    game,
    reforge,
    await sourceFacts(),
    (input, engine, source, findings) =>
      inspectRecording(input, engine, source, findings, false, readContinuousSuzhouRecording),
  )
}
