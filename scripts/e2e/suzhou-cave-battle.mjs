import assert from 'node:assert/strict'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleSounds, defeatedNotices } from './suzhou-battle-contract.mjs'

// Indexed enemy sprites used by this route. Width, height and idle count.
const poses = {
  411: [34, 49, 2],
  412: [56, 68, 2],
  508: [90, 79, 1],
  514: [54, 131, 2],
  516: [77, 61, 2],
  517: [83, 56, 2],
  518: [134, 113, 5],
  538: [156, 119, 5],
  406: [74, 41, 2],
  410: [36, 35, 2],
  537: [123, 56, 5],
  443: [44, 67, 1],
  450: [107, 65, 1],
  454: [73, 66, 1],
  475: [129, 126, 1],
  476: [115, 101, 2],
  477: [102, 95, 1],
  479: [93, 80, 4],
  481: [65, 73, 1],
  485: [136, 113, 2],
  495: [48, 63, 1],
  526: [51, 52, 1],
  527: [135, 86, 1],
  407: [50, 67, 2],
  408: [84, 100, 2],
  419: [73, 93, 1],
  427: [73, 90, 1],
  433: [44, 72, 4],
  436: [99, 53, 1],
  439: [138, 98, 4],
  504: [107, 60, 1],
  505: [107, 66, 1],
  506: [79, 78, 1],
  489: [94, 61, 2],
  488: [55, 27, 2],
  487: [55, 27, 2],
  534: [43, 20, 2],
  400: [41, 73, 2],
  426: [102, 67, 1],
  404: [36, 33, 2],
  403: [30, 64, 4],
  491: [106, 69, 2],
  415: [33, 52, 1],
  399: [25, 77, 2],
  520: [180, 106, 2],
}
const cave = {
  field: 27,
  music: 37,
  roles: ['li-xiaoyao', 'lin-yueru'],
  allies: [
    [0, 200, 176, 57, 66],
    [6, 256, 152, 61, 61],
  ],
}
export function verifyFighters(
  draws,
  game,
  fight,
  defs,
  layouts,
  menu,
  applied,
  summary,
  { allies },
) {
  const spots = layouts[fight.roster.length - 1]
  const frames = [],
    fade = []
  for (const [i, [sprite, x, y, w, h]] of allies.entries()) {
    const actor = draws.filter((e) => e.side === 'player' && e.slot === i)
    assert(actor.length && actor[0].order < menu.order, `missing opening ${fight.id} player ${i}`)
    for (const e of actor)
      assert.deepEqual(
        [e.asset, e.frame, e.fading, e.x, e.y, ...e.size],
        [game ? sprite : `player-fighter-${sprite}`, 0, false, x, y, w, h],
      )
  }
  assert(
    draws.every(
      (e) =>
        Number.isInteger(e.slot) &&
        e.slot >= 0 &&
        (e.side === 'player'
          ? e.slot < allies.length
          : e.side === 'enemy' && e.slot < fight.roster.length),
    ),
  )
  for (const [slot, [id]] of fight.roster.entries()) {
    const actor = draws.filter((e) => e.side === 'enemy' && e.slot === slot)
    const [first] = actor
    assert(
      first && !first.fading && first.frame === 0 && first.order < menu.order,
      `missing enemy draw ${fight.id} slot ${slot}`,
    )
    const { x, y } = spots[slot],
      [w, h, count] = poses[id]
    const sequence = []
    for (const e of actor) {
      assert.deepEqual([e.x, e.y, ...e.size], [x, y + defs[slot].yPosOffset, w, h])
      assert(Number.isInteger(e.frame) && e.frame >= 0 && e.frame < count)
      if (sequence.at(-1) !== e.frame) sequence.push(e.frame)
    }
    const dying = actor.filter((e) => e.fading)
    assert(dying.length && actor.indexOf(dying[0]) === actor.length - dying.length)
    assert(dying[0].order > applied.order && dying.at(-1).order < summary.order)
    assert(dying.every((e) => e.frame === dying[0].frame))
    const elapsed = dying.at(-1).atMs - dying[0].atMs
    if (game) assert.equal(dying.length, 1)
    else {
      const opacity = dying.map((e) => e.alpha ?? 1)
      assert.equal(opacity[0], 1)
      assert(opacity.every((a, i) => a >= 0 && (!i || a < opacity[i - 1])))
      assert(opacity.at(-1) < 0.05 && Math.abs(elapsed - 1152) < 65)
    }
    frames.push(sequence)
    fade.push([dying[0].frame, dying.length, elapsed])
  }
  return { frames, fade }
}

