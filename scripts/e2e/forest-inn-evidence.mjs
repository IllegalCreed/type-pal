import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { passageSource } from './baihe-passage-compare.mjs'
import { readForestInnCoverage } from './boss-entrances/forest-inn-coverage.mjs'
import { readSources, scenarios } from './boss-entrances/scenarios.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { verifyEntryBands } from './story-battle-entry.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { compact, hasInk, sprite } from './story-world-frames.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const stone = scenarios['stone-elder-auto']
const legacy = { kind: 'use', value: 'legacy-001' }
const doors = [
  [107, 1990, 21158, 15495],
  [110, 2055, 16377, 16381],
  [104, 1927, 21166, 21170],
]
const roles = ['li-xiaoyao', 'lin-yueru']

export function admitStoneSources({ commands, definitions, scenes, q2, facts, raw, enemies }) {
  const { automatic } = q2
  assert.deepEqual([automatic.turns, automatic.spells], [4, ['378', '378', '328', null]])
  assert.deepEqual(
    [facts.inn.length, facts.ambush.length, facts.aftermath.length, facts.return.length],
    [24, 9, 15, 5],
  )
  assert.deepEqual(
    facts.aftermath.at(-1).rows.map((r) => r.ip),
    [16766],
  )
  assert.deepEqual(
    automatic.presentation.battleDialogue.map((p) => p.rows[0].ip),
    [41475, 41479, 41484],
  )
  const check = (ip, ...parts) =>
    assert.deepEqual([commands[ip].opcode, ...commands[ip].operands], parts, `L${ip}`)
  check(16677, 117, 5, 6, 5)
  for (const [i, id] of [148, 138].entries()) {
    const add = commands[16678 + i]
    assert.deepEqual([add.op, add.itemId, add.count], ['giveItem', id, 9])
    check(16688 + i, 32, id, 9, 0)
  }
  check(16680, 138, 0, 0, 0)
  check(16681, 69, 18, 0, 0)
  check(16682, 74, 23, 0, 0)
  check(16683, 7, 37, 0, 0)
  check(16684, 69, 37, 0, 0)
  check(41432, 121, 41, 41473, 0)
  check(41494, 137, 0, 0, 0)
  check(17007, 117, 1, 3, 0)
  check(17011, 34, 1, 10, 0)
  check(17012, 29, 1, 9999, 0)
  const first = definitions.s110.hooks.onEnter.variants.default.flow.stages[0].body
  const host = definitions.s110.entities.find((o) => o.id === 'e2061')
  assert.deepEqual(first, host.behaviors.trigger.default.flow.stages[0].body)
  assert.deepEqual(
    first.map((o) => o.script ?? o.target.entity),
    ['forest-inn-greeting', 'e2056', 'forest-inn-welcome'],
  )
  const battle = q2.canonical.find((o) => o.kind === 'startBattle')
  assert.deepEqual(battle, {
    kind: 'startBattle',
    auto: true,
    boss: true,
    fieldId: 23,
    music: 'music.pal.018',
    enemyTeamId: 'team-37',
  })
  const caption = q2.canonical.find(
    (op) => op.kind === 'dialog' && op.cue.rows.some((o) => o.text === 'dlg.5862'),
  )
  assert.deepEqual([caption.cue.slot, caption.cue.autoAdvance], ['center', 571])
  assert.deepEqual(
    q2.canonical
      .filter((op) => ['giveItem', 'loseItem'].includes(op.kind))
      .map((op) => [op.kind, op.itemId, op.count]),
    [
      ['giveItem', '148', 9],
      ['giveItem', '138', 9],
      ['loseItem', '148', 9],
      ['loseItem', '138', 9],
    ],
  )
  assert.deepEqual(raw.teams[37].enemyObjectIndexes, [496, 65535, 65535, 65535, 65535])
  const rawBoss = raw.objects.find((o) => o.objectIndex === 496)
  assert.deepEqual(
    [rawBoss.scriptOnTurnStart, rawBoss.scriptOnReady, rawBoss.scriptOnBattleEnd],
    [41432, 0, 0],
  )
  const boss = enemies.find((o) => o.id === 'enemy-496')
  assert.deepEqual(
    [raw.enemies.find((o) => o.id === rawBoss.enemyId).health, boss.stats.health],
    [32767, 32767],
  )
  const { initial, states } = boss.ai.hooks.turnStart
  assert.deepEqual(states[initial].next, {
    kind: 'branch',
    cond: { kind: 'playerInParty', role: 'gai-luojiao' },
    then: { kind: 'continue', state: 'state-L_41473' },
    else: { kind: 'continue', state: 'state-L_41433' },
  })
  const ips = [41473, 41488, 41489, 41491, 41493]
  for (const [index, ip] of ips.entries()) {
    const { body, next } = states[`state-L_${ip}`]
    if (index < 4) assert.deepEqual(next, { kind: 'advance', state: `state-L_${ips[index + 1]}` })
    if (index === 1) assert.deepEqual(body, [])
    else {
      const fallback = body.find((q) => q.kind === 'setFallback').fallback
      const wanted = index === 0 ? '378' : index === 2 ? '328' : null
      assert.deepEqual(fallback, {
        action: wanted ? { kind: 'cast', skillId: wanted } : { kind: 'pass' },
        chancePercent: 100,
      })
    }
  }
  assert.deepEqual(states['state-L_41493'].body.at(-1), { kind: 'endBattle', result: 'terminate' })
  const changes = q2.canonical.filter((o) => o.kind === 'selectEntityBehavior')
  assert.equal(changes.length, 3)
  for (const [i, [number, id, before, after]] of doors.entries()) {
    const scene = `s${number}`,
      entity = `e${id}`
    check(16771 + i, 37, id + 1, after, 0)
    assert.equal(scenes[scene].eventObjects.find((o) => o.id === id).triggerLabel, `L_${before}`)
    assert.deepEqual(changes[i], {
      kind: 'selectEntityBehavior',
      target: { scene, entity },
      channel: 'trigger',
      selection: legacy,
    })
    const hooks = definitions[scene].entities.find((o) => o.id === entity).behaviors.trigger
    for (const [key, dest, ip] of [
      ['default', 's106', before],
      ['legacy-001', 's109', after],
    ]) {
      const [load] = hooks[key].flow.stages[0].body
      assert.deepEqual(
        [commands[ip].op, commands[ip].sceneId, load.scene, load.transition.evidenceId],
        ['loadScene', Number(dest.slice(1)) + 1, dest, `pal-load-scene-${ip}`],
      )
    }
  }
}

