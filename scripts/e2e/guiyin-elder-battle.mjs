import assert from 'node:assert/strict'
import { readStoneElderSources } from './boss-entrances/stone-elder-presentation.mjs'
import { elderEffects } from './guiyin-elder-effects.mjs'
import { elderRounds, elderTrigger } from './guiyin-elder-rounds.mjs'
import { ABBOT_PARTY } from './jade-abbot-route.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, compact, hasInk } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes, wornStats } from './suzhou-cave-gains.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

function opening(ctx, source, game, of, one, prep, team) {
  const { commands, raw, definitions, scenes } = source
  const { r } = ctx
  for (const key of ['enemy-objects', 'enemy-teams', 'enemies']) {
    const p = `data/extracted/data/${key}.json`
    assert(r.dependencies.definition.declared.includes(p) && r.hashes[p], p)
  }
  const intro = commands.slice(12674, 12678).map((q) => [q.opcode, ...q.operands])
  assert.deepEqual(intro, [
    [74, 57, 0, 0],
    [69, 40, 0, 0],
    [7, 34, 0, 0],
    [67, 33, 0, 0],
  ])
  const run = of('script-op').filter((op) => (game ? op.opcode === 7 : op.op === 'startBattle'))
  assert.equal(run.length, 1)
  const index = elderTrigger(definitions.s067, game, of, run[0])
  const ids = [527, 496, 527],
    slots = ids.map((id) => `enemy-${id}`)
  assert.deepEqual(raw.teams[34].enemyObjectIndexes, [...ids, 65535, 65535])
  assert.deepEqual(source.teams.find((e) => e.id === 'team-34').slots, slots)
  const enemies = ids.map((id, i) => {
    const object = raw.objects.find((q) => q.objectIndex === id)
    const native = raw.enemies.find((q) => q.id === object.enemyId)
    const rf = source.enemies.find((q) => q.id === slots[i])
    assert.deepEqual(
      [object.scriptOnTurnStart, object.scriptOnReady, object.scriptOnBattleEnd],
      [i === 1 ? 41432 : 0, 0, 0],
    )
    assert.deepEqual(
      [native.id, native.health, native.magic, native.magicRate, native.dualMove],
      i === 1 ? [119, 32767, 385, 10, 0] : [129, 1800, 0, 0, 1],
    )
    assert.deepEqual(
      [rf.stats.health, rf.stats.level, rf.stats.dualMove],
      [native.health, native.level, !!native.dualMove],
    )
    return native
  })
  const roster = enemies.map((e, i) => ({ id: slots[i], hp: e.health }))
  assert.deepEqual([prep.boss, prep.auto, asset(prep.music)], [true, false, 40])
  assert.deepEqual(
    prep.players.map((q) => [q.id ?? q.roleId, q.hp, q.mp]),
    team.map((p) => [p.id, p.hp, p.mp]),
  )
  const sprites = [0, 1, 6]
  assert.deepEqual(
    one('party-battle-sprites').sprites,
    game ? sprites : sprites.map((n) => `player-fighter-${n}`),
  )
  if (game) {
    const caller = one('battle-caller')
    assert.deepEqual(
      [caller.enemyTeamId, caller.isBoss, caller.battleFieldId, prep.field],
      [34, true, 57, 57],
    )
    assert.deepEqual(
      [run[0].ip, run[0].operands, prep.resume, prep.slots],
      [12676, [34, 0, 0], { won: 12677 }, roster],
    )
  } else {
    assert.deepEqual(
      [run[0].path, one('field').fieldId, prep.team],
      [['initial', index], 57, 'team-34'],
    )
    assert.deepEqual(
      prep.players.map((p) => [p.defense, p.speed, p.magicStrength]),
      team.map((p) => {
        const q = wornStats(p, source.items)
        return [q.defense, q.speed, q.magicAttack]
      }),
    )
  }
  const authored = source.enemies.find((q) => q.id === 'enemy-496').ai.hooks.turnStart
  const branch = authored.states[authored.initial].next
  assert.deepEqual(branch, {
    kind: 'branch',
    cond: { kind: 'playerInParty', role: 'gai-luojiao' },
    then: { kind: 'continue', state: 'state-L_41473' },
    else: { kind: 'continue', state: 'state-L_41433' },
  })
  const lane = authored.states[branch.else.state]
  assert.deepEqual(lane.next, { kind: 'advance', state: 'state-L_41472' })
  assert.deepEqual(authored.states[lane.next.state], { body: [], next: { kind: 'stay' } })
  // Only use Q2's original ROM and dialogue projection. Its fixture has
  // one HP per person and cannot supply this route's battle outcome.
  const groups = readStoneElderSources(commands, scenes.s067, scenes.s077, 41432).pages.slice(1, 9)
  assert.deepEqual(
    lane.body.map((q) => q.kind),
    Array.from({ length: 15 }, (_, i) => (i % 2 ? 'clearDialog' : 'dialog')),
  )
  assert.deepEqual(
    lane.body.filter((q) => q.kind === 'dialog').map((q) => q.cue.rows.map((x) => x.text)),
    groups.map((p) => p.rows.map((x) => x.id)),
  )
  return { enemies, roster, groups, index }
}

