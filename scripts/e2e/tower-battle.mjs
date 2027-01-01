import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { sha256 } from './browser-journey.mjs'
import { battleAudio } from './capital-defense.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { hikeRetirements } from './guiyin-hike-admission.mjs'
import { forestDrops, forestStock } from './miao-drops.mjs'
import { forestContract, forestHeroes, forestPlayers } from './miao-fights.mjs'
import { money } from './mountain-dialogue.mjs'
import { formation } from './shushan-tower.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { asset, compact, foot, sprite } from './story-world-frames.mjs'
import {
  battleEvents,
  bindBattleSounds,
  defeatedNotices,
  stock,
} from './suzhou-battle-contract.mjs'
import { applyExp, heroes, teach } from './suzhou-cave-gains.mjs'
import { directions } from './suzhou-world-draws.mjs'
import { battles, bossRows, enemyImage, field, fightMusic } from './tower-fights.mjs'

const settlement = 'confirm the displayed cave victory settlement'
const reward = 'confirm drawn boss settlement'
const defend = 'select the planned action through the native menu'
const towerParty = [0, 2]
const towerPlayers = [
  [0, 200, 176, 57, 66],
  [6, 256, 152, 61, 61],
]
const raw = JSON.parse(readFileSync('data/extracted/data/enemies.json'))
// Unlike a world-dialogue confirmation, the ordinary victory always uses
// Enter, the native defense shortcut is KeyD, and a boss uses the story key.
function actionEdges(r, delivered, reason) {
  return r.actions
    .filter((a) => a.reason === reason)
    .map((a) => {
      const edge = delivered.get(a)
      assert.equal(edge?.key, a.key)
      return edge
    })
}

function order(...events) {
  for (let i = 1; i < events.length; i++)
    assert(events[i - 1].order < events[i].order && events[i - 1].atMs <= events[i].atMs)
}

// The slot is physical, including empty places in teams 44/174/175/295.
// Some idle poses (enemy 434) even change height between consecutive frames.
export function fixedFighters(ctx, source, of, slots, menu, applied, summary, team, players) {
  const game = ctx.r.engine === 'game'
  const draws = of('fighter-drawn')
  const witnesses = []
  let accounted = 0
  function actor(side, slot, initial = 0) {
    const seq = draws.filter((q) => q.side === side && q.slot === slot)
    assert(seq[0]?.order < menu.order && seq[0].frame === initial && !seq[0].fading)
    accounted += seq.length
    return seq
  }
  for (const [i, [n, x, y, w, h]] of players.entries()) {
    // Use the party before this encounter. Recovery is applied after
    // settlement and can change the required pose for the next contact.
    const { hp, maxHP } = team[i]
    assert(hp > 0 && hp <= maxHP)
    const pose = hp < Math.min(100, Math.floor(maxHP / 5)) ? 1 : 0
    const seq = actor('player', i, pose)
    for (const q of seq)
      assert.deepEqual(
        [q.asset, q.frame, q.x, q.y, ...q.size, q.fading],
        [game ? n : `player-fighter-${n}`, pose, x, y, w, h, false],
      )
  }
  for (const [slot, id] of slots.entries()) {
    if (!id) continue
    const def = source.enemies.find((e) => e.id === id)
    const num = Number(def.battleSprite.slice(13))
    const path = enemyImage(Number(id.slice(6)))
    assert.equal(path, `data/extracted/data/battle-sprite/enemy/${num}.rle`)
    const bytes = readFileSync(path)
    assert.equal(ctx.r.hashes[path], sha256(bytes))
    const data = gunzipSync(bytes)
    const { x, y } = source.positions.layouts[slots.length - 1][slot]
    const seq = actor('enemy', slot)
    assert.deepEqual(compact(seq.map((d) => d.fading)), [false, true])
    const fading = seq.filter((q) => q.fading)
    for (const q of seq) {
      assert(Number.isInteger(q.frame) && q.frame >= 0 && q.frame < raw[num].idleFrames)
      let pos = data.readUInt16LE(q.frame * 2) * 2
      if (data.readUInt32LE(pos) === 2) pos += 4
      assert.deepEqual(
        [q.x, q.y, ...q.size],
        [x, y + def.yPosOffset, data.readUInt16LE(pos), data.readUInt16LE(pos + 2)],
      )
      if (q.fading) order(applied, q, summary)
    }
    assert(fading.every((d) => d.frame === fading[0].frame))
    if (game) assert.equal(fading.length, 1)
    else {
      const opacity = fading.map((d) => d.alpha ?? 1)
      assert(
        opacity[0] === 1 &&
          opacity.at(-1) < 0.05 &&
          opacity.every((a, i) => !i || a < opacity[i - 1]),
      )
      assert(Math.abs(fading.at(-1).atMs - fading[0].atMs - 1152) < 65)
    }
    witnesses.push([slot, id, compact(seq.map((q) => q.frame)), fading.length])
  }
  assert.equal(accounted, draws.length)
  return witnesses
}

