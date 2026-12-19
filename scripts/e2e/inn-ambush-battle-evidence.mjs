import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyInnBattleRecording } from './inn-battle-recording.mjs'
import { bindBattleMenu, storyPartyIds, unitCommand } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import {
  actorPose,
  asset,
  caption,
  compact,
  hasInk,
  poseWithoutRect,
  sorted,
  sprite,
  vector,
  witness,
} from './story-world-frames.mjs'

function savedEscortTarget(prior, engine, itemDefense) {
  const parts = ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory']
  const game = engine === 'game'
  const saved = game ? prior.gs.PlayerRolesRuntime : prior.world.party[0]
  assert.equal(game ? storyPartyIds[prior.gs.partyMembers[0]] : saved.id, 'li-xiaoyao')
  const level = game ? saved.rgwLevel[0] : saved.level
  const hp = game ? saved.rgwHP[0] : saved.hp
  const base = game ? saved.rgwDefense[0] : saved.defense
  const speed = game ? saved.rgwDexterity[0] : saved.speed
  assert([level, hp, base, speed].every((n) => Number.isSafeInteger(n) && n > 0))
  const gear = parts.map((part, index) => {
    const id = String(game ? saved.rgwEquipment[index][0] : saved.equipment[part])
    const defense = itemDefense.get(id)
    assert(Number.isSafeInteger(defense), `unverified defensive equipment ${part}/${id}`)
    return { part, id, defense }
  })
  if (game) {
    assert.deepEqual(
      prior.gs.rgPlayerStatus[0],
      Array(9).fill(0),
      'escort target entered with a status',
    )
    assert.deepEqual(
      prior.gs.rgEquipmentEffect.map(({ rgwDefense }) => rgwDefense[0]),
      [...gear.map(({ defense }) => defense), 0],
      'disk equipment effects disagree with catalog',
    )
  }
  const equipped = base + gear.reduce((sum, item) => sum + item.defense, 0)
  return { level, hp, base, speed, equipped, gear }
}

