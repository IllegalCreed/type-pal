import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { browserJourneySources, repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { assertDiagnosticPair, continuousGrid } from './continuous-route.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertDependencyClosure,
  hashRepositoryFiles,
  recordingDependencies,
} from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { patrolEffects, patrolFoot } from './inn-door-patrol.mjs'
import {
  INN_RESCUE_END,
  INN_RESCUE_FRESH,
  INN_RESCUE_GUARD,
  INN_RESCUE_ROUTES,
  INN_RESCUE_SCENES,
  INN_RESCUE_START,
} from './inn-rescue-route.mjs'
import { innRescueSources } from './inn-rescue-sources.mjs'
import { verifyInnTouchLeads } from './inn-touch-lead.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { inspectOrdinaryPlayerStride } from './ordinary-player-stride.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { extendDoorRecording, proveDoorHandoff } from './temple-return-inn-door-patrol.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const startWorld = { ...INN_RESCUE_START, controlReturned: true }
const party = ['li-xiaoyao', 'zhao-linger']
const enemies = ['enemy-495', 'enemy-495']
const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name), 'utf8'))
const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const sceneNumber = (id) => Number(id.slice(1)) + 1
const identifier = (asset) => (typeof asset === 'string' ? Number(asset.split('.').at(-1)) : asset)
const textKey = (value) =>
  String(value)
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
const leaf = (row) => row.occurrence?.command?.command
const originalTickMs = 100
const cadenceToleranceMs = 28
const leftWalkFrames = [3, 4, 3, 5]

function originalWaits(commands, from, to) {
  return commands
    .slice(from, to)
    .filter(({ opcode }) => opcode === 0x09)
    .map(({ operands }) => Math.max(1, operands[0]) * originalTickMs)
}

function groupDialogue(commands, mode) {
  const greeting = { scene: 's003', first: 2369, last: 2430 }
  const windows =
    mode === 'stairs'
      ? [greeting, { scene: 's003', first: 2470, last: 2475 }]
      : [
          greeting,
          { scene: 's001', first: 2499, last: 2557 },
          { scene: 's001', first: 2559, last: 2610 },
        ]
  return sourceDialogueGroups(
    commands,
    windows.map((window) => ({ initialSlot: 'top', ...window })),
  )
}

function verifyRoute(report, traces, continuous) {
  const { engine, route } = report
  const main = INN_RESCUE_ROUTES[report.case]
  const specs = report.case === 'story' && !continuous ? [...main, INN_RESCUE_FRESH] : main
  assert.equal(route.legs.length, specs.length)
  return route.legs.map(({ inputPlan, replay, startOrder, endOrder }, index) => {
    const spec = specs[index]
    assert.deepEqual(inputPlan, fixedRoutePlan(engine, spec))
    assert(endOrder > startOrder, `${spec.id}: route bounds`)
    const completion = inputPlan.completion
    const dialogue = completion.mode === 'dialogue'
    const game = engine === 'game'
    const actual = committedRouteReceipt({
      id: spec.id,
      engine,
      trace: traces[index < main.length ? 0 : 1],
      startOrder,
      endOrder,
      scene: spec.scene,
      end: {
        scene: game ? sceneNumber(completion.scene) : completion.scene,
        position: completion.position,
        ...(dialogue && (game ? { dialog: true } : { runtime: { dialogue: true } })),
      },
      ready: !dialogue,
      inputCount: replay.steps.length,
    })
    assert.deepEqual(actual, replay)
    assert.deepEqual(
      actual.steps.map(({ order: _order, ...step }) => step),
      inputPlan.steps,
    )
    return {
      id: spec.id,
      scene: spec.scene,
      from: continuousGrid(inputPlan.steps[0]?.from, engine),
      to: completion.scene,
      position: continuousGrid(completion.position, engine),
      steps: actual.steps.map(({ key, to }) => [key, continuousGrid(to, engine)]),
    }
  })
}

function inspectCauses(trace, engine, mode, commands) {
  const game = engine === 'game'
  const triggers = trace.causes.filter((row) =>
    game ? row.phase === 'command' && row.channel === 'trigger' : row.phase === 'run-started',
  )
  function entry(scene, entity, ip, behavior) {
    const rows = triggers.filter((row) =>
      game
        ? row.scene === scene && row.actor === Number(entity.slice(1)) && row.ip === ip
        : row.author?.kind === 'entity-behavior' &&
          row.author.scene === scene &&
          row.author.entity === entity &&
          row.author.channel === 'trigger' &&
          row.author.behavior === behavior,
    )
    assert.equal(rows.length, 1, `${engine}: expected one ${scene}/${entity}/${ip} activation`)
    const call = rows[0]
    if (game) assert.deepEqual(call.command, commands[ip])
    return call
  }
  function effect(call, ip, matches, phase = 'leaf-completed') {
    const rows = trace.causes.filter(
      (row) =>
        row.runId === call.runId &&
        (game
          ? row.phase === 'command' && row.ip === ip
          : row.phase === phase &&
            matches(phase === 'command' ? row.occurrence?.command : leaf(row))),
    )
    assert.equal(rows.length, 1, `${engine}: expected one effect for ${call.runId}/${ip}`)
    if (game) assert.deepEqual(rows[0].command, commands[ip])
    return rows[0]
  }
  const inn = entry('s004', 'e94', 43, 'default')
  const aunt = entry('s003', 'e56', 2369, 'legacy-001')
  const loadInn = effect(inn, 44, (op) => op?.kind === 'loadScene' && op.scene === 's003')
  assert(inn.order <= loadInn.order && aunt.order > loadInn.order)
  const cuts = [
    {
      id: 'inn-entrance',
      from: 's004',
      to: 's003',
      position: [137, 71],
      call: inn,
      shift: loadInn,
    },
  ]
  if (mode === 'stairs') {
    const stairs = entry('s003', 'e46', 35655, 'default')
    const guard = entry('s003', 'e60', 2470, 'legacy-001')
    assert(aunt.order < stairs.order && stairs.order < guard.order)
    assert(
      !trace.causes.some((row) =>
        game
          ? row.command?.opcode === 7
          : row.phase === 'command' && row.occurrence?.command?.kind === 'startBattle',
      ),
      'the stairs branch entered a battle',
    )
    return { cuts, aunt, stairs, guard }
  }
  const woodshed = entry('s003', 'e45', 243, 'default')
  const woodshedStairs = entry('s001', 'e2', 35664, 'default')
  const climb = entry('s001', 'e7', 133, 'legacy-001')
  const sack = entry('s001', 'e27', 2499, 'default')
  const loadShed = effect(woodshed, 244, (op) => op?.kind === 'loadScene' && op.scene === 's001')
  const stairEnd = effect(woodshedStairs, 35681, () => true, 'run-ended')
  const climbFade = effect(
    climb,
    166,
    (op) => op?.kind === 'leaf' && op.command.kind === 'fade' && op.command.dir === 'out',
    'command',
  )
  const at = (op, col, row) =>
    op?.kind === 'teleportParty' && op.pos.col === col && op.pos.row === row
  const climbShift = effect(climb, 168, (op) => at(op, 60, -24))
  const sackShift = effect(sack, 2508, (op) => at(op, 57, -24))
  const battle = effect(
    sack,
    2558,
    (op) => op?.kind === 'startBattle' && op.request.enemyTeamId === 'team-18',
    'command',
  )
  if (game) assert.deepEqual(battle.command.operands, [18, 41075, 0])
  else {
    const { choreography, ...request } = battle.occurrence.command.request
    if (choreography !== undefined)
      assert.deepEqual(choreography, [], '018 quick victory requires an unchoreographed encounter')
    assert.deepEqual(request, {
      enemyTeamId: 'team-18',
      fieldId: 24,
      boss: true,
    })
  }
  const orders = [
    aunt,
    woodshed,
    loadShed,
    woodshedStairs,
    stairEnd,
    climb,
    climbFade,
    climbShift,
    sack,
    sackShift,
    battle,
  ].map((row) => row.order)
  assert(orders.every((order, index) => !index || order >= orders[index - 1]))
  cuts.push(
    {
      id: 'woodshed-entrance',
      from: 's003',
      to: 's001',
      position: [66, 32],
      call: woodshed,
      shift: loadShed,
    },
    {
      id: 'secret-passage-reveal',
      from: 's001',
      to: 's001',
      position: [60, -24],
      call: climb,
      shift: climbShift,
    },
    {
      id: 'sack-reveal',
      from: 's001',
      to: 's001',
      position: [57, -24],
      call: sack,
      shift: sackShift,
    },
  )
  assert.equal(commands[165].opcode, 0x05, 'the last ladder pose has one redraw tick before fade')
  return {
    cuts,
    aunt,
    climb,
    sack,
    battle,
    woodshedStairs: {
      call: woodshedStairs,
      end: stairEnd,
      waits: originalWaits(commands, 35664, 35681),
    },
    ladder: { fade: climbFade, waits: [...originalWaits(commands, 133, 165), originalTickMs] },
  }
}

function visiblePose(pose, engine) {
  const sprite = identifier(pose.asset)
  // The recorded Reforge sprite ground anchor is 3 px below the Game party anchor.
  const partySprite = pose.id === 'party' || pose.id.startsWith('party-member-')
  return {
    id: pose.id,
    sprite,
    position: pose.position,
    facing: pose.facing,
    frame: pose.frame,
    rect: pose.rect.map((n, i) => n - (i === 1 && engine === 'reforge' && partySprite ? 3 : 0)),
  }
}

