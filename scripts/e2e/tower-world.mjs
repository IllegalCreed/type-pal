import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { money, objectState, runOrder } from './mountain-dialogue.mjs'
import { checkTowerKit, formation, switches, tracks } from './shushan-tower.mjs'
import { asset, cameraAt, compact, foot, hasInk, sprite } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { blackoutWindows, sceneActors, windows } from './suzhou-world-draws.mjs'
import { bronzeCommands, bronzeDraws } from './tower-bronze.mjs'
import { flightCameras, towerDissolves } from './tower-effects.mjs'
import { battles, field, fightMusic } from './tower-fights.mjs'
import { towerReturns } from './tower-respawn.mjs'
import { bridgeRipples } from './tower-ripples.mjs'
import { swordStride, wanerDraws } from './tower-sword.mjs'
import { towerWaits } from './tower-waits.mjs'
import { bridgeWater } from './tower-water.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'

const entry = {
  161: 22374,
  164: 22666,
  146: 22377,
  147: 22383,
  148: 22385,
  154: 23508,
  156: 22388,
  168: 22391,
  145: 22593,
}
const sceneNum = (scene) => Number(scene.slice(1))
const event = (file, n) => file.gs.allEventObjects[n]
const behavior = (file, s, n) => file.world.script.behaviors.entities[s]?.[`e${n}`]
const buttonFrame = (file, n) =>
  file.gs ? event(file, n).scriptedFrame : file.sceneRuntime.s156?.entities?.[`e${n}`]?.fixedFrame
const count = (commands, first) => {
  let last = first
  while (commands[last]?.op !== 'end') {
    assert(last - first < 200, `unterminated script L${first}`)
    last++
  }
  return Array.from({ length: last - first + 1 }, (_, i) => i + first)
}

function calls(ctx, src, contacts) {
  const { spec, commands, definitions } = src
  const { story, recording, r, steps } = ctx
  const game = r.engine === 'game'
  const {
    start: { scene },
    foot: { position },
    owner,
    ip,
  } = spec
  assert.deepEqual(continuousGrid(steps.walks[0].at(-1).to, r.engine), position)
  const planned = [],
    presses = []
  for (const [id, n] of contacts) {
    const { row, kind } = battles[id]
    const p = continuousGrid(steps.walks[0][n - 1].to, r.engine)
    presses.push([scene, `e${id}`, [...p, 0], ...(game ? [row[2]] : [])])
    if (game) planned.push([scene, id, row[2]], [scene, id, row[2] + 1])
    else if (kind === 'touch') planned.push([scene, id, row[2]])
  }
  if (owner) {
    const selected = [2645, 2429, 2493].includes(owner) || ip === 23786
    presses.push([scene, `e${owner}`, [...position, 0], ...(game ? [ip] : [])])
    planned.push([scene, owner, ip, selected ? 'legacy-001' : 'default'])
    if (game && spec.battleScene) planned.push([scene, owner, owner === 2407 ? 23386 : 23539])
  }
  for (const dest of Object.keys(spec.maps).slice(1)) {
    const at = entry[sceneNum(dest)]
    if (!at) continue
    assert.equal(src.scenes[dest].onEnterLabel, `L_${at}`)
    assert(definitions[dest].hooks.onEnter.variants.default.flow.stages.length)
    planned.push([dest, null, at])
  }
  const triggers = recording.events.filter((e) => e.kind === 'scene-route-trigger')
  assert.deepEqual(
    triggers.map((e) => [e.scene, e.owner, e.position, ...(game ? [e.ip] : [])]),
    presses,
  )
  if (spec.how === 'ask') {
    const down = [...steps.delivered].find(([a]) => a.reason === `ask e${owner}`)[1]
    assert(down.atMs <= triggers.at(-1).atMs)
  }
  const runs = runOrder(ctx, planned)
  const spans = []
  for (const [i, run] of runs.entries()) {
    const [where, n, first, mode = 'default'] = planned[i]
    const chain = story.causes.filter((q) => q.runId === run.runId)
    const ops = chain.filter((q) => q.phase === 'command')
    if (game) {
      for (const q of ops) assert.deepEqual([q.actor, q.command], [n, commands[q.ip]])
      if (!battles[n]) {
        const list = count(commands, first)
        const limit = first === 23340 ? 23385 : first === 23512 ? 23538 : list.at(-1)
        assert.deepEqual(
          compact(ops.map((q) => q.ip)),
          list.filter((k) => k <= limit),
          `script L${first}`,
        )
      }
    } else if (n === 2429) {
      bronzeCommands(chain, src, story)
    } else if (n && !battles[n] && !spec.battleScene) {
      reforgeRun(chain, src, where, `e${n}`, mode, 'initial')
    } else {
      const last = chain.find((q) => q.phase === 'run-ended')
      assert(last?.resolved && !last.aborted)
      const cmds = ops.map((q) => q.occurrence.command)
      const arrival = !n && definitions[where].hooks.onEnter.variants.default.flow.stages[0]
      if (arrival && !arrival.body.length && arrival.entry?.prepare.length) {
        assert.deepEqual(
          ops.map((q) => q.occurrence.path),
          arrival.entry.prepare.map((_, i) => [arrival.id, 'entry', 'prepare', i]),
        )
        assert.deepEqual(
          cmds,
          arrival.entry.prepare.map((command) => ({ kind: 'leaf', command })),
        )
      } else if (arrival && !arrival.body.length) {
        assert.deepEqual(
          chain.map((q) => q.phase),
          ['run-started', 'stage-settled', 'run-ended'],
        )
      }
      if (spec.battleScene) assert.equal(cmds.filter((q) => q.kind === 'startBattle').length, 1)
    }
    spans.push({ where, n, first, count: ops.length, begin: chain[0].atMs, end: chain.at(-1).atMs })
  }
  return spans
}