export function proveInnAmbushEscortHit({ prior, engine, events, enemy, itemDefense }) {
  const target = savedEscortTarget(prior, engine, itemDefense)
  const game = engine === 'game'
  const actions = events.filter(({ kind }) => kind === 'action')
  const describe = (event) => {
    const { action } = event
    const side = game ? (event.actor.isEnemy ? 'enemy' : 'player') : action.side
    const slot = game ? event.actor.idx : action.idx
    const command = unitCommand(event.turn, slot, action, game)
    return [event.turn, side, slot, command.kind, command.target, command.itemId]
  }
  const scope = [1, 'enemy', 0, 'attack', 0, null]
  const matching = actions.filter((event) => equal(describe(event), scope))
  assert.equal(matching.length, 1, 'one first-round enemy-495 slot-zero hit on Xiaoyao required')
  const [hit] = matching
  const index = actions.indexOf(hit)
  assert.deepEqual(
    actions.slice(0, index).map(describe),
    [
      [1, 'player', 1, 'throw', null, '71'],
      [1, 'player', 0, 'throw', null, '70'],
      [1, 'enemy', 1, 'attack', 1, null],
      [1, 'enemy', 1, 'attack', 1, null],
    ],
    'the documented hit requires the original four preceding actions',
  )
  const previous = actions[index - 1]
  assert.equal(enemy.id, 'enemy-495')
  assert.equal(enemy.equivalentItemRate, 0)
  assert.equal(previous.slots[0].id, enemy.id)
  assert.equal(hit.slots[0].id, enemy.id)
  const ready = events.find(({ kind }) => kind === 'prepared')?.players[0]
  const before = previous.party[0]
  const after = hit.party[0]
  assert.deepEqual([ready?.id ?? ready?.roleId, ready?.hp], ['li-xiaoyao', target.hp])
  assert.deepEqual(
    [before.id, before.hp, after.id, after.mp],
    ['li-xiaoyao', target.hp, 'li-xiaoyao', before.mp],
  )
  if (game) assert.deepEqual([hit.before[0].hp, hit.before[0].defending], [before.hp, false])
  else assert.deepEqual([ready.defense, hit.action.blocked], [target.equipped, false])
  const rng = events.filter(
    ({ kind, order }) => kind === 'rng' && order > previous.order && order < hit.order,
  )
  assert.equal(rng.length, 5, 'enemy decision, guard, two damage rolls and equivalent-item roll')
  assert(rng.every(({ value }) => Number.isFinite(value) && value >= 0 && value < 1))
  const [decision, guardRoll, attackRoll, damageRoll, equivRoll] = rng.map(({ value }) => value)
  assert(Math.floor(17 * guardRoll) < 10, 'this proof only covers the unguarded original hit')
  const strength = Math.max(0, enemy.attackStrength + (enemy.level + 6) * 6)
  const attackBonus = Math.floor(3 * attackRoll)
  const attack = strength + attackBonus
  const flatBonus = Math.floor(2 * damageRoll)
  // The disk truncates to SHORT after the base formula and again after applying physical resistance.
  const defense = target.equipped
  const unresisted =
    attack > defense
      ? Math.trunc(attack * 2 - defense * 1.6 + 0.5)
      : Math.max(0, Math.trunc(attack - defense * 0.6 + 0.5))
  const resistance = 2
  const expected = Math.min(before.hp, Math.max(1, Math.trunc(unresisted / resistance) + flatBonus))
  const observed = before.hp - after.hp
  assert.equal(
    observed,
    expected,
    `escort HP ${before.hp} to ${after.hp} must lose ${expected} at defense ${defense}`,
  )
  if (!game) assert.equal(hit.action.damage, expected)
  return {
    engine,
    index,
    turn: hit.turn,
    actionOrder: hit.order,
    atMs: hit.atMs,
    target,
    enemy,
    beforeHp: before.hp,
    afterHp: after.hp,
    expected,
    observed,
    attack: { strength, attackBonus, flatBonus, unresisted, resistance },
    rng: {
      orders: rng.map(({ order }) => order),
      decision,
      guardRoll,
      attackRoll,
      damageRoll,
      equivRoll,
    },
  }
}

export function proveInnAmbushCountercastSteps(track, cast, idleFrames) {
  const { from, cueRequest } = cast
  if (!cueRequest || !Number.isInteger(idleFrames)) return null
  const draws = track.flatMap((event, index) =>
    event.order > from && event.order < cueRequest.order ? [{ event, index }] : [],
  )
  if (
    !equal(
      draws.map(({ event }) => [event.x, event.y, event.fading]),
      [
        [112, 132, false],
        [116, 134, false],
      ],
    )
  )
    return null
  const [first, second] = draws.map(({ event }) => event)
  if (
    first.frame !== second.frame ||
    !Number.isInteger(first.frame) ||
    first.frame < 0 ||
    first.frame >= idleFrames ||
    Math.abs(second.atMs - first.atMs - 40) > 22 ||
    Math.abs(cueRequest.atMs - second.atMs - 40) > 22
  )
    return null
  return {
    actionOrder: cast.actionOrder,
    frame: first.frame,
    indices: draws.map(({ index }) => index),
    draws: [first, second].map(({ order, atMs, x, y }) => ({ order, atMs, x, y })),
  }
}

