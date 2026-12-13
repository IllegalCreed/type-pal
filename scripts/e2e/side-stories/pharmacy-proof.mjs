import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'
import { compareSceneHandoff } from '../scene-handoff.mjs'

const pharmacy = 's010'
const hillside = 's006'
const counter = [115, 66]
const doctor = [[800, 1440], 'down', 0]
const medicine = 'hong-treats-the-wounded-party'
const shopping = 'hong-opens-shop-when-both-are-healthy'
const injury = 'natural-hillside-encounter-to-produce-injury'
const postDeparture = 'after-the-authored-departure-heal'
const postEncounter = 'after-fleeing-a-real-hillside-encounter'
const beforeTreatment = 'at-hong-before-first-interaction'
const afterTreatment = 'after-hong-treatment-before-repeat-interaction'
const afterShop = 'after-closing-the-native-shop'

const dark = (pixels) => Buffer.from(pixels, 'base64').every((value) => value <= 7)
const full = ({ hp, maxHP }) => hp > 0 && hp === maxHP
const injured = ({ hp, maxHP }) => hp > 0 && hp < maxHP
const hpPair = ({ hp, maxHP }) => [hp, maxHP]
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

function inspectInjury(record, trace, health, check) {
  const { engine, report, rendered } = record
  const { start, actions = [], end } = report.injuryBattle ?? {}
  const field = engine === 'game' ? [399] : ['enemy-399']
  const startingHealth = health.get(postDeparture)?.active?.map(hpPair)
  const afterBattle = health.get(postEncounter)?.active
  const started =
    start?.battle?.menu &&
    equal(start.battle.enemies, field) &&
    equal(start.battle.hp, startingHealth) &&
    startingHealth?.length === 2
  check(started, 'pharmacy-encounter-start', { actual: start, field, startingHealth })

  const keyLog = report.actions.filter(({ phase, kind }) => phase === injury && kind === 'press')
  const menuKeys = actions.map(({ key }) => key)
  const firstFlee = actions.find(({ key }) => key === 'KeyQ')
  const selected = firstFlee?.battle?.hp?.map(([hp, maxHP]) => ({ hp, maxHP }))
  check(
    menuKeys[0] === 'KeyD' &&
      selected?.some(injured) &&
      menuKeys.every((key) => key === 'KeyD' || key === 'KeyQ') &&
      equal(
        keyLog.map(({ key }) => key),
        menuKeys,
      ) &&
      actions.every(({ battle }) => battle?.menu && equal(battle.enemies, field)),
    'pharmacy-missing-physical-injury-input',
    { menuKeys, firstFlee },
  )

  const active = afterBattle?.map(
    ({ hp, maxHP }, index) =>
      hp > 0 && hp <= (selected?.[index]?.hp ?? -1) && maxHP === selected[index].maxHP,
  )
  const cooldown = engine === 'game' ? -end?.cooldown : end?.cooldown
  check(
    end?.ready &&
      cooldown > 0 &&
      cooldown <= 15 &&
      active?.length === 2 &&
      active.every(Boolean) &&
      afterBattle.some(injured) &&
      end.atMs <= health.get(postEncounter)?.atMs,
    'pharmacy-injury-not-carried-out-of-battle',
    { end, afterBattle },
  )

  const presented = rendered.frames.find(
    ({ atMs, effects }) => atMs >= start?.atMs && atMs <= end?.atMs && effects.battle,
  )
  check(presented, 'pharmacy-missing-rendered-battle')
  const native = trace.causes.filter(
    ({ scene, phase, channel, actor }) =>
      scene === hillside && phase === 'command' && channel === 'trigger' && actor === 150,
  )
  if (engine === 'game') {
    check(
      equal([start?.starts, start?.team, start?.owner, end?.starts], [1, 1, 150, 1]) &&
        equal(
          native.map(({ ip }) => ip),
          [41133, 41073, 41074],
        ) &&
        equal(native[0]?.command?.operands, [1, 41075, 41073]),
      'pharmacy-wrong-native-encounter',
      { orders: native.map(({ order, ip }) => [order, ip]) },
    )
  } else {
    // Reforge dispatches the normal hostile directly. The actual encounter contains object 399
    // and its retreat puts the live e150 in cooldown, independently of the menu key log.
    const liveHostile = trace.events.find(
      ({ scene, kind, id, state }) =>
        scene === hillside && kind === 'actor' && id === 'e150' && state?.visible,
    )
    check(liveHostile && cooldown > 0, 'pharmacy-wrong-native-encounter', { cooldown })
  }
  return {
    start,
    end,
    incoming: afterBattle,
    renderedFrame: presented?.id,
    nativeOrders: native.map(({ order }) => order),
  }
}