function score(ctx, spec, battle) {
  const { r, recording, rows, story, fresh } = ctx
  const game = r.engine === 'game'
  const actual = recording.events.filter((e) => e.kind.startsWith('music-'))
  const score = []
  for (const { track } of battle.fights) {
    score.push(-spec.track, track)
    if (spec.owner === 2407) score.push(2, 87, -87, 80)
    else if (spec.owner === 2433) score.push(spec.track)
    else score.push(3, spec.track)
  }
  const destination = tracks[sceneNum(spec.end.scene)]
  if (destination !== spec.track) score.push(destination)
  assert.deepEqual(
    actual.map((e) => [e.kind, e.track, e.context]),
    [
      ...restoreMusicEvents(r, spec.track),
      ...score.map((n) => [n < 0 ? 'music-stop' : 'music-start', Math.abs(n)]),
    ].map((pair) => [...pair, 'running']),
  )
  assert.deepEqual(
    recording.events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    !game && fresh ? [true] : [],
  )
  assert.equal((game ? story.gameRestores : story.restoreCommits).length, fresh ? 1 : 0)
  assert.deepEqual(
    [asset(rows[0].effects.music), asset(rows.at(-1).effects.music)],
    [spec.track, destination],
  )
  return [spec.track, ...score]
}

function bridges(ctx, source) {
  const { spec, commands } = source
  const { owner } = spec
  const plate = switches[owner]
  const { r, story, steps, save, rows } = ctx
  const game = r.engine === 'game'
  const before = JSON.parse(ctx.original)
  const action = []
  for (const [num, gate] of Object.entries(switches)) {
    const id = Number(num)
    const previous = spec.previousPlate ?? Number(r.fragment) - 1
    const staged = { 144: 2533, 145: 2526, 146: 2540 }[previous] === id
    if (staged) {
      for (const [n, k] of gate.next) {
        const a = source.scenes.s156.eventObjects.find((v) => v.id === k)
        assert.deepEqual(foot(continuousGrid(steps.walks[0][n - 1].to, r.engine)), [a.x, a.y])
        assert.equal(objectState(before, 's156', k, a.sState), 0)
      }
    }
    if (!plate || id !== owner) continue
    assert.deepEqual(commands[spec.ip].operands, [134, 0, 0])
    assert.equal(buttonFrame(before, id) ?? 0, 0)
    assert.equal(buttonFrame(save, id), 1)
    if (game) assert.equal(event(save, id).triggerMode, 0)
    else assert.equal(behavior(save, 's156', id).triggerActivation.kind, 'disabled')
    for (const k of gate.blocks) {
      assert.equal(objectState(before, 's156', k, 2), 2)
      assert.equal(objectState(save, 's156', k, 2), 0)
    }
    const draw = rows.find((q) => sprite(q, `e${id}`)?.frame === 1)
    assert(draw, `missing pressed plate ${id}`)
    for (const k of gate.planks) {
      assert.deepEqual([buttonFrame(before, k), buttonFrame(save, k)], [4, 0])
      const auto = story.causes.filter((q) =>
        game
          ? q.phase === 'auto-step' && q.actor === k && q.occurrence.ip !== 36517
          : q.phase === 'command' &&
            q.occurrence?.timing === 'auto' &&
            q.occurrence.self?.entity === `e${k}` &&
            q.occurrence.command.command?.kind === 'setEntityFrame',
      )
      if (game) {
        assert.equal(event(save, k).autoCursor.ip, 36517)
        assert.deepEqual(
          auto.map((q) => q.occurrence.ip),
          [36513, 36514, 36515, 36516],
        )
      } else assert.equal(behavior(save, 's156', k).auto.cursor.at.kind, 'completed')
      assert.deepEqual(
        auto.map((q) => (game ? q.after.frame : q.occurrence.command.command.frame)),
        [3, 2, 1, 0],
      )
      for (let i = 1; i < auto.length; i++)
        assert(Math.abs(auto[i].atMs - auto[i - 1].atMs - 100) < 75)
      const frames = compact(
        rows.flatMap((q) => q.cast.filter((a) => a.id === `e${k}`).map((a) => a.frame)),
      )
      assert(frames.every((v, i) => v >= 0 && v <= 4 && (!i || frames[i - 1] === v + 1)))
      action.push({ plank: k, plate: id, draw: draw.id, frames, orders: auto.map((a) => a.order) })
    }
  }
  return action
}