function dialogue(ctx, source, groups, fight, complete, menu) {
  const { r, steps, issue } = ctx
  const clicks = presses(r, steps.delivered, 'confirm a fully presented battle page')
  assert.deepEqual([clicks.length, r.battlePages.length], [8, 8])
  const first = bindBattleMenu(menu, fight).frame
  assert(first.effects.battle && !first.black && !hasInk(first))
  const intro = fight.filter((q) => q.atMs < clicks.at(-1).atMs)
  for (const row of fight) {
    assert(!row.world && !row.black && !row.fading)
    assert.equal(dialogueCursorIssue(row, row.marks), null)
    if (row.atMs < complete.atMs || row.id >= first.id)
      assert(!hasInk(row) && !row.dialogueWait, `residual battle speech ${row.id}`)
  }
  const pages = inspectStoryDialogue(
    intro,
    r.battlePages,
    groups,
    source.commands,
    clicks,
    r.engine,
    source.locale,
    issue,
  )
  const firstInk = checkTyping(intro, groups, clicks, source.commands, r.engine === 'game', [])
  assert.equal(firstInk.length, 8)
  for (const [i, q] of pages.entries()) {
    const row = intro.find((t) => t.id === r.battlePages[i].sampledFrame)
    assert.equal(row.id, q.frame)
    assert.equal(row.dialogueWait, groups[i].slot)
    assert(firstInk[i].id <= r.battlePages[i].readyFrame && row.atMs <= clicks[i].atMs)
  }
  const after = fight.filter((q) => q.id > intro.at(-1).id && q.id <= first.id)
  const clear = after.find((q) => !hasInk(q))
  assert(clear && after.every((q) => q.id < clear.id || (!hasInk(q) && !q.dialogueWait)))
  for (const q of after.filter((q) => q.id < clear.id)) {
    assert(!q.dialogueWait && q.atMs - clicks[7].atMs < 50)
    assert.deepEqual(q.slots, intro.at(-1).slots)
    assert.deepEqual(
      q.marks,
      intro.at(-1).marks.filter((m) => m[0] !== 'cursor'),
    )
  }
  return { pages, menu: first.id, clear: clear.id }
}

function defeat(ctx, start, team, of, one, finished, game, index) {
  const { r } = ctx
  const result = game ? 'lost' : 'defeat'
  assert.deepEqual(
    [r.battle, r.outcome, r.settlement, r.settlementScreens],
    [undefined, result, [], undefined],
  )
  assert.deepEqual(
    of('battle-finished').map((e) => e.result),
    [result],
  )
  const stop = one('terminal-hold-eligible')
  assert.equal(stop.phase, 'lost')
  assert(of('action').at(-1).order < stop.order && stop.order < finished.order)
  assert.deepEqual(
    finished.party,
    team.map(({ id, maxHP, maxMP, mp, level, exp, equipment }) => ({
      id,
      hp: 0,
      maxHP,
      mp,
      maxMP,
      level,
      exp,
      weapon: equipment.weapon,
    })),
  )
  assert.deepEqual(finished.inventory, stock(start))
  assert.equal(finished.cash, game ? start.gs.dwCash : start.world.money)
  if (game) {
    assert.deepEqual([finished.continuation, finished.gameOver], [12677, false])
    const next = of('script-op').find((q) => q.order > finished.order)
    assert.deepEqual([next.ip, next.opcode, next.operands], [12677, 67, [33, 0, 0]])
    return next
  }
  assert.deepEqual(
    [stop.completed, finished.slots],
    ['defeat', ['enemy-527', 'enemy-496', 'enemy-527']],
  )
  const lost = of('script-result').filter((e) => e.path[0] === 'initial' && e.path[1] === index)
  assert.deepEqual(
    lost.map((q) => [q.path, q.arm]),
    [[['initial', index], 'onLose']],
  )
  return lost[0]
}