export async function readStoneSources(spec) {
  const q2 = await readSources(stone)
  const source = await passageSource(['s106', 's110', 's104', 's107'], [])
  const facts = readForestInnCoverage(source.commands, stone, source.scenes.s110)
  const result = { ...source, q2, facts, spec }
  admitStoneSources(result)
  return result
}

const cash = (s) => (s.gs ? s.gs.dwCash : s.world.money)
export function borrowedStock(start) {
  const stockMap = new Map(stock(start).map((o) => [o.itemId, o.count]))
  for (const id of ['138', '148']) {
    const count = (stockMap.get(id) ?? 0) + 9
    assert(count <= 99, 'temporary item capacity needs independent review')
    stockMap.set(id, count)
  }
  return [...stockMap]
    .map(([itemId, count]) => ({ itemId, count }))
    .sort((a, b) => Number(a.itemId) - Number(b.itemId))
}

function inspectState(ctx, start, won) {
  const { save, story, fresh } = ctx
  assert.deepEqual(won.inventory, borrowedStock(start))
  assert.deepEqual(stock(save), stock(start))
  assert.deepEqual(
    [won.cash, cash(save), story.final.money],
    [cash(start), cash(start), cash(start)],
  )
  const team = heroes(start)
  const healed = team.map((p) => ({ ...p, hp: p.maxHP, mp: p.maxMP }))
  assert.deepEqual(heroes(save), healed)
  for (const state of [start, save]) {
    if (state.gs) assert.deepEqual(state.gs.partyMembers, [0, 2])
    else
      assert.deepEqual(
        state.world.party.map((p) => p.id),
        roles,
      )
  }
  for (const [n, id, before, after] of doors) {
    const actual = (s) =>
      s.gs
        ? s.gs.allEventObjects[id].triggerLabel
        : s.world.script.behaviors.entities[`s${n}`]?.[`e${id}`]?.trigger?.selection
    assert.deepEqual(
      [actual(start), actual(save)],
      start.gs ? [`L_${before}`, `L_${after}`] : [undefined, legacy],
    )
  }
  for (const trace of [story, fresh].filter(Boolean)) {
    assert.deepEqual(
      [
        trace.final.scene,
        trace.final.control,
        trace.final.routeReady,
        trace.final.routeDialogue,
        trace.final.money,
      ],
      ['s110', true, true, false, cash(start)],
    )
    if (!start.gs) verifyWorldCadence(trace)
  }
  if (fresh) assert.deepEqual(interactiveRuns(fresh, !!start.gs), [])
  return { cash: cash(save), inventory: stock(save), party: healed, doors }
}