function verifyEnemyTeam(fight, source, of, one, game, { field: fields, music, roles, allies }) {
  const field = typeof fields === 'number' ? fields : fields[Number(fight.scene.slice(1))]
  assert.equal(fight.field, field)
  const prepared = one('prepared')
  const team = source.teams.find((e) => e.id === `team-${fight.team}`)
  assert.deepEqual(
    team.slots,
    fight.roster.map(([id]) => `enemy-${id}`),
  )
  const defs = team.slots.map((id) => source.enemies.find((e) => e.id === id))
  assert.deepEqual(
    defs.map((e) => e.stats.health),
    fight.roster.map((e) => e[1]),
  )
  assert.deepEqual(
    [
      prepared.boss,
      prepared.auto,
      prepared.music,
      prepared.players.map((p) => (game ? p.id : p.roleId)),
    ],
    [false, false, game ? music : `music.pal.${String(music).padStart(3, '0')}`, roles],
  )
  assert.deepEqual(
    one('party-battle-sprites').sprites,
    allies.map(([id]) => (game ? id : `player-fighter-${id}`)),
  )
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual(
      [caller.enemyTeamId, caller.battleFieldId, caller.isBoss, prepared.field],
      [fight.team, field, false, field],
    )
    assert.deepEqual(
      prepared.slots.map((e) => [e.id, e.hp]),
      fight.roster.map(([id, hp]) => [`enemy-${id}`, hp]),
    )
  } else {
    const contact = of('cave-contact').filter((e) => e.id === fight.id)
    assert.equal(contact.length, 1)
    assert.deepEqual(
      [prepared.team, one('field').fieldId, one('battle-finished').slots],
      [team.id, field, team.slots],
    )
    if (contact[0].enemyTeamId) assert.equal(contact[0].enemyTeamId, team.id)
  }
  return defs
}

