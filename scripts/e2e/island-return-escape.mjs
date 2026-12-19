import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { asset, atFrame, clocks, hasInk, isLitWorld, text } from './island-return-frames.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { compact, foot } from './story-world-frames.mjs'
export function inspectEscape(rows, report, raw, commands, idle, story, orderedParty, issue) {
  const game = report.engine === 'game'
  assert.equal(raw.engine, report.engine)
  assert.equal(raw.overflow, false)
  assert.deepEqual(raw.errors, [])
  assert(clocks(raw.events))
  const of = (kind) => raw.events.filter((row) => row.kind === kind)
  const one = (kind) => {
    const rows = of(kind)
    assert.equal(rows.length, 1, `019 needs one native enemy escape ${kind}`)
    return rows[0]
  }
  assert.equal(report.encounters.length, 1)
  const [encounter] = report.encounters
  const contact = one('contact')
  const start = one('battle-start')
  const final = one('finalize')
  assert.deepEqual(
    [
      contact.scene,
      contact.owner,
      contact.position.slice(0, 2),
      start.team,
      game ? start.field : one('field').field,
      final.outcome,
    ],
    [
      's015',
      'e207',
      encounter.position,
      game ? 15 : 'team-15',
      10,
      game ? 'terminated' : 'enemyFled',
    ],
  )
  assert(contact.atMs <= start.atMs && start.atMs < final.atMs && final.atMs <= encounter.readyAtMs)
  assert.deepEqual(
    [
      encounter.scene,
      encounter.owner,
      encounter.team,
      encounter.startAtMs,
      encounter.endAtMs,
      encounter.outcome,
    ],
    ['s015', 'e207', 'team-15', start.atMs, final.atMs, final.outcome],
  )
  assert.deepEqual(
    encounter.before.party.map(([role]) => role),
    game ? ['1', 'li-xiaoyao'] : orderedParty,
  )
  assert.deepEqual(
    [encounter.after.party, encounter.after.items, encounter.after.cash],
    [encounter.before.party, encounter.before.items, encounter.before.cash],
  )
  assert.equal(encounter.before.hidden, false)
  if (game) {
    assert.equal(start.boss, false)
    assert.deepEqual([final.owner, final.resume], [207, 41176])
    assert.deepEqual(commands[41175].operands, [15, 41075, 41073])
  } else assert.deepEqual(final.rewards, { exp: 0, cash: 0 })
  assert.deepEqual(commands[40963].operands, [37, 40965, 0])
  assert.equal(commands[40970].opcode, 105)
  const returned = rows.find(
    (row) => row.atMs >= final.atMs && isLitWorld(row) && row.world.scene === 's015',
  )
  if (
    !returned ||
    !equal(returned.leader?.position, foot(encounter.position)) ||
    hasInk(returned) ||
    returned.cast.some(({ id }) => id === 'e207') ||
    !encounter.after.hidden
  )
    issue('wrong-enemy-escape-world-continuation', returned, { id: 'e207', after: encounter.after })
  if (game) {
    const hide = story.causes.find(
      (row) =>
        row.atMs >= final.atMs &&
        row.phase === 'command' &&
        row.scene === 's015' &&
        row.actor === 207 &&
        row.ip === 41176 &&
        equal(row.command, commands[41176]),
    )
    if (!hide || encounter.after.cooldown !== commands[41176].operands[0])
      issue('missing-original-hostile-hide', returned, {
        id: 'e207',
        cooldown: encounter.after.cooldown,
      })
  } else {
    const commits = of('world-flee-commit')
    if (
      commits.length !== 1 ||
      !equal(commits[0].state, {
        phase: 'despawned',
        remainingTicks: commands[41176].operands[0],
      }) ||
      commits[0].atMs < start.atMs ||
      commits[0].atMs > encounter.readyAtMs
    )
      issue('missing-native-hostile-flight-hide-commit', returned, { id: 'e207', commits })
  }
  const battle = of('paint').filter(
    (row) => row.battle && row.atMs >= start.atMs && row.atMs <= final.atMs,
  )
  const menus = of('battle-ui').filter(({ atMs }) => atMs >= start.atMs && atMs <= final.atMs)
  const unexpectedMenu = menus.find(
    (row) =>
      row.selecting !== false ||
      (game ? !['hidden', 'wait'].includes(row.menu) : row.menu !== null),
  )
  const paintedMenu = battle.find((row) => row.menu != null)
  if (!menus.length || unexpectedMenu || paintedMenu)
    issue('unchecked-or-visible-menu-during-enemy-escape', null, {
      id: 'e207',
      checked: menus.length,
      unexpectedMenu,
      paintedMenu,
    })
  const flight = of('sound').filter(({ id }) => id === 45)
  if (flight.length !== 1 || flight[0].context !== 'running')
    issue('missing-or-repeated-enemy-escape-audio', returned, { id: 'e207', flight })
  const actors = compact(
    battle
      .filter((row) => row.atMs >= (flight[0]?.atMs ?? Infinity))
      .flatMap(({ fighters }) =>
        fighters.filter(({ slot }) => slot === 0).map(({ x, y, firstWidth }) => [x, y, firstWidth]),
      ),
  )
  const startingFighter = battle.find((row) => row.fighters?.length)?.fighters[0]
  const origin = startingFighter && {
    slot: startingFighter.slot,
    x: startingFighter.x,
    y: startingFighter.y,
    frame: startingFighter.frame,
    firstWidth: startingFighter.firstWidth,
  }
  const idleFrames = [
    ...new Set(battle.flatMap(({ fighters }) => fighters.map(({ frame }) => frame))),
  ]
  if (
    !idleFrames.length ||
    battle.some(
      ({ fighters }) =>
        fighters.length > 1 ||
        fighters.some(
          ({ slot, id, frame }) =>
            slot !== 0 ||
            (game && id !== 499) ||
            !Number.isInteger(frame) ||
            frame < idle.start ||
            frame >= idle.start + idle.count,
        ),
    )
  )
    issue('wrong-native-enemy-idle-sprite', returned, { id: 'e207', idle, idleFrames })
  const distinct = actors.filter(([x], index) => x !== actors[index - 1]?.[0])
  if (
    !origin ||
    (game && startingFighter.id !== 499) ||
    !distinct.length ||
    distinct.at(-1)[0] + origin.firstWidth > 0 ||
    distinct.some(([x, y, width], index) => {
      const previous = distinct[index - 1]?.[0] ?? origin.x
      return (
        y !== origin.y || width !== origin.firstWidth || x > previous || (previous - x) % 5 !== 0
      )
    })
  )
    issue('wrong-real-enemy-flight-path', returned, { id: 'e207', origin, poses: distinct })
  const roll = one('rng')
  assert(start.atMs < roll.atMs && roll.atMs < final.atMs)
  assert.equal(roll.method, game ? 'rangeInclusive' : 'next')
  const chance = commands[40971]
  assert.deepEqual([chance.opcode, chance.operands], [6, [30, 0, 0]])
  const nativeRoll = game ? roll.value : Math.floor(roll.value * 100) + 1
  assert(Number.isInteger(nativeRoll) && nativeRoll >= 1 && nativeRoll <= 100)
  const followup = nativeRoll < chance.operands[0]
  const lastMove = battle.find(
    (row) => row.atMs >= flight[0]?.atMs && row.fighters?.[0]?.x === distinct.at(-1)?.[0],
  )
  const firstMove = battle.find(
    (row) => row.atMs >= flight[0]?.atMs - 20 && row.fighters?.[0]?.x < origin?.x,
  )
  const firstFlightCanvas = rows
    .filter((row) => row.effects.battle && Math.abs(row.atMs - firstMove?.atMs) <= 30)
    .toSorted((a, b) => Math.abs(a.atMs - firstMove.atMs) - Math.abs(b.atMs - firstMove.atMs))[0]
  if (
    !firstMove ||
    firstMove.box ||
    firstMove.retained.length ||
    !firstFlightCanvas ||
    hasInk(firstFlightCanvas)
  )
    issue('dialogue-still-drawn-on-first-enemy-flight-frame', firstFlightCanvas, {
      id: 'e207',
      firstMove,
    })
  const nextBeat = followup ? battle.find((row) => row.atMs > lastMove?.atMs && row.box) : final
  const travelMs = lastMove?.atMs - firstMove?.atMs
  const holdMs = nextBeat?.atMs - lastMove?.atMs
  // The reference moves 5 px every 10 ms and pauses 500 ms after the last step.
  const originalTravelMs = (Math.ceil((origin?.x + origin?.firstWidth) / 5) - 1) * 10
  if (!(Math.abs(travelMs - originalTravelMs) <= 45 && holdMs >= 420 && holdMs <= 620))
    issue('wrong-native-flight-or-offscreen-hold-cadence', null, {
      id: 'e207',
      travelMs,
      originalTravelMs,
      holdMs,
    })
  const extraCombatInputs = story.inputs.filter(
    ({ atMs, type, key, repeat }) =>
      atMs >= start.atMs && atMs <= final.atMs && type === 'keydown' && !repeat && key !== 'Enter',
  )
  if (extraCombatInputs.length)
    issue('unexpected-player-input-during-enemy-escape', null, {
      id: 'e207',
      inputs: extraCombatInputs,
    })
  const pages = escapePages(
    rows,
    report,
    battle,
    story.inputs,
    commands,
    followup,
    flight[0]?.atMs,
    lastMove?.atMs,
    issue,
  )
  const pre = rows.findLast((row) => row.atMs < start.atMs && isLitWorld(row))
  const firstBattle = rows.find(
    (row) =>
      row.atMs >= start.atMs && !row.effects.battleEntry && row.effects.battle && !row.light.black,
  )
  if (!pre || !firstBattle || !returned)
    issue('missing-painted-battle-boundaries', firstBattle, { id: 'e207' })
  const relevantFrames = [
    firstBattle,
    firstFlightCanvas,
    rows.find((row) => row.atMs >= lastMove?.atMs && row.effects.battle && !row.light.black),
  ].filter(Boolean)
  return {
    id: 'green-leaf-enemy-escape',
    position: encounter.position,
    source: atFrame(pre),
    firstBattle: atFrame(firstBattle),
    returned: atFrame(returned),
    pages,
    followup,
    roll: { value: nativeRoll, atMs: roll.atMs },
    cadence: { travelMs, originalTravelMs, holdMs, menuDrawsChecked: menus.length },
    origin,
    idleFrames,
    flight: distinct,
    audio: flight.map(({ id, context, duration }) => ({ id, context, duration })),
    critical: relevantFrames.map(atFrame),
  }
}