function inspectBattle(report, trace, source, incoming, inputs) {
  const game = report.engine === 'game'
  assert.equal(trace.engine, report.engine)
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  const events = trace.events
  assert(
    events.length &&
      events.every((event, index) => !index || event.order > events[index - 1].order),
  )
  const byKind = (kind) => events.filter((event) => event.kind === kind)
  const one = (kind) => {
    const matching = byKind(kind)
    assert.equal(matching.length, 1, `expected one native ${kind} event`)
    return matching[0]
  }
  const contact = one('trigger')
  assert.deepEqual(
    [contact.scene, contact.owner, contact.position.slice(0, 2)],
    ['s001', 'e27', INN_RESCUE_END.position],
  )
  if (game) assert.equal(contact.ip, 2499)
  const prepared = one('prepared')
  const caller = game ? one('battle-caller') : prepared
  const field = game ? caller.battleFieldId : one('field').fieldId
  const team = game ? `team-${caller.enemyTeamId}` : caller.team
  assert.deepEqual([team, field, prepared.boss, prepared.auto], ['team-18', 24, true, false])
  const actualPlayers = prepared.players.map((player) => [
    player.id ?? player.roleId,
    player.hp,
    player.mp,
  ])
  assert.deepEqual(
    actualPlayers.map(([role]) => role),
    party,
  )
  const leadingSave = game
    ? [incoming.gs.PlayerRolesRuntime.rgwHP[0], incoming.gs.PlayerRolesRuntime.rgwMP[0]]
    : [incoming.world.party[0].hp, incoming.world.party[0].mp]
  assert.deepEqual(
    actualPlayers[0].slice(1),
    leadingSave,
    'the lead fighter must inherit the 017 save',
  )
  assert.deepEqual(
    report.battle.initial.players.map(({ id, hp, mp }) => [id, hp, mp]),
    actualPlayers,
  )
  const initialEnemies = enemies.map((id, slot) => ({
    id,
    slot,
    hp: source.enemy.health,
    alive: true,
  }))
  assert.deepEqual(report.battle.initial.enemies, initialEnemies)
  assert.deepEqual([report.battle.initial.enemyTeam, report.battle.initial.field], [team, field])
  if (game)
    assert.deepEqual(
      prepared.slots.filter(Boolean).map(({ id, hp }) => [id, hp]),
      initialEnemies.map(({ id, hp }) => [id, hp]),
    )
  const ready = one('entry-complete')
  const menu = one('command-menu-drawn')
  const entrySource = one('entry-source')
  const bands = byKind('entry-band')
  assert.deepEqual(
    bands.map(({ band }) => band),
    [0, 1, 2, 3, 4, 5, 6],
  )
  assert(bands.every(({ pixels }) => pixels.length === 6))
  assert.deepEqual(entrySource.pixels, bands[0].pixels)
  assert.deepEqual(ready.pixels, bands.at(-1).pixels)
  assert(
    entrySource.pixels.every((lane, index) => lane !== ready.pixels[index]),
    'the completed reveal must replace every lane of the previous world image',
  )
  const { victory } = report.battle
  assert.deepEqual([report.battle.rounds, report.battle.commands], [0, []])
  assert.deepEqual(byKind('command'), [], 'story quick victory must not commit an order')
  assert.deepEqual(byKind('action'), [], 'story quick victory must not execute an action')
  assert.deepEqual(victory.requests, [true, false])
  assert.deepEqual([menu.turn, victory.turn], [1, 1])
  assert.deepEqual(
    victory.beforeHp,
    initialEnemies.map(({ hp }) => hp),
  )
  assert.deepEqual(
    victory.afterHp,
    enemies.map(() => 0),
  )
  const requested = one('story-victory-requested')
  const applied = one('story-victory-applied')
  assert.deepEqual([requested.requestedAtMs, requested.turn], [victory.requestedAtMs, victory.turn])
  assert.deepEqual(
    [applied.requestedAtMs, applied.appliedAtMs, applied.turn, applied.beforeHp, applied.afterHp],
    [victory.requestedAtMs, victory.appliedAtMs, victory.turn, victory.beforeHp, victory.afterHp],
  )
  const reward = one('victory-summary-drawn')
  assert(
    Number.isFinite(victory.requestedAtMs) &&
      Number.isFinite(victory.appliedAtMs) &&
      menu.atMs < victory.requestedAtMs &&
      victory.requestedAtMs <= victory.appliedAtMs &&
      victory.appliedAtMs < reward.atMs,
    'quick victory must apply after the painted command menu and before the native reward',
  )
  const roster = [0, 1].map((slot) => {
    const raw = byKind('boss-frame').find(
      (row) => row.slot === slot && row.atMs < victory.requestedAtMs,
    )
    assert(
      raw && Number.isInteger(raw.frame) && Number.isFinite(raw.x) && Number.isFinite(raw.y),
      `missing actual opening fighter draw in slot ${slot}`,
    )
    return [raw.slot, raw.frame, raw.x, raw.y]
  })
  const music = identifier(prepared.music)
  assert.equal(music, source.battleMusic)
  const audible = byKind('music-start').find(
    ({ track, context, order }) =>
      track === music && context === 'running' && order > ready.order && order < reward.order,
  )
  const finished = one('battle-finished')
  const control = one('world-control')
  assert(
    [contact, prepared, ready, menu, requested, applied, reward, finished, control].every(
      (event, index, list) => !index || event.order > list[index - 1].order,
    ),
    'battle order did not go from story trigger through victory and actual world control',
  )
  assert.deepEqual(
    [reward.exp, reward.cash],
    [source.enemy.exp * enemies.length, source.enemy.cash * enemies.length],
  )
  assert.equal(finished.result, game ? 'won' : 'victory')
  assert.equal(report.battle.result, 'victory')
  const presses = report.actions.filter(
    ({ phase, kind }) => phase === 'guard-battle' && kind === 'press',
  )
  const confirm = 'Enter'
  const confirmations = inputs.filter(
    (row) => row.type === 'keydown' && row.atMs >= menu.atMs && row.atMs <= finished.atMs,
  )
  assert.deepEqual(
    presses.map(({ key }) => key),
    report.battle.settlement.map(() => confirm),
    'the only battle inputs must confirm the native settlement',
  )
  assert.deepEqual(
    confirmations.map(({ key, repeat }) => [key, repeat]),
    presses.map(() => [confirm, false]),
    'the native battle input stream must contain one confirmation per settlement screen',
  )
  const settlement = report.battle.settlement.map(({ index, kind, atMs }, i, pages) => {
    assert.equal(index, i)
    assert(
      Number.isFinite(atMs) &&
        atMs >= reward.atMs &&
        atMs <= confirmations[i].atMs &&
        confirmations[i].atMs < (pages[i + 1]?.atMs ?? finished.atMs),
      'each settlement screen must be drawn before its own real confirmation',
    )
    return { kind: kind === 'hidden-exp-up' ? 'hidden-up' : kind }
  })
  assert.equal(settlement[0]?.kind, 'exp-cash')
  assert.equal(byKind('load-last-save').length, 0)
  assert.deepEqual(control.position.slice(0, 2), INN_RESCUE_END.position)
  assert.deepEqual(
    control.party.map(({ id }) => id),
    party,
  )
  assert.equal(identifier(control.music), 24)
  const priorCash = game ? incoming.gs.dwCash : incoming.world.money
  assert.equal(finished.cash, priorCash + reward.cash)
  assert.equal(control.cash, finished.cash)
  const exitLinger = finished.party[1]
  const liveLinger = control.party[1]
  const caps = [exitLinger.maxHP, exitLinger.maxMP]
  const beforeRecovery = actualPlayers[1].slice(1)
  const halfRecovery = beforeRecovery.map(
    (value, index) => value + Math.floor((caps[index] - value) / 2),
  )
  const atVictory = [exitLinger.hp, exitLinger.mp]
  const atControl = [liveLinger.hp, liveLinger.mp]
  assert.deepEqual(atVictory, game ? halfRecovery : beforeRecovery)
  assert.deepEqual(atControl, caps, 'the rescue story must restore Zhao Ling’er fully')
  return {
    team,
    field,
    party,
    enemies,
    music,
    audible: audible
      ? { atMs: audible.atMs, order: audible.order, context: audible.context }
      : null,
    opening: actualPlayers,
    roster,
    victory: { ...victory, requestOrder: requested.order, applicationOrder: applied.order },
    reward: { exp: reward.exp, cash: reward.cash },
    settlement,
    settlementMarks: report.battle.settlement.map(({ index, atMs }) => ({ index, atMs })),
    readyAtMs: ready.atMs,
    entryImage: {
      source: entrySource,
      firstBand: bands[0],
      lastBand: bands.at(-1),
      complete: ready,
    },
    rewardAtMs: reward.atMs,
    finishedAtMs: finished.atMs,
    controlAtMs: control.atMs,
    recovery: { beforeRecovery, atVictory, atControl, caps },
  }
}

function readRows(presentation, bounds) {
  const { engine, frames, worlds, dialogues, ink, pixels } = presentation
  assertDialogueCursors(presentation)
  assert.equal(presentation.overflow, false)
  assert.deepEqual(presentation.errors, [])
  assert.deepEqual([presentation.width, presentation.height], [64, 40])
  const light = pixels.map((sample) => {
    const bytes = Buffer.from(sample, 'base64')
    assert.equal(bytes.length, 2560)
    return {
      black: bytes.every((value) => value <= 7),
      lit: bytes.filter((value) => value >= 15).length / bytes.length,
    }
  })
  const rows = frames.map((frame, i) => {
    assert.equal(frame.id, i)
    assert(Number.isFinite(frame.atMs) && (!i || frame.atMs > frames[i - 1].atMs))
    assert(light[frame.pixels], 'missing final canvas sample')
    const world = worlds[frame.world]
    const cast = world?.cast.map((pose) => visiblePose(pose, engine)) ?? []
    return {
      ...frame,
      world,
      cast,
      leader: cast.find(({ id }) => id === 'party'),
      slots: dialogues[frame.dialogue] ?? [],
      marks: (ink[frame.ink] ?? []).map(([kind, value, x, y, ...size]) => [
        kind,
        kind === 'portrait' ? identifier(value) : kind === 'cursor' ? null : textKey(value),
        Math.round(x),
        Math.round(y),
        ...size,
      ]),
      light: light[frame.pixels],
      backdropLight: light[frame.backdrop],
      fade:
        frame.effects.held ||
        frame.effects.blackHold ||
        (engine === 'game' ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0),
    }
  })
  assert(bounds.startAtMs < bounds.endAtMs, 'invalid story capture bounds')
  // The start marker is sampled after the first settled canvas submission, before the first key.
  const first = rows.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs)
  const inStory = rows.slice(first).filter(({ atMs }) => atMs <= bounds.endAtMs)
  assert(first >= 0 && inStory.length > 0, 'missing presentation bounds')
  return inStory
}

