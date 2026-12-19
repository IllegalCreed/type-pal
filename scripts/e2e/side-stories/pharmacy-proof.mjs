import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'
import { bindFixedInputs, sideStoryInputWindows } from '../fixed-route-receipts.mjs'
import { compareSceneHandoff } from '../scene-handoff.mjs'
import { inspectInjury } from './pharmacy-encounter.mjs'

const pharmacy = 's010'
const hillside = 's006'
const counter = [115, 66]
const doctor = [[800, 1440], 'down', 0]
const medicine = 'hong-treats-the-wounded-party'
const shopping = 'hong-opens-shop-when-both-are-healthy'
const invitation = 'invite-linger-normally'
const departure = 'departure-on-the-village-road'
const injury = 'natural-hillside-encounter-to-produce-injury'
const snapshots = [
  ['023-native-terminal-reopened', 's002'],
  ['after-linger-has-actually-joined', 's002'],
  ['after-the-authored-departure-heal', 's004'],
  ['after-fleeing-a-real-hillside-encounter', hillside],
  ['at-hong-before-first-interaction', pharmacy],
  ['after-hong-treatment-before-repeat-interaction', pharmacy],
  ['after-closing-the-native-shop', pharmacy],
]

function validMember({ hp, maxHP, mp, maxMP }) {
  return (
    [hp, maxHP, mp, maxMP].every(Number.isSafeInteger) &&
    hp > 0 &&
    hp <= maxHP &&
    mp >= 0 &&
    mp <= maxMP
  )
}

function inspectParty(report, check) {
  const states = report.partyHealth ?? []
  const [origin, joined, rested, wound, arrived, healed, closed] = states
  const selection = report.engine === 'game' ? 'L_3308' : 'legacy-003'
  const reserve = { id: 'zhao-linger', hp: 185, maxHP: 240 }
  const [invite, leave, treatment, shop] = report.phases
  const times = [
    report.storyStart,
    origin?.atMs,
    invite?.startedAt,
    invite?.endedAt,
    joined?.atMs,
    leave?.startedAt,
    leave?.endedAt,
    rested?.atMs,
    report.injuryBattle?.start?.atMs,
    report.injuryBattle?.end?.atMs,
    wound?.atMs,
    arrived?.atMs,
    treatment?.startedAt,
    treatment?.endedAt,
    healed?.atMs,
    shop?.startedAt,
    report.shop?.atMs,
    shop?.endedAt,
    report.shopClosedAt,
    closed?.atMs,
    report.storyEnd,
  ]
  check(
    equal(
      states.map(({ label, scene }) => [label, scene]),
      snapshots,
    ) &&
      times.every((time, i) => Number.isFinite(time) && (!i || times[i - 1] <= time)) &&
      states.every(
        (state, i) =>
          state.doctorTrigger === selection &&
          Number.isSafeInteger(state.cash) &&
          state.cash >= 0 &&
          state.cash === origin.cash &&
          Array.isArray(state.items) &&
          equal(state.items, origin.items) &&
          equal(state.lingerOutsideParty, i === 0 ? reserve : null) &&
          equal(
            state.active.map((a) => a.id),
            i === 0 ? ['li-xiaoyao'] : ['li-xiaoyao', reserve.id],
          ) &&
          state.active.every(validMember),
      ) &&
      origin.active.every(full) &&
      equal(origin.active[0], joined.active[0]) &&
      joined.active[1].hp === reserve.hp &&
      joined.active[1].maxHP === reserve.maxHP &&
      rested.active.every(full) &&
      arrived.active.some(injured) &&
      equal(wound.active, arrived.active) &&
      equal(healed.active, rested.active) &&
      equal(closed.active, healed.active),
    'pharmacy-wrong-party-transition',
    { states, times },
  )
  return { rested, wound }
}