function verifyState(ctx, spec) {
  const { r, save, story, fresh } = ctx
  const before = JSON.parse(ctx.original)
  for (const [checkpoint, kit] of [
    [before, r.before],
    [save, r.after],
  ]) {
    const [hero] = heroes(checkpoint)
    assert.deepEqual(kit, {
      party: formation,
      weapon: hero.equipment.weapon,
      skills: hero.known.toSorted(),
      money: money(checkpoint),
      inventory: Object.fromEntries(stock(checkpoint).map((a) => [a.itemId, a.count])),
    })
  }
  for (const trace of [story, fresh].filter(Boolean)) {
    if (!save.gs) verifyWorldCadence(trace)
    assert.deepEqual(
      [
        trace.final.control,
        trace.final.routeReady,
        trace.final.routeDialogue,
        trace.final.scene,
        trace.final.money,
      ],
      [true, true, false, spec.end.scene, r.after.money],
    )
  }
  const s = sceneNum(spec.end.scene)
  if (save.gs) {
    const gs = save.gs
    assert.deepEqual(
      [gs.wNumScene, gs.wNumMusic, gs.wLayer, gs.nightPalette],
      [s + 1, tracks[s], s === 156 ? 48 : 0, false],
    )
    if (field[s])
      assert.deepEqual([gs.wNumBattleField, gs.wNumBattleMusic], [field[s], fightMusic[s]])
  }
  const selected = (file, scene, n, ip) => {
    if (file.gs) assert.equal(event(file, n).triggerLabel, `L_${ip}`)
    else
      assert.deepEqual(behavior(file, scene, n).trigger.selection, {
        kind: 'use',
        value: 'legacy-001',
      })
  }
  const next = (n, ip, stage = 'legacy-002') => {
    if (save.gs) assert.equal(event(save, n).triggerResume.ip, ip)
    else
      assert.deepEqual(behavior(save, spec.start.scene, n).trigger.cursor.at, {
        kind: 'stage',
        stage,
      })
  }
  const states = (...pairs) => {
    for (const [n, initial, final] of pairs)
      assert.equal(objectState(save, spec.start.scene, n, initial), final, `e${n}`)
  }
  switch (spec.owner) {
    case 2645:
      selected(before, 's158', 2645, 22647)
      next(2645, 22651, 'after-checkpoint')
      break
    case 2404:
      states([2404, 1, 0], [2405, 0, 0])
      break
    case 2407:
      states([2408, 0, 0], [2409, 0, 0], [2410, 0, 1])
      next(2407, 23499)
      break
    case 2433:
      states([2432, 0, 0])
      selected(save, 's148', 2429, 23297)
      next(2433, 23620)
      break
    case 2429:
      selected(before, 's148', 2429, 23297)
      states([2429, 2, 0], [2430, 2, 0], [2431, 2, 0], [2434, 0, 0])
      break
    case 2427:
      assert.equal(objectState(before, 's148', 2429, 2), 0)
      break
    case 2493:
      selected(before, 's154', 2493, 23827)
      states([2493, 2, 0], [2494, 2, 0])
      selected(save, 's154', 2495, 23786)
      break
    case 2495:
      if (spec.ip === 23694) {
        states([2495, 2, 2])
        selected(save, 's154', 2493, 23827)
        next(2495, 23783)
      } else {
        selected(before, 's154', 2495, 23786)
        states([2495, 2, 0])
      }
      break
    case 2491:
      assert.equal(objectState(before, 's154', 2495, 2), 0)
      break
  }
  const prior = heroes(before)
  return heroes(save).map((p, i) => ({
    id: p.id,
    level: p.level,
    exp: p.exp,
    skills: p.known.toSorted(),
    equipment: p.equipment,
    gains: [
      p.maxHP - prior[i].maxHP,
      p.maxMP - prior[i].maxMP,
      ...p.stats.map((v, k) => v - prior[i].stats[k]),
    ],
    missing: [p.maxHP - p.hp, p.maxMP - p.mp],
  }))
}

