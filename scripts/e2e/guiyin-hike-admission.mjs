import assert from 'node:assert/strict'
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
  const ready = id === 410 ? 42620 : 0
  if (ready) {
    assert.deepEqual(source.commands[ready], { op: 'end', advance: true, label: 'L_42620' })
    const { hooks } = rf.ai
    assert.deepEqual(Object.keys(hooks), ['ready'])
    const { initial, states } = hooks.ready
    assert.deepEqual(states[initial], {
      body: [],
      next: { kind: 'advance', state: 'state-L_42621' },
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
    const scene = `s0${n}`
    const original = scenes[scene].eventObjects.find((e) => e.id === id)
    const actor = definitions[scene].entities.find((e) => e.id === `e${id}`)
    const script = commands[ip]
    assert.deepEqual(
      [original.triggerLabel, script.opcode, script.operands],
      [`L_${ip}`, 7, [team, 41075, 41073]],
    )
    assert.deepEqual(commands[ip + 1], { op: 'goto', to: 'L_41127', frameDelay: 0 })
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
    const setup = commands[{ 54: 11107, 70: 12931, 73: 12931, 76: 12927, 80: 12935 }[n]]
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
        const cue = commands[{ 73: 12653, 76: 12926, 80: 12675 }[n]]
        assert.deepEqual([cue.opcode, cue.operands], [69, [fights.fightTrack, 0, 0]])
      }
      if (start.gs) assert.equal(start.gs.wNumBattleMusic, fights.fightTrack)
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

function life(state, scene, n) {
  if (state.gs) {
    const e = state.gs.allEventObjects[n]
    assert.equal(e.sState, e.sVanishTime > 0 ? -2 : 2)
    return e.sVanishTime
  }
  const value = state.world.entityLifecycles[scene]?.[`e${n}`]
  if (!value) return 0
  assert.equal(value.phase, 'despawned')
  return value.remainingTicks
}

export function hikeRetirements(ctx, start, fights) {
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
    : caveBeats(story, false, [])
  const results = []
  for (const [n, num] of fights.encounters) {
    const scene = `s0${n}`,
      id = `e${num}`
    const incoming = life(start, scene, num)
    const battle = r.encounters.find((e) => e.id === id)
    const previous = n === 54 && (num === 927 || num === 929)
    assert.equal(incoming > 0, previous)
    const final = life(save, scene, num)
    if (!previous && !battle) {
      assert.equal(final, 0, id)
      continue
    }
    const events = story.events.filter((e) => e.scene === scene)
    const gone = events.find((e) => e.kind === 'actor' && e.id === id && !e.state.visible)
    assert(gone, `${id} never leaves`)
    if (battle) assert(gone.atMs >= battle.menu)
    const active = beats.get(gone.sceneVisit).filter((b) => b.order > gone.order)
    // Reforge dispatches the contact before the lifecycle tick.
    const count = game
      ? active.length
      : active.filter(
          (b) => !events.some((e) => e.kind === 'control' && !e.state && e.tick === b.tick),
        ).length
    assert.equal(final, (previous ? incoming : 800) - count, `${id} hide clock`)
    results.push({ id, incoming, count, final })
  }
  return results
}