export function verifyCaveBattles({ r, recording, steps, rows }, source, spec = cave) {
  const game = r.engine === 'game',
    { events } = recording
  const triggers = events.filter((e) => e.kind === 'trigger')
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, ...(game ? [e.ip] : []), ...e.position]),
    steps.calls.map(([scene, id, ip, x, y]) => [scene, id, ...(game ? [ip] : []), x, y, 0]),
  )
  assert.equal(triggers.length, steps.battles.length)
  // Validate the complete native cue sequence before separating the world
  // sounds that the route bound to actual environmental script commands.
  const all = bindBattleSounds(events)
  const battleCue = (e) => !spec.ambient?.has(e.cue)
  const requests = all.requests.filter(battleCue),
    sounds = all.sounds.filter(battleCue)
  assert.deepEqual(
    events.filter((e) => ['command', 'action', 'effect-drawn'].includes(e.kind)),
    [],
  )
  const encounters = [],
    receipts = [],
    witnesses = []
  let press = 0
  for (const [i, trigger] of triggers.entries()) {
    const fight = r.encounters[i]
    const end = triggers[i + 1]?.order ?? Infinity
    const battle = events.filter((e) => trigger.order <= e.order && e.order < end)
    const of = (kind) => battle.filter((e) => e.kind === kind)
    const one = (kind) => {
      const rows = of(kind)
      assert.equal(rows.length, 1, `${fight.id} count ${kind}`)
      return rows[0]
    }
    assert.deepEqual(
      [trigger.scene, trigger.owner, trigger.position],
      [fight.scene, fight.id, [...fight.position, 0]],
    )
    const menu = one('cave-command-menu'),
      command = one('command-menu-drawn'),
      request = one('cave-victory-request')
    const applied = one('cave-victory-applied'),
      summary = one('victory-summary-drawn'),
      finished = one('battle-finished')
    assert.deepEqual(
      [menu.turn, command.turn, request.menu, fight.receipt],
      [1, 1, fight.menu, [true, false]],
    )
    const { atMs, order, seq, kind, ...view } = request
    const { leg, receipt, screens, ...accepted } = fight
    assert.deepEqual(view, accepted)
    assert(
      one('prepared').order < menu.order &&
        menu.order < command.order &&
        command.order < order &&
        order < applied.order &&
        applied.order < summary.order &&
        summary.order < finished.order,
    )
    assert(
      request.menu <= menu.atMs && atMs - request.menu < 150,
      `late victory request ${fight.id}`,
    )
    assert.deepEqual([applied.id, applied.after], [fight.id, fight.roster.map(() => 0)])
    verifyEntryBands(of, one, menu)
    const defs = verifyEnemyTeam(fight, source, of, one, game, spec)
    const { frames, fade } = verifyFighters(
      of('fighter-drawn'),
      game,
      fight,
      defs,
      source.positions.layouts,
      menu,
      applied,
      summary,
      spec,
    )
    const expected = defs.map((e) => Number(e.sounds.death.split('.').at(-1)))
    assert.deepEqual(
      of('sfx-request')
        .filter(battleCue)
        .map((e) => e.asset),
      expected,
    )
    const started = of('sfx-start').filter(battleCue)
    assert.deepEqual(
      started.map((e) => e.asset),
      expected.filter((id, j) => !j || id !== expected[j - 1]),
    )
    const amounts = defs.reduce(
      ([cash, exp], e) => [cash + e.stats.cash, exp + e.stats.exp],
      [0, 0],
    )
    assert.deepEqual([summary.cash, summary.exp], amounts)
    const shown = of('cave-settlement')
    assert.equal(shown.length, screens.length)
    for (const [index, screen] of screens.entries()) {
      const draw = shown[index],
        down = steps.presses[press++]
      assert.deepEqual([draw.index, draw.id, draw.screen], [index, fight.id, screen.screen])
      assert(
        summary.order < draw.order &&
          draw.order < finished.order &&
          screen.atMs <= draw.atMs &&
          draw.atMs < down.atMs &&
          down.atMs < (shown[index + 1] ?? finished).atMs,
      )
      const row = rows.find(
        (e) => e.atMs >= draw.atMs && e.atMs < down.atMs && e.effects.battle && !e.black,
      )
      assert(row, `missing settlement paint ${fight.id} ${index}`)
      witnesses.push({ id: `cave-reward-${fight.id}-${index}`, frame: row.id })
    }
    const loot = defeatedNotices(r, of, finished)
    // A later field conversation starts a different dialogue owner.
    const nextTalk = events.find(
      (e) =>
        e.order > finished.order &&
        e.kind === 'scene-route-trigger' &&
        (e.scene !== fight.scene || spec.nextFieldSpeaker === e.owner),
    )
    const caption = rows.filter(
      (e) =>
        e.atMs >= summary.atMs &&
        e.atMs < Math.min(triggers[i + 1]?.atMs ?? Infinity, nextTalk?.atMs ?? Infinity) &&
        e.slots.length,
    )
    const notes = loot.map((e) => e.text)
    assert.deepEqual([...new Set(caption.map((e) => e.slots[0].lines[0]))], notes)
    if (loot.length) {
      const first = caption[0]
      assert.equal(loot.length, 1)
      assert(caption.at(-1).id - first.id + 1 === caption.length)
      witnesses.push({ id: `cave-drop-${fight.id}`, frame: first.id })
    }
    encounters.push({
      ...steps.battles[i],
      amounts,
      sounds: started.map((e) => [e.asset, e.frames]),
      screens: screens.map((e) => e.kind),
      notes,
    })
    receipts.push({
      id: fight.id,
      menu: menu.atMs,
      requestMs: atMs - request.menu,
      frames,
      fade,
      lootFrames: caption.length,
    })
  }
  assert.equal(press, steps.presses.length)
  assert.equal(sounds.length, encounters.flatMap((e) => e.sounds).length)
  assert.equal(requests.length, encounters.flatMap((e) => e.roster).length)
  return { encounters, receipts, witnesses }
}
