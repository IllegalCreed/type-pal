import assert from 'node:assert/strict'
import { defend } from './capital-butterfly.mjs'
import { dialogueCursorIssue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { battleEvents, bindBattleSounds } from './suzhou-battle-contract.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

// Lin acts before Li at either formation. The post-spider branch has
// reversed menu order, an extra 545 experience and a final solo round.
const initiative = ['lin-yueru', 'li-xiaoyao']
function roster(config, game) {
  const stats = {
    'lin-yueru': { maxHP: 375, maxMP: 207, level: 14, exp: 362, weapon: '163' },
    'li-xiaoyao': {
      maxHP: game ? 364 : 363,
      maxMP: game ? 254 : 258,
      level: 15,
      exp: 358,
      weapon: '168',
    },
  }
  return config.party.map((id) => ({ id, ...stats[id], exp: stats[id].exp + config.experience }))
}
function agenda(config, game) {
  const people = roster(config, game)
  const previous = [0, 0]
  const rounds = config.turns.map(([skill, target, left, right], i) => {
    const slots = [...people.keys()].filter((j) => people[j].maxHP > previous[j])
    const actions = initiative
      .map((id) => config.party.indexOf(id))
      .filter((j) => slots.includes(j))
    assert(slots.includes(target))
    const losses = [left, right]
    for (const [j, n] of losses.entries()) assert(previous[j] <= n && n <= people[j].maxHP)
    previous[0] = left
    previous[1] = right
    return { turn: i + 1, slots, actions, skill, target, losses }
  })
  return { people, rounds }
}
const defendKey = 'select the planned action through the native menu'
const confirm = 'confirm a fully presented battle page'

function entry(source, config, game, of, one) {
  const { scene, owner, ip, team, field, music, enemy } = config
  const [call, ...extra] = of('script-op').filter((q) =>
    game ? q.opcode === 7 : q.op === 'startBattle',
  )
  assert(call && !extra.length && call.scene === scene)
  assert.deepEqual(source.commands[ip].operands, [team, 0, 0])
  assert.deepEqual(source.teams.find((e) => e.id === `team-${team}`).slots, [enemy])
  const prep = one('prepared')
  assert.deepEqual([prep.auto, prep.boss, asset(prep.music)], [false, true, music])
  assert.deepEqual(
    one('party-battle-sprites').sprites,
    config.party.map((id) => {
      const sprite = id === 'lin-yueru' ? 6 : 0
      return game ? sprite : `player-fighter-${sprite}`
    }),
  )
  if (game) {
    assert.deepEqual(
      [call.ip, call.operands, prep.resume, prep.field],
      [ip, [team, 0, 0], { won: ip + 1 }, field],
    )
    const caller = one('battle-caller')
    assert.deepEqual([caller.enemyTeamId, caller.battleFieldId, caller.isBoss], [team, field, true])
  } else {
    const trigger = source.definitions[scene].entities.find((e) => e.id === owner).behaviors.trigger
      .default
    const body = trigger.flow.stages.find((s) => s.id === 'initial').body
    const path = ['initial', body.findIndex((q) => q.kind === 'startBattle')]
    assert.deepEqual(call.path, path)
    const result = one('script-result')
    assert.deepEqual(
      [result.path, result.arm, prep.team, one('field').fieldId],
      [path, 'none', `team-${team}`, field],
    )
    assert(result.order > one('battle-finished').order)
  }
  const menu = one('command-menu-drawn')
  verifyEntryBands(of, one, menu)
  return { prep, menu }
}

// Each turn-start script gets a fresh battle composition. A reply in that
// same script retains the other portrait until the next draw after confirmation.
function conversation(ctx, source, fight, config, menu, of) {
  const { r, steps, issue } = ctx
  const groups = config.speeches.flatMap(([turn, first, last]) => {
    const windows = [{ scene: config.scene, first, last, initialSlot: config.slot }]
    return sourceDialogueGroups(source.commands, windows).map((group) => ({
      ...group,
      visit: turn,
    }))
  })
  const inputs = presses(r, steps.delivered, confirm)
  assert.deepEqual([inputs.length, r.battlePages.length], [groups.length, groups.length])
  const timed = config.reaction?.(ctx, source, fight, of)
  const manual = timed ? fight.filter((q) => !timed.has(q)) : fight
  const pages = inspectStoryDialogue(
    manual,
    r.battlePages,
    groups,
    source.commands,
    inputs,
    r.engine,
    source.locale,
    issue,
  )
  const first = bindBattleMenu(menu, fight).frame
  assert(!hasInk(first) && !first.dialogueWait)
  for (const frame of fight) {
    assert(!frame.world && !frame.black && !frame.fading)
    assert.equal(dialogueCursorIssue(frame, frame.marks), null)
  }
  const intro = manual.filter((q) => q.atMs <= inputs.at(-1).atMs)
  assert.equal(
    checkTyping(intro, groups, inputs, source.commands, r.engine === 'game', []).length,
    groups.length,
  )
  const commands = of('command')
  for (const [i, g] of groups.entries()) {
    const prompt = inputs[i].atMs
    const command = commands.find((q) => q.turn === g.visit)
    const earlier =
      g.visit > 1 ? of('action').findLast((q) => q.turn === g.visit - 1) : of('entry-complete')[0]
    assert(earlier.atMs < prompt && prompt < command.atMs, 'confirmation in wrong battle turn')
    if (groups[i + 1]?.visit === g.visit) continue
    const between = fight.filter((t) => t.atMs > prompt && t.atMs <= command.atMs)
    assert(between.length, 'missing transition to the menu')
    assert(
      !hasInk(between.at(-1)) && !between.at(-1).dialogueWait,
      'battle speech over native command',
    )
  }
  let clear = false
  for (const frame of manual.slice(intro.length)) {
    if (!hasInk(frame)) clear = true
    assert(!frame.dialogueWait)
    if (clear) assert(!hasInk(frame), 'speech returned after clearing')
    else {
      assert(frame.atMs - inputs.at(-1).atMs < 50)
      assert.deepEqual(frame.slots, intro.at(-1).slots)
      assert.deepEqual(
        frame.marks,
        intro.at(-1).marks.filter((m) => m[0] !== 'cursor'),
      )
    }
  }
  assert(clear)
  return { pages, menu: first.id }
}

function nativeInput(ctx, config, game, of, rounds) {
  const { r, steps } = ctx
  const plan = [],
    keys = []
  for (const { turn, slots } of rounds) {
    for (const [at, , , count] of config.speeches) {
      if (at === turn)
        for (let j = 0; j < count; j++) keys.push([confirm, game ? 'Space' : 'Enter'])
    }
    for (const slot of slots) {
      const selectingPlayerId = config.party[slot]
      plan.push(defend({ turn, selectingPlayerId }))
      keys.push([defendKey, 'KeyD'])
    }
  }
  assert.deepEqual(r.battlePlan, plan)
  const actual = [...steps.delivered.entries()].filter(([key]) => key.phase === 'story-battle')
  assert.deepEqual(
    actual.map(([q]) => [q.reason, q.key]),
    keys,
  )
  const presses = actual.filter(([k]) => k.reason === defendKey)
  const commands = of('command')
  assert.equal(commands.length, plan.length)
  const action = game ? { type: 'defend', target: -1 } : { kind: 'defend' }
  for (const [i, q] of commands.entries()) {
    assert.deepEqual(
      [q.turn, q.slot, q.action],
      [plan[i].turn, config.party.indexOf(plan[i].actorId), action],
    )
    const key = presses[i][1]
    assert(
      key.atMs <= q.atMs && key.atMs > (commands[i - 1]?.atMs ?? 0),
      'defend input outside menu',
    )
  }
  return commands
}

function terminal(ctx, config, game, one, totals) {
  const { recording, r } = ctx
  const end = one('battle-finished')
  const result = game ? 'terminated' : config.result
  assert.deepEqual([end.result, r.outcome, r.settlement], [result, result, []])
  assert.equal(end.cash, r.before.money)
  assert.deepEqual(end.party, totals)
  if (game) {
    assert.deepEqual([end.continuation, end.gameOver], [config.ip + 1, false])
    const after = one('post-battle-party')
    assert.deepEqual(
      [after.party, after.cash, after.inventory],
      [end.party, end.cash, end.inventory],
    )
  }
  for (const t of recording.events)
    assert(
      !/debug|victory|settlement|defeated-script|drop-sample|reward-note|game-over/u.test(t.kind),
      t.kind,
    )
  return end
}

function inspectAction(t, game, plan, slot) {
  const { turn, skill, target } = plan
  const a = t.action
  const player = slot !== null
  assert.equal(t.turn, turn)
  const actor = game ? t.actor : a
  assert.deepEqual(
    [game ? !actor.isEnemy : actor.side === 'player', actor.idx],
    [player, slot ?? 0],
  )
  const expected = player ? 'defend' : typeof skill === 'number' ? (game ? 'magic' : 'cast') : skill
  assert.equal(game ? a.type : a.kind, expected)
  if (!player) {
    if (typeof skill === 'number') assert.equal(Number(game ? a.actionId : a.skillId), skill)
    // Game records the discarded preselection for 0xFFFF. Reforge consumes
    // that draw as well, then emits a pass with no target.
    if (!game && expected === 'pass') assert.deepEqual(a, { side: 'enemy', idx: 0, kind: 'pass' })
    else assert.equal(game ? a.target : a.targetPlayerIdx, target)
  }
}
function actions(ctx, config, game, of, one, prep, menu) {
  const { people, rounds } = agenda(config, game)
  const commands = nativeInput(ctx, config, game, of, rounds)
  assert.equal(of('rng').length, config.draws)
  assert.deepEqual(
    prep.players.map((q) => [game ? q.id : q.roleId, q.hp, q.mp]),
    people.map((p) => [p.id, p.maxHP, p.maxMP]),
  )
  const moves = of('action')
  const table = []
  let damage = [0, 0]
  for (const plan of rounds) {
    const open = commands.findLast((q) => q.turn === plan.turn)
    const close = commands.find((q) => q.turn > plan.turn)
    for (const slot of [...plan.actions, null]) {
      const t = moves[table.length]
      assert(
        open.order < t.order && t.order < (close?.order ?? Infinity),
        'action outside selected turn',
      )
      inspectAction(t, game, plan, slot)
      if (slot === null) damage = plan.losses
      assert.deepEqual(t.slots.filter(Boolean), [{ id: config.enemy, hp: config.health }])
      const loss = t.party.map((p, j) => [p.id, people[j].maxHP - p.hp, people[j].maxMP - p.mp])
      assert.deepEqual(
        loss,
        people.map((p, j) => [p.id, damage[j], 0]),
        `damage at action ${table.length}`,
      )
      table.push(loss)
    }
  }
  assert.equal(moves.length, table.length)
  const totals = people.map((p, i) => ({ ...p, hp: p.maxHP - damage[i], mp: p.maxMP }))
  const end = terminal(ctx, config, game, one, totals)
  assert(menu.order < commands[0].order && end.order > moves.at(-1).order)
  return table
}
export function battleAudio(one, events) {
  const { requests, sounds } = bindBattleSounds(events)
  const prep = one('prepared'),
    end = one('battle-finished')
  const selected = requests.filter((q) => prep.order < q.order && q.order < end.order)
  for (const cue of selected)
    assert(
      sounds.some((q) => q.cue === cue.cue && q.order < end.order),
      `missing battle sound ${cue.asset}`,
    )
  return selected
}
export function defense(ctx, source, fight, config, draw) {
  const { recording, r } = ctx
  const game = r.engine === 'game'
  const { of, one } = battleEvents(recording, r.engine)
  const { prep, menu } = entry(source, config, game, of, one)
  const story = conversation(ctx, source, fight, config, menu, of)
  const table = actions(ctx, config, game, of, one, prep, menu)
  const painted = draw({ game, source, of, one, events: recording.events })
  // The observer emits world-control only when the battle scene itself
  // returns control. Follow the first controllable painting across cuts.
  const end = one('battle-finished')
  const controls = of('paint').filter(
    (q) => q.order > end.order && q.ready && q.surface === 'world',
  )
  const { scene, position } = source.spec.end
  assert(controls.length, 'missing restored world')
  const restore = config.scene === scene ? 20854 : 22533
  assert.deepEqual(
    source.commands.slice(restore, restore + 2).map((q) => [q.opcode, ...q.operands]),
    [
      [34, 1, 10, 0],
      [29, 1, 9999, 0],
    ],
  )
  const party = end.party.map((p) => ({ ...p, hp: p.maxHP, mp: p.maxMP }))
  for (const q of controls)
    assert.deepEqual([q.scene, q.position, q.box, q.party], [scene, [...position, 0], null, party])
  if (config.scene === scene) assert(one('world-control').order > end.order)
  else assert.deepEqual(of('world-control'), [])
  return { ...story, shared: { table, painted, groups: story.pages.map((p) => p.ids) } }
}