function partyReceipt(team) {
  return team.map(({ id, hp, mp, maxHP, maxMP, level, exp, equipment }) => ({
    id,
    hp,
    mp,
    maxHP,
    maxMP,
    level,
    exp,
    weapon: equipment.weapon,
  }))
}
function opening(of, menu, roster, commands) {
  // The L42840 hook plays only on the first enemy of its object kind.
  // L42842 also consumes a battle draw before any level-up rolls.
  const sounds = []
  let draws = 0
  const seen = new Set()
  for (const [id] of roster) {
    const first = !seen.has(id)
    seen.add(id)
    const ip = [447, 449].includes(id)
      ? 42887
      : first && [420, 422].includes(id)
        ? 42840
        : first && id === 436
          ? 42836
          : first && id === 513
            ? 42832
            : 0
    if (!ip) continue
    const line = ip === 42887 ? ip : ip + 1
    if (line !== ip)
      assert.deepEqual([commands[ip].opcode, commands[ip].operands], [145, [0, 0, 0]])
    const op = commands[line]
    assert.equal(op.opcode, 71)
    sounds.push(op.operands[0])
    if (ip === 42840) {
      assert.deepEqual([commands[42842].opcode, commands[42842].operands], [6, [45, 0, 0]])
      draws++
    }
  }
  const prepared = of('prepared')[0]
  const cues = of('sfx-request').filter((q) => prepared.order < q.order && q.order < menu.order)
  assert.deepEqual(
    cues.map((q) => q.asset),
    sounds,
  )
  const started = of('sfx-start').filter((q) => cues.some((c) => c.cue === q.cue))
  assert.deepEqual(
    started.map((q) => q.asset),
    sounds.filter((asset, i) => asset !== sounds[i - 1]),
  )
  assert.equal(of('rng').filter((e) => e.order < menu.order).length, draws)
}

