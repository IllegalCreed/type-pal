import assert from 'node:assert/strict'
import { admitFixed } from './mountain-fights.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'

// Opening lines for black Miao soldiers are one-shot. On disk the turn-start
// script is still present. Its retirement belongs to the actual save.
const retired = new Map([
  [454, [41267, 41279]],
  [485, [41282, 41365]],
])
const drops = new Map([
  [403, 41027],
  [404, 41022],
])

function member(source, start, save, id, hp) {
  const { objects, enemies } = source.raw
  const info = objects.find((e) => e.objectIndex === id)
  const raw = enemies.find((e) => e.id === info.enemyId)
  const rf = source.enemies.find((e) => e.id === `enemy-${id}`)
  const [turn, clear] = retired.get(id) ?? [0]
  const end = drops.get(id) ?? 0
  // The rear hill's earth spirit advances to its transformation check on
  // a later ready turn. First-menu victories never execute that branch.
  const ready = { 410: 42620, 518: 42897, 538: 42905 }[id] ?? 0
  if (ready) {
    assert.deepEqual(source.commands[ready], { op: 'end', advance: true, label: `L_${ready}` })
    const { hooks } = rf.ai
    assert.deepEqual(Object.keys(hooks), ['ready'])
    const { initial, states } = hooks.ready
    assert.deepEqual(states[initial], {
      body: [],
      next: { kind: 'advance', state: `state-L_${ready + 1}` },
    })
  } else assert.equal(rf.ai.hooks, undefined)
  assert.deepEqual(
    [info.scriptOnTurnStart, info.scriptOnBattleEnd, info.scriptOnReady],
    [turn, end, ready],
  )
  if (clear) {
    const op = source.commands[clear]
    assert.deepEqual([op.opcode, ...op.operands], [144, id, 0, 0])
  }
  if (start.gs) {
    for (const { gs } of [start, save]) {
      const row = gs.rgObject[id]?.rgwData
      if (turn || row)
        assert.deepEqual(row.slice(0, 5), [info.enemyId, info.resistanceToSorcery, 0, end, ready])
    }
  }
  assert.deepEqual(
    [raw.health, rf.stats.health, rf.stats.exp, rf.stats.cash],
    [hp, hp, raw.exp, raw.cash],
  )
  assert.equal(!!rf.onDefeated?.length, !!end)
  return raw
}

// Entering s070 changes the field only. On this route both contacts predate
// the first committed crossing of e1379. Both the exit and the earth orb
// lead through L12571 to L12653. This run must commit only the walking exit.
function firstCaveTrack({ definitions, commands }, start, save) {
  const { s055, s068, s070 } = definitions
  const gate = s070.battleMusicStage
  assert.deepEqual(gate, {
    entity: 'e1379',
    behavior: 'default',
    stage: 'initial',
    alsoOnTeleport: { hook: 'default', stage: 'initial' },
    otherwise: 'music.pal.040',
  })
  const teleport = s070.hooks.onTeleport
  assert.equal(teleport.initial, gate.alsoOnTeleport.hook)
  const { flow } = teleport.variants[teleport.initial]
  assert.equal(flow.initial, gate.alsoOnTeleport.stage)
  const { body } = flow.stages.find((stage) => stage.id === flow.initial)
  assert.deepEqual(
    body.map((op) => [op.kind, op.scene, op.transition.evidenceId]),
    [['loadScene', 's068', 'pal-load-scene-12571']],
  )
  assert.equal(s055.battleMusic, gate.otherwise)
  assert.deepEqual([s068.battleMusic, s070.battleMusic], ['music.pal.037', 'music.pal.037'])
  assert.deepEqual([commands[12653].opcode, ...commands[12653].operands], [69, 37, 0, 0])
  assert.equal(commands[12932].op, 'end')
  if (start.gs) assert.deepEqual([start.gs.wNumBattleMusic, save.gs.wNumBattleMusic], [40, 37])
  else {
    const read = ({ world }) => world.script.behaviors.entities.s070?.[gate.entity]?.trigger?.cursor
    for (const { world } of [start, save])
      assert.equal(world.script.behaviors.scenes.s070?.onTeleport?.cursor, undefined)
    assert.equal(read(start), undefined)
    assert.deepEqual(read(save), {
      behavior: gate.behavior,
      at: { kind: 'stage', stage: gate.stage },
    })
  }
  return gate.otherwise
}