export function rejectManual(events) {
  const forbidden = [
    'command-menu-drawn',
    'settlement',
    'cave-victory-request',
    'cave-victory-applied',
    'victory-summary-drawn',
    'ordinary-game-over-drawn',
    'terminal-hold-eligible',
    'load-last-save',
    'cave-command-menu',
    'cave-settlement',
  ]
  assert.deepEqual(
    events.filter((e) => forbidden.includes(e.kind)),
    [],
  )
}

export function stoneRounds(events, game, automatic) {
  rejectManual(events)
  const type = (e) => (game ? (e.type === 'magic' ? 'cast' : e.type) : e.kind)
  const action = (a) => ({
    kind: type(a),
    spell: type(a) === 'cast' ? String(game ? a.actionId : a.skillId) : null,
    target: ['pass', 'defend'].includes(type(a))
      ? null
      : game
        ? a.target === -1
          ? null
          : a.target
        : (a.targetEnemyIdx ?? a.targetAllyIdx ?? a.targetPlayerIdx ?? null),
  })
  const filter = (kind) => events.filter((e) => e.kind === kind)
  const commands = filter('command').map((q) => ({
    turn: q.turn,
    slot: q.slot,
    ...action(q.action),
  }))
  const actions = filter('action').map((q) => {
    const side = game ? (q.actor.isEnemy ? 'enemy' : 'player') : q.action.side
    const slot = game ? q.actor.idx : q.action.idx
    const party = q.party.map((o) => [o.id, o.hp, o.mp])
    assert.deepEqual(
      party.map((p) => p[0]),
      ['anu', 'gai-luojiao', 'anu'],
    )
    assert.deepEqual(party[0], party[2], 'both Anu slots must share HP and MP')
    assert.equal(q.slots.filter(Boolean).length, 1)
    assert.equal(q.slots[0].id, 'enemy-496')
    assert(q.slots[0].hp > 0 && q.slots[0].hp <= 32767, 'living boss required for L41494')
    return { turn: q.turn, side, slot, ...action(q.action), party, bossHP: q.slots[0].hp }
  })
  const enemy = actions.filter((a) => a.side === 'enemy')
  assert.deepEqual(
    enemy.map((a) => [a.turn, a.slot, a.kind, a.spell]),
    automatic.spells.map((spell, i) => [i + 1, 0, spell ? 'cast' : 'pass', spell]),
  )
  assert.equal(actions.at(-1).turn, automatic.turns)
  const indexed = commands.map((q) => `${q.turn}/${q.slot}`)
  assert(indexed.length > 0 && new Set(indexed).size === indexed.length)
  const players = actions.filter((a) => a.side === 'player')
  assert.equal(actions.length, players.length + enemy.length)
  assert.deepEqual(players.map((q) => `${q.turn}/${q.slot}`).sort(), indexed.toSorted())
  for (const c of commands) {
    assert(c.turn >= 1 && c.turn <= automatic.turns && [0, 1, 2].includes(c.slot))
    assert.deepEqual(
      actionOutput(players.find((a) => a.slot === c.slot && a.turn === c.turn)),
      actionOutput(c),
    )
  }
  const rng = createSeedableRng(4)
  const samples = filter('rng').map((e) => e.value)
  assert(samples.length)
  for (const value of samples) assert.equal(value, rng.next())
  return { commands, actions, samples }
}
function actionOutput(a) {
  return [a.kind, a.spell, a.target]
}

