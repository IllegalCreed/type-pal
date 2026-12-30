import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { actingRun } from './capital-acting.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { confirm, money, objectState, runOrder } from './mountain-dialogue.mjs'
import { activeActors, inspectActors, transfers } from './shushan-actors.mjs'
import { hallSource } from './shushan-contracts.mjs'
import { expectedKit } from './shushan-halls.mjs'
import { notices, rewards } from './shushan-rewards.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { askKey } from './yangzhou-visits.mjs'

// Match each real invocation to its authored stage and every executed instruction.
// In Game the opcode following a blocking walk can run in the same world tick.
function scripts(ctx, src) {
  const game = ctx.r.engine === 'game'
  const calls = src.calls.filter((c) => game || c.owner || c.first !== c.last)
  const runs = runOrder(
    ctx,
    calls.map((c) => [c.scene, c.owner, c.first, c.behavior, c.step]),
  )
  const sounds = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([sounds.requests, sounds.sounds], [[], []])
  return runs.map((run, i) => {
    const { scene, owner, first, last, behavior, step } = calls[i]
    const chain = ctx.story.causes.filter((c) => c.runId === run.runId)
    const commands = chain.filter((c) => c.phase === 'command')
    assert(commands.length)
    if (game) {
      const positions = compact(commands, (cmd) => cmd.ip)
      for (const cmd of commands) {
        assert.deepEqual(
          [cmd.actor, cmd.channel, cmd.command],
          [owner, 'trigger', src.commands[cmd.ip]],
        )
      }
      assert.deepEqual(
        positions,
        Array.from({ length: last - first + 1 }, (_, k) => first + k),
        `L${first}`,
      )
    } else {
      const def = src.definitions[scene]
      const variants = owner
        ? def.entities.find((e) => e.id === `e${owner}`).behaviors.trigger
        : def.hooks.onEnter.variants
      const stage = variants[behavior].flow.stages.find((s) => s.id === step)
      actingRun(chain, stage, step, undefined, ctx.story)
    }
    const effects = rewards(commands, game, src.commands, first, last)
    return {
      effects,
      owner,
      first,
      scene,
      start: commands[0].atMs,
      stop: (game ? commands.at(-1) : chain.find((q) => q.phase === 'run-ended')).atMs,
    }
  })
}