function verifyKing(ctx, source, of, one, menu, finished, team) {
  const { r, steps } = ctx
  const game = r.engine === 'game'
  assert.deepEqual(
    [r.outcome, finished.result, r.settlement, finished.cash],
    ['terminated', 'terminated', [], r.before.money],
  )
  for (const k of [
    'cave-victory-request',
    'story-victory-requested',
    'victory-summary-drawn',
    'defeated-script-start',
  ])
    assert.deepEqual(of(k), [])
  assert.deepEqual(
    [source.commands[23540].opcode, source.commands[23540].operands],
    [34, [1, 5, 0]],
  )
  battleAudio(one, ctx.recording.events)
  const choices = of('command')
  const keys = actionEdges(r, steps.delivered, defend)
  assert.deepEqual([choices.length, r.battlePlan.length], [18, 18])
  assert.deepEqual(
    [source.commands[43020].opcode, source.commands[43020].operands],
    [27, [0, 500, 0]],
  )
  const rounds = []
  let total = 0
  for (const [i, q] of choices.entries()) {
    const turn = Math.floor(i / 2) + 1
    const slot = i % 2
    const actorId = formation[slot]
    assert.deepEqual([q.turn, q.slot], [turn, slot])
    const cast = [4, 6, 8].includes(turn)
    const selected = cast
      ? game
        ? { type: 'magic', actionId: 299, target: slot, targetSide: 'player' }
        : { kind: 'cast', skillId: '299', targetAllyIdx: slot }
      : game
        ? { type: 'defend', target: -1 }
        : { kind: 'defend' }
    assert.deepEqual(q.action, selected)
    assert.deepEqual(
      r.battlePlan[i],
      cast
        ? { turn, actorId, kind: 'cast', skillId: '299', targetSide: 'player', targetId: actorId }
        : { turn, actorId, kind: 'defend', targetId: null },
    )
    const lower = (choices[i - 1] ?? menu).atMs
    const pressed = keys.filter((a) => a.atMs > lower && a.atMs <= q.atMs)
    assert.equal(pressed.length, cast ? (game ? 6 : slot ? 9 : 16) : 1)
    total += pressed.length
    if (slot === 0) rounds.push([])
    rounds.at(-1).push(slot)
  }
  assert.equal(total, keys.length)
  const actions = of('action')
  const spells = [0, 334, 0, 318, 318, 0, 382, 334, 330]
  const moves = []
  for (const [i, sp] of spells.entries()) {
    const turn = i + 1
    const movesAt = actions.filter((a) => a.turn === turn)
    const actor = (e) => (game ? e.actor.isEnemy : e.action.side === 'enemy')
    const enemy = movesAt.filter(actor)
    assert.deepEqual(
      movesAt.map((a) => (actor(a) ? 'enemy' : (game ? a.actor : a.action).idx)),
      [1, 0, 'enemy'],
    )
    assert.equal(enemy.length, 1)
    const e = enemy[0]
    const kind = game ? e.action.type : e.action.kind
    assert.equal(kind, sp ? (game ? 'magic' : 'cast') : 'attack')
    if (sp) assert.equal(Number(game ? e.action.actionId : e.action.skillId), sp)
    for (const a of movesAt) {
      order(
        choices.findLast((c) => c.turn === turn),
        a,
        choices.find((c) => c.turn > turn) ?? finished,
      )
      assert.deepEqual(a.slots.filter(Boolean), [{ id: 'enemy-529', hp: 5000 }])
      const player = actor(a) ? undefined : (game ? a.actor : a.action).idx
      const self = player === undefined ? undefined : choices[i * 2 + player].action
      if (self) assert.deepEqual(a.action, game ? self : { side: 'player', idx: player, ...self })
      const healing = self && (game ? self.type === 'magic' : self.kind === 'cast')
      assert.deepEqual(
        a.party.map((p) => p.id),
        formation,
      )
      for (const [j, p] of a.party.entries()) {
        const heal = healing && player === j
        const ally = team[j]
        assert.equal(p.mp, ally.mp - (heal ? 40 : 0))
        if (actor(a)) assert(p.hp > 0 && p.hp <= ally.hp)
        else assert.equal(p.hp, heal ? Math.min(ally.maxHP, ally.hp + 500) : ally.hp)
        ally.mp = p.mp
        team[j].hp = p.hp
      }
      moves.push([
        turn,
        actor(a) ? 'enemy' : formation[(game ? a.actor : a.action).idx],
        actor(a) ? sp : healing ? 299 : 'defend',
        team.map((p) => [p.id, p.maxHP - p.hp, p.maxMP - p.mp]),
      ])
    }
  }
  assert.equal(moves.length, actions.length)
  assert.deepEqual(finished.party, partyReceipt(team))
  assert.deepEqual(finished.inventory, stock(JSON.parse(ctx.original)))
  if (game) {
    const after = one('post-battle-party')
    assert.deepEqual(
      [after.party, after.inventory, after.cash],
      [finished.party, finished.inventory, finished.cash],
    )
  }
  return { rounds, moves }
}