function inspectBattleDraws(engine, events, source, menu, reward, rows, menuPaint, issue) {
  const poses = events.filter(({ kind }) => kind === 'fighter-drawn')
  const { frame: menuFrame, draw: clockRow, beforeMenu } = menuPaint
  const roster = [
    ['enemy', 0, 70, 140],
    ['enemy', 1, 100, 126],
    ['enemy', 2, 160, 100],
    ['player', 0, 200, 176],
    ['player', 1, 256, 152],
  ]
  const opened = [],
    trajectories = [],
    idle = []
  const effectsDrawn = inspectInnAmbushEffects(
    { engine, events, source, menu, reward, rows },
    issue,
  )
  const countercast = effectsDrawn.find(({ side, slot }) => side === 'enemy' && slot === 1)
  let countercastSteps
  for (const [side, slot, x, y] of roster) {
    const id = `${side}:${slot}`
    const sheet = source.fighterSheets[side][slot]
    const track = poses.filter((pose) => pose.side === side && pose.slot === slot)
    const first = track[0]
    const append = (event) => [event.x, event.y, event.frame, event.size, event.fading]
    if (
      !first ||
      !beforeMenu(first) ||
      !equal([first.x, first.y, first.frame, first.fading], [x, y, 0, false]) ||
      (side === 'player' && asset(first.asset) !== slot)
    )
      issue('missing-or-wrong-first-battle-fighter-draw', clockRow(first?.atMs), {
        id,
        actual: first,
      })
    const bad = track.find(
      (event) =>
        !vector([event.x, event.y], 2) ||
        !sheet[event.frame] ||
        !equal(sheet[event.frame], event.size),
    )
    if (bad) issue('wrong-drawn-battle-fighter-frame-size', clockRow(bad.atMs), { id, actual: bad })
    const intro = track.filter(beforeMenu)
    idle.push({
      id,
      frames: intro.map(({ atMs, frame, x, y }) => ({
        atMs,
        frame,
        x,
        y,
        submission: clockRow(atMs).id,
      })),
    })
    const active = track.filter(
      ({ atMs }) => atMs < reward.atMs && clockRow(atMs)?.id >= menuFrame.id,
    )
    if (!active.length || (side === 'enemy' && !active.some(({ fading }) => fading)))
      issue('missing-fighter-during-real-actions-or-defeat', menuFrame, { id })
    // Idle loops use different drawing clocks. Moving, defending, hurt and fade poses remain observable.
    const notable = (event) =>
      side === 'player' ||
      event.fading ||
      event.x !== x ||
      event.y !== y ||
      event.frame >= source.enemyIdleCounts[slot]
    const moving = active.filter(notable)
    const states = moving.map(append)
    trajectories.push({ id, poses: compact(states) })
    if (id === 'enemy:1' && countercast) {
      const distinct = moving.filter((_, index) => !equal(states[index], states[index - 1]))
      countercastSteps = proveInnAmbushCountercastSteps(
        distinct,
        countercast,
        source.enemyIdleCounts[slot],
      )
      if (!countercastSteps)
        issue('wrong-enemy-countercast-approach-steps', clockRow(countercast.start), {
          id: countercast.id,
          actionOrder: countercast.actionOrder,
        })
    }
    opened.push({ id, pose: first ? append(first) : null })
  }
  return { opened, idle, menuFrame: menuFrame.id, trajectories, effectsDrawn, countercastSteps }
}