// Search is issued before the new dialogue phase starts. Confirmations are
// bound to that specific script, including the two-player handoff in L23186.
function interactions(ctx, src) {
  const { spec, name } = src
  const runs = scripts(ctx, src)
  const key = askKey(ctx.r.engine)
  const actions = [...ctx.steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  let input = 0,
    page = 0
  function take(phase, scene, reason) {
    const [a, b] = actions[input++]
    assert.deepEqual([a.phase, a.scene, a.key, a.reason, b.key], [phase, scene, key, reason, key])
    return b.atMs
  }
  function advance(id, count, scene, run) {
    for (let index = 0; index < count; index++) {
      const at = take(id, scene, confirm)
      assert(run.start < at && at <= run.stop, `outside L${run.first} page ${index}`)
      const shown = ctx.r.pages[page++]
      assert.deepEqual([shown.id, shown.scene], [id, scene])
    }
  }
  let called = 0
  function find(first) {
    while (called < runs.length && runs[called].first !== first) called++
    const run = runs[called++]
    assert(run, `missing script L${first}`)
    return run
  }
  for (const [index, leg] of spec.walks.entries()) {
    let phase = leg.id
    for (const v of spec.visits.filter((v) => v.leg === index)) {
      const run = find(v.first)
      if (!v.touch) assert(take(phase, v.scene, `ask e${v.owner}`) <= run.start)
      if (name === 'remedies') {
        assert(take(phase, v.scene, `empty e${v.owner}`) >= run.stop)
      } else advance(v.id, v.pages, v.scene, run)
      phase = v.id
    }
    if (name === 'early' && index === 8) take(phase, 's160', 'empty e2678')
    if (name === 'hall') advance('audience', 25, 's159', find(22681))
    if (name === 'farewell' && index === 2) {
      const argument = find(23023)
      assert(take(phase, 's159', 'ask e2650') <= argument.start)
      advance('argument', 32, 's159', argument)
      advance('gifts', 15, 's158', find(23189))
    }
  }
  assert.deepEqual([input, page], [actions.length, ctx.r.pages.length])
  return runs
}

function selection(save, s, id, label) {
  if (save.gs) {
    const event = save.gs.allEventObjects[id]
    assert.equal(event.triggerLabel, `L_${label}`)
    assert.equal(event.triggerResume, undefined)
  } else {
    const triggers = save.world.script.behaviors.entities[`s${s}`][`e${id}`].trigger
    assert.deepEqual(triggers.selection, { kind: 'use', value: 'legacy-001' })
  }
}
function continued(save, s, id, ip) {
  if (save.gs) assert.equal(save.gs.allEventObjects[id].triggerResume.ip, ip)
  else {
    const trigger = save.world.script.behaviors.entities[`s${s}`][`e${id}`].trigger
    assert.deepEqual(trigger.cursor.at, { kind: 'stage', stage: 'legacy-002' })
  }
}
function complete(save, s, ip) {
  if (save.gs) assert.equal(save.gs.sceneOnEnterIp[s + 1], ip)
  else assert.equal(save.world.script.behaviors.scenes[`s${s}`].onEnter.cursor.at.kind, 'completed')
}
function status(save, name) {
  if (name === 'front') {
    continued(save, 157, 2642, 22910)
    for (const id of [2517, 2518, 2519]) assert.equal(objectState(save, 's155', id, 2), 0)
    return
  }
  complete(save, 159, 22832)
  if (name === 'early' || name === 'revisit') {
    continued(save, 158, 2646, 22881)
    continued(save, 158, 2647, 22902)
  }
  if (name === 'early') continued(save, 159, 2650, 22853)
  const bead = !['early', 'hall', 'porch'].includes(name)
  const departed = ['farewell', 'revisit'].includes(name)
  if (bead) {
    selection(save, 160, 2677, 23009)
    selection(save, 159, 2650, 23023)
    selection(save, 159, 2651, 23013)
  }
  if (departed) {
    selection(save, 158, 2645, 22647)
    complete(save, 158, 23278)
    if (save.gs) assert.equal(save.gs.allEventObjects[2650].triggerMode, 0)
    else
      assert.equal(
        save.world.script.behaviors.entities.s159.e2650.triggerActivation.kind,
        'disabled',
      )
  }
  for (const [s, id, initial, expected] of [
    [160, 2676, 1, bead ? 0 : 1],
    [159, 2650, 2, departed ? 0 : 2],
    [159, 2651, 2, departed ? 0 : 2],
    [158, 2648, 0, departed ? 2 : 0],
    [158, 2649, 0, 0],
    [160, 2678, 0, departed ? 2 : 0],
  ])
    assert.equal(objectState(save, `s${s}`, id, initial), expected, `state e${id}`)
  for (let id = 2679; id <= 2685; id++)
    assert.equal(objectState(save, 's160', id, 1), name === 'remedies' ? 0 : 1, `state e${id}`)
}

function state(ctx, source) {
  const { r, save, story, fresh } = ctx
  const before = JSON.parse(ctx.original)
  const team = heroes(before)
  if (source.name === 'farewell') team[0].known.push('370', '390', '393')
  assert.deepEqual(heroes(save), team)
  for (const [checkpoint, kit] of [
    [before, r.before],
    [save, r.after],
  ]) {
    const [li] = heroes(checkpoint)
    assert.deepEqual(kit, {
      money: money(checkpoint),
      inventory: Object.fromEntries(stock(checkpoint).map((e) => [e.itemId, e.count])),
      party: ['li-xiaoyao', 'lin-yueru'],
      weapon: li.equipment.weapon,
      skills: li.known.toSorted(),
    })
  }
  assert.deepEqual(r.after, expectedKit(source.spec, r.before))
  for (const trace of fresh ? [story, fresh] : [story])
    assert.equal(trace.final.money, r.after.money)
  status(save, source.name)
  return { team: forestHealing(team, r.engine), kit: r.after }
}

export function inspectHalls(ctx, src) {
  const { spec, scenesVisited, name } = src
  return inspectScene(ctx, src, {
    lengths: [...src.lengths, ...(ctx.fresh ? [1] : [])],
    interactions,
    heldAfter: name === 'farewell' ? [33] : [],
    active: activeActors(ctx, src),
    transitions: transfers,
    contacts: src.contacts,
    scenes: scenesVisited,
    ports: src.ports,
    transferLegs: src.transferLegs,
    track: spec.track,
    timedNotices: name === 'remedies' ? notices : undefined,
    special(c, source, views, actors, _pages, runs) {
      const { path, facingChanges, ...proof } = inspectActors(c, source, views, actors)
      return {
        shared: {
          path,
          facingChanges,
          state: state(c, source),
          rewards: runs.flatMap((v) => v.effects),
        },
        ...proof,
      }
    },
  })
}

export async function compareHalls(name, game, reforge) {
  return compareSide(game, reforge, await hallSource(name), inspectHalls)
}

export const compareHall = (game, reforge) => compareHalls('hall', game, reforge)
export const comparePearl = (game, reforge) => compareHalls('pearl', game, reforge)
export const compareFarewell = (game, reforge) => compareHalls('farewell', game, reforge)
export const compareFront = (game, reforge) => compareHalls('front', game, reforge)
export const compareEarly = (game, reforge) => compareHalls('early', game, reforge)
export const compareLocked = (game, reforge) => compareHalls('locked', game, reforge)
export const compareRemedies = (game, reforge) => compareHalls('remedies', game, reforge)
export const compareRevisit = (game, reforge) => compareHalls('revisit', game, reforge)
export const comparePorch = (game, reforge) => compareHalls('porch', game, reforge)