// The story driver samples a page only after its 240 ms display guard.
// Its atMs belongs to the read, not to a paint. Prove a new presentation
// after the previous key and that it stays visible through confirmation.
export function bossRewardPaint(rows, summary, screen, down, previous) {
  const from = previous?.atMs ?? summary.atMs
  assert(from < screen.atMs && screen.atMs <= down.atMs)
  const draws = rows.filter((q) => q.atMs > from && q.atMs <= down.atMs)
  const shown = draws.findLast((q) => q.atMs <= screen.atMs)
  assert(shown && shown.atMs >= screen.atMs - 240, 'settlement missing before read')
  const held = draws.filter((q) => q.id >= shown.id)
  assert(held.every((q, j) => q.id === shown.id + j && q.effects.battle && !q.black))
  return shown
}

function gains(ctx, source, view, proof, team, contacts, witnesses) {
  const { r, rows, steps } = ctx
  const { of, one, menu, slots, finished, sword, row } = proof
  const game = r.engine === 'game'
  const [, id, , teamId, roster, cash, exp] = row
  const request = one(sword ? 'story-victory-requested' : 'cave-victory-request')
  const applied = one(sword ? 'story-victory-applied' : 'cave-victory-applied')
  const summary = one('victory-summary-drawn')
  order(menu, request, applied, summary, finished)
  assert.deepEqual([summary.cash, summary.exp], [cash, exp])
  const { forest, players } = proof
  const indices = forest ? source.spec.fights.gameParty : towerParty
  assert.deepEqual([of('action'), of('command'), of('effect-drawn')], [[], [], []])
  if (!forest) assert.deepEqual(of('drop-sample'), [])
  const draws = fixedFighters(ctx, source, of, slots, menu, applied, summary, team, players)
  const dying = slots
    .filter(Boolean)
    .map((who) => asset(source.enemies.find((e) => e.id === who).sounds.death))
  const death = (e) => applied.order < e.order && e.order < finished.order
  assert.deepEqual(
    of('sfx-request')
      .filter(death)
      .map((e) => e.asset),
    dying,
  )
  assert.deepEqual(
    of('sfx-start')
      .filter(death)
      .map((e) => e.asset),
    dying.filter((v, j) => v !== dying[j - 1]),
  )
  if (sword) {
    const { requests, mode, ...receipt } = r.battle.victory
    assert.deepEqual(
      [mode, requests, r.battle.settlement, r.battle.team, r.battle.field, r.battlePlan],
      ['quick-victory', [true, false], r.settlement, 'team-163', 40, []],
    )
    for (const [k, v] of Object.entries(receipt)) assert.deepEqual(applied[k], v)
    assert.deepEqual(
      [request.turn, request.team, applied.beforeHp, applied.afterHp, applied.requestedAtMs],
      [1, teamId, [2100], [0], request.requestedAtMs],
    )
    const notes = defeatedNotices(r, of, finished)
    const begin = one('defeated-script-start')
    const end = one('defeated-script-end')
    const message = source.commands[42422].text
    assert.deepEqual([begin.id, begin.slot, notes.map((m) => m.text)], ['enemy-494', 0, [message]])
    assert.deepEqual(stock({ world: { inventory: end.inventory } }), stock(ctx.save))
    const note = rows.find(
      (q) =>
        q.atMs >= notes[0].atMs &&
        !q.black &&
        q.slots.some((s) => s.slot === 'narration' && s.lines.join('') === message),
    )
    assert(note)
    witnesses.push({ id: 'robe-216', frame: note.id })
  } else {
    const { atMs, order: _order, seq: _seq, kind: _kind, ...observed } = request
    const { leg, receipt, screens, ...saved } = view
    assert.deepEqual(observed, saved)
    assert.deepEqual(
      [leg, one('cave-command-menu').turn, receipt, applied.id, applied.after],
      [proof.approach.leg.id, 1, [true, false], `e${id}`, roster.map(() => 0)],
    )
    assert(request.menu <= menu.atMs && atMs - request.menu < 150)
    assert.deepEqual(
      of('cave-settlement').map((s) => [s.id, s.index, s.screen]),
      screens.map((s) => [s.id, s.index, s.screen]),
    )
    if (!forest)
      for (const k of ['defeated-script-start', 'defeated-script-end', 'defeated-note-drawn'])
        assert.deepEqual(of(k), [])
  }
  opening(of, menu, roster, source.commands)
  const rng = of('rng').filter((e) => e.order > menu.order)
  let i = 0
  const roll = () => {
    const draw = rng[i++]
    order(applied, draw, finished)
    return draw.value
  }
  const learned = []
  const upgrades = team.flatMap((hero, j) =>
    applyExp(
      hero,
      j,
      teach(source, hero.id, j, indices),
      exp,
      source,
      roll,
      game,
      learned,
      indices,
    ),
  )
  const drops = forest
    ? forestDrops(
        ctx,
        source,
        { ...proof, applied: rng[i - 1] ?? applied },
        contacts,
        rng.slice(i),
        witnesses,
      )
    : undefined
  if (!forest) assert.equal(i, rng.length)
  const first = game
    ? { kind: 'exp-cash', expGained: exp, cashGained: cash, isBoss: sword }
    : { kind: 'exp-cash', exp, cash }
  const screens = sword ? r.settlement : view.screens
  assert.deepEqual(
    screens.map((d) => d.screen),
    [first, ...upgrades],
  )
  const keys = actionEdges(r, steps.delivered, sword ? reward : settlement)
  for (const [index, screen] of screens.entries()) {
    const down = keys[contacts.confirms++]
    assert.equal(down.key, game && sword ? 'Space' : 'Enter')
    assert.equal(screen.index, index)
    assert(
      summary.atMs <= screen.atMs &&
        screen.atMs <= down.atMs &&
        down.atMs < (screens[index + 1] ?? finished).atMs,
    )
    const draw = sword
      ? bossRewardPaint(rows, summary, screen, down, keys[index - 1])
      : rows.findLast(
          (q) => q.atMs <= down.atMs && q.atMs >= screen.atMs && q.effects.battle && !q.black,
        )
    assert(draw, 'settlement was never drawn')
    witnesses.push({ id: `reward-${id}-${index}`, frame: draw.id })
  }
  const inventory = stock(JSON.parse(ctx.original))
  if (!sword && !forest) {
    for (const v of source.spec.visits) {
      if (!v.item || v.leg >= proof.approach.index) continue
      const itemId = String(v.item)
      const found = inventory.find((entry) => entry.itemId === itemId)
      if (found) found.count++
      else inventory.push({ itemId, count: 1 })
    }
  }
  if (sword) {
    for (const i of game ? [23345, 42420] : [23345]) {
      const { op, itemId } = source.commands[i]
      assert.deepEqual([op, itemId], ['giveItem', i === 23345 ? 186 : 216])
      const item = inventory.find((e) => e.itemId === String(itemId))
      if (item) item.count++
      else inventory.push({ itemId: String(itemId), count: 1 })
    }
  }
  if (!forest) assert.deepEqual(finished.inventory, stock({ world: { inventory } }))
  if (!game) assert.deepEqual(finished.party, partyReceipt(team))
  for (const hero of team) {
    hero.hp += Math.floor((hero.maxHP - hero.hp) / 2)
    hero.mp += Math.floor((hero.maxMP - hero.mp) / 2)
  }
  if (game) assert.deepEqual(finished.party, partyReceipt(team))
  contacts.cash += cash
  assert.deepEqual([finished.result, finished.cash], [game ? 'won' : 'victory', contacts.cash])
  return { draws, learned, ...(forest && { drops }) }
}