function frameMark(row) {
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    position: row.leader?.position,
    camera: row.world?.camera,
    ambience: row.world?.ambience,
    cast: row.cast,
  }
}

function inspectCuts(rows, anchors, issue) {
  const blackout = new Set()
  const handoffs = anchors.cuts.map(({ id, from, to, position, call, shift }, index) => {
    const begin = rows.findIndex(({ atMs }) => atMs >= call.atMs)
    const nextCutAt = anchors.cuts[index + 1]?.call.atMs ?? anchors.battle?.atMs ?? Infinity
    const black = rows.findIndex((row, i) => i >= begin && row.atMs < nextCutAt && row.light.black)
    const visible = rows.findIndex(
      (row, i) => i > black && row.atMs < nextCutAt && !row.light.black,
    )
    const ready = rows.findIndex(
      (row, i) => i >= visible && row.painted && !row.fade && !row.light.black,
    )
    if (begin < 0 || black < begin || visible <= black || ready < visible) {
      issue('missing-blackout-or-scene-reveal', rows[begin], { id, shiftAtMs: shift.atMs })
      return { id }
    }
    for (const row of rows.slice(black, visible)) blackout.add(row.id)
    const previous = rows.slice(Math.max(0, begin - 3), black).findLast((row) => !row.light.black)
    const unexpected = rows
      .slice(visible, ready + 1)
      .find(
        (row) =>
          row.world?.scene !== to ||
          !equal(row.leader?.position, foot(position)) ||
          !equal(row.world?.camera, [foot(position)[0] - 160, foot(position)[1] - 112]),
      )
    if (previous?.world?.scene !== from)
      issue('wrong-scene-before-blackout', previous, { id, from })
    if (unexpected) issue('wrong-first-lit-scene-camera-or-party', unexpected, { id, to, position })
    return {
      id,
      source: frameMark(previous ?? rows[begin]),
      firstTargetDialogue: frameMark(rows[ready]),
      firstVisible: frameMark(rows[visible]),
      blackout: [rows[black].id, rows[visible].id],
    }
  })
  return { blackout, handoffs }
}

function inspectPages(rows, report, groups, locale, issue) {
  const draw = compareRenderedDialogue(
    rows
      .filter((row) => !row.effects.battle)
      .map((row) => ({
        scene: row.world?.scene,
        atMs: row.atMs,
        slots: row.slots,
      })),
    groups,
    locale,
  )
  for (const finding of draw.findings)
    issue(finding.issue, null, { id: finding.rows?.[0]?.id ?? finding.actual?.ids?.[0], finding })
  if (report.pages.length !== groups.length)
    issue('wrong-count-of-pages', null, { actual: report.pages.length, expected: groups.length })
  return groups.map((group, index) => {
    const page = report.pages[index]
    const ids = group.rows.map(({ id }) => id)
    const text = textKey(group.rows.map((row) => row.text).join(''))
    const previous = report.pages[index - 1]?.atMs ?? 0
    const row = rows.findLast(
      (row) =>
        row.painted &&
        !row.light.black &&
        !row.fade &&
        row.atMs > previous &&
        row.atMs <= page?.atMs &&
        row.world?.scene === group.scene &&
        row.slots.some((slot) => textKey(slot.lines.join('')) === text),
    )
    if (
      !row ||
      textKey(page?.text) !== text ||
      page.scene !== group.scene ||
      (report.engine === 'game'
        ? page.caller !== group.rows.at(-1).ip + 1
        : !equal(page.textIds, ids))
    ) {
      issue('complete-page-not-bound-to-drawn-dialogue', row, { id: ids[0], page })
      return { ids }
    }
    const slot = row.slots.find((slot) => textKey(slot.lines.join('')) === text).slot
    const cursor = row.marks.find(
      ([kind, , , y]) => kind === 'cursor' && (slot === 'bottom' ? y >= 100 : y < 100),
    )
    if (!cursor || !row.backdropLight || row.backdropLight.lit < 0.08)
      issue('page-cursor-or-backdrop-missing', row, { id: ids[0], cursor })
    return {
      ids,
      slot,
      ...frameMark(row),
      ink: row.marks
        .filter(([kind]) => kind !== 'cursor')
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      cursor,
    }
  })
}

function patrolWidth([x, y, width, height], [cameraX, cameraY]) {
  if (y + height <= cameraY || y >= cameraY + 200) return 0
  return Math.max(0, Math.min(x + width, cameraX + 320) - Math.max(x, cameraX))
}

function savedPatrolSeed(initial, trace, prior, original, game) {
  if (!initial?.cast.some((actor) => actor.id === 'e93')) return null
  const saved = game
    ? prior.gs.allEventObjects.find(({ id }) => id === 93)
    : prior.sceneRuntime.s004?.entities?.e93
  const position = game ? [saved?.x, saved?.y] : prior.world.script.entityPos.s004?.e93
  const origin = game ? position : position && foot([position.col, position.row])
  const facing = saved?.facing
  const layout = original.nSpriteFrames
  const savedIndex = [0, 1, 2, 3, 4].findIndex((index) =>
    equal(patrolFoot(original, index), origin),
  )
  if (savedIndex < 0 || !['down', 'left', 'right'].includes(facing) || layout !== 2) return null
  const phase =
    (game ? saved?.scriptedFrame : saved.fixedFrame) ??
    (saved.motion?.explicitAnimation ?? saved.motion?.walkPhase ?? 0) % layout
  const cause = trace.causes.find(
    (row) =>
      row.atMs <= initial.atMs &&
      row.scene === 's004' &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.phase === 'run-started' &&
          equal(row.self, { scene: 's004', entity: 'e93' }) &&
          row.author?.channel === 'auto' &&
          row.author?.behavior === 'default'),
  )
  if (!cause) return null
  const cursor = game ? saved.autoCursor : prior.sceneRuntime.s004.automatic?.e93?.cursor
  if (game) {
    const before = cause.before
    if (
      !cursor ||
      !equal([before.ip, before.idle], [cursor.ip, cursor.idleFrameCount]) ||
      !equal([before.position, before.facing, before.frame], [origin, facing, phase])
    )
      return null
  } else if (
    cursor?.behavior !== 'default' ||
    cursor.at?.stage !== 'patrol' ||
    cause.stage !== 'patrol' ||
    !cursor.resume ||
    !equal(cause.resume, cursor.resume) ||
    cause.digest !== cursor.resume.digest
  )
    return null

  return { origin, facing, cursor, phase, savedIndex, cause, causes: trace.causes }
}

const isPatrolState = (entry) =>
  entry.scene === 's004' && entry.id === 'e93' && entry.kind === 'actor'

function livePatrolSeed(trace, previous, bridge, original, game, commands) {
  const extended = extendDoorRecording(previous, bridge)
  const patrol = proveDoorHandoff(extended, bridge, commands, original, game)
  const oldDraw = extended.worldRenders.at(-1)
  const newDraw = trace.worldRenders.find((entry) => entry.scene === 's004')
  const left = extended.causes
  const lastClock = left.findLast((row) => row.phase === 'clock')
  const firstClock = trace.causes.find((row) => row.phase === 'clock')
  if (
    !oldDraw ||
    !newDraw ||
    oldDraw.atMs >= newDraw.atMs ||
    lastClock?.scene !== 's004' ||
    firstClock?.scene !== 's004' ||
    firstClock.clock?.frameId !== lastClock.clock?.frameId + 1
  )
    return null

  const middle = (event) => event.sceneVisit === oldDraw.sceneVisit && event.order < oldDraw.order
  const seed = extended.events.findLast((entry) => isPatrolState(entry) && middle(entry))
  const owner = previous.causes.findLast(
    (row) =>
      row.scene === 's004' &&
      middle(row) &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.phase === 'run-started' &&
          equal(row.self, { scene: 's004', entity: 'e93' }) &&
          row.author?.channel === 'auto' &&
          row.author?.behavior === 'default' &&
          row.stage === 'patrol'),
  )
  const first = trace.causes.find(
    (row) =>
      row.scene === 's004' &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.occurrence?.timing === 'auto' &&
          equal(row.occurrence.self, { scene: 's004', entity: 'e93' })),
  )
  if (
    !seed ||
    !owner?.runId ||
    !first ||
    first.runId !== owner.runId ||
    first.activityId !== owner.activityId ||
    first.sceneVisit !== newDraw.sceneVisit ||
    left.some((row) => row.runId === owner.runId && row.phase === 'run-ended')
  )
    return null

  const { state } = seed
  const origin = game ? state.position : foot(state.position)
  const savedIndex = [0, 1, 2, 3, 4].findIndex((index) =>
    equal(patrolFoot(original, index), origin),
  )
  const debug = state.frameDebug
  const phase = game
    ? (state.localFrame ?? state.scriptedFrame ?? state.frame)
    : (debug?.override ?? (debug?.gait ?? debug?.explicit ?? 0) % 2)
  const cursor = game ? [state.auto, state.autoIp] : state.behavior?.auto?.cursor
  if (
    savedIndex < 0 ||
    !['down', 'left', 'right'].includes(state.facing) ||
    original.nSpriteFrames !== 2 ||
    !Number.isInteger(phase) ||
    (game
      ? state.auto !== original.autoLabel || !Number.isSafeInteger(state.autoIp)
      : cursor?.behavior !== 'default' ||
        cursor?.at?.stage !== 'patrol' ||
        debug?.authority !== 'world')
  )
    return null
  // Previous draws and owners remain independent native receipts. Shift only
  // the causal inputs compared against the new collector's local draw order.
  const rebased = -bridge.throughOrder - 1
  const causes = [
    ...left
      .filter(
        (row) =>
          row.scene === 's004' &&
          row.sceneVisit === oldDraw.sceneVisit &&
          row.order > oldDraw.order,
      )
      .map((row) => ({ ...row, sceneVisit: newDraw.sceneVisit, order: row.order + rebased })),
    ...trace.causes,
  ]
  const cause = { ...owner, sceneVisit: newDraw.sceneVisit, order: oldDraw.order + rebased }
  return {
    origin,
    facing: state.facing,
    cursor,
    phase,
    savedIndex,
    cause,
    causes,
    extended,
    ancestry: {
      patrol,
      ownerOrder: owner.order,
      drawOrder: oldDraw.order,
      fromFrame: lastClock.clock.frameId,
      toFrame: firstClock.clock.frameId,
    },
  }
}

