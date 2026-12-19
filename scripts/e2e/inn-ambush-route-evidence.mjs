import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertFixedSchedule, bindRouteSession, verifyHeldLeg } from './fixed-route-receipts.mjs'
import {
  INN_AMBUSH_CONTACT,
  INN_AMBUSH_END,
  INN_AMBUSH_FRESH,
  INN_AMBUSH_ROUTES,
  INN_AMBUSH_SCENES,
} from './inn-ambush-route.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import {
  actorPose,
  asset,
  cameraAt,
  caption,
  crew,
  displayRows,
  foot,
  hasInk,
  poseWithoutRect,
  sprite,
  witness,
} from './story-world-frames.mjs'

export const maps = { s004: 'map-001', s003: 'map-010', s001: 'map-012' }
const sceneIndex = (scene) => Number(scene.slice(1)) + 1
export const leaf = (event) => event.occurrence?.command?.command
export const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))
export function collect(engine) {
  const findings = new Map()
  return {
    findings,
    issue(issue, row, details = {}) {
      const key = JSON.stringify([issue, row?.world?.scene, details.id])
      if (!findings.has(key))
        findings.set(key, { engine, issue, frame: row?.id, atMs: row?.atMs, ...details })
    },
  }
}

function bindAmbushInputs(report, story, fresh) {
  const { actions, route, contact } = report
  const restore = fresh && INN_AMBUSH_FRESH
  const specs = [...INN_AMBUSH_ROUTES, INN_AMBUSH_CONTACT]
  // Contact ends in a battle request, so its actual movement is stored
  // beside the launch instead of among the freely walking route legs.
  const legs = [...route.legs]
  legs.splice(INN_AMBUSH_ROUTES.length, 0, contact)
  if (restore) specs.push(restore)
  assertFixedSchedule({ actions, route: { ...route, legs } }, specs, restore)

  const held = new Map(specs.map(({ id }) => [id, []]))
  // Game's F5 belongs to this document even though it follows the end
  // marker. Only title-page inputs before the first paint are outside it.
  const delivered = bindRouteSession(
    actions.filter((a) => a.scope === 'story' && a.context !== 'terminal-restore'),
    story.inputs.filter((e) => e.atMs >= report.storyBounds.startAtMs),
    held,
  )
  if (fresh) {
    const { startOrder } = route.legs.at(-1)
    const extra = bindRouteSession(
      actions.filter((a) => a.context === 'terminal-restore'),
      fresh.inputs.filter((edge) => edge.order > startOrder),
      held,
    )
    assert.equal(extra.size, 0)
  }
  return { delivered, held }
}