function checkKeys(ctx, source, prep, won) {
  const { r, steps, rows, issue } = ctx
  const { facts, q2, commands, locale } = source
  const game = r.engine === 'game'
  const pages = q2.automatic.presentation.battleDialogue
  const field = 'confirm the fully drawn story page',
    battle = 'confirm a fully presented battle page'
  const phases = [
    ['forest-inn', 24],
    ['forest-ambush', 9],
    ['story-battle', 3],
    ['forest-aftermath', 14],
    ['forest-wake', 5],
  ]
  const keys = phases.flatMap(([name, count]) =>
    Array(count).fill([name, game ? 'Space' : 'Enter', name === 'story-battle' ? battle : field]),
  )
  assert.deepEqual(
    [...steps.delivered.keys()]
      .filter((a) => a.phase !== 'terminal-save')
      .map((a) => [a.phase, a.key, a.reason]),
    keys,
  )
  assert.deepEqual([r.battlePages.length, r.pages.length], [3, 52])
  const clicks = presses(r, steps.delivered, battle)
  assert.equal(clicks.length, 3)
  assert(prep.atMs < clicks[0].atMs && clicks.at(-1).atMs < won.atMs)
  const fight = rows.filter((q) => q.effects.battle && q.atMs < clicks.at(-1).atMs)
  const prompts = inspectStoryDialogue(
    fight,
    r.battlePages,
    pages,
    commands,
    clicks,
    r.engine,
    locale,
    issue,
  )
  for (const [i, q] of prompts.entries()) {
    assert.equal(q.frame, r.battlePages[i].sampledFrame)
    assert.equal(fight.find((x) => x.id === q.frame).dialogueWait, pages[i].slot)
  }
  const world = [...facts.inn, ...facts.ambush, ...facts.aftermath, ...facts.return]
  const fieldKeys = presses(r, steps.delivered, field)
  const regular = world.filter((q) => q.rows[0].ip !== 16766)
  assert.equal(regular.length, fieldKeys.length)
  const draws = rows.filter((q) => !q.effects.battle && q.world)
  const inspected = compareRenderedDialogue(
    draws.map((q) => ({ scene: q.world.scene, atMs: q.atMs, slots: q.slots })),
    world,
    locale,
  )
  assert.deepEqual(inspected.findings, [])
  const normalized = (t) => t.replace(/\s/gu, '')
  for (const [i, g] of regular.entries()) {
    const p = r.pages[i],
      row = draws.find((q) => q.id === p.sampledFrame)
    assert.equal(row.world.scene, g.scene)
    assert.equal(row.dialogueWait, g.slot)
    assert.equal(normalized(p.text), normalized(g.rows.map((x) => x.text).join('')))
    if (!game)
      assert.deepEqual(
        p.ids,
        g.rows.map((x) => x.id),
      )
    assert(row.atMs <= p.atMs && p.atMs <= fieldKeys[i].atMs)
  }
  return { prompts, field: regular.map((g) => g.rows.map((v) => v.id)) }
}