function entryPatrol(initial, rows, trace, original, commands, engine, seed) {
  const actor = initial?.cast.find(({ id }) => id === 'e93')
  if (
    !actor ||
    initial.scene !== 's004' ||
    actor.sprite !== 47 ||
    original.autoLabel !== 'L_36311' ||
    !seed
  )
    return null
  const game = engine === 'game'
  const { origin, facing, cursor, savedIndex, cause, causes, ancestry } = seed
  let { phase } = seed
  const layout = original.nSpriteFrames
  const village = rows.filter(
    (row) =>
      row.id >= initial.frame && row.world?.scene === 's004' && row.painted && !row.light.black,
  )
  const passes = trace.worldRenders.filter(
    ({ scene, sceneVisit, atMs }) =>
      scene === 's004' && sceneVisit === cause.sceneVisit && atMs <= village.at(-1).atMs,
  )
  const lastPass = passes.at(-1)
  const nextCamera = [initial.camera[0] + 16, initial.camera[1] - 8]
  if (!lastPass || !village.some(({ world }) => equal(world.camera, nextCamera))) return null
  const byRender = new Map(passes.map((pass) => [pass.renderId, pass]))
  const draws = trace.events.filter(
    (row) =>
      row.scene === 's004' &&
      row.sceneVisit === cause.sceneVisit &&
      row.id === 'e93' &&
      row.kind === 'actor-render' &&
      row.renderId <= lastPass.renderId,
  )
  if (!draws.length) return null
  const effects = patrolEffects({ causes }, cause, commands, draws.at(-1).order, game)
  if (!effects) return null
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const cullPoses = new Map(
    game
      ? []
      : renderedPoseEvidence(trace, 'e93', 's004')
          .filter((pose) => pose.sceneVisit === cause.sceneVisit && pose.viewportCull)
          .map((pose) => [pose.renderId, pose]),
  )
  const culls = []
  const moves = []
  const poses = []
  const history = new Map()
  let lastEffect = 0
  let currentFacing = facing
  let index = savedIndex
  let returning = index === 4 || (index > 0 && facing !== 'right')
  for (const draw of draws) {
    let step
    while (effects[lastEffect]?.order < draw.order) {
      const effect = effects[lastEffect++]
      if (effect.from !== index) return null
      if (effect.opcode === 20) {
        currentFacing = 'down'
        phase = commands[effect.ip].operands[0]
      } else {
        phase = (phase + 1) % layout
        if (effect.opcode !== 135) {
          const east = effect.opcode === 14
          if (step || east === returning) return null
          currentFacing = east ? 'right' : 'left'
          index += east ? 1 : -1
          if (index === 0 || index === 4) returning = index === 4
          step = { ...effect, position: patrolFoot(original, index), drawOrder: draw.order }
          moves.push(step)
        }
      }
    }
    const state = draw.state
    const actual = game ? state.position : foot(state.position)
    const rect = state.geometry?.worldRect
    if (
      !state.visible ||
      !equal(actual, patrolFoot(original, index)) ||
      state.facing !== currentFacing ||
      !rect?.every(Number.isFinite) ||
      rect[2] <= 0 ||
      rect[3] <= 0
    )
      return null
    const expectedFrame = gameNpcRequestedFrame(layout, phase, currentFacing)
    if (state.drawStatus === 'drawn') {
      const asset = game ? state.assetId : identifier(state.resourceAssetId)
      const resource = resources.get(state.frameResourceId)
      if (
        asset !== actor.sprite ||
        state.frame !== expectedFrame ||
        !resource ||
        !equal(rect, [
          actual[0] - Math.floor(resource.width / 2),
          actual[1] + 7 - resource.height,
          resource.width,
          resource.height,
        ])
      )
        return null
    } else if (game) {
      const camera = byRender.get(draw.renderId)?.view.camera
      if (state.drawStatus !== 'not-drawn' || !camera || patrolWidth(rect, [camera.x, camera.y]))
        return null
    } else {
      const selected = state.viewportCull
      if (identifier(selected?.resourceAssetId) !== actor.sprite) return null
      const throughRenderId = Math.min(draw.throughRenderId ?? draw.renderId, lastPass.renderId)
      for (let renderId = draw.renderId; renderId <= throughRenderId; renderId++) {
        const pose = cullPoses.get(renderId)
        const clock = byRender.get(renderId)
        if (
          !pose ||
          !proveReforgeEventCull(pose, clock, expectedFrame) ||
          patrolWidth(rect, [clock.view.camera.x, clock.view.camera.y])
        )
          return null
      }
      culls.push({
        renderId: draw.renderId,
        throughRenderId,
        drawOrder: draw.order,
        selectedFrame: selected.frame,
        selectedFrameResourceId: selected.selectedFrameResourceId,
      })
    }
    history.set(draw.order, { actual, effect: effects[lastEffect - 1] })
  }
  for (const row of village) {
    const camera = row.world.camera
    if (!equal(camera, initial.camera) && !equal(camera, nextCamera)) return null
    const pose = row.cast.find(({ id }) => id === 'e93')
    const pass = passes.findLast(({ atMs }) => atMs <= row.atMs)
    if (!pass || !equal(camera, [pass.view.camera.x, pass.view.camera.y])) return null
    const draw = draws.findLast(
      ({ renderId, throughRenderId }) =>
        renderId <= pass.renderId && pass.renderId <= (throughRenderId ?? renderId),
    )
    if (!draw) return null
    const { state } = draw
    const { actual, effect } = history.get(draw.order)
    const exposed = patrolWidth(state.geometry.worldRect, camera)
    if (!exposed) {
      if (pose) return null
      continue
    }
    if (
      !pose ||
      state.drawStatus !== 'drawn' ||
      !equal(pose.rect, state.geometry.worldRect) ||
      !equal(pose.position, actual) ||
      pose.facing !== state.facing ||
      pose.frame !== state.frame ||
      pose.sprite !== actor.sprite
    )
      return null
    if (draw.order !== poses.at(-1)?.drawOrder || exposed !== poses.at(-1)?.exposed)
      poses.push({
        position: pose.position,
        facing: pose.facing,
        pose: pose.frame,
        exposed,
        frame: row.id,
        atMs: row.atMs,
        drawOrder: draw.order,
        ...(effect && { sourceIp: effect.ip, causeOrder: effect.order }),
      })
  }
  return {
    origin,
    facing,
    cursor,
    scriptOrder: ancestry?.ownerOrder ?? cause.order,
    ...(ancestry && { ancestry, runId: cause.runId }),
    throughFrame: village.at(-1).id,
    moves,
    poses,
    culls,
  }
}

function hasDialogue(row) {
  return (
    row.marks.length > 0 ||
    row.slots.some((slot) => slot.lines.some(Boolean) || slot.speaker || slot.portrait)
  )
}

async function followerResources(presentation, trace) {
  const observed = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const drawn = new Map()
  for (const world of presentation.worlds)
    for (const pose of world.cast)
      if (pose.id === 'party-member-1') drawn.set(`${pose.frame}/${pose.frameResourceId}`, pose)
  assert(drawn.size > 0, 'missing actual Zhao Ling’er follower draws')
  const frames = new Map()
  const verified = new Set()
  for (const [key, pose] of drawn) {
    const frame = frames.get(pose.frame) ?? (await readWorldSpritePose(3, pose.frame))
    frames.set(pose.frame, frame)
    const actual = observed.get(pose.frameResourceId)
    assert(actual && actual.kind === 'sprite-frame', 'follower draw lacks a recorded indexed frame')
    assert.equal(identifier(pose.asset), 3)
    assert.deepEqual([actual.width, actual.height], [frame.width, frame.height])
    assert.deepEqual(actual.pixels, Array.from(frame.pixels))
    assert.deepEqual(actual.opaque, Array.from(frame.opaque))
    verified.add(key)
  }
  return {
    keys: verified,
    frames: [...frames.keys()],
    sources: frames.values().next().value.sources,
  }
}