function appearance(ctx, src, battle, loaded) {
  const file = loaded ? ctx.save : JSON.parse(ctx.original)
  const changes = new Map()
  const ids = loaded
    ? []
    : ({
        129: [2405],
        133: [2408, 2409],
        137: [2432],
        138: [2434],
        141: [2493],
        142: [2495],
      }[src.spec.main ?? src.spec.fragment] ?? [])
  for (const n of [...ids, ...(loaded ? [] : battle.contacts.map(([n]) => n))]) {
    const seq = ctx.story.events.filter(
      (e) =>
        e.kind === 'actor' && e.id === `e${n}` && e.before && e.before.visible !== e.state.visible,
    )
    assert(seq.length, `missing visibility changes e${n}`)
    changes.set(n, seq)
  }
  if (!loaded) {
    const returned = towerReturns(ctx, file, changes)
    if (src.spec.fragment === '139-answer')
      assert.deepEqual(returned, [2497, 2499, 2502, 2503, 2505])
  }
  return (id, _row, pass) => {
    const n = Number(id.slice(1))
    const last = changes.get(n)?.findLast((q) => q.order < pass.order)
    if (last) return last.state.visible
    const a = src.scenes[pass.scene].eventObjects.find((e) => e.id === n)
    if (!file.gs && file.world.entityLifecycles[pass.scene]?.[id]?.phase === 'despawned')
      return false
    return objectState(file, pass.scene, n, a.sState) > 0
  }
}

