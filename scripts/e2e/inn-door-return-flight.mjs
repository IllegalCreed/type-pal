import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  dialogueInk,
  normalizedInk,
  orderedInk,
  paintedPortraitsMatch,
  sameText,
} from './inn-door-return-dialogue.mjs'
import { actor, asset, foot, hasInk, witness } from './inn-door-return-frames.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'

export const grass = {
  scene: 's015',
  id: 'e206',
  team: 'team-16',
  contact: [117, 73],
  seed: 1907,
  nFighters: 2,
  enemy: 499,
  resume: 41180,
  cooldown: 100,
}

export function worldDialogueCauses(causes, rows, ferry, encounters) {
  const first = rows.find(({ effects }) => effects.battle)
  const last = rows.findLast(({ effects }) => effects.battle)
  const otherDrawOrders = new Set([
    ...(ferry?.frozenRemoteOrders ?? []),
    ...encounters.flatMap(({ dialogueDrawOrders }) => dialogueDrawOrders),
  ])
  // The shared world checker requires an actual world draw for each dialogue receipt.
  // Native battle slots can precede the next world draw while pointing to its prior render ID.
  return causes.filter((event) => {
    if (otherDrawOrders.has(event.order)) return false
    if (
      event.engine !== 'reforge' ||
      event.scene !== grass.scene ||
      event.runId != null ||
      !(event.atMs >= first?.atMs && event.atMs <= last?.atMs)
    )
      return true
    if (event.phase === 'dialogue-presentation')
      return (
        !event.slots.length ||
        event.slots.some(
          ({ dialogueId, owner }) =>
            dialogueId !== '__battle' || owner?.kind !== 'battle-choreography',
        )
      )
    if (event.phase !== 'dialogue') return true
    const slots = [...event.beforeSlots, ...event.afterSlots]
    return !slots.length || slots.some(({ dialogueId }) => dialogueId !== '__battle')
  })
}

function grassDialogue(rows, paints, pages, groups, inputs, engine, flight, offscreen, issue) {
  if (pages.length !== groups.length)
    issue('wrong-grass-battle-page-count', rows[0], {
      id: grass.id,
      actual: pages.length,
      expected: groups.length,
    })
  return groups.flatMap((group, index) => {
    const page = pages[index],
      previous = pages[index - 1]
    const ids = group.rows.map(({ id }) => id)
    const lines = group.rows.map(({ text }) => text)
    const text = lines.join('')
    const retained = index % 2 ? [[groups[index - 1].slot, groups[index - 1].portrait]] : []
    if (!page) return []
    const box = paints.findLast(
      (paint) =>
        paint.atMs <= page.atMs &&
        paint.atMs >= (previous?.atMs ?? 0) &&
        sameText(paint.box?.text, text) &&
        paint.box.style === group.slot &&
        asset(paint.box.portrait) === group.portrait,
    )
    const row = rows.findLast((row) => row.atMs <= page.atMs && !row.image.black)
    const press = inputs.filter(
      ({ atMs, type, key, repeat }) =>
        atMs >= page.atMs &&
        atMs < (pages[index + 1]?.atMs ?? Infinity) &&
        type === 'keydown' &&
        key === 'Enter' &&
        !repeat,
    )
    if (
      !box ||
      !row ||
      !sameText(page.text, text) ||
      page.style !== group.slot ||
      asset(page.portrait) !== group.portrait ||
      page.speaker != null ||
      (engine === 'reforge' && !equal(page.textIds, ids)) ||
      !equal(
        box.retained.map(([slot, portrait]) => [slot, asset(portrait)]),
        retained,
      ) ||
      press.length !== 1 ||
      (index < 2 ? !(page.atMs < flight?.atMs) : !(page.atMs > offscreen?.atMs))
    )
      issue('wrong-grass-native-battle-dialogue', row, {
        id: ids[0],
        page,
        retained,
        expected: group,
        press,
      })
    const visible = retained.length ? [groups[index - 1], group] : [group]
    const expectedText = visible.flatMap(({ slot, portraitLayout, rows }) => {
      const [x, top] =
        slot === 'top' ? [portraitLayout ? 96 : 44, 26] : [portraitLayout ? 20 : 44, 126]
      return rows.map(({ text }, index) => ['text', text.replace(/\s/gu, ''), x, top + index * 18])
    })
    const marks = row?.marks ?? []
    const actualText = marks
      .filter(([kind]) => kind === 'text')
      .map((mark) => normalizedInk(mark, {}))
    const portraits = marks.filter(([kind]) => kind === 'portrait')
    const expectedPortraits = visible.filter(({ portrait }) => portrait != null)
    const cursors = marks.filter(([kind]) => kind === 'cursor')
    const portraitGeometry = paintedPortraitsMatch(portraits, expectedPortraits, engine)
    if (
      !equal(orderedInk(actualText), orderedInk(expectedText)) ||
      !portraitGeometry ||
      cursors.length !== 1 ||
      cursors[0][3] !== expectedText.at(-1)[3]
    )
      issue('wrong-grass-battle-dialogue-paint', row, {
        id: ids[0],
        marks,
        expectedText,
        expectedPortraits,
      })
    if (!row) return []
    return [
      {
        id: page.id,
        ids,
        frame: row.id,
        atMs: row.atMs,
        slot: group.slot,
        portrait: group.portrait,
        marks,
        retained,
        placement: orderedInk(marks.map((mark) => dialogueInk(mark, {}))),
        confirmedAtMs: press[0]?.atMs,
      },
    ]
  })
}