function assetProblems(row, source, frameCounts, followers, engine, climbing, issue) {
  for (const raw of row.world.cast) {
    const sprite = identifier(raw.asset)
    const count = frameCounts[`sprite.pal.${String(sprite).padStart(3, '0')}`]
    const expected =
      raw.id === 'party'
        ? climbing && sprite === 193
          ? 193
          : 2
        : raw.id === 'party-member-1'
          ? 3
          : source.actors[row.world.scene]?.[raw.id]?.spriteNum
    const validIndex =
      raw.id === 'party-member-1'
        ? followers?.keys.has(`${raw.frame}/${raw.frameResourceId}`)
        : Number.isInteger(raw.frame) && raw.frame >= 0 && raw.frame < count
    if (
      !validIndex ||
      (expected && expected !== sprite) ||
      !Number.isInteger(raw.frameResourceId) ||
      !['up', 'down', 'left', 'right'].includes(raw.facing) ||
      !raw.rect.every(Number.isFinite)
    )
      issue('invalid-painted-actor-resource', row, {
        id: raw.id,
        count,
        expected,
        pose: visiblePose(raw, engine),
      })
  }
}

function castMotion(rows, ids, startAtMs, endAtMs) {
  const visible = rows.filter(
    (row) =>
      row.atMs >= startAtMs &&
      row.atMs < endAtMs &&
      row.painted &&
      !row.light.black &&
      !row.effects.battle,
  )
  return Object.fromEntries(
    ids.map((id) => {
      const beats = []
      for (const row of visible) {
        const pose = row.cast.find((actor) => actor.id === id) ?? null
        if (!equal(pose, beats.at(-1)?.pose)) beats.push({ frame: row.id, atMs: row.atMs, pose })
      }
      return [id, beats]
    }),
  )
}

function uniquePositions(beats) {
  const positions = []
  for (const { pose } of beats)
    if (pose && !equal(pose.position, positions.at(-1))) positions.push(pose.position)
  return positions
}

function stairPose(pose, firstWalkingFrame) {
  if (!pose || pose.frame === 3) return pose
  // On each diagonal step the intermediate draw alternates the two leg frames.
  return { ...pose, frame: pose.frame === firstWalkingFrame ? 4 : 5 }
}

function inspectCadence(id, beats, endAtMs, expectedMs, issue) {
  const measuredMs = beats.map(({ atMs }, index) => {
    const next = beats[index + 1]?.atMs ?? endAtMs
    return Number.isFinite(next) ? Math.round(next - atMs) : null
  })
  const totalMs = measuredMs.reduce((sum, interval) => sum + (interval ?? 0), 0)
  const expectedTotalMs = expectedMs.reduce((sum, interval) => sum + interval, 0)
  const proof = {
    frames: beats.map(({ frame }) => frame),
    endAtMs,
    expectedMs,
    measuredMs,
    totalMs,
    expectedTotalMs,
  }
  if (
    measuredMs.length !== expectedMs.length ||
    measuredMs.some(
      (ms, index) => ms === null || Math.abs(ms - expectedMs[index]) > cadenceToleranceMs,
    ) ||
    Math.abs(totalMs - expectedTotalMs) > 3 * cadenceToleranceMs
  )
    issue('wrong-scripted-motion-cadence', null, { id, ...proof })
  return proof
}

function inspectWoodshedStairs(rows, stairs, issue) {
  const touchPoint = [720, 680]
  const touch = rows.findLast(
    (row) =>
      row.world?.scene === 's001' &&
      row.painted &&
      !row.fade &&
      Math.abs(row.atMs - stairs.call.atMs) <= 150 &&
      equal(row.leader?.position, touchPoint),
  )
  if (
    !touch ||
    touch.leader.sprite !== 2 ||
    touch.leader.facing !== 'left' ||
    !leftWalkFrames.includes(touch.leader.frame)
  )
    issue('wrong-woodshed-stairs-touch', touch, { id: 's001/e2', expected: touchPoint })
  const movement = castMotion(rows, ['party'], touch?.atMs ?? stairs.call.atMs, stairs.end.atMs)
  const beats = movement.party.slice(touch ? 1 : 0)
  const expected = [
    [710, 670],
    [704, 664],
    [694, 654],
    [688, 648],
    [678, 638],
    [672, 632],
    [662, 622],
    [656, 616],
  ]
  const steps = beats.map(({ pose }) => pose?.position)
  // The original left gait advances the existing four-pose cycle at every nudge.
  const followsGait = leftWalkFrames.some((_, phase) =>
    movement.party.every(
      ({ pose }, i) => pose?.frame === leftWalkFrames[(phase + i) % leftWalkFrames.length],
    ),
  )
  if (
    !equal(steps, expected) ||
    !followsGait ||
    beats.some(({ pose }) => !pose || pose.sprite !== 2 || pose.facing !== 'left')
  )
    issue('wrong-woodshed-stairs-drawn-steps', null, {
      id: 's001/e2',
      expected,
      actual: movement.party,
    })
  return {
    motion: movement,
    timing: inspectCadence('s001/e2', beats, stairs.end.atMs, stairs.waits, issue),
  }
}

function inspectMotion(rows, anchors, battle, handoffs, issue) {
  if (!battle) {
    const contact = rows.find(
      (row) =>
        Math.abs(row.atMs - anchors.stairs.atMs) <= 130 &&
        row.painted &&
        equal(row.leader?.position, foot([130, 52])),
    )
    const settled = rows.find(
      (row) =>
        row.atMs >= anchors.stairs.atMs &&
        row.painted &&
        equal(row.leader?.position, foot([121, 49])) &&
        row.leader.facing === 'left',
    )
    const stairs = castMotion(
      rows,
      ['party'],
      contact?.atMs ?? anchors.stairs.atMs,
      settled?.atMs + 1,
    )
    const positions = Array.from({ length: 13 }, (_, step) =>
      foot([130, 52]).map((start) => start - Math.floor(step / 2) * 16 - (step % 2) * 10),
    )
    const gait = stairs.party[1]?.pose?.frame
    const valid =
      [4, 5].includes(gait) &&
      stairs.party.length === positions.length &&
      stairs.party.every(
        ({ pose }, i) =>
          pose?.facing === 'left' &&
          pose.sprite === 2 &&
          equal(pose.position, positions[i]) &&
          pose.frame === (i % 2 === 0 ? 3 : i % 4 === 1 ? gait : 9 - gait),
      )
    if (!contact || !settled || !valid) issue('unproved-upstairs-ascent', settled)
    return { motion: { stairs } }
  }
  const shortStairs = inspectWoodshedStairs(rows, anchors.woodshedStairs, issue)
  const room = handoffs.find(({ id }) => id === 'secret-passage-reveal')
  const restored = rows.find(
    (row) =>
      row.atMs >= (room?.firstVisible?.atMs ?? Infinity) &&
      row.painted &&
      !row.light.black &&
      !row.fade &&
      row.leader?.sprite === 2 &&
      equal(row.leader.position, foot([60, -24])) &&
      row.leader.frame === 0 &&
      row.leader.facing === 'down',
  )
  const passage = castMotion(
    rows,
    ['party', 'e8'],
    anchors.climb.atMs,
    (restored?.atMs ?? anchors.sack.atMs) + 1,
  )
  const ladder = passage.party.filter(({ pose }) => pose?.sprite === 193)
  const fadeStartedAt = anchors.ladder.fade.atMs
  const fade = rows.find((row) => row.atMs >= fadeStartedAt && row.fade)
  const ascent = ladder.filter(
    ({ atMs, pose }) => atMs < (fade?.atMs ?? Infinity) && pose.position[0] === 656,
  )
  const ascentPoses = ascent.map(({ pose }) => [pose.position[1], pose.frame])
  const expectedAscent = [
    [616, 3],
    [616, 4],
    [616, 5],
    [616, 6],
    ...[600, 584, 568].flatMap((y) => [4, 5, 6].map((frame) => [y, frame])),
    [552, 4],
  ]
  if (!equal(ascentPoses, expectedAscent) || ascent.some(({ pose }) => pose.facing !== 'down'))
    issue('wrong-secret-ladder-ascent-poses', null, {
      id: 's001/e7',
      actual: ascentPoses,
      expected: expectedAscent,
    })
  const fadeFrames = rows.filter(({ atMs }) => atMs >= fadeStartedAt && atMs <= fade?.atMs)
  const fadeRenderDelay = fade?.atMs - fadeStartedAt
  // The curtain first changes on a subsequent canvas submission after the script starts it.
  if (!fade || fadeFrames.length > 2 || fadeRenderDelay > 50)
    issue('late-secret-ladder-fade-presentation', fade, {
      id: 's001/e7',
      fadeStartedAt,
      renderFrames: fadeFrames.map(({ id }) => id),
      renderDelayMs: fadeRenderDelay,
    })
  const ladderTiming = {
    ...inspectCadence('s001/e7', ascent, fadeStartedAt, anchors.ladder.waits, issue),
    firstFadeFrame: fade?.id,
    renderDelayMs: Math.round(fadeRenderDelay),
    visibleHoldMs: Math.round(fade?.atMs - ascent.at(-1)?.atMs),
  }
  const shaft = uniquePositions(ladder).filter(([x]) => x === 656)
  const expected = [616, 600, 584, 568, 552].map((y) => [656, y])
  if (
    !equal(shaft, expected) ||
    !room?.firstVisible?.cast?.some(
      ({ id, sprite, frame, facing }) =>
        id === 'party' && sprite === 193 && frame === 2 && facing === 'down',
    )
  )
    issue('wrong-secret-ladder-pose-or-trajectory', null, { shaft, expected })
  const cover = uniquePositions(passage.e8)
  const coverSteps = Array.from({ length: 5 }, (_, index) => [1392 - index * 4, 296 - index * 2])
  if (!equal(cover, coverSteps))
    issue('wrong-secret-passage-cover-motion', null, { actual: cover, expected: coverSteps })
  if (!restored) issue('crawl-appearance-not-restored-before-player-walk', null)
  const cast = ['party', 'party-member-1', 'e25', 'e26', 'e27', 'e28', 'e29']
  const before = castMotion(rows, cast, anchors.sack.atMs, battle.readyAtMs)
  for (const [actor, x] of [
    ['e25', 1168],
    ['e26', 1200],
  ]) {
    const actual = uniquePositions(before[actor])
    const paths = Array.from({ length: 10 }, (_, step) => [x + step * 16, 376 - step * 8])
    if (!equal(actual, paths))
      issue('missing-scripted-guard-approach', null, { id: actor, actual, expected: paths })
    if (before[actor].at(-1)?.pose?.facing !== 'left')
      issue('missing-scripted-guard-turn', null, { id: actor })
  }
  if (
    !before.e27.some(({ pose }) => pose?.frame === 1) ||
    before.e27.at(-1)?.pose ||
    !before.e28.some(({ pose }) => pose?.sprite === 398)
  )
    issue('missing-sack-to-zhao-linger-draw-transition', null)
  const duplicate = before['party-member-1'].find(({ pose }) => pose)
  if (duplicate) issue('world-follower-added-before-battle-entry', null, duplicate)
  const after = castMotion(rows, cast, battle.finishedAtMs, battle.controlAtMs + 180)
  return {
    motion: { woodshedStairs: shortStairs.motion, passage, before, after },
    cadence: { woodshedStairs: shortStairs.timing, ladderAscent: ladderTiming },
  }
}

