import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertConsecutiveRouteSteps, fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger, bindStoryPresses } from './input-ledger.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { partyStats } from './suzhou-battle-contract.mjs'
import { verifyEncounterBattle } from './suzhou-encounter-battle.mjs'
import {
  hasDialogueInk,
  inspectBattleReturn,
  inspectCastAssets,
  inspectIntervention,
  inspectPartyPath,
  verifyRestoredCast,
} from './suzhou-encounter-draws.mjs'
import {
  APPROACH,
  CONFIRM_BEATS,
  encounterEnd,
  FRESH,
  readSuzhouStart,
  START,
  verifyDockRestore,
} from './suzhou-encounter-route.mjs'
import {
  compareSuzhouPair,
  readContinuousSuzhouRecording,
  readSuzhouRecording,
} from './suzhou-recording.mjs'

const fragment = '025'
const { scene } = START
const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const signature = (row) =>
  row.cast
    .map(({ id, asset, position, frame, rect }) => [id, asset, ...position, frame, ...rect])
    .sort()

function verifyHolds(native, holds) {
  assert.equal(native.length, holds.length)
  for (const [i, h] of holds.entries()) {
    const edge = native[i]
    assert.deepEqual(
      [edge.type, edge.key, edge.repeat, edge.trusted],
      [`key${h.kind}`, h.key, false, true],
    )
    assert(edge.wallAtMs >= h.atMs - 1 && edge.wallAtMs <= h.execution.completedAtMs + 1)
  }
}

function verifyWalk(report, story, fresh) {
  const { engine, route } = report
  for (const list of [report.actions, route.inputs])
    assertInputLedger(list, { requireReceipts: true })
  const continuous = report.mode === 'continuous'
  const specs = continuous ? [APPROACH] : [APPROACH, FRESH]
  assert.deepEqual(
    route.inputs.map(({ kind, key }) => [kind, key]),
    specs
      .flatMap((s) => s.holds.map(([key]) => key))
      .flatMap((key) => [
        ['down', key],
        ['up', key],
      ]),
  )
  assert.equal(route.legs.length, specs.length)
  if (!continuous)
    verifyHolds(
      fresh.inputs.filter((t) => t.atMs >= report.markers.freshStart.atMs),
      route.inputs.slice(-2),
    )
  return specs.map((spec, i) => {
    const leg = route.legs[i],
      trace = i ? fresh : story
    const plan = fixedRoutePlan(engine, spec)
    assert.deepEqual(leg.inputPlan, plan)
    const replay = committedRouteReceipt({
      ...leg,
      id: spec.id,
      engine,
      trace,
      scene,
      ready: i === 1,
      inputCount: plan.steps.length,
      end: {
        scene: engine === 'game' ? 22 : scene,
        position: plan.completion.position,
        dialog: !i,
        runtime: { dialogue: !i },
      },
    })
    assert.deepEqual(replay, leg.replay)
    assert.deepEqual(
      replay.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    assert.deepEqual(replay.completion, plan.completion)
    assertConsecutiveRouteSteps(trace, replay.steps)
    return replay.steps.length
  })
}

async function sourceFacts() {
  const [{ segments }, locale, suzhou] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s021.json'),
  ])
  const { commands } = segments.find((s) => s.name === 'all')
  assert.deepEqual(commands[5721].operands, [21, 6186, 0])
  const groups = [
    [5636, 5720],
    [41368, 41384],
    [5722, 5808],
  ].map(([first, last]) => sourceDialogueGroups(commands, [{ scene, first, last }]))
  assert.deepEqual(
    groups.map((g) => g.length),
    [14, 5, 12],
  )
  const owner = suzhou.entities.find((e) => e.id === 'e397')
  const { body } = owner.behaviors.trigger.default.flow.stages.find((s) => s.id === 'initial')
  assert.equal(body.length, 104)
  return { commands, locale, groups, body, atlas: new Map() }
}