/** Qualify the two actually painted fighters and their original shared, leftward 10 ms steps. */
export function inspectGrassFlight(paints, sound, engine, idle, issue) {
  const movers = paints.filter(({ fighters }) => fighters.length)
  const initial = movers[0]?.fighters.toSorted((a, b) => a.slot - b.slot) ?? []
  const framePose = ({ slot, x, y, firstWidth }) => [slot, x, y, firstWidth]
  const body = (draw) => draw.fighters.map(framePose).toSorted((a, b) => a[0] - b[0])
  const bad = movers.find(
    ({ fighters }) =>
      fighters.length !== grass.nFighters ||
      new Set(fighters.map(({ slot }) => slot)).size !== grass.nFighters ||
      fighters.some(({ slot, id, x, y, firstWidth, frame }) => {
        const original = initial[slot]
        return (
          !original ||
          original.slot !== slot ||
          (engine === 'game' && id !== grass.enemy) ||
          !Number.isFinite(x) ||
          y !== original.y ||
          firstWidth !== original.firstWidth ||
          firstWidth <= 0 ||
          !Number.isInteger(frame) ||
          frame < idle.start ||
          frame >= idle.start + idle.count
        )
      }),
  )
  if (bad || initial.length !== grass.nFighters)
    issue('wrong-number-or-pose-of-grass-fighters', null, { id: grass.id, actual: bad ?? initial })
  const [first] = initial
  const motion = movers
    .filter(
      ({ atMs, fighters }) =>
        atMs >= sound?.atMs - 20 && fighters.some(({ slot, x }) => x !== initial[slot]?.x),
    )
    .filter((paint, index, all) => !index || !equal(body(paint), body(all[index - 1])))
  const stride = (paint) => first?.x - paint.fighters.find(({ slot }) => slot === first.slot)?.x
  const last = motion.at(-1)
  const total = Math.max(...initial.map(({ x, firstWidth }) => Math.ceil((x + firstWidth) / 5) * 5))
  const wrong = motion.find((paint, index) => {
    const distance = stride(paint)
    return (
      !Number.isFinite(distance) ||
      distance <= (index ? stride(motion[index - 1]) : 0) ||
      distance % 5 !== 0 ||
      paint.fighters.some(({ slot, x }) => initial[slot]?.x - x !== distance)
    )
  })
  const absentDuringFlight = paints.find(
    (paint) => paint.atMs >= motion[0]?.atMs && paint.atMs <= last?.atMs && !paint.fighters.length,
  )
  if (!last || stride(last) !== total || wrong || absentDuringFlight)
    issue('wrong-synchronized-two-fighter-flight', null, {
      id: grass.id,
      total,
      wrong,
      absentDuringFlight,
      last,
    })
  const travelMs = last?.atMs - motion[0]?.atMs
  const sourceTravelMs = (total - stride(motion[0] ?? { fighters: [] })) * 2
  if (!(Math.abs(travelMs - sourceTravelMs) <= 45))
    issue('wrong-grass-flight-cadence', null, { id: grass.id, travelMs, sourceTravelMs })
  return {
    initial,
    first: motion[0],
    last,
    travelMs,
    sourceTravelMs,
    movement: motion.map((draw) => ({ atMs: draw.atMs, poses: body(draw) })),
  }
}