function inspectWorld(rows, report, source, anchors, proof, followers, groups, battle, issue) {
  const { handoffs, blackout } = inspectCuts(rows, anchors, issue)
  const pages = inspectPages(rows, report, groups, source.locale, issue)
  const worldRows = rows.filter((row) => !row.effects.battle)
  const expectedScenes =
    report.case === 'stairs' ? INN_RESCUE_SCENES.slice(0, 2) : INN_RESCUE_SCENES
  const coverage = requireSceneTransferCoverage(worldRows, expectedScenes)
  if (coverage) issue(coverage.issue, null, coverage)
  const initial = worldRows.find((row) => row.painted && !row.light.black && !row.fade)
  // Game emits world-control from the same draw after the canvas submission.
  const readyAfter = battle ? battle.controlAtMs - 12 : report.guardAttempt.beforeAtMs
  const isReadyView = (row) =>
    row.atMs >= readyAfter && row.painted && !row.light.black && !row.fade
  const last = battle ? worldRows.find(isReadyView) : worldRows.findLast(isReadyView)
  const terminal = continuousGrid(report.endWorld.position, report.engine)
  if (
    initial?.world?.scene !== startWorld.scene ||
    !equal(initial.leader?.position, foot(startWorld.position))
  )
    issue('wrong-first-frame-from-017', initial)
  if (
    last?.world?.scene !== report.endWorld.scene ||
    !equal(last.leader?.position, foot(terminal)) ||
    last?.leader?.facing !== report.endWorld.facing ||
    hasDialogue(last)
  )
    issue('wrong-first-free-world', last)
  const seen = new Map()
  const paintedPoses = new Map()
  for (const row of worldRows) {
    if (row.cinematic) issue('unexpected-film', row)
    if (row.light.black && !blackout.has(row.id) && !row.effects.victoryReturn)
      issue('unexpected-black-frame', row)
    if (!row.painted || row.light.black) continue
    if (
      !row.leader ||
      row.world.map !== source.maps[row.world.scene] ||
      row.world.ambience !== 'day' ||
      !equal(
        row.world.camera,
        row.leader.position.map((n, index) => n - (index ? 112 : 160)),
      )
    )
      issue('wrong-lit-world-view', row)
    if (!row.fade && hasDialogue(row) && (!row.backdropLight || row.backdropLight.lit < 0.08))
      issue('black-world-behind-visible-dialogue', row)
    const climbing = row.atMs >= anchors.climb?.atMs && row.atMs < anchors.sack?.atMs
    assetProblems(row, source, proof.frameCounts, followers, report.engine, climbing, issue)
    for (const pose of row.cast) {
      const id = `${row.world.scene}/${pose.id}`
      const track = seen.get(id) ?? new Set()
      track.add(pose.sprite)
      seen.set(id, track)
      // Leader walking and scripted motion have their own input and pose checks.
      // For every other visible sprite retain each new painted pose in order.
      if (pose.id !== 'party') {
        const poses = paintedPoses.get(id) ?? []
        if (!equal(poses.at(-1), pose)) poses.push(pose)
        paintedPoses.set(id, poses)
      }
    }
  }
  const battleRows = rows.filter((row) => row.effects.battle)
  const actualBattle = battleRows.filter((row) => !row.effects.battleEntry && !row.light.black)
  let combat
  if (report.case === 'stairs') {
    if (battleRows.length) issue('unexpected-battle-render-in-stairs', battleRows[0])
    const guard = pages.at(-1)
    for (const id of ['e60', 'e61']) {
      if (!guard?.cast?.some((pose) => pose.id === id))
        issue('guard-missing-at-refusal', null, { id })
    }
    const blocked = worldRows.filter(
      (row) => row.atMs >= report.guardAttempt.beforeAtMs && row.atMs <= report.guardAttempt.atMs,
    )
    const wrong = blocked.find(
      (row) =>
        row.world?.scene !== 's003' ||
        !equal(row.leader?.position, foot(INN_RESCUE_GUARD.position)) ||
        row.leader.facing !== INN_RESCUE_GUARD.facing ||
        hasDialogue(row),
    )
    if (!blocked.length || wrong) issue('refusal-did-not-block-the-attempted-step', wrong)
  } else {
    if (!battle.audible) issue('missing-native-battle-music-start', null)
    const firstFight = actualBattle.find(({ atMs }) => atMs >= battle.readyAtMs)
    if (!firstFight) issue('missing-visible-battle', battleRows[0])
    const firstRet = worldRows.find(
      (row) => row.id > (battleRows.at(-1)?.id ?? Infinity) && !row.light.black,
    )
    // The dither deliberately retains the last world render until each lane is replaced.
    const stale = battleRows.find((row) => row.atMs >= battle.readyAtMs && hasDialogue(row))
    if (stale) issue('world-dialogue-carried-into-battle', stale)
    if (
      firstRet?.world?.scene !== 's001' ||
      !equal(firstRet.leader?.position, foot(INN_RESCUE_END.position)) ||
      !equal(firstRet.world?.camera, [1296 - 160, 264 - 112]) ||
      hasDialogue(firstRet)
    )
      issue('wrong-first-lit-frame-after-battle', firstRet)
    const terminalLinger = last?.cast.find(({ id }) => id === 'party-member-1')
    if (terminalLinger?.sprite !== 3 || last?.cast.some(({ id }) => id === 'e28'))
      issue('zhao-linger-party-pose-not-bound-to-first-control', last)
    const rewardFrame = actualBattle.find(
      ({ atMs }) => atMs >= battle.rewardAtMs && atMs < battle.finishedAtMs,
    )
    if (!rewardFrame) issue('drawn-victory-reward-not-bound-to-canvas', null)
    const settlements = battle.settlementMarks.map(({ index, atMs }) => {
      const paint = actualBattle.findLast(
        (row) => row.atMs <= atMs && row.atMs >= battle.rewardAtMs,
      )
      if (!paint || atMs >= battle.finishedAtMs)
        issue('settlement-page-not-bound-to-canvas', paint, { id: index, atMs })
      return { index, frame: paint?.id, pixels: paint?.pixels }
    })
    if (new Set(settlements.map(({ pixels }) => pixels)).size !== settlements.length)
      issue('settlement-pages-share-the-same-drawn-image', rewardFrame)
    if (battleRows.length && firstRet) {
      const entry = battleRows[0]
      const previousWorld = worldRows.findLast((row) => row.id < battleRows[0].id && row.painted)
      if (
        report.engine === 'reforge' &&
        (!previousWorld || hasDialogue(previousWorld) || previousWorld.pixels !== entry.pixels)
      )
        issue('battle-entry-not-bound-to-cleared-world-frame', entry, {
          previousWorld: previousWorld?.id,
          previousPixels: previousWorld?.pixels,
          entryPixels: entry.pixels,
        })
      combat = {
        id: 'native-battle-and-return',
        source: frameMark(entry),
        firstTargetDialogue: frameMark(firstRet),
        firstFight: firstFight?.id,
        rewardFrame: rewardFrame?.id,
        settlements,
        lastFight: battleRows.at(-1).id,
        frames: actualBattle.length,
        previousWorld: previousWorld && {
          ...frameMark(previousWorld),
          ink: previousWorld.marks,
          pixels: previousWorld.pixels,
          entryPixels: entry.pixels,
        },
      }
    }
  }
  return {
    pages,
    handoffs,
    combat,
    ...inspectMotion(rows, anchors, battle, handoffs, issue),
    initial: initial && frameMark(initial),
    terminal: last && frameMark(last),
    actors: Object.fromEntries(Array.from(seen, ([id, sprites]) => [id, [...sprites].sort()])),
    paintedPoses: Object.fromEntries(paintedPoses),
    count: rows.length,
  }
}

function checkTerminalSave(report, trace, saved, fresh) {
  const { engine, checkpointWorld } = report
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.checks.terminalRestore, 'passed')
  assert.deepEqual(report.persistence, {
    ...verifyTempleRestore(engine, fresh, saved),
    freshContext: true,
  })
  assert.deepEqual(checkpointWorld, {
    ...report.endWorld,
    position: continuousGrid(report.endWorld.position, engine),
  })
  if (engine === 'game') {
    const capture = trace.saveCaptures.at(-1)
    assert.equal(trace.saveCompletions.at(-1).captureSeq, capture.seq)
    assertBoatGameSaveCapture(saved, capture.payload)
  }
  checkTerminalWorld(engine, saved, checkpointWorld)
}