function verifyDialogue(report, story, rows, source, menu, won, issue) {
  const { engine } = report
  // The approach hold and spell navigation both use ArrowLeft. Bind the
  // committed movement first, then all menu/dialogue presses in receiver order.
  const native = story.inputs.filter((t) => t.atMs >= report.markers.start.atMs)
  const holds = report.route.inputs.slice(0, 4)
  verifyHolds(native.slice(0, holds.length), holds)
  const delivered = bindStoryPresses(report.actions, native.slice(holds.length))
  assert.equal(native.length, holds.length + delivered.size * 2)
  const confirms = presses(report, delivered, 'confirm the fully drawn story page')
  const battle = presses(report, delivered, 'confirm a fully presented battle page')
  assert.deepEqual([confirms.length, battle.length], [26, 5])
  const fight = rows.filter((r) => r.effects.battle)
  const entryLeak = fight.find((row) => row.effects.battleEntry && hasDialogueInk(row))
  if (entryLeak) issue('field-ink-in-battle-entry-target', entryLeak)
  const firstMenu = bindBattleMenu(menu, fight).frame
  const stale = fight.find((r) => r.id >= firstMenu.id && hasDialogueInk(r))
  if (stale) issue('battle-dialogue-at-command-or-later', stale)
  const windows = [
    rows.filter((r) => !r.effects.battle && r.id < fight[0].id),
    fight.filter((r) => r.id < firstMenu.id),
    rows.filter((r) => !r.effects.battle && r.atMs >= won.atMs),
  ]
  const keys = [confirms.slice(0, 14), battle, confirms.slice(14)]
  const requests = [report.pages.slice(0, 14), report.battlePages, report.pages.slice(14)]
  const [before, opener, after] = windows.map((segment, i) =>
    inspectStoryDialogue(
      segment,
      requests[i],
      source.groups[i],
      source.commands,
      keys[i],
      engine,
      source.locale,
      issue,
    ),
  )
  const all = [...before, ...opener, ...after]
  const blanks = []
  for (const [index, pages] of [
    [0, before],
    [2, after],
  ]) {
    const groups = source.groups[index]
    for (let i = 1; i < groups.length; i++) {
      const from = groups[i - 1].rows.at(-1).ip + 1
      const to = groups[i].rows[0].ip
      if (!source.commands.slice(from, to).some((c) => c.opcode === 0x0005)) continue
      const blank = windows[index].find(
        (row) =>
          row.lit &&
          row.atMs >= pages[i - 1].confirmedAtMs &&
          row.id < pages[i].frame &&
          !hasDialogueInk(row),
      )
      if (blank) blanks.push({ id: `clear-before-${groups[i].rows[0].id}`, frame: blank.id })
      else
        issue(
          'missing-field-dialogue-clear',
          windows[index].find((r) => r.id === pages[i].frame),
          { from, to },
        )
    }
  }
  if (report.profile === 'capture')
    for (const [i, edge] of keys.flat().entries()) {
      if (edge.atMs - report.markers.start.atMs < CONFIRM_BEATS[i] * 100)
        issue('early-page-advance', null, { id: i })
    }
  return { before, opener, after, all, blanks }
}

export function inspectSuzhouCast(rows, engine, issue) {
  const game = engine === 'game'
  const fight = rows.filter((row) => row.effects.battle)
  assert(fight.length > 0)
  const approach = rows.filter((r) => r.lit && r.id < fight[0].id)
  const release = rows.filter((r) => r.lit && r.id > fight.at(-1).id)
  const expect = (ok, key, row, details) => {
    if (!ok) issue(key, row, details)
  }
  const check = (key, observed, expected, row) =>
    expect(equal(observed, expected), key, row, { observed, expected })

  const checks = { issue, expect, check }
  inspectCastAssets(rows, game, checks)
  const { lead, escort, relativeLead, relativeEscort } = inspectPartyPath(
    approach,
    release,
    game,
    checks,
  )
  const { boats, whip, servants, pairs, yueru } = inspectIntervention(approach, checks)
  const { first, turns, exits } = inspectBattleReturn(release, game, checks)
  return {
    boats,
    pairs,
    whip,
    servants,
    lead,
    escort,
    yueru,
    exits,
    turns,
    first,
    fight: fight[0].id,
    shared: {
      lead: relativeLead,
      escort: relativeEscort,
      yueru,
      duet: exits.e401.path.slice(0, 17),
      duet2: exits.e402.path.slice(0, 17),
    },
  }
}