// Per-engine geometry and layer checks do not prove that both ports
// actually directed the same actors. Preserve every visible change, even
// a single intervening turn. Hostile pursuit can resolve axis ties either
// way. It has a separate native position, visibility and contact proof.
function stageCast(row, dialogue, phases) {
  const visible = []
  for (const a of row.cast) {
    if (a.id === 'party' || a.id === 'party-member-1') {
      if (!dialogue) continue
    } else if (battles[Number(a.id.slice(1))]) continue
    visible.push([a.id, a.asset, ...a.position, a.facing, phases?.get(a.id) ?? a.frame])
  }
  return visible
}

// Preserve the observed two-beat phase across search, both waits
// (one beat at 23760 and two at 23771), and the drawn replies.
function thinkingTurns({ r, story, rows }) {
  if (r.engine === 'game') {
    const command = (ip) =>
      story.causes.find((a) => a.phase === 'command' && a.occurrence?.ip === ip)
    const search = command(23694)
    const auto = story.causes.filter((a) => a.phase === 'auto-step' && a.actor === 2495)
    const before = auto.findLast((a) => a.order < search.order)
    assert.deepEqual([before.tick, before.occurrence.ip], [search.tick - 1, 35633])
    for (const [ip, codes] of [
      [23760, [35634]],
      [23771, [35633, 35634]],
    ]) {
      const wait = story.causes.find((a) => a.phase === 'wait-start' && a.occurrence?.ip === ip)
      const end = command(ip + 1)
      assert.deepEqual(
        auto
          .filter((a) => a.order > wait.order && a.order < end.order)
          .map((a) => [a.tick - wait.tick, a.occurrence.ip]),
        codes.map((op, i) => [i + 1, op]),
      )
    }
  }
  assert.equal(r.pages.length, 18)
  for (const [i, page] of r.pages.entries()) {
    const a = rows.find((q) => q.id === page.readyFrame).cast.find((a) => a.id === 'e2495')
    assert.deepEqual(
      [a.asset, ...a.position, a.facing, a.frame],
      [492, 1072, 1080, ...(i < 16 ? ['left', 3] : ['down', 0])],
    )
  }
}

function repeatedQuestion({ r, story, rows }) {
  const game = r.engine === 'game'
  assert.equal(r.pages.length, 2)
  const pose = (q) => {
    const a = sprite(q, 'e2495')
    assert.deepEqual([a.asset, ...a.position], [492, 1072, 1080])
    return [a.facing, a.frame]
  }
  const rest = ['down', 0]
  const talking = ['left', 3]
  for (const [i, page] of r.pages.entries()) {
    const ready = rows.find((q) => q.id === page.readyFrame)
    assert.deepEqual(pose(ready), talking)
    const gate = story.events.find((q) => q.kind === 'control' && q.state && q.atMs >= ready.atMs)
    const next = r.pages[i + 1]?.readyFrame ?? Infinity
    const after = rows.filter((q) => q.id < next && q.atMs >= gate.atMs)
    assert(!hasInk(after[0]))
    assert.deepEqual(pose(after[0]), talking, 'automatic turn on the release draw')
    const turn = story.causes.find(
      (q) =>
        q.order > gate.order &&
        (game
          ? q.phase === 'auto-step' && q.actor === 2495 && q.occurrence.ip === 35633
          : q.phase === 'command' &&
            q.occurrence.timing === 'auto' &&
            q.occurrence.self?.entity === 'e2495' &&
            q.occurrence.command.command?.kind === 'setEntityFacing'),
    )
    const idle = after.find((q) => pose(q)[1] === 0)
    assert(idle && !hasInk(idle) && turn && turn.atMs <= idle.atMs)
    if (game) assert([1, 2].includes(turn.tick - gate.tick))
    else {
      const beats = story.causes.filter(
        (q) =>
          q.order > gate.order &&
          q.order < turn.order &&
          q.phase === 'cadence' &&
          q.after.tick !== q.before.tick,
      )
      assert.equal(beats.length, 1, 'reacquire the speaker on the next world beat')
    }
  }
  assert.deepEqual(compact(rows.map(pose)), [rest, talking, rest, talking, rest])
}