function gameBattleDialogueOrders(trace, menus, battleRows, start, final, issue) {
  const during = ({ atMs }) => atMs >= start?.atMs && atMs <= final?.atMs
  const frames = battleRows.filter(during)
  const overlays = trace.causes.filter(
    (event) =>
      event.engine === 'game' &&
      event.phase === 'dialogue-presentation' &&
      event.scene === grass.scene &&
      during(event),
  )
  const worldPasses = new Map(trace.worldRenders.map((frame) => [frame.renderId, frame]))
  const drawnSlots = (slots) =>
    slots
      .filter(([, text, speaker, portrait]) => text || speaker || portrait !== null)
      .sort(([a], [b]) => a.localeCompare(b))
  const wrong = overlays.findIndex((event, index) => {
    const menu = menus[index]
    const frame = frames[index]
    const world = worldPasses.get(event.renderId)
    return (
      event.source !== 'draw' ||
      !(menu?.atMs <= event.atMs && event.atMs <= frame?.atMs) ||
      (index > 0 && !(frames[index - 1]?.atMs < menu?.atMs)) ||
      !(world?.atMs < start.atMs && world.order < event.order) ||
      world.scene !== event.scene ||
      world.sceneVisit !== event.sceneVisit ||
      !equal(
        drawnSlots(
          event.slots.map(({ slot, visibleText, speaker, portraitIcon }) => [
            slot,
            visibleText,
            speaker ?? null,
            portraitIcon ?? null,
          ]),
        ),
        drawnSlots(
          frame.slots.map(({ slot, lines, speaker, portrait }) => [
            slot,
            lines.filter(Boolean).join('\n'),
            speaker ?? null,
            portrait ?? null,
          ]),
        ),
      )
    )
  })
  if (
    !overlays.length ||
    overlays.length !== menus.length ||
    overlays.length !== frames.length ||
    wrong >= 0
  ) {
    issue('unbound-native-game-battle-dialogue-draw', frames[wrong], {
      id: grass.id,
      menus: menus.length,
      overlays: overlays.length,
      frames: frames.length,
      wrongOrder: overlays[wrong]?.order,
    })
    return []
  }
  return overlays.map(({ order }) => order)
}

export function inspectGameFlightHide(trace, encounter, endAt, command) {
  const hide = trace.causes.find(
    (event) =>
      event.atMs >= endAt &&
      event.phase === 'command' &&
      event.scene === grass.scene &&
      event.actor === 206 &&
      event.ip === grass.resume &&
      equal(event.command, command),
  )
  if (!hide) return null
  const sampleAt = encounter.after.sampledAtMs ?? encounter.readyAtMs
  if (!Number.isFinite(sampleAt) || sampleAt > encounter.readyAtMs) return null
  const commit = trace.events.find(
    (event) =>
      event.kind === 'actor' &&
      event.id === grass.id &&
      event.source === 'commit:applyRawOpcode' &&
      event.scene === grass.scene &&
      event.sceneVisit === hide.sceneVisit &&
      event.tick === hide.tick &&
      event.order > hide.order &&
      event.atMs <= sampleAt,
  )
  if (!commit || !(commit.before?.state > 0) || commit.state?.state !== -commit.before.state)
    return null
  // This tap follows the actual Game trigger scan, which advances each vanished object once.
  const scans = trace.causes.filter(
    (event) =>
      event.phase === 'auto-explore-triggered' &&
      event.scene === grass.scene &&
      event.sceneVisit === hide.sceneVisit &&
      event.order > commit.order &&
      event.atMs <= sampleAt,
  )
  const ticks = scans.map(({ tick }) => tick)
  if (
    ticks.some((tick, index) => !Number.isInteger(tick) || tick <= (ticks[index - 1] ?? hide.tick))
  )
    return null
  return {
    hide: hide.order,
    commit: commit.order,
    ticks,
    expected: Math.max(0, grass.cooldown - ticks.length),
  }
}