export function admitHike(source, start, save, fights) {
  const { commands, definitions, raw, scenes } = source
  const cave = fights.encounters.some(([n]) => n === 70)
    ? firstCaveTrack(source, start, save)
    : undefined
  for (const [n, id, ip, team, roster, cash, exp] of fights.encounters) {
    const scene = `s${String(n).padStart(3, '0')}`
    const original = scenes[scene].eventObjects.find((e) => e.id === id)
    const actor = definitions[scene].entities.find((e) => e.id === `e${id}`)
    const script = commands[ip]
    assert.deepEqual(
      [original.triggerLabel, script.opcode, script.operands],
      [`L_${ip}`, 7, [team, 41075, 41073]],
    )
    assert.deepEqual(commands[ip + 1], { op: 'goto', to: 'L_41127', frameDelay: 0 })
    if (fights.triggerOwners?.includes(id)) admitFixed(original, actor, scene, team)
    else
      assert.deepEqual(
        [actor.hostile.enemyTeamId, actor.hostile.onVictory, actor.hostile.onPlayerFlee],
        [`team-${team}`, { kind: 'hide', ticks: 800 }, { kind: 'suspend', ticks: 15 }],
      )
    const numbers = roster.map(([num]) => num)
    const ids = [...numbers, ...Array(5 - numbers.length).fill(65535)]
    assert.deepEqual(raw.teams[team].enemyObjectIndexes, ids)
    assert.deepEqual(
      source.teams.find((t) => t.id === `team-${team}`).slots,
      numbers.map((num) => `enemy-${num}`),
    )
    const members = roster.map(([num, hp]) => member(source, start, save, num, hp))
    assert.deepEqual(
      ['cash', 'exp'].map((k) => members.reduce((sum, e) => sum + e[k], 0)),
      [cash, exp],
    )
    const field = typeof fights.field === 'number' ? fights.field : fights.field[n]
    const setup =
      commands[
        {
          54: 11107,
          70: 12931,
          73: 12931,
          76: 12927,
          80: 12935,
          101: 21512,
          102: 21287,
          104: 21565,
          139: 21647,
        }[n]
      ]
    assert.deepEqual(
      [setup.opcode, setup.operands, definitions[scene].battleFieldId],
      [74, [field, 0, 0], field],
    )
    if (fights.fightTrack) {
      const track = n === 70 ? cave : definitions[scene].battleMusic
      assert.equal(track, `music.pal.${String(fights.fightTrack).padStart(3, '0')}`)
      if (n !== 70) {
        // No new battle music between L12675 and the rear pass.
        if (n === 80) {
          assert.deepEqual([commands[12934].op, commands[12936].op], ['end', 'end'])
          assert.deepEqual([commands[12933].opcode, ...commands[12933].operands], [74, 55, 0, 0])
        }
        const cue =
          commands[
            { 73: 12653, 76: 12926, 80: 12675, 101: 15456, 102: 15456, 104: 21566, 139: 21648 }[n]
          ]
        assert.deepEqual([cue.opcode, cue.operands], [69, [fights.fightTrack, 0, 0]])
      }
      // s139 changes the battle track on entry, after the garden.
      if (start.gs)
        assert.equal(
          n === 139 ? save.gs.wNumBattleMusic : start.gs.wNumBattleMusic,
          fights.fightTrack,
        )
    }
  }
  if (fights.encounters.length) {
    for (const [ip, opcode] of [
      [41127, 82],
      [41128, 80],
    ])
      assert.deepEqual([commands[ip].opcode, commands[ip].operands], [opcode, [0, 0, 0]])
    assert.equal(commands[41129].op, 'end')
  }
}

function life(state, scene, n, activeState) {
  if (state.gs) {
    const e = state.gs.allEventObjects[n]
    assert.equal(e.sState, e.sVanishTime > 0 ? -activeState : activeState)
    return e.sVanishTime
  }
  const value = state.world.entityLifecycles[scene]?.[`e${n}`]
  if (!value) return 0
  assert.equal(value.phase, 'despawned')
  return value.remainingTicks
}

// advanceWorld runs lifecycle before action frames and the interaction
// key. A battle or a reserved touch owns the tick before input. Only
// credit a same-tick conversation when the actual dispatch is recorded.
export function lifecycleBeat(beat, events, causes, visit, delivered) {
  const stop = events.find(
    (e) =>
      e.sceneVisit === visit &&
      e.kind === 'control' &&
      !e.state &&
      e.tick === beat.tick &&
      e.order > beat.order,
  )
  if (!stop) return true
  let presented = false
  for (const event of causes) {
    if (event.order <= beat.order || event.sceneVisit !== visit) continue
    if (event.order >= stop.order) break
    // The investigation can start on a later render frame of the
    // same world tick. An unfrozen, zero-step cadence proves the earlier
    // advance completed even in rooms without an entity action frame.
    if (
      event.phase === 'action-frame-end' ||
      (event.phase === 'cadence' &&
        event.frozen === false &&
        event.before.tick === beat.tick &&
        event.after.tick === beat.tick)
    )
      presented = true
    if (event.phase !== 'run-started' || event.timing !== 'interactive' || !event.self?.entity)
      continue
    if (presented) return true
    // In a room with no action frames an examination may consume Enter
    // on the advancing frame itself. Unlike touch, routeInput runs after
    // advanceLifecycle. Require this exact actor's verified input edge.
    const step = causes.find((q) => q.order === beat.order)
    if (!step?.clock || step.clock.frameId !== event.clock?.frameId) continue
    const prior = causes.findLast((q) => q.phase === 'cadence' && q.order < beat.order)
    for (const [action, edge] of delivered ?? []) {
      if (
        action.scene === event.self.scene &&
        action.reason === `ask ${event.self.entity}` &&
        edge.type === 'keydown' &&
        edge.key === 'Enter' &&
        edge.trusted &&
        !edge.repeat &&
        edge.order > (prior?.order ?? 0) &&
        edge.order < beat.order
      )
        return true
    }
  }
  return false
}