export async function verifyRebuild(predecessor, hashes) {
  const dir = dirname(predecessor.report)
  const series = await readEvidenceArtifact(dir, {
    path: 'continuous-report.json',
    sha256: predecessor.reportSha256,
  })
  const { value: run } = await readEvidenceArtifact(dir, {
    path: 'report.json',
    sha256: predecessor.browserSha256,
  })
  assert.deepEqual(run.contexts, [{ label: 'continuous-reforge', initialDatabases: [] }])
  assert.equal(run.dependencies.definition.traceConfig, 'scripts/e2e/continuous-chapter.config.mts')
  for (const file of ['packages/reforge/src/main.ts', 'packages/reforge/src/deferred-trigger.ts']) {
    assert(hashes[file] && hashes[file] === run.hashes[file], file)
  }
  const { value: live } = await readEvidenceArtifact(dir, series.value.fragments.at(-1).receipt)
  assert.equal(new URL(live.first.address).origin, new URL(run.baseURL).origin)
  // The native serializer snapshots the current scene's live coordinates in
  // addition to persistent state. verifyDockRestore checks the entire payload.
  const saved = structuredClone(live.diagnosticHandoff.payload.world)
  assert.deepEqual(
    Object.keys(saved.script.entityPos[scene]).sort(),
    Array.from({ length: 13 }, (_, i) => `e${394 + i}`),
  )
  delete saved.script.entityPos[scene]
  assert.deepEqual(saved, live.world.world)
  const stage = async (fragment) =>
    (
      await readEvidenceArtifact(
        dir,
        series.value.fragments.find((f) => f.fragment === fragment).receipt,
      )
    ).value
  const hillside = await stage('017')
  const [bees] = hillside.encounters
  assert.deepEqual(
    bees.enemies.map((e) => e.id),
    Array(3).fill('enemy-403'),
  )
  assert.equal(bees.before.hive, 0)
  assert([0, 1].includes(bees.after.hive))
  const leader = (record) =>
    partyStats(record.world, record.fragment === '018' ? undefined : ['li-xiaoyao'])[0]
  // Reconstruct the starting stats from this run's random hillside roll and
  // the two fixed story level gains. Do not infer the baseline from 025.
  let prior = leader(hillside)
  for (const [fragment, growth] of [
    ['018', [1, 14, 10, 5, 5, 3, 3, 2]],
    ['022', [1, 15, 11, 5, 4, 3, 2, 2]],
  ]) {
    prior = prior.map((n, i) => n + growth[i])
    assert.deepEqual(leader(await stage(fragment)), prior)
  }
  return { leader: prior, hive: bees.after.hive }
}

async function inspectRecording(path, engine, source, findings, reader = readSuzhouRecording) {
  const recording = await reader(path, engine, source, findings, {
    fragment,
    entry: 'suzhou-encounter',
    start: START,
    end: encounterEnd(engine),
    startEvent: 'suzhou-dock-control',
    endEvent: 'bound-yueru-control',
    freshStep: FRESH,
    freshFacing: 'down',
    maps: { s021: 'map-018' },
    readStart: readSuzhouStart,
    verifyStart: verifyDockRestore,
    verifyWalk,
  })

  const { r, story, rows, reloaded, issue, steps, side } = recording
  const { markers, predecessor } = r
  const continuous = reader === readContinuousSuzhouRecording
  assert.equal(r.mode === 'continuous', continuous)
  const inherited = predecessor.browserSha256
    ? await verifyRebuild(predecessor, continuous ? recording.dockHashes : r.hashes)
    : undefined
  if (!continuous) verifyRestoredCast(reloaded, engine)
  const {
    shared: battleSamples,
    menu,
    won,
    ...battle
  } = verifyEncounterBattle(recording, source, inherited)
  const { before, opener, after, all, blanks } = verifyDialogue(
    r,
    story,
    rows,
    source,
    menu,
    won,
    issue,
  )
  const { shared: motion, ...cast } = inspectSuzhouCast(rows, engine, issue)
  const pages = [...before, ...after]
  const pictures = pages.map(
    (p) => p.cast && [p.ids, p.scene, p.map, p.camera, p.music, signature(p), p.occlusion],
  )
  const witnesses = [
    ...all.filter((p) => p.frame != null).map((p) => ({ id: `page-${p.ids[0]}`, frame: p.frame })),
    ...blanks,
    { id: 'first-return', frame: cast.first },
    ...cast.turns,
    { id: 'both-servants-gone', frame: cast.exits.e401.hidden },
    { id: 'bound-yueru-control', frame: markers.end.frameId },
  ]
  return {
    shared: { ...battleSamples, ...motion, pictures },
    side: { ...side, steps, cast, pages, battle: { ...battle, pages: opener }, witnesses },
  }
}

export async function verifyRebuiltEncounter(path) {
  const findings = []
  const { side } = await inspectRecording(path, 'reforge', await sourceFacts(), findings)
  assert.deepEqual(findings, [])
  assert.equal(side.profile, 'verify')
  assert(side.predecessor.browserSha256)
  return side
}

export async function compareSuzhouEncounter(gamePath, reforgePath) {
  return compareSuzhouPair(fragment, gamePath, reforgePath, await sourceFacts(), inspectRecording)
}

export async function compareContinuousSuzhouEncounter(game, reforge) {
  return compareSuzhouPair(
    fragment,
    game,
    reforge,
    await sourceFacts(),
    (input, engine, source, findings) =>
      inspectRecording(input, engine, source, findings, readContinuousSuzhouRecording),
  )
}