function inspectCall(engine, id, phase, endAt, trace, check) {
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
  if (engine === 'game') {
    const ips = [...new Set(run.map(({ ip }) => ip))]
    const verified = [
      3308,
      ...Array.from({ length: expected.last - expected.first + 1 }, (_, i) => expected.first + i),
    ]
    const raw = [[3308, 116, [3320, 0, 0]], ...expected.game]
    check(
      equal(ips, verified) &&
        new Set(run.map(({ runId }) => runId)).size === 1 &&
        raw.every(([ip, opcode, operands]) =>
          run.some(
            (event) =>
              event.ip === ip &&
              event.command?.opcode === opcode &&
              equal(event.command.operands, operands),
          ),
        ),
      'pharmacy-wrong-original-branch',
      { id, expected: verified, actual: ips },
    )
    return { commands: run.map(({ ip, order }) => ({ ip, order })), fadeOut: null }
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

export function inspectDeparturePharmacy(record, trace) {
  const { engine, report } = record
  const findings = []
  const check = (condition, issue, detail) => {
    if (!condition) findings.push({ issue, ...detail })
  }
  const health = new Map(report.partyHealth?.map((snapshot) => [snapshot.label, snapshot]))
  const rested = health.get(postDeparture)
  const wound = health.get(postEncounter)
  const arrived = health.get(beforeTreatment)
  const healed = health.get(afterTreatment)
  const closed = health.get(afterShop)
  const savedSelection = engine === 'game' ? 'L_3308' : 'legacy-003'
  check(
    rested?.active?.length === 2 &&
      rested.active.every(full) &&
      wound?.scene === hillside &&
      arrived?.scene === pharmacy &&
      arrived.active.some(injured) &&
      equal(wound.active, arrived.active) &&
      equal(healed?.active, rested.active) &&
      equal(closed?.active, healed.active) &&
      [wound, arrived, healed, closed].every(
        (state) =>
          state.scene &&
          state.doctorTrigger === savedSelection &&
          state.cash === rested.cash &&
          equal(state.items, rested.items),
      ),
    'pharmacy-wrong-treatment-transition',
    { rested, wound, arrived, healed, closed },
  )
  const encounter = inspectInjury(record, trace, health, check)
  const treatment = report.phases.find(({ id }) => id === medicine)
  const after = report.phases.find(({ id }) => id === shopping)
  if (!treatment || !after) {
    check(false, 'pharmacy-missing-treatment-or-repeat-call')
    return { findings, encounter, carriedFade: null }
  }
  const shopClosedAt = report.shopClosedAt ?? closed?.atMs
  const treatmentRun = inspectCall(engine, medicine, treatment, treatment.endedAt, trace, check)
  const shopRun = inspectCall(engine, shopping, after, shopClosedAt, trace, check)
  check(
    [treatment, after].every(
      ({ owner, scene, position, end, facing }) =>
        owner === 191 &&
        scene === pharmacy &&
        equal(position, counter) &&
        equal(end, counter) &&
        facing === 'up',
    ) &&
      arrived?.atMs <= treatment.startedAt &&
      treatment.endedAt <= healed?.atMs &&
      healed.atMs <= after.startedAt &&
      after.startedAt < report.shop?.atMs &&
      report.shop.atMs <= after.endedAt &&
      after.endedAt <= shopClosedAt &&
      report.shop.mode === 'buy',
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