function checkTerminalWorld(engine, payload, point) {
  const game = engine === 'game'
  assert.deepEqual(
    game ? payload.gs.partyMembers : payload.world.party.map(({ template }) => template),
    game ? [0, 1] : party,
  )
  const native = game ? payload.gs.party : (payload.position.pos ?? payload.position)
  const scene = game ? payload.gs.wNumScene : sceneNumber(payload.position.sceneId)
  const position = game ? continuousGrid([native.x, native.y], engine) : [native.col, native.row]
  const facing = game ? native.facing : payload.position.facing
  assert.deepEqual(
    [scene, position, facing],
    [sceneNumber(point.scene), point.position, point.facing],
  )
}

async function readSide(path, engine, mode, source) {
  const directory = dirname(path)
  const raw = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = raw.value
  const story = mode === 'story'
  assert.deepEqual(
    [report.engine, report.fragment, report.case, report.status, report.route.status],
    [engine, '018', mode, 'passed', 'passed'],
  )
  if (story)
    assert.equal(
      report.battle?.victory?.mode,
      'quick-victory',
      '018 story requires a recorded quick victory after the native command menu',
    )
  assert(['capture', 'verify'].includes(report.profile) && report.kind === report.profile)
  assert.deepEqual(report.errors, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const current = await recordingDependencies(repoRoot, {
    entry: 'scripts/e2e/inn-rescue.mjs',
    traceConfig: story
      ? 'scripts/e2e/inn-rescue.config.mts'
      : `scripts/e2e/night-exit-${engine}.config.mts`,
    packageName: engine,
    declared: browserJourneySources(innRescueSources(engine)),
  })
  assertDependencyClosure(report.dependencies, current)
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, hash]) => current.hashes[file] !== hash)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  const prior = await readCheckpointInput(report.predecessor, engine, '017')
  const [priorReport] = prior.artifacts
  assert.equal(priorReport.sha256, report.predecessor.reportSha256)
  assert.deepEqual(priorReport.value.checkpointWorld, startWorld)
  assert.deepEqual(
    [priorReport.value.profile, priorReport.value.case, priorReport.value.checks.terminalRestore],
    ['verify', 'story', 'passed'],
  )
  assert.equal(report.contextTraces.length, story ? 2 : 1)
  const [priorTrace, presentation, ...traces] = await Promise.all([
    readLongEvidenceArtifact(dirname(priorReport.path), priorReport.value.contextTraces[1]),
    readEvidenceArtifact(directory, report.presentation),
    ...report.contextTraces.map((ref) => readLongEvidenceArtifact(directory, ref)),
  ])
  const evidence = [priorTrace, presentation, ...traces]
  assert(evidence.every(({ binding }) => binding.status === 'verified'))
  assert.equal(presentation.value.engine, engine)
  const trace = traces[0].value
  verifyTempleRestore(engine, priorTrace.value, prior.payload)
  assert.deepEqual(
    report.checks.predecessorRestore,
    verifyTempleRestore(engine, trace, prior.payload),
  )
  let battle
  let freshFollowers
  if (story) {
    const [terminal, nativeBattle, freshPresentation] = await Promise.all(
      [report.checkpoint, report.battleTrace, report.freshPresentation].map((reference) =>
        readEvidenceArtifact(directory, reference),
      ),
    )
    assert(
      [terminal, nativeBattle, freshPresentation].every(
        ({ binding }) => binding.status === 'verified',
      ),
    )
    evidence.push(terminal, nativeBattle, freshPresentation)
    checkTerminalSave(report, trace, terminal.value, traces[1].value)
    battle = nativeBattle.value
    freshFollowers = await followerResources(freshPresentation.value, traces[1].value)
    const restoreFrames = freshPresentation.value.frames
    const rows = readRows(freshPresentation.value, {
      startAtMs: restoreFrames[0].atMs,
      endAtMs: restoreFrames.at(-1).atMs,
    })
    const first = rows.find((row) => row.painted && !row.light.black && !row.fade)
    const last = rows.findLast((row) => row.painted && !row.light.black && !row.fade)
    assert(
      first &&
        first.world?.scene === INN_RESCUE_END.scene &&
        equal(first.leader?.position, foot(INN_RESCUE_END.position)) &&
        first.cast.some(({ id, sprite }) => id === 'party-member-1' && sprite === 3) &&
        !hasDialogue(first),
      'the fresh save did not present the playable bedroom with both party members',
    )
    assert(
      last &&
        last.id > first.id &&
        equal(last.leader?.position, foot(INN_RESCUE_FRESH.completion.position)) &&
        last.cast.some(({ id, sprite }) => id === 'party-member-1' && sprite === 3) &&
        !hasDialogue(last),
      'a real walking frame with both members must follow the fresh restore',
    )
  } else {
    assert(
      !report.checkpoint && !report.checkpointWorld,
      'stairs branch advanced the checkpoint chain',
    )
    const { beforeAtMs, atMs, startTick, endTick, point } = report.guardAttempt
    assert.deepEqual(point, INN_RESCUE_GUARD)
    assert(atMs > beforeAtMs && endTick >= startTick + 3)
    assert.deepEqual(
      report.actions
        .filter(({ phase }) => phase === 'guard-blocked-input')
        .map(({ kind, key }) => [kind, key]),
      [
        ['down', 'ArrowRight'],
        ['up', 'ArrowRight'],
      ],
    )
    assert.deepEqual(
      trace.inputs
        .filter((row) => row.atMs >= beforeAtMs && row.atMs <= atMs)
        .map(({ type, key, repeat }) => [type, key, repeat]),
      [
        ['keydown', 'ArrowRight', false],
        ['keyup', 'ArrowRight', false],
      ],
    )
    const withheld = trace.events.find(
      (row) =>
        row.atMs >= beforeAtMs &&
        row.atMs <= atMs &&
        row.kind === 'actor' &&
        row.id === 'party' &&
        row.before &&
        !equal(row.before.position, row.state.position),
    )
    assert(!withheld, 'a native world position advanced in the blocked input window')
  }
  return inspectSide(
    {
      report,
      trace,
      presentation: presentation.value,
      battle,
      predecessor: prior.payload,
      traces: traces.map(({ value }) => value),
      originals: [raw, ...prior.artifacts, ...evidence],
      sourceChanges,
      freshFollowers,
      path,
    },
    mode,
    source,
  )
}

async function inspectSide(
  {
    report,
    trace,
    presentation,
    battle: recordedBattle,
    predecessor,
    previousReport,
    precedingTraces,
    worldBridge,
    terminal,
    traces = [trace],
    files,
    originals = files,
    sourceChanges = [],
    freshFollowers,
    path,
    mode: inputMode,
  },
  mode,
  source,
) {
  const { engine } = report
  const story = mode === 'story'
  const continuous =
    inputMode === 'continuous' ||
    (inputMode === 'continuous-diagnostic' && Boolean(precedingTraces?.length))
  const live = continuous || inputMode === 'continuous-diagnostic'
  if (live) {
    assert.deepEqual(
      [report.fragment, report.case, report.profile, report.status, report.route.status],
      ['018', 'story', inputMode, 'passed', 'passed'],
    )
    assert.equal(report.battle?.victory?.mode, 'quick-victory')
    assert(terminal && predecessor && presentation && recordedBattle)
    assert.deepEqual(
      [previousReport?.fragment, previousReport?.endWorld],
      ['017', startWorld],
      '018 did not inherit the actual inn door boundary',
    )
  }
  assert.equal(presentation.engine, engine)
  assert.equal(report.endWorld.controlReturned, true)
  const end = story ? INN_RESCUE_END : INN_RESCUE_GUARD
  assert.deepEqual(
    [
      report.endWorld.scene,
      continuousGrid(report.endWorld.position, engine),
      report.endWorld.facing,
    ],
    [end.scene, end.position, end.facing],
  )
  if (live) checkTerminalWorld(engine, terminal, end)
  const battle = story && inspectBattle(report, recordedBattle, source, predecessor, trace.inputs)
  const followers = story && (await followerResources(presentation, trace))
  const route = verifyRoute(report, traces, live)
  const anchors = inspectCauses(trace, engine, mode, source.commands)
  const touchLeads = mode === 'stairs' && verifyInnTouchLeads(trace, engine, '018', mode)
  const spriteProof = await checkSpriteResources(trace, engine, repoRoot)
  assert.equal(spriteProof.status, 'proved', JSON.stringify(spriteProof.witness))
  const findings = new Map()
  const issue = (kind, row, details = {}) => {
    const key = JSON.stringify([kind, row?.world?.scene, details.id])
    if (!findings.has(key))
      findings.set(key, {
        engine,
        issue: kind,
        scene: row?.world?.scene,
        frame: row?.id,
        atMs: row?.atMs,
        ...details,
      })
  }
  const rows = readRows(presentation, report.storyBounds)
  assert(rows.length > 30, 'missing story frame stream')
  const stride = inspectOrdinaryPlayerStride(report, trace, presentation)
  for (const { issue: kind, ...detail } of stride.findings) {
    const row = rows.find(({ id }) => id === detail.paints?.[0]?.frame)
    issue(kind, row, detail)
  }
  const views = inspectWorld(
    rows,
    report,
    source,
    anchors,
    spriteProof,
    followers,
    groupDialogue(source.commands, mode),
    battle,
    issue,
  )
  const seed = continuous
    ? livePatrolSeed(
        trace,
        precedingTraces?.[0],
        worldBridge,
        source.actors.s004.e93,
        engine === 'game',
        source.commands,
      )
    : savedPatrolSeed(views.initial, trace, predecessor, source.actors.s004.e93, engine === 'game')
  if (continuous) {
    assert(seed, 'cannot bind inn patrol to the previous live visit')
    const resources = await checkSpriteResources(seed.extended, engine, repoRoot)
    assert.equal(resources.status, 'proved', JSON.stringify(resources.witness))
  }
  const patrol = entryPatrol(
    views.initial,
    rows,
    trace,
    source.actors.s004.e93,
    source.commands,
    engine,
    seed,
  )
  if (continuous) assert(patrol, 'missing native patrol proof at inn entry')
  return {
    engine,
    profile: report.profile,
    report: path,
    revision: report.revision,
    predecessor: report.predecessor,
    route,
    battle,
    entryPatrol: patrol,
    findings: [...findings.values()],
    sourceChanges,
    spriteProof,
    ...(touchLeads && { touchLeads }),
    ...(followers && {
      followerResources: {
        story: followers.frames,
        ...(freshFollowers && { fresh: freshFollowers.frames }),
        sources: followers.sources,
      },
    }),
    originals: originals.map(({ path, sha256, byteLength }) => ({
      path,
      sha256,
      byteLength,
    })),
    ...views,
  }
}