export function inspectEncounters(rows, report, raw, trace, source, issue) {
  const game = report.engine === 'game'
  const starts = rows.filter((row, i) => row.effects.battle && !rows[i - 1]?.effects.battle)
  if (starts.length !== 1 || report.encounters.length !== 1) {
    issue('unbound-return-world-encounter', starts[0], {
      id: grass.id,
      actual: starts.map(({ id }) => id),
      recorded: report.encounters,
    })
    return []
  }
  const [encounter] = report.encounters,
    [entry] = starts
  const { commands, idle } = source
  assert.deepEqual(
    [raw.engine, raw.seed, raw.overflow, raw.errors],
    [report.engine, grass.seed, false, []],
  )
  assert(
    raw.events.every(
      ({ atMs, order }, index, all) =>
        Number.isFinite(atMs) &&
        Number.isInteger(order) &&
        (!index || (atMs >= all[index - 1].atMs && order > all[index - 1].order)),
    ),
    'grass encounter evidence clock is not monotonic',
  )
  const kind = (name) => raw.events.filter((event) => event.kind === name)
  const one = (name) => {
    const events = kind(name)
    if (events.length !== 1)
      issue('missing-or-repeated-grass-native-event', entry, { id: `${grass.id}/${name}`, events })
    return events[0]
  }
  const contact = one('contact'),
    start = one('battle-start'),
    final = one('finalize')
  const expected = [
    grass.scene,
    grass.id,
    grass.contact,
    game ? 16 : grass.team,
    10,
    game ? 'terminated' : 'enemyFled',
  ]
  if (
    !equal(
      [
        contact?.scene,
        contact?.owner,
        contact?.position.slice(0, 2),
        start?.team,
        game ? start?.field : one('field')?.field,
        final?.outcome,
      ],
      expected,
    ) ||
    !equal(
      [
        encounter.scene,
        encounter.owner,
        encounter.team,
        encounter.position,
        encounter.startAtMs,
        encounter.endAtMs,
        encounter.outcome,
      ],
      [grass.scene, grass.id, grass.team, grass.contact, start?.atMs, final?.atMs, final?.outcome],
    ) ||
    !(
      contact?.atMs <= start?.atMs &&
      start.atMs < final?.atMs &&
      final.atMs <= encounter.readyAtMs
    ) ||
    (game
      ? start?.boss !== false || !equal([final?.owner, final?.resume], [206, grass.resume])
      : !equal(final?.rewards, { exp: 0, cash: 0 }))
  )
    issue('wrong-native-grass-encounter-or-result', entry, {
      id: grass.id,
      contact,
      start,
      final,
      encounter,
      expected,
    })
  const after = encounter.after,
    before = encounter.before
  if (
    before?.hidden !== false ||
    after?.hidden !== true ||
    !equal(
      before?.party.map(([role]) => role),
      ['li-xiaoyao', game ? '1' : 'zhao-linger'],
    ) ||
    !equal([before?.party, before?.items, before?.cash], [after?.party, after?.items, after?.cash])
  )
    issue('grass-flight-changed-party-or-reward-state', entry, { id: grass.id, before, after })
  if (game) {
    const hide = inspectGameFlightHide(trace, encounter, final?.atMs, commands[grass.resume])
    if (!hide || after?.cooldown !== hide.expected)
      issue('missing-original-grass-hide-after-flight', entry, {
        id: grass.id,
        hide,
        cooldown: after?.cooldown,
      })
  } else {
    const commit = one('world-flee-commit')
    if (
      !equal(commit?.state, { phase: 'despawned', remainingTicks: grass.cooldown }) ||
      !(commit.atMs >= start?.atMs && commit.atMs <= encounter.readyAtMs)
    )
      issue('missing-native-grass-hide-commit', entry, { id: grass.id, commit })
  }
  const battleRows = rows.filter((row) => row.effects.battle)
  const during = ({ atMs }) => atMs >= start?.atMs && atMs <= final?.atMs
  const paints = kind('paint').filter((row) => row.battle && during(row))
  const menus = kind('battle-ui').filter(during)
  const dialogueDrawOrders = game
    ? gameBattleDialogueOrders(trace, menus, battleRows, start, final, issue)
    : []
  const selector = menus.find(
    (row) =>
      row.selecting !== false || (game ? !['hidden', 'wait'].includes(row.menu) : row.menu != null),
  )
  if (!menus.length || selector || paints.some(({ menu }) => menu != null))
    issue('grass-escape-menu-is-missing-or-selectable', entry, {
      id: grass.id,
      checked: menus.length,
      selector,
    })
  const inputs = trace.inputs.filter(during)
  if (inputs.some(({ type, key, repeat }) => type === 'keydown' && (repeat || key !== 'Enter')))
    issue('unapproved-input-during-grass-flight', entry, { id: grass.id, inputs })
  const sounds = kind('sound').filter(({ id }) => id === 45)
  const [sound] = sounds
  if (sounds.length !== 1 || sound.context !== 'running' || !(sound.duration > 0))
    issue('missing-or-repeated-grass-flight-sound', entry, { id: grass.id, sounds })
  const flight = inspectGrassFlight(paints, sound, report.engine, idle, issue)
  const nearby = battleRows
    .filter((row) => Math.abs(row.atMs - flight.first?.atMs) <= 30)
    .toSorted(
      (a, b) => Math.abs(a.atMs - flight.first.atMs) - Math.abs(b.atMs - flight.first.atMs),
    )[0]
  if (!nearby || hasInk(nearby) || flight.first.box || flight.first.retained.length)
    issue('old-dialogue-on-first-grass-flight-frame', nearby, {
      id: grass.id,
      firstFlight: flight.first,
    })
  const roll = one('rng')
  const value = game ? roll?.value : Math.floor(roll?.value * 100) + 1
  const followup = value < commands[40971].operands[0]
  // The original runner resolves control flow as it queues the battle dialogue and escape cue.
  // Reforge runs that condition after awaiting the flight. Only the native result goes on screen.
  const rollInOrder = game
    ? roll?.atMs >= start?.atMs && roll.atMs <= paints.find(({ box }) => box)?.atMs
    : roll?.atMs >= flight.last?.atMs && roll.atMs <= final?.atMs
  if (
    roll?.method !== (game ? 'rangeInclusive' : 'next') ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 100 ||
    !rollInOrder
  )
    issue('grass-escape-branch-does-not-match-native-roll', entry, { id: grass.id, roll, value })
  const holdEnd = followup
    ? paints.find((paint) => paint.atMs > flight.last?.atMs && paint.box)
    : final
  const holdMs = holdEnd?.atMs - flight.last?.atMs
  if (!(holdMs >= 420 && holdMs <= 620))
    issue('wrong-grass-flight-offscreen-hold', nearby, { id: grass.id, holdMs })
  const groups = sourceDialogueGroups(commands, [
    { scene: grass.scene, first: 40965, last: 40969, initialSlot: 'bottom' },
    ...(followup ? [{ scene: grass.scene, first: 40972, last: 40978, initialSlot: 'bottom' }] : []),
  ])
  const pages = grassDialogue(
    battleRows,
    paints,
    encounter.pages,
    groups,
    inputs,
    report.engine,
    sound,
    flight.last,
    issue,
  )
  const firstBattle = battleRows.find(
    (row) => !row.effects.battleEntry && !row.image.black && row.atMs >= paints[0]?.atMs - 20,
  )
  const returned = rows.find((row) => row.lit && row.atMs >= final?.atMs)
  if (
    !firstBattle ||
    !returned ||
    returned.world.scene !== grass.scene ||
    hasInk(returned) ||
    !equal(actor(returned)?.position, foot(grass.contact)) ||
    actor(returned, grass.id)
  )
    issue('wrong-first-world-frame-following-grass-flight', returned, {
      id: grass.id,
      actual: witness(returned),
      firstBattle: firstBattle?.id,
    })
  const onscreenUntil = rows.find(
    (row) =>
      row.id > returned?.id &&
      row.lit &&
      row.world.scene === grass.scene &&
      !equal(actor(row)?.position, foot(grass.contact)),
  )
  const leaked = rows.find(
    (row) =>
      row.id >= returned?.id &&
      row.id < onscreenUntil?.id &&
      row.lit &&
      (hasInk(row) || actor(row, grass.id)),
  )
  if (leaked || !onscreenUntil)
    issue('grass-actor-or-dialogue-returns-before-player-moves', leaked, { id: grass.id })
  return [
    {
      id: grass.id,
      position: encounter.position,
      firstBattleFrame: firstBattle?.id,
      firstFlightFrame: nearby?.id,
      firstReturn: witness(returned),
      resumedMovement: witness(onscreenUntil),
      dialogueDrawOrders,
      evidence: {
        contact,
        start,
        final,
        followup,
        roll: { value, atMs: roll?.atMs, phase: game ? 'battle-queue-assembly' : 'after-flight' },
        holdMs,
        sound,
        menuDraws: menus.length,
      },
      flight: {
        initial: flight.initial,
        travelMs: flight.travelMs,
        sourceTravelMs: flight.sourceTravelMs,
        movement: flight.movement,
      },
      pages,
    },
  ]
}
