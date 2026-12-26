import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { repoRoot } from './browser-journey.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { standing } from './story-world-frames.mjs'
import { verifyGamblingBattle } from './suzhou-jinyuan-battle.mjs'
import { inspectJinyuanDialogue } from './suzhou-jinyuan-dialogue.mjs'
import { inspectJinyuanCast } from './suzhou-jinyuan-draws.mjs'
import {
  JINYUAN_END,
  JINYUAN_SCENES,
  JINYUAN_STEP,
  readJinyuanStart,
} from './suzhou-jinyuan-route.mjs'
import { assertFarewellSave } from './suzhou-jinyuan-state.mjs'
import { verifyJinyuanWalk } from './suzhou-jinyuan-walk.mjs'
import {
  compareSuzhouPair,
  readContinuousSuzhouRecording,
  readSuzhouRecording,
} from './suzhou-recording.mjs'
import { verifyRebuiltRescue } from './suzhou-rescue-compare.mjs'
import { CITY } from './suzhou-rescue-route.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name)))
const fragment = '027'
const maps = { s022: 'map-023', s023: 'map-023', s025: 'map-026', s028: 'map-027', s026: 'map-036' }
const lastEvent = 'jinyuan-farewell-control'
async function sourceFacts() {
  const [events, locale, casino, teams, enemies, ...originals] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s028.json'),
    read('projects/pal/content/enemy-teams.json'),
    read('projects/pal/content/enemies.json'),
    ...JINYUAN_SCENES.map((s) => read(`data/extracted/data/scene/${Number(s.slice(1))}.json`)),
  ])
  const { commands } = events.segments.find((s) => s.name === 'all')
  assert.deepEqual(commands[6766].operands, [23, 41075, 0])
  const groups = sourceDialogueGroups(commands, [
    { scene: 's028', first: 6756, last: 6778, initialSlot: 'top' },
    { scene: 's026', first: 6781, last: 6864, initialSlot: 'top' },
  ])
  const { body } = casino.entities.find((e) => e.id === 'e524').behaviors.trigger.default.flow
    .stages[0]
  const battleIndex = body.findIndex((c) => c.kind === 'startBattle')
  const { enemyTeamId, fieldId, boss, choreography } = body[battleIndex]
  assert.deepEqual([enemyTeamId, fieldId, boss, choreography], ['team-23', 24, true, undefined])
  const { slots } = teams.find((t) => t.id === enemyTeamId)
  assert.deepEqual(slots, ['enemy-477', 'enemy-476', 'enemy-481'])
  for (const id of slots)
    assert.deepEqual(Object.keys(enemies.find((e) => e.id === id).ai.hooks ?? {}), [])
  const scenes = Object.fromEntries(JINYUAN_SCENES.map((id, i) => [id, originals[i]]))
  return { commands, locale, groups, battleIndex, scenes, atlas: new Map() }
}

export function inspectJinyuanEvidence(ctx, source) {
  const { r, rows, reloaded, save, story, issue, side, steps } = ctx
  const { engine } = r
  if (r.mode === 'continuous') assert(ctx.priorSide.gate, 'missing 026 city arrival')
  if (engine === 'reforge') verifyWorldCadence(story)
  const { shared, battle, witnesses } = verifyGamblingBattle(ctx, source.battleIndex)
  const { pages, fades, witnesses: dialogue } = inspectJinyuanDialogue(ctx, source)
  const {
    shared: movements,
    witnesses: gestures,
    ...cast
  } = inspectJinyuanCast(
    rows,
    reloaded,
    pages,
    source.commands,
    engine,
    story,
    source.scenes,
    ctx.fresh,
    r.hashes,
    r.mode === 'continuous' ? ctx.priorSide.gate : undefined,
  )
  const state = assertFarewellSave(engine, save)
  const { control, end } = r.markers
  standing(rows, control, JINYUAN_END, issue, 'farewell-control')
  const released = story.events.filter((e) => e.scene === 's026' && e.kind === 'control' && e.state)
  assert.equal(released.length, 1)
  assert(released[0].atMs >= pages.at(-1).confirmedAtMs && released[0].atMs <= control.atMs + 100)
  assert(control.frameId <= end.frameId && end.atMs - control.atMs < 1000)
  assert(!rows.at(-1).cast.some((c) => c.id === 'e509'))
  const exit = {
    control: control.frameId,
    terminal: end.frameId,
    afterControlMs: end.atMs - control.atMs,
  }
  return {
    shared: {
      ...shared,
      ...movements,
      dialogues: pages.map((p) => [
        p.ids,
        p.slot,
        p.scene,
        p.camera,
        p.ink.filter((m) => m[0] === 'text').map((m) => m.slice(1)),
      ]),
    },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      cast,
      battle,
      state,
      exit,
      fades,
      witnesses: [...dialogue, ...witnesses, ...gestures, { id: lastEvent, frame: end.frameId }],
    },
  }
}

async function inspectRecording(path, engine, source, findings, reader = readSuzhouRecording) {
  const ctx = await reader(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-jinyuan',
    traceConfig: 'scripts/e2e/suzhou-jinyuan.config.mts',
    start: CITY,
    end: JINYUAN_END,
    startEvent: 'suzhou-gate-control',
    endEvent: lastEvent,
    freshStep: JINYUAN_STEP,
    freshFacing: 'left',
    maps,
    readStart: readJinyuanStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: verifyJinyuanWalk,
  })
  const continuous = reader === readContinuousSuzhouRecording
  assert.equal(ctx.r.mode === 'continuous', continuous)
  if (continuous) assert.equal(ctx.priorSide.engine, engine)
  else if (ctx.r.predecessor.rebuilt) {
    const prior = await verifyRebuiltRescue(ctx.r.predecessor.report)
    assert.equal(prior.originals[0].sha256, ctx.r.predecessor.reportSha256)
  }
  return inspectJinyuanEvidence(ctx, source)
}

export async function verifyRebuiltJinyuan(path) {
  const findings = []
  const { side } = await inspectRecording(path, 'reforge', await sourceFacts(), findings)
  assert.deepEqual(findings, [])
  assert.equal(side.profile, 'verify')
  assert.equal(side.predecessor.rebuilt, true)
  return side
}

export async function compareSuzhouJinyuan(gamePath, reforgePath) {
  return compareSuzhouPair(fragment, gamePath, reforgePath, await sourceFacts(), inspectRecording)
}

export async function compareContinuousSuzhouJinyuan(game, reforge) {
  return compareSuzhouPair(
    fragment,
    game,
    reforge,
    await sourceFacts(),
    (input, engine, source, findings) =>
      inspectRecording(input, engine, source, findings, readContinuousSuzhouRecording),
  )
}