export const innRescueSemanticPaths = [
  'data/extracted/events/all.json',
  'projects/pal/content/locale.json',
  'projects/pal/content/enemy-teams.json',
  'projects/pal/content/enemies.json',
  'projects/pal/content/scenes/s001.json',
  ...INN_RESCUE_SCENES.map((id) => `data/extracted/data/scene/${Number(id.slice(1))}.json`),
]

async function compareInnRescueSides(inputs, mode, profile = 'verify') {
  const continuous = profile === 'continuous'
  const diagnostic = profile === 'continuous-diagnostic'
  const savedGame = diagnostic && typeof inputs[0] === 'string'
  assert(['story', 'stairs'].includes(mode))
  const [events, locale, enemyTeams, enemiesData, bedroom, ...maps] = await Promise.all(
    innRescueSemanticPaths.map(read),
  )
  assert.deepEqual(enemyTeams.find(({ id }) => id === 'team-18').slots, enemies)
  const source = {
    commands: events.segments.find(({ name }) => name === 'all').commands,
    locale,
    enemy: enemiesData.find(({ id }) => id === enemies[0]).stats,
    battleMusic: identifier(bedroom.battleMusic),
    maps: Object.fromEntries(
      INN_RESCUE_SCENES.map((id, index) => [
        id,
        `map-${String(maps[index].mapNum).padStart(3, '0')}`,
      ]),
    ),
    actors: Object.fromEntries(
      INN_RESCUE_SCENES.map((id, index) => [
        id,
        Object.fromEntries(maps[index].eventObjects.map((actor) => [`e${actor.id}`, actor])),
      ]),
    ),
  }
  const current =
    (continuous || diagnostic) && (await hashRepositoryFiles(repoRoot, innRescueSemanticPaths))
  const recordings = await Promise.all(
    inputs.map((input, index) => {
      const engine = ['game', 'reforge'][index]
      if (!continuous && (!diagnostic || (savedGame && engine === 'game')))
        return readSide(resolve(input), engine, mode, source)
      assert.equal(input.report.engine, engine)
      assert.equal(input.mode, profile)
      const sourceChanges = Object.entries(current).flatMap(([file, hash]) => {
        const recorded = input.report.hashes?.[file] ?? null
        return recorded === hash ? [] : [{ engine, file, recorded, current: hash }]
      })
      return inspectSide({ ...input, sourceChanges }, mode, source)
    }),
  )
  const [game, reforge] = recordings
  assert.equal(game.revision, reforge.revision)
  if (savedGame) {
    assert.deepEqual([game.profile, reforge.profile], ['verify', profile])
    assert.deepEqual(game.route.slice(0, -1), reforge.route)
  } else {
    assert.equal(game.profile, reforge.profile)
    assert.deepEqual(game.route, reforge.route)
  }
  const findings = recordings.flatMap((side) => side.findings)
  const reviewedDifferences = []
  const match = (issue, id, a, b) => {
    if (!equal(a, b)) findings.push({ issue, id, game: a, reforge: b })
  }
  for (const [index, page] of game.pages.entries()) {
    const other = reforge.pages[index]
    for (const field of ['ids', 'scene', 'position', 'camera', 'slot', 'ink', 'cursor', 'cast'])
      match(`dialogue-${field}`, page.ids[0], page[field], other[field])
  }
  for (const [index, cut] of game.handoffs.entries()) {
    const other = reforge.handoffs[index]
    for (const field of ['scene', 'position', 'camera', 'cast'])
      match(
        `first-visible-${field}`,
        cut.id,
        cut.firstVisible?.[field],
        other.firstVisible?.[field],
      )
  }
  for (const key of ['initial', 'terminal']) {
    for (const field of ['scene', 'position', 'camera'])
      match(`world-${field}`, key, game[key]?.[field], reforge[key]?.[field])
    const [a, b] = [game[key]?.cast, reforge[key]?.cast]
    const patrol = (cast) => cast?.find(({ id }) => id === 'e93')
    if (
      key === 'initial' &&
      game.entryPatrol &&
      reforge.entryPatrol &&
      !equal(patrol(a), patrol(b))
    ) {
      const excludingPatrol = (cast) => cast.filter(({ id }) => id !== 'e93')
      match('world-cast', key, excludingPatrol(a), excludingPatrol(b))
    } else match('world-cast', key, a, b)
  }
  match('visible-actor-and-resource-coverage', mode, game.actors, reforge.actors)
  for (const id of new Set([
    ...Object.keys(game.paintedPoses),
    ...Object.keys(reforge.paintedPoses),
  ])) {
    if (
      id === 's004/e93' &&
      game.entryPatrol &&
      reforge.entryPatrol &&
      !equal(game.paintedPoses[id], reforge.paintedPoses[id])
    ) {
      reviewedDifferences.push({
        id,
        aspect:
          continuous || (diagnostic && !savedGame)
            ? 'source-verified-same-page-017-entry-patrol'
            : 'source-verified-entry-patrol-from-each-017-save',
        game: game.entryPatrol,
        reforge: reforge.entryPatrol,
      })
      continue
    }
    match('visible-world-sprite-poses', id, game.paintedPoses[id], reforge.paintedPoses[id])
  }
  for (const [step, actors] of Object.entries(game.motion)) {
    for (const [actor, track] of Object.entries(actors)) {
      const other = reforge.motion[step][actor]
      if (step === 'woodshedStairs') {
        const motion = (beats) =>
          beats.map(
            ({ pose }, i) => pose && { ...pose, frame: leftWalkFrames[i % leftWalkFrames.length] },
          )
        match('scripted-actor-draw-sequence', `${step}/${actor}`, motion(track), motion(other))
        if (
          !equal(
            track.slice(0, 2).map(({ pose }) => pose?.frame),
            other.slice(0, 2).map(({ pose }) => pose?.frame),
          )
        )
          reviewedDifferences.push({
            id: 's001/e2',
            aspect: 'woodshed-stair-gait-inherited-from-the-touch-step',
            game: track.slice(0, 2),
            reforge: other.slice(0, 2),
          })
        continue
      }
      if (step === 'stairs') {
        const gamePhase = track[1]?.pose?.frame
        const reforgePhase = other[1]?.pose?.frame
        match(
          'scripted-actor-draw-sequence',
          `${step}/${actor}`,
          track.map(({ pose }) => stairPose(pose, gamePhase)),
          other.map(({ pose }) => stairPose(pose, reforgePhase)),
        )
        if (gamePhase !== reforgePhase)
          reviewedDifferences.push({
            id: 's003/e46',
            aspect: 'stairs-alternating-leg-phase',
            game: track[1],
            reforge: other[1],
          })
        continue
      }
      match(
        'scripted-actor-draw-sequence',
        `${step}/${actor}`,
        track.map(({ pose }) => pose),
        other.map(({ pose }) => pose),
      )
    }
  }
  if (mode === 'story') {
    for (const field of [
      'team',
      'field',
      'party',
      'enemies',
      'music',
      'roster',
      'reward',
      'settlement',
    ])
      match(`native-battle-${field}`, 'team-18', game.battle[field], reforge.battle[field])
    for (const field of ['beforeRecovery', 'atControl', 'caps'])
      match(
        `native-battle-recovery-${field}`,
        'zhao-linger',
        game.battle.recovery[field],
        reforge.battle.recovery[field],
      )
    if (!equal(game.battle.recovery.atVictory, reforge.battle.recovery.atVictory))
      reviewedDifferences.push({
        id: 'zhao-linger',
        aspect: 'world-half-recovery-at-different-native-victory-callbacks',
        game: game.battle.recovery,
        reforge: reforge.battle.recovery,
      })
  }
  const sourceChanges = recordings.flatMap((side) => side.sourceChanges)
  return {
    fragment: '018',
    case: mode,
    kind: continuous ? 'continuous-story-comparison' : 'archived-recording-recomparison',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings,
    comparison: { findings, reviewedDifferences },
    sourceChanges,
  }
}

export function compareInnRescue(gameReport, reforgeReport, mode) {
  return compareInnRescueSides([gameReport, reforgeReport], mode)
}

export function compareContinuousInnRescue(sides) {
  assert.equal(sides.length, 2)
  return compareInnRescueSides(sides, 'story', 'continuous')
}

export function compareDiagnosticInnRescue(gameReport, reforge) {
  assert.equal(typeof gameReport, 'string')
  return compareInnRescueSides([gameReport, reforge], 'story', 'continuous-diagnostic')
}

/** A local 017→018 rehearsal retains the live patrol on both sides. */
export function compareDiagnosticInnRescuePair(sides) {
  assertDiagnosticPair(sides, '017', '018')
  for (const side of sides) {
    assert.equal(side.precedingTraces.length, 1)
    assert(side.worldBridge)
  }
  return compareInnRescueSides(sides, 'story', 'continuous-diagnostic')
}