// Each conversation has one interaction and two page confirmations.
// The departure page opens by script. Escape comes after the shop draw.
function inspectPresses(report, { trace, fresh, spec }, check) {
  const [invite, leave, treat, buy] = report.phases
  let delivered
  try {
    delivered = bindFixedInputs({
      report,
      routeSpecs: spec.walks,
      restore: spec.fresh,
      ...sideStoryInputWindows(report, trace, fresh),
    })
  } catch (error) {
    if (error.code !== 'ERR_ASSERTION') throw error
    check(false, 'pharmacy-physical-input', { message: error.message })
    return []
  }
  const presses = Array.from(delivered, ([action, event]) => ({
    phase: action.phase,
    scene: action.scene,
    key: event.key,
    atMs: event.atMs,
  }))
  const combat = presses.slice(4, -7)
  const close = presses.at(-1)
  const confirms = (keys, phase, count, until = phase.endedAt) =>
    keys.length === count &&
    keys.every(
      (p) =>
        p.phase === phase.id &&
        p.scene === phase.scene &&
        p.key === 'Enter' &&
        phase.startedAt <= p.atMs &&
        p.atMs <= until,
    )
  check(
    confirms(presses.slice(0, 3), invite, 3) &&
      confirms(presses.slice(3, 4), leave, 1) &&
      combat.every((p) => p.phase === injury),
    'pharmacy-wrong-departure-input',
    { presses },
  )
  check(
    confirms(presses.slice(-7, -4), treat, 3) &&
      confirms(presses.slice(-4, -1), buy, 3, report.shop?.atMs) &&
      close.phase === shopping &&
      close.scene === pharmacy &&
      close.key === 'Escape' &&
      buy.endedAt <= close.atMs &&
      close.atMs <= report.shopClosedAt,
    'pharmacy-wrong-treatment-input',
    { presses },
  )
  return combat
}

const dark = (pixels) => Buffer.from(pixels, 'base64').every((value) => value <= 7)
const full = ({ hp, maxHP }) => hp > 0 && hp === maxHP
const injured = ({ hp, maxHP }) => hp > 0 && hp < maxHP
const commands = {
  [medicine]: {
    first: 3320,
    last: 3331,
    game: [
      [3324, 34, [1, 10, 0]],
      [3325, 29, [1, 9999, 9999]],
      [3326, 80, [0, 0, 0]],
      [3327, 5, [0, 0, 0]],
    ],
    reforge: [
      'branch',
      'dialog',
      'revivePartyAll',
      'increaseHpMp',
      'fade',
      'clearDialog',
      'fade',
      'dialog',
      'clearDialog',
    ],
  },
  [shopping]: {
    first: 3309,
    last: 3319,
    game: [
      [3313, 142, [0, 0, 0]],
      [3317, 5, [0, 0, 0]],
      [3318, 38, [1, 0, 0]],
    ],
    reforge: ['branch', 'dialog', 'clearDialog', 'dialog', 'clearDialog', 'openShop'],
  },
}