// The palace recorder supplies actual world submissions. It cannot share
// the Q2 foreground object, but the same source positions and script time
// windows apply to those independent submissions.
function burstTiming(ctx, won, facts) {
  const { recording, rows, r } = ctx
  const game = r.engine === 'game'
  const ops = recording.events.filter(
    (e) => e.kind === 'script-op' && e.scene === 's106' && e.order > won.order,
  )
  const find = (ip, kind) => ops.filter((e) => (game ? e.ip === ip : e.op === kind))
  const shakes = find(16767, 'shakeScreen')
  const sounds = find(16769, 'playSound').filter((e) => game || e.asset === 'sound.pal.175')
  const loads = find(16775, 'loadScene').filter((e) => e.target === 's110')
  assert.deepEqual([shakes.length, sounds.length, loads.length], [1, 1, 1])
  const [shake] = shakes,
    [sound] = sounds,
    [load] = loads
  const fade = find(16770, 'fade').find((e) => e.order > sound.order)
  assert(shake.order < sound.order && sound.order < fade.order && fade.order < load.order)
  assert(Math.abs(fade.atMs - shake.atMs - facts.windupMs) <= 55)
  assert(Math.abs(load.atMs - fade.atMs - facts.fadeMs) <= 55)
  const audio = bindBattleSounds(recording.events)
  for (const layer of [audio.requests, audio.sounds]) {
    const entries = layer.filter((e) => e.asset === facts.sound && e.order > won.order)
    assert.equal(entries.length, 1)
    assert(entries[0].order < load.order && Math.abs(entries[0].atMs - fade.atMs) <= 90)
  }
  const stage = rows.filter(
    (q) => q.lit && q.world.scene === 's106' && q.atMs > won.atMs && q.atMs < load.atMs,
  )
  const first = stage.findIndex((q) => sprite(q, facts.id))
  assert(first >= 0)
  const advances = []
  for (const row of stage.slice(first)) {
    const a = sprite(row, facts.id)
    assert(
      a &&
        a.asset === facts.pose.asset &&
        a.facing === facts.pose.facing &&
        equal(a.position, facts.pose.position),
    )
    if (advances.at(-1)?.frame !== a.frame) advances.push({ frame: a.frame, atMs: row.atMs })
  }
  assert.deepEqual(
    advances.map((q) => q.frame),
    facts.frames,
  )
  for (const [index, change] of advances.slice(1).entries()) {
    assert(
      Math.abs(change.atMs - shake.atMs - (100 + 200 * index)) <= 55 && change.atMs < fade.atMs,
    )
  }
  const caption = stage.filter((q) =>
    q.slots.some((slot) => slot.lines.some((line) => line.trim() === facts.caption)),
  )
  assert(caption.length)
  assert(caption.every((q) => !q.dialogueWait))
  const cleared = stage.find((q) => q.atMs > caption.at(-1).atMs && !hasInk(q))
  assert(cleared && cleared.atMs <= advances[1].atMs)
  assert(stage.every((q) => q.id < cleared.id || !hasInk(q)))
  return { shake: shake.atMs, fade: fade.atMs, load: load.atMs, sound: sound.atMs, advances }
}