// A touch battle may be reserved before the actor actually turns. Check
// the final visible submission, including same-row and same-column ties.
// A sprite with no directional frames keeps its own animation instead.
export function towerTouch(actor, enemy, [x, y]) {
  assert.equal(actor.triggerMode, 5)
  assert.deepEqual(
    [enemy.id, enemy.asset, enemy.position],
    [`e${actor.id}`, actor.spriteNum, [actor.x, actor.y]],
  )
  assert(Number.isSafeInteger(enemy.frame) && enemy.frame >= 0)
  if (actor.nSpriteFrames === 0) {
    assert.equal(enemy.facing, directions[actor.direction])
    return
  }
  const dir = x > actor.x ? (y > actor.y ? 3 : 2) : y > actor.y ? 0 : 1
  assert.deepEqual(
    [enemy.facing, enemy.frame],
    [directions[dir], dir * actor.nSpriteFrames],
    `${enemy.id} contact turn`,
  )
}

export function inspectTowerBattles(ctx, source) {
  const { r, recording, rows, steps, story, issue } = ctx
  const { spec } = source
  const game = r.engine === 'game'
  const before = JSON.parse(ctx.original)
  const forest = forestContract(source)
  const catalogue = forest?.list ?? battles
  const rosterOf = (save) => {
    if (!forest) return heroes(save)
    forestHeroes(save, spec.fights)
    return heroes(save, spec.fights.roles, spec.fights.gameParty)
  }
  const team = rosterOf(before)
  const players = forest ? forestPlayers(source, team) : towerPlayers
  const events = recording.events
  const starts = events.filter((e) => e.kind === 'trigger')
  const sword = spec.owner === 2407
  const king = spec.owner === 2433
  const boss = sword || king
  const observed = r.encounters ?? []
  if (boss) assert.deepEqual(observed, [])
  else assert.deepEqual([r.battlePlan, r.settlement], [[], []])
  assert.equal(starts.length, boss ? 1 : observed.length)
  for (const kind of ['prepared', 'battle-finished', 'command-menu-drawn'])
    assert.equal(events.filter((e) => e.kind === kind).length, starts.length)
  assert.equal(
    rows.filter((q, i) => q.effects.battle && !rows[i - 1]?.effects.battle).length,
    starts.length,
  )
  const commits = new Map(story.events.map((e) => [e.order, e]))
  const walk = spec.walks.flatMap((leg, index) =>
    steps.walks[index].map((step) => ({ step, leg, index })),
  )
  const witnesses = [],
    fights = [],
    contacts = [],
    native = []
  const ledger = { cash: money(before), confirms: 0, items: [] }
  const sounds = bindBattleSounds(events)
  const fieldCues = new Set(sounds.requests.map((e) => e.cue))
  for (const [i, trigger] of starts.entries()) {
    const end = starts[i + 1]?.order ?? Infinity
    const slice = events.filter((e) => trigger.order <= e.order && e.order < end)
    const { of, one } = battleEvents({ ...recording, events: slice }, r.engine)
    const prepared = one('prepared')
    const finished = one('battle-finished')
    const menu = one('command-menu-drawn')
    order(trigger, verifyEntryBands(of, one, menu, game && king), prepared, menu, finished)
    const frame = bindBattleMenu(menu, rows).frame
    assert(frame.effects.battle && !frame.black && !frame.marks.length)
    const owner = Number(trigger.owner.slice(1))
    const row = boss ? (sword ? bossRows[0] : bossRows[1]) : catalogue[owner].row
    const [s, n, ip, teamId, roster] = row
    const view = observed[i]
    const position = boss ? spec.foot.position : view.position
    const slots = source.teams.find((t) => t.id === `team-${teamId}`).slots
    assert.deepEqual(
      [trigger.scene, owner, trigger.position, menu.turn],
      [`s${s}`, n, [...position, 0], 1],
    )
    const bg = forest ? spec.fights.field[s] : field[s],
      track = forest ? spec.fights.fightTrack : sword ? 48 : fightMusic[s]
    assert.deepEqual([prepared.boss, prepared.auto, asset(prepared.music)], [boss, false, track])
    assert.deepEqual(
      prepared.players.map((q) => [q.id ?? q.roleId, q.hp, q.mp]),
      team.map((q) => [q.id, q.hp, q.mp]),
    )
    assert.deepEqual(
      one('party-battle-sprites').sprites,
      players.map(([num]) => (game ? num : `player-fighter-${num}`)),
    )
    if (game) {
      const caller = one('battle-caller')
      assert.deepEqual(
        [trigger.ip, caller.enemyTeamId, caller.battleFieldId, caller.isBoss, prepared.field],
        [boss ? spec.ip : ip, teamId, bg, boss, bg],
      )
      assert.deepEqual(
        prepared.slots.map((e) => e?.id ?? null),
        slots,
      )
      assert.deepEqual(
        prepared.slots.filter(Boolean).map((e) => [Number(e.id.slice(6)), e.hp]),
        roster,
      )
      assert.deepEqual(
        [prepared.resume, finished.gameOver, finished.continuation],
        [{ won: ip + 1, ...(!king && { lost: 41075 }) }, false, ip + 1],
      )
    } else
      assert.deepEqual(
        [prepared.team, one('field').fieldId, finished.slots],
        [`team-${teamId}`, bg, slots.filter(Boolean)],
      )
    const outside = sounds.requests.filter(
      (e) => prepared.order < e.order && e.order < finished.order,
    )
    for (const e of outside) fieldCues.delete(e.cue)
    let approach
    if (!boss) {
      const j = walk.findLastIndex((q) => commits.get(q.step.order).atMs < view.menu)
      assert(j >= 0 && j + 1 < walk.length)
      approach = walk[j]
      const landing = steps.stride?.landings?.get(view.id)
      const at = continuousGrid(landing?.state.position ?? approach.step.to, r.engine)
      assert.deepEqual(
        [view.id, view.scene, view.field, view.roster, view.team, view.position, view.cash],
        [trigger.owner, approach.leg.scene, bg, roster, teamId, at, ledger.cash],
      )
      const entry = rows.findIndex((q) => q.effects.battle && q.atMs >= trigger.atMs)
      const last = rows[entry - 1]
      const enemy = sprite(last, view.id)
      assert(enemy && last.lit && !last.fading)
      const [x, y] = foot(at)
      assert.deepEqual(sprite(last).position, [x, y])
      assert(Math.abs(x - enemy.position[0]) + 2 * Math.abs(y - enemy.position[1]) < 48)
      if (catalogue[n].kind === 'touch') {
        const actor = source.scenes[view.scene].eventObjects.find((q) => q.id === n)
        towerTouch(actor, enemy, [x, y])
      }
      contacts.push([n, j + 1])
    }
    const proof = { of, one, menu, finished, row, sword, slots, approach, forest, players }
    const details = king
      ? verifyKing(ctx, source, of, one, menu, finished, team)
      : gains(ctx, source, view, proof, team, ledger, witnesses)
    native.push({ actor: trigger.owner, menu: frame.id, ...details })
    witnesses.push({ id: `menu-${n}`, frame: frame.id })
    fights.push({
      id: trigger.owner,
      scene: trigger.scene,
      team: teamId,
      position,
      roster,
      field: bg,
      track,
    })
  }
  if (forest || spec.fights.encounters.length) {
    const pinned = source.contacts[spec.fragment]
    if (!pinned)
      issue('tower-contacts-require-review', null, { fragment: spec.fragment, observed: contacts })
    else assert.deepEqual(contacts, pinned)
  }
  assert.equal(ledger.confirms, actionEdges(r, steps.delivered, sword ? reward : settlement).length)
  assert.equal(ledger.cash, money(ctx.save))
  assert.deepEqual(rosterOf(ctx.save), team)
  if (forest) {
    assert.deepEqual(
      stock(ctx.save),
      stock({ world: { inventory: forestStock(ctx, spec, ledger) } }),
    )
    for (const cue of source.ambient) {
      assert(fieldCues.delete(cue), 'ambient must belong to an unclaimed field request')
      assert([63, 64, 65, 68, 69, 70, 84, 83].includes(sounds.requests[cue - 1].asset))
    }
  }
  const retired = contacts.length
    ? hikeRetirements(ctx, before, {
        encounters: contacts.map(([n]) => catalogue[n].row),
        passable: forest?.passable,
      })
    : []
  const cues = (kind) => sounds[kind].filter((e) => fieldCues.has(e.cue)).map((e) => e.asset)
  const expected =
    source.fieldSounds ??
    { 133: [212, 170], 138: [132], 144: [134], 145: [134], 146: [134] }[
      spec.main ?? spec.fragment
    ] ??
    []
  assert.deepEqual([cues('requests'), cues('sounds')], [expected, expected])
  return {
    fights,
    contacts,
    witnesses,
    retired,
    native,
    sounds: sounds.sounds.map((e) => [e.asset, e.frames]),
  }
}