function inspectCall(engine, phase, endAt, trace, source, check) {
  const { id } = phase
  const expected = commands[id]
  const run = trace.causes.filter((event) => {
    if (
      event.scene !== pharmacy ||
      event.phase !== 'command' ||
      event.atMs < phase.startedAt ||
      event.atMs > endAt
    )
      return false
    if (engine === 'game') return event.channel === 'trigger' && event.actor === 191
    return event.occurrence?.self?.entity === 'e191' && event.occurrence?.timing === 'interactive'
  })
  const runId = run[0]?.runId
  const visit = run[0]?.sceneVisit
  check(
    Number.isSafeInteger(runId) &&
      Number.isSafeInteger(visit) &&
      run.every(
        (event, i) =>
          event.runId === runId &&
          event.sceneVisit === visit &&
          Number.isFinite(event.atMs) &&
          (!i || (event.order > run[i - 1].order && event.atMs >= run[i - 1].atMs)),
      ),
    'pharmacy-mixed-branch-run',
    { id, runId, visit },
  )
  if (engine === 'game') {
    // The observer sees the next IP before the dialogue wait and again after
    // confirmation. Only those four boundaries are read twice.
    const waits = new Set([3324, 3331, 3313, 3317])
    const ips = run.map(({ ip }) => ip)
    const verified = [3308]
    for (let ip = expected.first; ip <= expected.last; ip++) {
      verified.push(ip)
      if (waits.has(ip)) verified.push(ip)
    }
    const raw = [[3308, 116, [3320, 0, 0]], ...expected.game]
    check(
      equal(ips, verified) &&
        run.every(
          (event, i) =>
            equal(event.command, source[event.ip]) &&
            (event.ip !== ips[i - 1] ||
              (run[i - 1].dialogue?.phase === 'line-done' && event.tick > run[i - 1].tick)),
        ) &&
        raw.every(
          ([ip, opcode, operands]) =>
            source[ip].opcode === opcode && equal(source[ip].operands, operands),
        ),
      'pharmacy-wrong-original-branch',
      { id, expected: verified, actual: ips },
    )
    return { runId, visit, commands: run.map(({ ip, order }) => ({ ip, order })), fadeOut: null }
  }

  const steps = run.map(({ occurrence: { command } }) => command.command ?? command)
  const expectedHead = ['takeEntity', 'faceEntityToParty', 'setEntityFrame']
  const expectedSequence = [...expectedHead, ...expected.reforge, 'releaseEntity']
  const target = { scene: pharmacy, entity: 'e191' }
  const head = steps.slice(0, expectedHead.length)
  const body = steps.slice(expectedHead.length, -1)
  const actualSequence = steps.map(({ kind }) => kind)
  const fadeOut = run.filter(
    (_, index) => steps[index].kind === 'fade' && steps[index].dir === 'out',
  )
  const effect =
    id === medicine
      ? body[2]?.tenths === 10 &&
        body[3]?.delta === 9999 &&
        body[4]?.dir === 'out' &&
        body[4].ms === 600 &&
        body[6]?.dir === 'in' &&
        body[6].ms === 600 &&
        fadeOut.length === 1
      : body.at(-1)?.mode === 'buy' && body.at(-1)?.shop === 1
  check(
    equal(actualSequence, expectedSequence) &&
      head.every((command) => equal(command.target, target)) &&
      head[2].frame === 0 &&
      equal(steps.at(-1).target, target) &&
      effect &&
      equal(body[0]?.cond, { kind: 'not', cond: { kind: 'allFullHp' } }) &&
      body.every(({ kind, cue }) => kind !== 'dialog' || cue?.slot === 'top') &&
      run.every(({ occurrence }) => occurrence.path[0] === 'initial'),
    'pharmacy-wrong-reforge-branch',
    { id, expected: expectedSequence, actual: actualSequence },
  )
  return {
    runId,
    visit,
    commands: run.map(({ order, occurrence }, index) => ({
      order,
      path: occurrence.path,
      kind: steps[index].kind,
    })),
    fadeOut: fadeOut.length === 1 ? fadeOut[0] : null,
  }
}

const actorPose = (world, id) => {
  const actor = world?.cast?.find((value) => value.id === id)
  return actor && [actor.position, actor.facing, actor.frame]
}

function inspectFrames(record, treatment, shoppingPhase, shopClosedAt, check) {
  const { engine, rendered, report, dialogue } = record
  const { frames, worlds, dialogues, pixels } = rendered
  const dialogueAt = (frame) => dialogues[frame.dialogue] ?? []
  const showAt = (phase) =>
    frames.filter(({ atMs }) => atMs >= phase.startedAt && atMs <= phase.endedAt)
  const doctorFrames = []
  for (const phase of [treatment, shoppingPhase]) {
    const spoken = showAt(phase).filter(
      (frame) => dialogueAt(frame).length && !dark(pixels[frame.pixels]),
    )
    const wrong = spoken.find(
      (frame) =>
        worlds[frame.world]?.scene !== pharmacy ||
        !equal(actorPose(worlds[frame.world], 'e191'), doctor),
    )
    check(spoken.length && !wrong, 'pharmacy-wrong-doctor-pose', {
      id: phase.id,
      frame: wrong?.id,
      actual: wrong && actorPose(worlds[wrong.world], 'e191'),
      expected: doctor,
    })
    doctorFrames.push({
      id: phase.id,
      frames: spoken.length,
      first: spoken[0]?.id,
      last: spoken.at(-1)?.id,
    })
  }
  const pages = dialogue.checked?.filter(({ scene }) => scene === pharmacy) ?? []
  check(
    pages.length === 4 && pages.every(({ firstComplete }) => firstComplete),
    'pharmacy-missing-complete-dialogue',
    { pages: pages.length },
  )

  const shop = frames.filter(({ atMs }) => atMs >= report.shop?.atMs && atMs <= shopClosedAt)
  const stale = shop.find((frame) => dialogueAt(frame).length)
  check(shop.length && !stale, 'pharmacy-dialogue-on-shop', {
    frame: stale?.id,
    submitted: shop.length,
  })

  const submitted = showAt(treatment).map((frame) => {
    const world = worlds[frame.world]
    return {
      id: frame.id,
      captureFrame: frame.id,
      atMs: frame.atMs,
      held: frame.effects.held,
      effect: engine === 'game' ? frame.effects.paletteFade : frame.effects.paletteFade > 0,
      world: {
        scene: world?.scene,
        map: world?.map,
        camera: world?.camera,
        party: actorPose(world, 'party'),
        doctor: actorPose(world, 'e191'),
        follower: actorPose(world, 'party-member-1'),
      },
      dialogue: dialogueAt(frame).flatMap(({ lines }) => lines),
      luma: pixels[frame.pixels],
    }
  })
  // L3326 fades the composed room and the completed upper dialogue together. L3327 clears
  // at black, then the same room and cast must be correct in every revealed frame.
  let fade = null
  try {
    fade = compareSceneHandoff(submitted, {
      source: pharmacy,
      sourceCue: '呵～真是勇气可嘉！',
      targetCue: '以後有需要尽管来找我',
      target: {
        scene: pharmacy,
        map: 'map-014',
        camera: [624, 1336],
        party: [[784, 1448], 'up', 6],
        doctor,
        follower: [[800, 1472], 'up', 6],
      },
      fadeBands: { background: [21, 38], dialogue: [1, 15] },
    })
    for (const finding of fade.findings)
      check(false, `pharmacy-${finding.issue}`, { handoff: finding })
  } catch (error) {
    check(false, 'pharmacy-missing-fade-evidence', { message: error.message })
  }
  return { doctorFrames, fade, firstShopFrame: shop[0]?.id }
}