// A script can finish between renders (e.g. asynchronous inventory I/O).
// The lifecycle then advances before the first draw that publishes control.
// Credit exactly that world step only if the interactive owner had already
// released the script before its clock. A completion on the step is too late.
export function lifecycleBeats(story) {
  const beats = caveBeats(story, false, [])
  const control = story.events.filter((e) => e.kind === 'control')
  for (const [i, resume] of control.entries()) {
    if (!resume.state || resume.source !== 'before:render' || !i) continue
    const prior = control[i - 1]
    if (prior.state || prior.sceneVisit !== resume.sceneVisit) continue
    const { sceneVisit: visit, tick, order } = resume
    const events = story.causes
    const at = events.findLastIndex((q) => q.order < order && q.phase === 'clock')
    if (at < 1) continue
    const clock = events[at]
    if (clock.sceneVisit !== visit || clock.frozen || clock.stepping) continue
    const step = events.find(
      (q) => q.order > clock.order && q.order < order && q.phase === 'cadence',
    )
    if (!step || step.frozen || step.before.tick + 1 !== tick || step.after.tick !== tick) continue
    const previous = events.findLast((q) => q.order < clock.order && q.phase === 'clock')
    const release = events.findLast((q) => q.order < clock.order && q.phase === 'run-ended')
    if (
      !previous ||
      !release?.resolved ||
      release.aborted ||
      release.order <= Math.max(previous.order, prior.order) ||
      release.sceneVisit !== visit
    )
      continue
    const owner = events.find((q) => q.phase === 'run-started' && q.runId === release.runId)
    if (owner?.timing !== 'interactive' || owner.sceneVisit !== visit || owner.order >= prior.order)
      continue
    const draw = events.findLast(
      (q) => q.order < release.order && q.phase === 'dialogue-presentation',
    )
    if (!draw || draw.order <= previous.order || draw.slots.length) continue
    assert.equal(clock.tick, tick - 1)
    assert.equal(step.clock.frameId, clock.clock.frameId)
    assert.equal(release.clock.frameId, previous.clock.frameId)
    assert.equal(release.tick, clock.tick)
    const eligible = beats.get(visit) ?? []
    assert(!eligible.some((q) => q.tick === tick))
    eligible.push({ tick, order: step.order })
    beats.set(visit, eligible)
  }
  return beats
}

export function hikeRetirements(ctx, start, fights, encounters = ctx.r.encounters) {
  const { r, save, story } = ctx
  const game = r.engine === 'game'
  // Game scans every in-scene disappearance timer *before* deciding whether
  // to run automatic actions. This includes an exit-trigger scan, but not
  // the suppressed frame after combat. Count the original scan itself.
  const beats = game
    ? Map.groupBy(
        story.causes.filter((e) => e.phase === 'auto-explore-triggered'),
        (e) => e.sceneVisit,
      )
    : lifecycleBeats(story)
  // The recorder remains live through storage and the subsequent archive.
  // On a parked chapter boundary there is no save and the full cut applies.
  const limit = game ? story.saveCaptures?.at(-1)?.order : story.snapshotOrder
  if (limit !== undefined) assert(Number.isSafeInteger(limit) && limit >= 0 && limit <= story.order)
  const results = []
  for (const [n, num] of fights.encounters) {
    const scene = `s${String(n).padStart(3, '0')}`,
      id = `e${num}`
    const activeState = fights.passable?.includes(num) ? 1 : 2
    const incoming = life(start, scene, num, activeState)
    const battle = encounters.find((e) => e.id === id)
    const previous =
      (n === 54 && (num === 927 || num === 929)) || (fights.alreadyDefeated?.includes(num) ?? false)
    assert.equal(incoming > 0, previous)
    const final = life(save, scene, num, activeState)
    if (!previous && !battle) {
      assert.equal(final, 0, id)
      continue
    }
    const events = story.events.filter((e) => e.scene === scene)
    // A hidden initial projection or a new scene's materialization does not
    // start a respawn clock. A fresh victory must retire a visible actor.
    const retired = events.filter(
      (e) =>
        e.kind === 'actor' && e.id === id && !e.state.visible && (previous || e.before?.visible),
    )
    if (battle) assert.equal(retired.length, 1, `${id} disappearance`)
    const [gone] = retired
    assert(gone, `${id} never leaves`)
    if (battle) assert(gone.atMs >= battle.menu)
    if (limit !== undefined) assert(gone.order <= limit, 'retirement after snapshot')
    const active = beats
      .get(gone.sceneVisit)
      .filter((b) => b.order > gone.order && (limit === undefined || b.order <= limit))
    // Reforge dispatches the contact before the lifecycle tick.
    const count = game
      ? active.length
      : active.filter((b) =>
          lifecycleBeat(b, events, story.causes, gone.sceneVisit, ctx.steps?.delivered),
        ).length
    assert.equal(final, (previous ? incoming : 800) - count, `${id} hide clock`)
    results.push({ id, incoming, count, final })
  }
  return results
}