function scenes(ctx, src, battle, overlay) {
  if (ctx.r.fragment === '140-stumped') repeatedQuestion(ctx)
  if (ctx.r.fragment === '140' || ctx.r.fragment === '139-enquire') thinkingTurns(ctx)
  const { r, story, fresh, rows, reloaded } = ctx
  const { spec } = src
  const actors = sceneActors(src.scenes)
  const game = r.engine === 'game'
  const plan = src.sceneOrder ?? Object.keys(spec.maps)
  const sword =
    spec.owner === 2407 ? { stride: swordStride(ctx), entrance: wanerDraws(ctx) } : undefined
  const views = [],
    paths = [],
    actorsOnStage = []
  const verified = new WeakMap()
  for (const [trace, frames, loaded] of [
    [story, rows, false],
    ...(fresh ? [[fresh, reloaded, true]] : []),
  ]) {
    const selected = frames.filter((q) => !overlay.has(q) && !q.effects.battle && q.lit)
    if (loaded) assert(!frames.some((q) => hasInk(q) || q.effects.battle || q.black || q.fading))
    const parts = windows(
      selected,
      (loaded ? [spec.end.scene] : plan).map((s) => [s, 'day']),
    )
    const cfg = {
      ...src,
      game,
      report: r,
      story: trace,
      fresh,
      cameraOk: spec.cameraOk,
      partyLayer: (q) => (q.world.scene === 's156' ? 6 : 0),
    }
    const view = caveStage(cfg, trace, parts, actors, appearance(ctx, src, battle, loaded))
    for (const q of selected) {
      assert(!q.cinematic && !q.effects.shake && !q.effects.wave)
      if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
      else assert.deepEqual(q.effects.tint, [255, 255, 255])
    }
    let rippleDraws
    const water = []
    for (const room of view.rooms) {
      const { scene } = room[0].pass
      if (scene === 's156' || scene === 's168') {
        const { phases, proof, draws } = bridgeWater(cfg, trace, room)
        water.push({ scene, draws, proof })
        if (scene === 's156') {
          const ripples = bridgeRipples(cfg, trace, room)
          for (const [id, phase] of ripples.phases) {
            assert(!phases.has(id))
            phases.set(id, phase)
          }
          rippleDraws = ripples.draws
        }
        for (const { row } of room) verified.set(row, phases)
      }
      const changes = compact(
        room.map(({ row }) =>
          row.cast
            .filter((a) => a.id === 'party' || a.id === 'party-member-1')
            .toSorted((a, b) => a.id.localeCompare(b.id))
            .map((a) => [a.id, a.asset, ...a.position, a.facing]),
        ),
      )
      paths.push(changes)
      const phases = compact(room.map(({ row }) => stageCast(row, false, verified.get(row))))
      actorsOnStage.push([room[0].row.world.scene, phases])
    }
    views.push({
      visible: view.visible,
      overlays: view.overlays,
      rippleDraws,
      ...(water.length ? { water } : {}),
    })
  }
  const pageCast = r.pages.map((page, i) => {
    const ready = rows.find((q) => q.id === page.readyFrame)
    assert(ready?.lit && !ready.effects.battle, `missing world dialogue ${page.id}`)
    const cast = stageCast(ready, true, verified.get(ready))
    // swordStride proves the raw pose for every draw and retains each
    // native frame. Only the proved final recoil phase is relative.
    if (sword && i < 7)
      for (const actor of cast) {
        if (actor[0] !== 'party' && actor[0] !== 'party-member-1') continue
        assert.equal(actor[5], sword.stride.stop)
        actor[5] = 'recoil-3'
      }
    return [page.id, ready.world.scene, ready.world.camera, cast]
  })
  return { views, paths, actorsOnStage, pageCast, sword }
}