export function inspectInnAmbushEffects({ engine, events, source, menu, reward, rows }, issue) {
  const game = engine === 'game'
  const clockRow = (atMs) => rows.find((row) => row.atMs >= atMs && row.effects.battle)
  const actions = events.filter(({ kind }) => kind === 'action')
  const effects = events.filter(({ kind }) => kind === 'effect-drawn')
  const effectsDrawn = []
  const consumed = new Set()
  for (const [i, event] of actions.entries()) {
    const { action, turn, order } = event
    const enemy = game ? event.actor.isEnemy : action.side === 'enemy'
    const slot = game ? event.actor.idx : action.idx
    const command = unitCommand(turn, slot, action, game)
    const cast = enemy && command.kind === 'cast' && command.skillId === source.leaderCast?.spell
    if (!cast && (enemy || command.kind !== 'throw')) continue
    const id = cast ? `enemy-${slot}-cast-${command.skillId}` : command.itemId
    const spec = cast ? source.leaderCast : source.throws.get(id)
    if (!spec) {
      issue('missing-source-for-native-battle-effect', clockRow(event.atMs), {
        id,
        turn,
        slot,
        order,
      })
      continue
    }
    const { chunk, sound } = spec
    const previous = actions[i - 1],
      next = actions[i + 1]
    // Game records completion after the animation. Reforge records the action before its animation.
    const from = game ? (previous ?? menu).order : order
    const to = game ? order : (next ?? reward).order
    const within = (receipt) => receipt.order > from && receipt.order < to
    const audible = events.filter(
      (receipt) => receipt.kind === 'sfx-start' && receipt.asset === sound && within(receipt),
    )
    const cue = audible[0]
    const requested =
      cue &&
      events.find(
        (receipt) =>
          receipt.kind === 'sfx-request' &&
          receipt.cue === cue.cue &&
          receipt.asset === sound &&
          within(receipt) &&
          receipt.order < cue.order,
      )
    const painted = effects.filter(within)
    const first = painted[0]
    const sheet = source.effectSheets.get(chunk)
    const bad = painted.find(
      (event) =>
        !vector([event.x, event.y], 2) ||
        !sheet?.[event.frame] ||
        (event.source == null ? !equal(event.size, sheet[event.frame]) : event.source !== chunk),
    )
    const windup = first && cue ? first.atMs - cue.atMs : null
    const duration = first && painted.at(-1).atMs - first.atMs
    if (
      !cue ||
      audible.length !== 1 ||
      !requested ||
      cue.context !== 'running' ||
      !first ||
      first.frame !== 0 ||
      windup === null ||
      Math.abs(windup - (cast ? spec.windupMs : 0)) > (cast ? 28 : 80) ||
      bad
    )
      issue('missing-or-wrong-drawn-native-battle-effect', clockRow(bad?.atMs ?? cue?.atMs), {
        id,
        chunk,
        sound,
        order,
        windup,
        bad,
        first,
        audio: audible.length,
      })
    if (cast) {
      const before = previous?.party ?? []
      const after = event.party
      const targetAlive = command.target === 1 && before[command.target]?.id === 'zhao-linger'
      const groupHit =
        before.length === 2 &&
        after.length === before.length &&
        after.every(({ id, hp }, i) => before[i].id === id && before[i].hp > hp)
      const priorAttack = game
        ? previous?.actor?.isEnemy &&
          previous.actor.idx === slot &&
          previous.action.type === 'attack'
        : previous?.action?.side === 'enemy' &&
          previous.action.idx === slot &&
          previous.action.kind === 'attack'
      if (
        !targetAlive ||
        !groupHit ||
        !priorAttack ||
        turn !== 2 ||
        slot !== 1 ||
        previous.turn !== turn ||
        event.slots[slot]?.id !== spec.enemy ||
        (game && !event.actor.fIsSecond)
      )
        issue(
          'enemy-countercast-not-bound-to-acting-fighter-and-real-targets',
          clockRow(event.atMs),
          {
            id,
            turn,
            slot,
            order,
            target: command.target,
            before,
            after,
          },
        )
      const effectFrameTime = spec.frameMs
      const frames = painted.map(({ frame, x, y }) => [frame, x, y])
      const expected = (sheet ?? []).map((_, frame) => [frame, ...spec.anchor])
      const cadence = painted.slice(1).map(({ atMs }, index) => atMs - painted[index].atMs)
      const suppressed = events.some(
        (receipt) =>
          within(receipt) && receipt.kind === 'sfx-start' && receipt.asset === spec.suppressedSound,
      )
      if (
        !equal(frames, expected) ||
        cadence.some((elapsed) => Math.abs(elapsed - effectFrameTime) > 21) ||
        Math.abs(duration - (expected.length - 1) * effectFrameTime) > 35 ||
        suppressed
      )
        issue('wrong-enemy-countercast-frames-or-cadence', clockRow(first?.atMs), {
          id,
          frames,
          expected,
          cadence,
          suppressed,
        })
    }
    for (const event of painted) consumed.add(event.order)
    effectsDrawn.push({
      id,
      chunk,
      sound,
      turn,
      slot,
      side: enemy ? 'enemy' : 'player',
      actionOrder: order,
      target: command.target,
      from,
      to,
      cue: cue?.order,
      cueRequest: requested && { order: requested.order, atMs: requested.atMs },
      windup,
      start: first?.atMs,
      duration,
      frames: painted.map(({ frame, x, y }) => [frame, x, y]),
      witnesses: compact(painted.map(({ atMs }) => clockRow(atMs)?.id)).filter(Number.isInteger),
    })
  }
  const extra = effects.find(({ order }) => !consumed.has(order))
  if (extra) issue('unattributed-drawn-battle-effect', clockRow(extra.atMs), { actual: extra })
  return effectsDrawn
}