export function inspectDeparturePharmacy(record, evidence) {
  const { trace, source } = evidence
  const { engine, report } = record
  const findings = []
  const check = (condition, issue, detail) => {
    if (!condition) findings.push({ issue, ...detail })
  }
  if (
    !equal(
      report.phases.map((p) => [p.id, p.scene, p.owner]),
      [
        [invitation, 's002', 37],
        [departure, 's004', null],
        [medicine, pharmacy, 191],
        [shopping, pharmacy, 191],
      ],
    )
  ) {
    check(false, 'pharmacy-missing-treatment-or-repeat-call')
    return { findings, carriedFade: null }
  }
  const { rested, wound } = inspectParty(report, check)
  const presses = inspectPresses(report, evidence, check)
  const encounter = inspectInjury(record, trace, rested?.active, wound, presses, check)
  const [, , treatment, after] = report.phases
  const { shopClosedAt } = report
  const treatmentRun = inspectCall(engine, treatment, treatment.endedAt, trace, source, check)
  const shopRun = inspectCall(engine, after, shopClosedAt, trace, source, check)
  check(
    treatmentRun.runId !== shopRun.runId && treatmentRun.visit === shopRun.visit,
    'pharmacy-wrong-repeat-branch',
  )
  check(
    [treatment, after].every(
      ({ position, end, facing }) =>
        equal(position, counter) && equal(end, counter) && facing === 'up',
    ) &&
      after.startedAt < report.shop?.atMs &&
      report.shop.mode === 'buy' &&
      report.shop.phase === 'list' &&
      report.shop.cursor === 0,
    'pharmacy-wrong-repeat-shop',
    { treatment, after, shop: report.shop, shopClosedAt },
  )

  const view = inspectFrames(record, treatment, after, shopClosedAt, check)
  const final = trace.final
  const pose = final?.actors?.party
  check(
    equal(report.checkpointWorld, {
      scene: pharmacy,
      position: counter,
      facing: 'up',
      controlReturned: true,
    }) &&
      report.checks?.terminalSave === 'passed' &&
      report.checks?.terminalRestore === 'passed' &&
      final?.scene === pharmacy &&
      final.control === true &&
      pose?.facing === 'up' &&
      equal(continuousGrid(pose.position, engine), counter),
    'pharmacy-wrong-terminal-state',
    { checkpointWorld: report.checkpointWorld, actual: pose },
  )

  return {
    findings,
    encounter,
    ...view,
    treatmentCommands: treatmentRun.commands,
    shopCommands: shopRun.commands,
    carriedFade: !findings.length && view.fade?.status === 'passed' ? treatmentRun.fadeOut : null,
  }
}