export function verifyRoute(report, story, fresh, battle) {
  const { engine, route, contact } = report
  const game = engine === 'game'
  const { delivered, held } = bindAmbushInputs(report, story, fresh)
  verifyInnAmbushApproachInputs(report, story, battle)
  const legs = fresh ? [...INN_AMBUSH_ROUTES, INN_AMBUSH_FRESH] : INN_AMBUSH_ROUTES
  const out = legs.map((spec, index) => {
    const leg = route.legs[index]
    const trace = index < INN_AMBUSH_ROUTES.length ? story : fresh
    const plan = verifyHeldLeg(engine, leg, spec, held.get(spec.id), INN_AMBUSH_FRESH)
    const receipt = committedRouteReceipt({
      ...leg,
      id: spec.id,
      engine,
      trace,
      scene: spec.scene,
      ready: true,
      inputCount: plan.steps.length,
      end: {
        scene: game ? sceneIndex(plan.completion.scene) : plan.completion.scene,
        position: plan.completion.position,
      },
    })
    assert.deepEqual(receipt, leg.replay)
    return receipt
  })
  const plan = contact.inputPlan
  // The native hostile caller is proved separately from the movement commits.
  const approach = committedRouteReceipt({
    ...contact,
    id: plan.id,
    engine,
    trace: story,
    scene: INN_AMBUSH_CONTACT.scene,
    ready: true,
    inputCount: plan.steps.length,
    end: { scene: game ? 4 : 's003', position: plan.completion.position },
  })
  assert.deepEqual(
    approach.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  return {
    route: fresh ? [...out.slice(0, -1), approach, out.at(-1)] : [...out, approach],
    delivered,
  }
}

export function inspectCalls(trace, engine, commands, issue) {
  const game = engine === 'game'
  const { causes } = trace
  function once(id, find) {
    const hits = causes.filter(find)
    assert.equal(hits.length, 1, `native ${id} occurrence`)
    return hits[0]
  }
  function pc(ip, scene, actor, continues = false) {
    const matches = (event) =>
      event.phase === 'command' &&
      event.ip === ip &&
      event.scene === scene &&
      (actor === undefined || event.actor === actor) &&
      equal(event.command, commands[ip])
    if (!continues) return once(`original script ${ip}`, matches)
    const events = causes.filter(matches)
    assert.equal(new Set(events.map(({ runId }) => runId)).size, 1, `original ${ip} continuation`)
    return ip === 2882 ? events.at(-1) : events[0]
  }
  const run = (scene, kind, behavior, entity) =>
    once(
      `${scene}/${entity ?? 'onEnter'}/${behavior}`,
      ({ phase, author }) =>
        phase === 'run-started' &&
        author?.kind === kind &&
        author.scene === scene &&
        (author.behavior ?? author.hook) === behavior &&
        (entity === undefined || (author.entity === entity && author.channel === 'trigger')),
    )
  const command = (root, description, predicate) =>
    once(
      description,
      (event) =>
        event.runId === root.runId &&
        event.phase === 'command' &&
        predicate(leaf(event) ?? event.occurrence?.command?.request),
    )
  const door = game ? pc(43, 's004', 94) : run('s004', 'entity-behavior', 'default', 'e94')
  const e59 = game ? pc(2719, 's003', 59) : run('s003', 'entity-behavior', 'legacy-002', 'e59')
  const entry = game
    ? pc(44, 's004', 94)
    : command(door, 'hall load', (op) => op?.kind === 'loadScene' && op.scene === 's003')
  const caller = game
    ? pc(2721, 's003', 59)
    : once(
        'actual e59 battle request',
        (event) =>
          event.runId === e59.runId &&
          event.phase === 'command' &&
          event.occurrence?.command?.kind === 'startBattle' &&
          equal(
            [
              event.occurrence.command.request.enemyTeamId,
              event.occurrence.command.request.fieldId,
              event.occurrence.command.request.boss,
            ],
            ['team-19', 24, true],
          ),
      )
  if (!game) {
    const choreography = caller.occurrence.command.request.choreography
    if (
      !Array.isArray(choreography) ||
      choreography.length !== 1 ||
      !equal(
        [choreography[0].at, choreography[0].once, choreography[0].when],
        ['battleStart', true, { kind: 'playerInParty', role: 'zhao-linger' }],
      )
    )
      issue('ambush-dialogue-not-bound-to-the-native-encounter-start', null, { choreography })
  }
  const aftermath = game ? pc(2722, 's003', 59) : e59
  const fade = game
    ? pc(2856, 's003', 59, true)
    : command(e59, 'aftermath fade', (op) => op?.kind === 'fade' && op.dir === 'out')
  const upstairs = game
    ? pc(2870, 's003', 59)
    : command(e59, 'upstairs load', (op) => op?.kind === 'loadScene' && op.scene === 's001')
  const bedroom = game ? pc(2876, 's001') : run('s001', 'scene-hook', 'legacy-001')
  const revealStarts = game
    ? [pc(2878, 's001')]
    : causes.filter(
        (event) =>
          event.phase === 'leaf-completed' &&
          event.runId === bedroom.runId &&
          event.sceneVisit === bedroom.sceneVisit &&
          equal(event.occurrence?.path, ['initial', 'entry', 'prepare', 2]) &&
          equal(leaf(event), { kind: 'playMusic', asset: 'music.pal.024' }),
      )
  const terminal = game
    ? pc(2882, 's001', undefined, true)
    : once(
        'upstairs hook completion',
        (event) => event.phase === 'run-ended' && event.runId === bedroom.runId,
      )
  const bedroomReveal = revealStarts.length === 1 ? revealStarts[0] : null
  const ordered = [
    door,
    entry,
    e59,
    caller,
    game ? aftermath : null,
    fade,
    upstairs,
    bedroom,
    bedroomReveal,
    terminal,
  ].filter(Boolean)
  assert(
    ordered.every((event, i) => i === 0 || ordered[i - 1].order <= event.order),
    'wrong native story caller order',
  )
  return { door, e59, caller, aftermath, fade, upstairs, bedroom, bedroomReveal, terminal }
}

export function inspectInnAmbushReveal(rows, start, end, expected, issue) {
  const candidates = rows.filter(
    ({ atMs, effects }) => atMs >= start && atMs < end && !effects.battle,
  )
  const firstTarget = candidates.findIndex(({ world }) => world?.scene === expected.scene)
  const hidden = candidates.slice(0, firstTarget + 1).findIndex(({ black }) => black)
  const visible = candidates.slice(hidden + 1).findIndex(({ black }) => !black)
  if (firstTarget < 0 || hidden < 0 || visible < 0) {
    issue('missing-native-blackout-or-reveal', candidates[firstTarget], { id: expected.scene })
    return {}
  }
  const index = hidden + visible + 1
  const first = candidates[index]
  const settled = candidates.findIndex((row, i) => i >= index && row.lit && !row.fading)
  if (settled < index) issue('reveal-never-settled', first, { id: expected.scene })
  const reveal = candidates.slice(index, Math.max(index + 1, settled + 1))
  const wrong = reveal.find(
    (row) =>
      row.black ||
      row.world?.scene !== expected.scene ||
      row.world.map !== maps[expected.scene] ||
      !equal(row.world.camera, cameraAt(expected.position)) ||
      !equal(sprite(row)?.position, expected.position) ||
      sprite(row)?.facing !== expected.facing ||
      asset(row.effects.music) !== expected.music ||
      (row.fading && row.slots.some(caption)),
  )
  if (wrong)
    issue('wrong-first-visible-world-after-blackout', wrong, {
      id: expected.scene,
      expected,
      actual: witness(wrong),
    })
  return {
    id: expected.scene,
    black: witness(candidates[hidden]),
    reveal: witness(first),
    settled: witness(candidates[settled]),
  }
}

function inspectDepartureFade(rows, lastHallPage, firstRoom, issue) {
  const reference = rows.find(({ id }) => id === lastHallPage?.frame)
  if (!reference?.image || !reference.backdropImage || !firstRoom) {
    issue('missing-outgoing-dialogue-and-backdrop-fade-evidence', reference)
    return null
  }
  const black = rows.findIndex((row) => row.id > reference.id && row.id < firstRoom.id && row.black)
  const fading = rows.filter((row, i) => row.id > reference.id && i < black && row.fading)
  const original = reference.image.luma
  const bare = reference.backdropImage.luma
  const text = [],
    background = []
  for (const [index, value] of original.entries()) {
    const ink = Math.abs(value - bare[index])
    if (ink >= 24 && value > 42) text.push(index)
    if (ink <= 2 && value > 30) background.push(index)
  }
  if (text.length < 4 || background.length < 20) {
    issue('unmeasurable-outgoing-dialogue-fade', reference, {
      text: text.length,
      background: background.length,
    })
    return null
  }
  const sum = (indices, image) => indices.reduce((value, index) => value + image[index], 0)
  const foregroundStart = sum(text, original),
    backgroundStart = sum(background, original)
  const samples = fading
    .map((row) => ({
      row,
      text: sum(text, row.image.luma) / foregroundStart,
      backdrop: sum(background, row.image.luma) / backgroundStart,
    }))
    .filter(({ backdrop }) => backdrop >= 0.12 && backdrop <= 0.9)
  if (!samples.length) issue('missing-intermediate-outgoing-fade', reference)
  const wrong = samples.find(({ text, backdrop }) => Math.abs(text - backdrop) > 0.16)
  if (wrong)
    issue('outgoing-dialogue-and-world-fade-disagree', wrong.row, {
      text: wrong.text,
      backdrop: wrong.backdrop,
    })
  return samples.map(({ row, text, backdrop }) => ({
    frame: row.id,
    atMs: row.atMs,
    text,
    backdrop,
  }))
}

export function inspectInnAmbushBedroomFadeClock(rows, bedroom, { engine, start, draws }, issue) {
  const settled = rows.find(({ id }) => id === bedroom.settled?.frame)
  const fading = rows.filter(
    (row) =>
      row.world?.scene === 's001' &&
      row.id > bedroom.black?.frame &&
      row.id < settled?.id &&
      row.painted &&
      row.fading,
  )
  // The disk starts at opcode 2878. The curtain starts on the engine frame
  // that completes scene preparation, before the first composited room paint.
  const game = engine === 'game'
  const beganAt = game ? start?.atMs : start?.clock?.now
  if (!settled || !fading.length || !Number.isFinite(beganAt)) {
    issue('missing-upstairs-native-fade-clock', settled)
    return null
  }
  const sum = (row) =>
    (row.backdropImage ?? row.image).luma.reduce((total, level) => total + level, 0)
  const white = sum(settled),
    first = fading[0],
    last = fading.at(-1)
  const samples = fading.map((row) => ({
    atMs: row.atMs,
    frame: row.id,
    level: sum(row) / white,
    palette: row.effects.paletteFade,
  }))
  const lastRamp = samples.find((sample) => sample.level >= 0.9)
  const monotonic = samples.every(
    (sample, i) => i === 0 || sample.level >= samples[i - 1].level - 0.01,
  )
  const curtainFrames = game
    ? []
    : [
        ...samples,
        { frame: settled.id, atMs: settled.atMs, level: 1, palette: settled.effects.paletteFade },
      ].map((sample) => {
        // The draw tap runs before the canvas submission in the same animation frame.
        const draw = draws.findLast(({ atMs }) => atMs <= sample.atMs)
        return { ...sample, draw: draw?.renderId, clockAt: draw?.clock?.now }
      })
  const fullAt = (game ? settled.atMs : curtainFrames.at(-1)?.clockAt) - beganAt
  const nativeRampAt = game
    ? lastRamp?.atMs
    : curtainFrames.find(({ frame }) => frame === lastRamp?.frame)?.clockAt
  const rampAt = nativeRampAt - beganAt
  const badCurtain = curtainFrames.find((sample, i) => {
    const nativeElapsed = sample.clockAt - beganAt
    const previous = curtainFrames[i - 1]
    const gap = nativeElapsed - (previous ? previous.clockAt - beganAt : 0)
    const expected = Math.max(0, 1 - nativeElapsed / 600)
    return (
      !Number.isFinite(sample.clockAt) ||
      !Number.isInteger(sample.draw) ||
      gap <= 0 ||
      gap > 100 ||
      (previous && sample.draw <= previous.draw) ||
      !Number.isFinite(sample.palette) ||
      Math.abs(sample.palette - expected) > 0.002 ||
      Math.abs(sample.level - (1 - sample.palette)) > 0.02
    )
  })
  if (
    !monotonic ||
    !Number.isFinite(rampAt) ||
    rampAt < 510 ||
    rampAt > 640 ||
    (game
      ? fullAt < 585 || fullAt > 735 || sum(last) / white > 0.96
      : fullAt < 550 || fullAt > 645 || Boolean(badCurtain))
  )
    issue('wrong-upstairs-composite-fade-cadence', last, {
      fullAt,
      rampAt,
      monotonic,
      startOrder: start.order,
      badCurtain,
      samples,
    })
  return {
    beganAt,
    startOrder: start.order,
    source: game ? 'original redraw 2878' : 'scene-entry prepare completion',
    fullAt,
    rampAt,
    first: first.id,
    last: last.id,
    settled: settled.id,
    finalPartialLevel: sum(last) / white,
    curtain: curtainFrames.length
      ? { firstDraw: curtainFrames[0].draw, settledDraw: curtainFrames.at(-1).draw }
      : undefined,
  }
}

function inspectHallApproach(rows, source, battle, calls, issue) {
  const hall = inspectInnAmbushReveal(
    rows,
    calls.door.atMs,
    calls.e59.atMs,
    {
      scene: 's003',
      position: source.inn.start.leader,
      facing: 'up',
      music: 49,
    },
    issue,
  )
  for (const [id, expected] of Object.entries(source.inn.start.actors)) {
    const row = rows.find(({ id }) => id === hall.reveal?.frame)
    const actual = sprite(row, id)
    if (!actual || !equal(poseWithoutRect(actorPose(actual)), expected))
      issue('wrong-ambush-actor-on-first-hall-frame', row, { id, expected, actual })
  }
  const hallway = rows.filter(
    (row) => row.lit && row.world.scene === 's003' && row.atMs < battle.won.atMs,
  )
  const lastStep = INN_AMBUSH_CONTACT.completion.position
  const footfall = (step) => foot([lastStep[0], lastStep[1] + 3 - step])
  const escorts = Object.entries(source.inn.chase)
  const firstStep = hallway.find((row) => equal(sprite(row)?.position, footfall(1)))
  for (const [id] of escorts) {
    const expected = source.inn.start.actors[id]
    const early = hallway.find((row) => {
      if (!(row.id > hall.reveal?.frame && row.id < firstStep?.id)) return false
      const pose = sprite(row, id)
      return !pose || !equal(poseWithoutRect(actorPose(pose)), expected)
    })
    if (early)
      issue('wrong-individual-escort-chase-frame', early, {
        id,
        step: 0,
        expected,
        actual: sprite(early, id),
      })
  }
  hall.approach = Array.from({ length: 3 }, (_, i) => {
    const step = i + 1
    const position = footfall(step)
    const draws = hallway.filter((row) => equal(sprite(row)?.position, position))
    const row = draws[0]
    if (
      !row ||
      hasInk(row) ||
      !equal(sprite(row)?.facing, 'up') ||
      !equal(sprite(row, 'party-member-1')?.position, step === 3 ? [1056, 1664] : [1040, 1672])
    )
      issue('wrong-visible-ambush-approach-footfall', row, {
        id: step,
        position,
        actual: witness(row),
      })
    const leader = source.inn.start.actors.e59
    const movedLeader = draws.find((draw) => {
      const pose = sprite(draw, 'e59')
      return !pose || !equal(poseWithoutRect(actorPose(pose)), leader)
    })
    if (!row || movedLeader)
      issue('ambush-leader-did-not-hold-his-authored-stance', movedLeader, {
        id: 'e59',
        actual: sprite(movedLeader, 'e59'),
      })
    for (const [id, { step: delta }] of escorts) {
      const original = source.inn.start.actors[id]
      const expected = {
        ...original,
        position: original.position.map((coord, axis) => coord + step * delta[axis]),
        frame: original.frame + [1, 0, 2][i],
      }
      const displaced = draws.find((draw) => {
        const pose = sprite(draw, id)
        return !pose || !equal(poseWithoutRect(actorPose(pose)), expected)
      })
      if (!row || displaced)
        issue('wrong-individual-escort-chase-frame', displaced, {
          id,
          step,
          expected,
          actual: sprite(displaced, id),
        })
    }
    return { step, first: witness(row), final: witness(draws.at(-1)) }
  })
  const contact = hall.approach.at(-1)?.final
  if (
    !contact ||
    contact.cast
      .filter(({ id }) => crew(id))
      .some(({ facing, frame }) => facing !== 'up' || frame !== 6)
  )
    issue('ambush-contact-did-not-settle-into-standing-pose', hallway.at(-1), { actual: contact })
  return hall
}

function verifyInnAmbushApproachInputs(report, story, battle) {
  const { engine, contact } = report
  const enter = report.route.legs.find(({ inputPlan }) => inputPlan.id === INN_AMBUSH_ROUTES[1].id)
  assert(enter, 'missing inn-door movement receipt')
  const specs = [INN_AMBUSH_ROUTES[1], INN_AMBUSH_CONTACT]
  const plans = specs.map((spec) => fixedRoutePlan(engine, spec))
  assert.deepEqual([enter.inputPlan, contact.inputPlan], plans)
  const launches = battle.events.filter(({ kind }) => kind === 'prepared')
  assert.deepEqual(launches, [contact.launch], 'missing unique native inn encounter')
  const launch = launches[0]
  const triggers = battle.events.filter(
    ({ kind, order }) => kind === 'trigger' && order < launch.order,
  )
  assert.deepEqual(triggers, contact.contacts, 'inn contact does not match the native encounter')
  assert.deepEqual(
    triggers.map(({ owner, position }) => [owner, position]),
    [['e59', [137, 68, 0]]],
  )
  const movementSource = plans[0].steps[0].source
  const moves = story.events.filter(
    ({ kind, id, source, before, state, order, atMs }) =>
      kind === 'actor' &&
      id === 'party' &&
      source === movementSource &&
      order > enter.startOrder &&
      atMs < launch.atMs &&
      before &&
      !equal(before.position, state.position),
  )
  assert.deepEqual(
    moves.map(({ scene, before, state }) => [scene, before.position, state.position]),
    plans.flatMap(({ steps }) => steps.map(({ scene, from, to }) => [scene, from, to])),
    'native door and approach must commit exactly one old-scene step and three new-scene steps',
  )
  const doorDown = story.inputs.findLast(
    ({ order, key, type }) => order < moves[0].order && key === 'ArrowUp' && type === 'keydown',
  )
  assert(doorDown && doorDown.order > enter.startOrder, 'missing native inn-door keydown')
  const keys = story.inputs.filter(
    ({ order, atMs }) => order >= doorDown.order && atMs < launch.atMs,
  )
  assert.deepEqual(
    keys.map(({ type, key, repeat }) => [type, key, repeat]),
    [
      ['keydown', 'ArrowUp', false],
      ['keyup', 'ArrowUp', false],
      ['keydown', 'ArrowUp', false],
      ['keyup', 'ArrowUp', false],
    ],
    'the door and encounter must have distinct real ArrowUp holds',
  )
  assert(keys[2].atMs <= triggers[0].atMs, 'encounter triggered before the approach keydown')
  for (const [index, move] of moves.entries()) {
    const [down, up] = index === 0 ? keys.slice(0, 2) : keys.slice(2, 4)
    assert(
      down.order < move.order && move.order < up.order,
      'direction committed outside its native hold',
    )
  }
}

export async function inspectInnAmbushApproachRecording({
  source,
  report,
  story,
  presentation,
  battle,
}) {
  assertActorRecording(story, report.engine)
  assert.equal(presentation.engine, report.engine)
  assertInputLedger(report.actions, { requireReceipts: true })
  verifyInnAmbushApproachInputs(report, story, battle)
  const { findings, issue } = collect(report.engine)
  const disk = await read('data/extracted/events/all.json')
  const { commands } = disk.segments.find(({ name }) => name === 'all')
  const calls = inspectCalls(story, report.engine, commands, issue)
  const rows = displayRows(presentation, report.storyBounds)
  const victories = battle.events.filter(({ kind }) => kind === 'battle-finished')
  assert.equal(victories.length, 1, '022 requires one native battle conclusion')
  const hall = inspectHallApproach(rows, source, { won: victories[0] }, calls, issue)
  return {
    status: findings.size ? 'needs-review' : 'passed',
    findings: [...findings.values()],
    hall,
  }
}

export function inspectHall(rows, report, source, battle, calls, pages, story, issue) {
  const transfer = requireSceneTransferCoverage(rows, INN_AMBUSH_SCENES)
  if (transfer) issue(transfer.issue, null, transfer)
  const hall = inspectHallApproach(rows, source, battle, calls, issue)
  const oldTaoist = rows.find((row) => row.lit && row.world.scene === 's003' && sprite(row, 'e62'))
  if (oldTaoist) issue('departed-taoist-still-visible', oldTaoist)
  const lastPage = pages.at(-1)
  const bedroom = inspectInnAmbushReveal(
    rows,
    calls.fade.atMs,
    lastPage?.atMs ?? Infinity,
    {
      scene: 's001',
      position: foot(INN_AMBUSH_END.position),
      facing: 'up',
      music: 24,
    },
    issue,
  )
  const firstRoom = rows.find(({ id }) => id === bedroom.reveal?.frame)
  const bedroomDraws = story.causes.filter(
    (event) =>
      event.phase === 'dialogue-presentation' &&
      event.source === 'draw' &&
      event.sceneVisit === calls.bedroom.sceneVisit &&
      event.scene === 's001',
  )
  bedroom.fadeClock = inspectInnAmbushBedroomFadeClock(
    rows,
    bedroom,
    { engine: report.engine, start: calls.bedroomReveal, draws: bedroomDraws },
    issue,
  )
  bedroom.outgoingFade = inspectDepartureFade(
    rows,
    pages.find(({ ids }) => ids[0] === 'dlg.1019'),
    firstRoom,
    issue,
  )
  const resting = sprite(firstRoom, 'e30')
  if (
    !resting ||
    resting.asset !== 239 ||
    resting.facing !== 'down' ||
    resting.frame !== 0 ||
    sprite(firstRoom, 'party-member-1') ||
    sprite(firstRoom, 'e29')
  )
    issue('wrong-first-visible-bedroom-cast', firstRoom, { id: 'e30', actual: witness(firstRoom) })
  const final = rows.find(({ id }) => id === report.markers.end.frameId)
  if (!final || calls.terminal.atMs > final.atMs || !lastPage?.confirmedAtMs || hasInk(final))
    issue('dialogue-or-script-still-active-at-bedroom-control', final, {
      terminal: calls.terminal.atMs,
      lastPage,
    })
  const blankInHall = rows.find(
    (row) =>
      row.painted &&
      row.black &&
      !row.fading &&
      row.world?.scene === 's003' &&
      row.atMs >= battle.won.atMs &&
      row.atMs < calls.fade.atMs,
  )
  if (blankInHall) issue('unexpected-black-frame-in-post-battle-hall', blankInHall)
  return [hall, bedroom]
}