export function nativeBattle(
  report,
  delivered,
  recording,
  prior,
  predecessorRecord,
  source,
  rows,
  calls,
  issue,
) {
  const { engine, events, timeOrigin } = recording
  const game = engine === 'game'
  const {
    byKind: kind,
    one: once,
    ready: entry,
    menu,
  } = verifyInnBattleRecording(recording, report.engine, 4)
  const trigger = once('trigger')
  const prepare = once('prepared')
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], ['s003', 'e59', [137, 68, 0]])
  assert.deepEqual([report.contact.contacts, report.contact.launch], [[trigger], prepare])
  if (game) assert.equal(trigger.ip, 2719)
  const caller = game ? once('battle-caller') : once('field')
  assert.deepEqual(
    [
      game ? caller.enemyTeamId : asset(prepare.team),
      game ? caller.battleFieldId : caller.fieldId,
      prepare.boss,
      prepare.auto,
      asset(prepare.music),
    ],
    [19, 24, true, false, 38],
  )
  const incomingParty = game
    ? prior.gs.partyMembers.map((role) => [
        storyPartyIds[role],
        prior.gs.PlayerRolesRuntime.rgwHP[role],
        prior.gs.PlayerRolesRuntime.rgwMP[role],
      ])
    : prior.world.party.map(({ id, hp, mp }) => [id, hp, mp])
  assert.deepEqual(
    prepare.players.map(({ id, roleId, hp, mp }) => [id ?? roleId, hp, mp]),
    incomingParty,
  )
  const openingSlots = game
    ? prepare.slots
    : kind('paint').find((event) => event.surface === 'battle')?.battle?.slots
  const actions = kind('action')
  const slots = openingSlots ?? actions[0]?.slots
  assert.deepEqual(
    source.slots.slice(0, 3),
    slots?.filter(Boolean).map(({ id }) => id),
  )
  if (game)
    assert.deepEqual(
      slots.filter(Boolean).map(({ hp }) => hp),
      [350, 800, 350],
    )
  const skirmish = rows.filter((row) => row.effects.battle)
  const menuPaint = bindBattleMenu(menu, skirmish)
  const firstFight = skirmish.find((row) => row.atMs >= entry.atMs && !row.black)
  assert(firstFight, 'no real battle canvas after completed reveal')
  const latestWorld = rows.findLast((row) => row.id < skirmish[0].id && row.painted)
  if (!latestWorld || hasInk(latestWorld)) issue('world-dialogue-carried-into-battle', latestWorld)
  const introRows = skirmish.filter(({ id, atMs }) => atMs >= entry.atMs && id < menuPaint.frame.id)
  const confirm = presses(report, delivered, 'confirm a fully presented battle page')
  assert.equal(confirm.length, source.battlePages.length)
  const pages = inspectStoryDialogue(
    introRows,
    report.battlePages,
    source.battlePages,
    source.commands,
    confirm,
    engine,
    source.locale,
    issue,
  )
  const afterIntro = skirmish.filter(({ id }) => id >= menuPaint.frame.id)
  const overlap = afterIntro.find((row) => row.slots.some(caption))
  // The old world dialogue and the entire battle opener must be cleared before selecting commands.
  if (overlap) issue('battle-opener-still-visible-at-combat-menu', overlap)
  assert.equal(menu.turn, 1)
  const reward = once('victory-summary-drawn'),
    won = once('battle-finished')
  assert.deepEqual([reward.exp, reward.cash], source.reward)
  assert.equal(won.result, game ? 'won' : 'victory')
  assert.equal(won.result, report.outcome)
  if (game) assert.equal(won.continuation, 2722)
  assert(
    !events.some(({ kind }) =>
      [
        'story-victory-requested',
        'story-victory-applied',
        'ordinary-game-over-drawn',
        'load-last-save',
      ].includes(kind),
    ),
  )
  const commands = kind('command').map(({ turn, slot, action, atMs }) => ({
    ...unitCommand(turn, slot, action, game),
    atMs,
  }))
  assert(
    commands.length > 0 && actions.length > 0 && kind('rng').length > 0,
    'real combat activity missing',
  )
  const scriptPlan = report.battlePlan.map(
    ({ turn, actorId, kind, itemId, skillId, targetId, targetSide }) => ({
      turn,
      actorId,
      kind,
      itemId: itemId ?? null,
      skillId: skillId ?? null,
      target:
        targetId === null
          ? null
          : targetSide === 'enemy'
            ? Number(targetId.split('@').at(-1))
            : storyPartyIds.indexOf(targetId),
    }),
  )
  assert.deepEqual(
    commands.map(({ atMs: _, ...command }) => command),
    scriptPlan,
  )
  const inputs = report.actions.filter(
    ({ reason }) => reason === 'select the planned action through the native menu',
  )
  assert(inputs.length >= commands.length, 'native orders without keyboard actions')
  for (const [i, command] of commands.entries()) {
    const before = commands[i - 1]?.atMs ?? menu.atMs
    assert(
      inputs.some((action) => {
        const edge = delivered.get(action)
        return edge && edge.atMs >= before - 3 && edge.atMs <= command.atMs + 3
      }),
      'native order has no real menu key',
    )
  }
  const actual = actions
    .filter((event) => (game ? !event.actor.isEnemy : event.action.side === 'player'))
    .map((event) =>
      unitCommand(event.turn, game ? event.actor.idx : event.action.idx, event.action, game),
    )
  assert(
    actual.length > 0 && actions.length > actual.length,
    'missing actual player or enemy actions',
  )
  assert(
    actual.every((action) => scriptPlan.some((planned) => equal(action, planned))),
    'native execution did not match a UI commitment',
  )
  assert(
    actions
      .at(-1)
      .slots.filter(Boolean)
      .every(({ hp }) => hp === 0),
    'opponents did not fall to real actions',
  )
  assert(
    [trigger, prepare, entry, menu, kind('command')[0], actions[0], reward, won].every(
      (event, i, sequence) => i === 0 || event.order > sequence[i - 1].order,
    ),
  )

  // The two- and three-turn routes have different combat draw counts.
  // Only stat growth draws follow the last blow in this encounter.
  const lastBlow = actions.at(-1).order
  const growth = kind('rng').filter(({ order }) => order > lastBlow)
  const levels = game
    ? prior.gs.partyMembers.map((role) => prior.gs.PlayerRolesRuntime.rgwLevel[role])
    : prior.world.party.map((member) => member.level)
  assert.deepEqual(
    won.party.map(({ id }) => id),
    incomingParty.map(([id]) => id),
  )
  const gains = won.party.map(({ level }, index) => level - levels[index])
  assert(
    gains.every((gain) => Number.isSafeInteger(gain) && gain >= 0),
    'invalid ambush level gain',
  )
  assert.equal(
    growth.length,
    6 * gains.reduce((sum, gain) => sum + gain, 0),
    'missing or extra ambush random draw',
  )
  assert(
    growth.every(({ order }) => order < reward.order),
    'growth draw after ambush reward',
  )

  const incoming = game ? prior.gs : prior.world
  assert.equal(won.cash, (game ? incoming.dwCash : incoming.money) + reward.cash)
  const inventory = new Map(incoming.inventory.map(({ itemId, count }) => [String(itemId), count]))
  for (const { kind, itemId } of actual)
    if (kind === 'throw') {
      assert(inventory.get(itemId) > 0, 'used an unavailable genuine item')
      inventory.set(itemId, inventory.get(itemId) - 1)
    }
  const expectedBag = [...inventory].filter(([, count]) => count > 0)
  assert.deepEqual(
    sorted(won.inventory.map(({ itemId, count }) => [String(itemId), count])),
    sorted(expectedBag),
  )
  const settlement = presses(report, delivered, 'confirm an actually drawn settlement page')
  assert.equal(settlement.length, report.settlement.length)
  assert(report.settlement.length > 0 && report.settlement[0].kind === 'exp-cash')
  const settlementFrames = report.settlement.map(({ index, kind }, i) => {
    assert.equal(index, i)
    const press = settlement[i].atMs
    assert(press >= reward.atMs && press < won.atMs)
    const frame = skirmish.findLast(
      ({ atMs, black }) => !black && atMs >= reward.atMs && atMs <= press,
    )
    assert(frame, 'settlement confirmation lacks the native canvas')
    return { index, kind, frame: frame.id, pixels: frame.pixels }
  })
  assert.equal(new Set(settlementFrames.map(({ pixels }) => pixels)).size, settlementFrames.length)
  const music = kind('music-start').filter(
    ({ track, context }) => track === 38 && context === 'running',
  )
  assert(music.length === 1 && music[0].atMs >= entry.atMs && music[0].atMs < pages[0].atMs)
  const audio = kind('sfx-start').filter(({ atMs }) => atMs >= menu.atMs && atMs <= won.atMs)
  assert(audio.length > 0, 'missing actually audible battle actions')
  let previousParty = incomingParty.map(([, hp, mp]) => [hp, mp])
  const actionsMade = actions.map((event) => {
    const party = event.party.map(({ hp, mp }) => [hp, mp])
    const deltas = party.map(([hp, mp], i) => [hp - previousParty[i][0], mp - previousParty[i][1]])
    previousParty = party
    const { action } = event
    const enemy = game ? event.actor.isEnemy : action.side === 'enemy'
    const slot = game ? event.actor.idx : action.idx
    const { kind: command, target } = unitCommand(event.turn, slot, action, game)
    return {
      turn: event.turn,
      slot,
      side: enemy ? 'enemy' : 'player',
      command,
      target,
      enemies: event.slots.filter(Boolean).map(({ hp }) => hp),
      deltas,
    }
  })
  let escortHit
  try {
    escortHit = {
      ...proveInnAmbushEscortHit({
        prior,
        engine,
        events,
        enemy: source.escort,
        itemDefense: source.itemDefense,
      }),
      ...predecessorRecord,
    }
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error
    issue('escort-hit-does-not-match-the-native-save-and-physical-damage-formula', null, {
      id: 'enemy-495-slot-zero',
      message: error.message,
    })
  }
  const drawn = kind('boss-frame').filter(menuPaint.beforeMenu)
  assert.equal(new Set(drawn.map(({ slot }) => slot)).size, 3, 'opening enemy poses not painted')
  const firstReturn = rows.find((row) => row.id > skirmish.at(-1).id && row.lit)
  assert(firstReturn, 'no native hall return after victory')
  if (
    !equal(firstReturn.world?.camera, source.inn.returned.camera) ||
    !equal(sprite(firstReturn)?.position, source.inn.returned.leader) ||
    asset(firstReturn.effects.music) !== 30 ||
    hasInk(firstReturn) ||
    sprite(firstReturn, 'party-member-1')
  )
    issue('wrong-first-drawn-victory-return', firstReturn, { actual: witness(firstReturn) })
  for (const [id, pose] of Object.entries(source.inn.returned.actors))
    if (
      !equal(sprite(firstReturn, id) && poseWithoutRect(actorPose(sprite(firstReturn, id))), pose)
    )
      issue('wrong-first-return-actor', firstReturn, {
        id,
        expected: pose,
        actual: sprite(firstReturn, id),
      })
  const visuals = inspectBattleDraws(engine, events, source, menu, reward, rows, menuPaint, issue)
  return {
    firstFight: firstFight.id,
    firstReturn: witness(firstReturn),
    pages,
    commands,
    actual,
    actionsMade,
    escortHit,
    settlement: settlementFrames,
    music: music[0],
    reward,
    won,
    timeOrigin,
    aftermathCue: calls.fade,
    enemyFrames: drawn.length,
    audio: audio.map(({ asset }) => asset),
    rng: kind('rng').map(({ value }) => value),
    visuals,
  }
}