// This is the battle and persistence slice. Stage choreography, seating,
// handoff matte and filmed foreground coverage also require independent review.
export function inspectStoneEvidence(ctx, source) {
  const { r, recording, rows, steps } = ctx
  const game = r.engine === 'game'
  const start = JSON.parse(ctx.original)
  const { events } = recording
  const of = (kind) => events.filter((e) => e.kind === kind)
  const one = (kind) => {
    assert.equal(of(kind).length, 1, kind)
    return of(kind)[0]
  }
  const { q2 } = source
  assert.equal(recording.seed, 4)
  assert.deepEqual(
    [r.outcome, r.battlePlan, r.settlement, r.settlementScreens],
    ['terminated', [], [], undefined],
  )
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    ctx.fresh ? [1, 1] : [1],
  )
  const trigger = one('trigger'),
    prep = one('prepared'),
    won = one('battle-finished')
  assert.deepEqual([trigger.scene, trigger.owner, trigger.position], ['s106', 'e1970', [93, 39, 0]])
  const script = of('script-op')
  const launches = script.filter((e) => (game ? e.opcode === 7 : e.op === 'startBattle'))
  assert.equal(launches.length, 1)
  const [launch] = launches
  assert(trigger.order < launch.order && launch.order < prep.order && prep.order < won.order)
  assert.deepEqual(
    of('scene-route-trigger').map((e) => [e.scene, e.owner, e.ip]),
    game ? [['s110', 'e2061', 16790]] : [],
  )
  const hooks = of('scene-hook')
  if (game) {
    assert.deepEqual(of('scene-route-trigger')[0].position, [75, 14, 0])
    assert.deepEqual(
      hooks.filter((h) => [16627, 16974].includes(h.start)).map((h) => [h.scene, h.start]),
      [
        ['s106', 16627],
        ['s110', 16974],
      ],
    )
    assert.equal(trigger.ip, 16385)
    const caller = one('battle-caller')
    assert.deepEqual([caller.enemyTeamId, caller.battleFieldId, caller.isBoss], [37, 23, true])
    assert.deepEqual(
      [launch.ip, launch.operands, prep.resume, prep.slots],
      [16683, [37, 0, 0], { won: 16684 }, [{ id: 'enemy-496', hp: 32767 }]],
    )
    assert.deepEqual([won.continuation, won.gameOver], [16684, false])
  } else {
    assert.deepEqual(
      hooks.map((h) => [h.scene, h.variant, h.stage]),
      [
        ['s110', 'default', 'initial'],
        ['s106', 'legacy-001', 'initial'],
        ['s110', 'legacy-001', 'initial'],
      ],
    )
    // Commands at runtime use the original stage path, before shared
    // scripts and repeated bodies are expanded in the reference catalog.
    const launchIndex = q2.route.launchPathIndex
    const stage = source.definitions.s106.hooks.onEnter.variants['legacy-001'].flow.stages[0]
    assert.deepEqual(
      stage.body[launchIndex],
      q2.canonical.find((o) => o.kind === 'startBattle'),
    )
    assert.deepEqual(launch.path, [stage.id, launchIndex])
    assert.equal(prep.team, 'team-37')
    assert.deepEqual(won.slots, ['enemy-496'])
  }
  assert.deepEqual(
    [
      prep.auto,
      prep.boss,
      game ? prep.music : Number(prep.music.split('.').at(-1)),
      game ? prep.field : one('field').fieldId,
    ],
    [true, true, 18, 23],
  )
  assert.deepEqual(
    prep.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
    q2.automatic.presentation.players,
  )
  assert.equal(won.result, 'terminated')
  const first = of('action')[0]
  verifyEntryBands(of, one, first)
  const entry = one('entry-complete')
  const music = of('music-start').filter(
    (e) => e.track === 18 && e.order > trigger.order && e.order < won.order,
  )
  assert.equal(music.length, 1)
  assert(
    entry.order < music[0].order && music[0].order < first.order && music[0].context === 'running',
  )
  const battle = rows.filter((q) => q.effects.battle)
  assert(battle.length)
  const transition = battle.filter((q) => q.atMs <= entry.atMs)
  assert(transition.length, 'missing battle transition submissions')
  for (const row of transition)
    assert(!hasInk(row) && !row.dialogueWait, 'residual dialogue on battle entry')
  const rounds = stoneRounds(events, game, q2.automatic)
  const state = inspectState(ctx, start, won)
  const pages = checkKeys(ctx, source, prep, won)
  const burst = burstTiming(ctx, won, source.q2.automatic.presentation.burst)
  const visits = compact(rows.filter((q) => q.lit).map((q) => q.world.scene))
  assert.deepEqual(visits, ['s106', 's110', 's106', 's110'])
  return {
    shared: { rounds, state, worldPages: pages.field, outcome: won.result },
    side: {
      ...ctx.side,
      pages: pages.prompts,
      battle: {
        entry: entry.atMs,
        firstAction: first.atMs,
        ended: won.atMs,
        burst,
        commands: rounds.commands.length,
        actions: rounds.actions.length,
        draws: rounds.samples.length,
      },
      scope: 'battle and persistence only',
    },
  }
}