function escapePages(
  rows,
  report,
  battle,
  inputs,
  commands,
  followup,
  flightAtMs,
  lastMoveAtMs,
  issue,
) {
  const inputPages = report.pages.filter(({ id }) => id === 'grass-flee')
  const groups = sourceDialogueGroups(commands, [
    { scene: 's015', first: 40965, last: 40969, initialSlot: 'bottom' },
    ...(followup ? [{ scene: 's015', first: 40972, last: 40978, initialSlot: 'bottom' }] : []),
  ])
  if (inputPages.length !== groups.length)
    issue('wrong-battle-dialogue-page-count', null, {
      id: 'e207',
      expected: groups.length,
      actual: inputPages.length,
    })
  return groups.map((group, index) => {
    const ids = group.rows.map(({ id }) => id)
    const content = text(group.rows.map(({ text: line }) => line).join(''))
    const page = inputPages[index]
    const retained = index === 1 ? [['bottom', 18]] : index === 3 ? [['bottom', 3]] : []
    const box = battle.findLast(
      (row) =>
        row.atMs <= page?.atMs &&
        text(row.box?.text) === content &&
        row.box.style === group.slot &&
        (asset(row.box.portrait) ?? null) === group.portrait,
    )
    const draw = rows.findLast(
      (row) => row.atMs <= page?.atMs && row.effects.battle && !row.light.black,
    )
    const actuallyDrawn = draw?.marks ?? []
    const groupsOnScreen = retained.length ? [groups[index - 1], group] : [group]
    const expectedText = groupsOnScreen.flatMap(({ slot, portrait, rows }) => {
      const [x, y] = slot === 'top' ? [portrait ? 96 : 44, 26] : [portrait ? 20 : 44, 126]
      return rows.map(({ text: line }, i) => ['text', text(line), x, y + 18 * i])
    })
    const expectedPortraits = groupsOnScreen.filter(({ portrait }) => portrait != null)
    const portraits = actuallyDrawn.filter(([kind]) => kind === 'portrait')
    const cursors = actuallyDrawn.filter(([kind]) => kind === 'cursor')
    const cursorY = expectedText.at(-1)[3]
    const previous = retained.length ? inputPages[index - 1] : null
    const verifiedPress =
      previous &&
      inputs.filter(
        ({ atMs, type, key, repeat }) =>
          atMs >= previous.atMs &&
          atMs < page?.atMs &&
          type === 'keydown' &&
          key === 'Enter' &&
          !repeat,
      )
    if (
      !equal(
        actuallyDrawn.filter(([kind]) => kind === 'text'),
        expectedText,
      ) ||
      portraits.length !== expectedPortraits.length ||
      portraits.some(([, value, x, y, width, height], i) => {
        const { portrait, slot } = expectedPortraits[i]
        const [centerX, centerY] = slot === 'top' ? [48, 55] : [270, 144]
        return (
          value !== portrait ||
          x !== centerX - Math.floor(width / 2) ||
          y !== centerY - Math.floor(height / 2)
        )
      }) ||
      cursors.length !== 1 ||
      cursors[0][3] !== cursorY ||
      (retained.length && verifiedPress?.length !== 1)
    )
      issue('wrong-drawn-battle-dialogue-ink', draw, {
        id: ids[0],
        expectedText,
        expectedPortraits: expectedPortraits.map(({ slot, portrait }) => [slot, portrait]),
        actual: actuallyDrawn,
      })
    if (
      !box ||
      !draw ||
      text(page?.text) !== content ||
      page.style !== group.slot ||
      (asset(page.portrait) ?? null) !== group.portrait ||
      (report.engine !== 'game' && !equal(page.textIds, ids)) ||
      !equal(
        box?.retained.map(([slot, portrait]) => [slot, asset(portrait)]),
        retained,
      ) ||
      (index < 2 ? page.atMs >= flightAtMs : page.atMs <= lastMoveAtMs)
    )
      issue('wrong-native-battle-dialogue', draw, {
        id: ids[0],
        expected: { content, slot: group.slot, portrait: group.portrait, retained },
        page,
      })
    return {
      ids,
      ...atFrame(draw),
      slot: group.slot,
      portrait: group.portrait,
      retained,
      ink: actuallyDrawn,
      nativeAtMs: box?.atMs,
    }
  })
}