export function verifyElderBattle(ctx, source) {
  const { r, rows, recording } = ctx,
    game = r.engine === 'game'
  const start = JSON.parse(ctx.original)
  const team = heroes(start, ABBOT_PARTY, [0, 1, 2])
  // The paired 052 saves already differ in Li's maximum HP, MP and dexterity.
  // Check both native totals, including the identical 055 level gain.
  const initial = team.map(({ level, hp, mp, maxHP, maxMP, stats }) => {
    assert.deepEqual([hp, mp], [maxHP, maxMP])
    return [level, hp, mp, ...stats]
  })
  assert.deepEqual(initial, [
    game ? [11, 299, 215, 77, 71, 56, 53, 52] : [11, 298, 219, 77, 71, 56, 54, 52],
    [10, 312, 294, 42, 87, 39, 68, 28],
    [10, 321, 159, 69, 56, 52, 53, 42],
  ])
  assert.deepEqual(
    [recording.engine, recording.seed, recording.overflow, recording.errors],
    [r.engine, 4, false, []],
  )
  for (const [i, q] of recording.events.entries()) {
    assert(Number.isFinite(q.atMs) && q.atMs >= (recording.events[i - 1]?.atMs ?? 0))
    assert.equal(q.order, i)
  }
  const of = (kind) => recording.events.filter((q) => q.kind === kind)
  const one = (kind) => {
    const items = of(kind)
    assert.equal(items.length, 1, kind)
    return items[0]
  }
  for (const q of recording.events)
    assert(
      !/victory|settlement|defeated-script|drop-sample|reward-note|load-last-save|game-over/.test(
        q.kind,
      ),
      q.kind,
    )
  const menu = one('command-menu-drawn'),
    prep = one('prepared'),
    finished = one('battle-finished')
  assert.equal(menu.turn, 1)
  const entry = verifyEntryBands(of, one, menu)
  const complete = one('entry-complete')
  assert(entry.order < prep.order && prep.order < complete.order && complete.order < menu.order)
  assert.deepEqual(compact(rows.map((q) => q.effects.battle)), [false, true, false])
  const fight = rows.filter((q) => q.effects.battle)
  const outgoing = rows.findLast((q) => q.id < fight[0].id)
  const control = rows.find((q) => q.id > fight.at(-1).id)
  assert(!hasInk(outgoing) && !hasInk(control) && control.world.scene === 's067')
  const { enemies, roster, groups, index } = opening(ctx, source, game, of, one, prep, team)
  const { pages, menu: first, clear } = dialogue(ctx, source, groups, fight, complete, menu)
  const rounds = elderRounds(ctx, source, team, roster, enemies, menu, of)
  const resume = defeat(ctx, start, team, of, one, finished, game, index)
  assert(finished.order < resume.order && resume.atMs <= control.atMs)
  const { effects, witnesses, receipts } = elderEffects(
    ctx,
    source,
    of,
    one,
    rounds.moves,
    menu,
    finished,
  )
  return {
    entry,
    finished,
    resume,
    control,
    shared: { roster, ...rounds.shared, pages: pages.map((q) => [q.slot, q.ids]), effects },
    witnesses: [
      ...pages.map((q, i) => ({ id: `elder-page-${i}`, frame: q.frame })),
      { id: 'elder-menu', frame: first },
      ...witnesses,
    ],
    receipts: { initial, moves: rounds.moves, pages, first, clear, ...receipts },
  }
}