// Bind the scripted pan to all 160 displacements and both reversals.
// L22678 requests a three-unit curtain at the bottom of the pan.
function transitions(ctx, src, battle) {
  const { r, rows } = ctx
  const { spec } = src
  const game = r.engine === 'game'
  // Bind every ordinary fight and return even when the route also
  // changes scenes. The scripted fights have their own transition owners.
  const field = spec.battleScene ? rows.filter((q) => !q.effects.battle) : rows
  const { hidden, fights } = spec.fights.encounters.length
    ? caveBattles(
        { game, story: ctx.story, report: r },
        rows,
        ctx.recording.events,
        sceneActors(src.scenes),
      )
    : { hidden: new Set(), fights: [] }
  assert.deepEqual(
    fights.map((q) => q.id),
    battle.contacts.map(([n]) => `e${n}`),
  )
  const outside = field.filter((q) => !hidden.has(q))
  const cuts = blackoutWindows(outside)
  const masked = new Set()
  const fades = []
  const check = (cut, ip, scenes, from, to, options = {}) => {
    const data = inspectCurtain({
      game,
      rows: outside,
      masked,
      cut,
      ip,
      scenes,
      departing: cameraAt(foot(from)),
      incoming: cameraAt(foot(to)),
      ...options,
    })
    fades.push(data)
  }
  const { start, end, owner } = spec
  if (owner === 2705) {
    const cameras = flightCameras(ctx)
    check(cuts.at(-2), 22664, ['s163', 's164'], spec.foot.position, [152, 86], { moving: cameras })
    check(cuts.at(-1), 22679, ['s164', 's146'], [52, -14], end.position, { outDuration: 1800 })
  } else if (start.scene !== end.scene) {
    const cut = cuts.at(-1)
    // L22647–50 hands its last rendered answer to the outgoing fade.
    // L22651 on a return trip begins with a bare scene instead.
    const permit = owner === 2645 && spec.ip === 22647
    if (permit) {
      assert.equal(r.pages.length, 1)
      const ready = rows.findIndex((q) => q.id === r.pages[0].readyFrame)
      assert(ready >= 0 && ready < cut.from)
      for (const q of rows.slice(ready, cut.from)) {
        assert.deepEqual(
          [q.slots, q.marks, q.cast],
          [rows[ready].slots, rows[ready].marks, rows[ready].cast],
        )
        assert.equal(q.dialogueWait, 'top')
      }
    }
    check(
      cut,
      owner === 2645 ? 22652 : spec.ip + 1,
      [start.scene, end.scene],
      spec.foot.position,
      end.position,
      { hold: permit },
    )
  }
  if (!spec.battleScene) {
    assert.equal(cuts.length, fades.length, 'unexpected blackout')
    for (const q of rows) {
      if (q.black || q.fading) assert(masked.has(q) || hidden.has(q), `unowned blackout ${q.id}`)
    }
  }
  return fades
}

export function towerStages(ctx, src, battle, dialogue) {
  for (const [scene, doc] of Object.entries(src.definitions)) {
    const n = sceneNum(scene)
    if (!field[n]) continue
    assert.deepEqual(
      [doc.battleFieldId, asset(doc.battleMusic)],
      [field[n], fightMusic[n]],
      `${scene} battle setup`,
    )
  }
  const waits = towerWaits(ctx, src)
  const music = score(ctx, src.spec, battle)
  const team = verifyState(ctx, src.spec)
  const bridge = bridges(ctx, src)
  const cast = scenes(ctx, src, battle, dialogue.overlay)
  const bronze = src.spec.owner === 2429 ? bronzeDraws(ctx, dialogue.timed) : undefined
  return { waits, music, team, bridge, ...cast, bronze }
}

export function towerWorld(ctx, src, battle, dialogue) {
  checkTowerKit(src.spec, ctx.r)
  const spans = calls(ctx, src, battle.contacts)
  const fades = transitions(ctx, src, battle)
  const dissolves = towerDissolves(ctx, src)
  return { spans, fades, dissolves, ...towerStages(ctx, src, battle, dialogue) }
}
