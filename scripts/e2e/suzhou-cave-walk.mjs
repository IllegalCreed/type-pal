import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { CAVE_FIGHTS } from './suzhou-cave-admission.mjs'
import { CAVE_END, CAVE_ROUTE, CAVE_STEP } from './suzhou-cave-route.mjs'
import { interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { directions } from './suzhou-world-draws.mjs'

// Game clears walking on the next input tick. A live chapter can park after
// a neutral foot has landed and keyup has arrived, but before that tick.
// Never synthesize the idle tick: its phase is the next driver's input.
export function verifyCaveLanding(r, story, step) {
  const { actors, tick, scene } = story.final
  const { party } = actors
  const { gs } = r.world
  const { native: park } = r.framePark
  const up = story.inputs.at(-1),
    release = r.keyReleases.at(-1)
  const move = story.events.findLast((e) => e.id === 'party' && e.kind === 'actor')
  const paint = story.events.findLast((e) => e.id === 'party' && e.kind === 'actor-render')
  const render = story.worldRenders.at(-1)
  const end = r.markers.end
  assert.deepEqual(
    [r.mode, r.engine, party.walking, party.scriptedFrame, party.visible],
    ['continuous', 'game', true, null, true],
  )
  assert([0, 2].includes(park.native.stepFrame), 'parked on a raised foot')
  assert.deepEqual(gs.walkingFrame, { walking: true, stepFrame: park.native.stepFrame })
  assert.deepEqual(
    [move.state, move.before.position, move.order, move.source],
    [party, step.from, step.order, 'commit:tickSceneInput'],
  )
  assert.equal(step.scene, scene)
  assert.equal(step.source, move.source)
  assert.deepEqual([render.source, paint.source], ['render:world', 'render:world'])
  assert.deepEqual(step.to, party.position)
  assert.notDeepEqual(step.from, step.to)
  for (const row of [move, render, paint]) {
    assert.deepEqual([row.tick, row.scene, row.sceneVisit], [tick, scene, move.sceneVisit])
  }
  assert.deepEqual(
    [render.causalFrame.engine, render.causalFrame.now, render.renderId, park.native.tick],
    ['game', park.native.gameplayNow, paint.renderId, tick],
  )
  assert.deepEqual(
    [
      paint.state.position,
      paint.state.facing,
      paint.state.drawStatus,
      paint.state.frameSource,
      paint.state.fallback,
    ],
    [party.position, party.facing, 'drawn', 'drawn', false],
  )
  assert.deepEqual(
    [park.native.position, park.native.facing, park.boundary.renderId],
    [party.position, party.facing, end.frameId],
  )
  assert.deepEqual(
    [release.turn, release.key, up.key, up.type, up.repeat, up.trusted, up.frameParkInput],
    [false, step.key, step.key, 'keyup', false, true, { route: release.id, atMs: release.up }],
  )
  assert(
    move.order < render.order &&
      render.order < paint.order &&
      paint.order < up.order &&
      up.order === story.order,
  )
  const times = [
    move.atMs,
    render.atMs,
    paint.atMs,
    end.atMs,
    release.notified,
    release.up,
    up.atMs,
    park.requestedAt,
  ]
  assert(
    times.every((t, i) => Number.isFinite(t) && (!i || t >= times[i - 1])),
    'terminal keyup does not follow the final draw',
  )
  assert(
    park.native.accumulator >= 0 &&
      park.native.accumulator < 100 &&
      park.requestedAt - move.atMs < 100,
    'unsettled after a whole movement tick',
  )
  return (frames) => {
    const row = frames.at(-1)
    assert.deepEqual([row.id, row.atMs, row.world.scene], [end.frameId, end.atMs, scene])
    const crew = row.cast.filter((a) => a.id === 'party' || a.id.startsWith('party-member-'))
    assert(crew.length > 0 && crew.length === gs.partyMembers.length)
    for (const i of gs.partyMembers.keys()) {
      const id = i === 0 ? 'party' : `party-member-${i}`
      const drawn = crew.filter((a) => a.id === id)
      assert.equal(drawn.length, 1)
      const [pose] = drawn
      const dir = directions.indexOf(pose.facing)
      assert(dir >= 0 && pose.frame === dir * 3, 'parked party member is not standing')
      if (i === 0)
        assert.deepEqual(
          [pose.position, pose.facing, pose.frame],
          [party.position, party.facing, paint.state.frame],
        )
    }
  }
}

// Number of committed moves since the last portal. Hostile contact can be
// claimed at landing or on the next pre-step, but never after another move.
const contacts = [
  [
    [702, 33],
    [704, 68],
    [705, 87],
    [709, 217],
    [711, 264],
  ],
  [],
  [
    [726, 22],
    [727, 35],
    [739, 154],
    [740, 213],
  ],
  [],
  [
    [637, 22],
    [638, 29],
    [643, 133],
    [646, 139],
    [644, 142],
    [650, 210],
    [652, 224],
    [654, 281],
    [653, 289],
  ],
  [],
  [
    [676, 5],
    [678, 50],
    [680, 167],
  ],
  [],
  [],
]
const gates = [
  [701, 9322],
  [746, 9362],
  [725, 9334],
  [751, 9382],
  [636, 9342],
  [753, 9390],
  [673, 9350],
  [755, 9398],
]
const party = (e) => e.kind === 'actor' && e.id === 'party'

function boundary(trace, leg, spec) {
  const {
    scene,
    sceneVisit,
    state: { position },
  } = trace.events.findLast((e) => party(e) && e.order <= leg.endOrder)
  assert.equal(scene, spec.completion.scene)
  const dialogue = spec === CAVE_STEP
  if (dialogue) {
    assert(!trace.final.control && !trace.final.routeReady && trace.final.routeDialogue)
    assert.deepEqual(trace.final.actors.party.position, position)
  } else {
    const last = leg.replay.steps.at(-1)
    const before =
      trace.inputs.find((e) => e.order > last.order && e.type === 'keydown')?.order ?? Infinity
    const edge = trace.events.findLast((e) => e.kind === 'control' && e.order < before)
    assert.deepEqual([edge.sceneVisit, edge.state], [sceneVisit, true])
    assert.deepEqual(
      trace.events.findLast((e) => party(e) && e.order < before).state.position,
      position,
    )
  }
  return { scene, position, ready: !dialogue, dialogue }
}
export function verifyCaveWalk(r, story, fresh, source) {
  return verifyCaveTraversal(r, story, fresh, source, {
    route: CAVE_ROUTE,
    freshStep: CAVE_STEP,
    terminal: CAVE_END,
    encounters: CAVE_FIGHTS,
    field: 27,
    contacts,
    gates,
    boundary,
    lengths: [291, 89, 225, 22, 301, 18, 197, 48, 17],
    triggerOwners: [702, 709, 740, 652],
    readback: [671, 9472],
  })
}

export function verifyCaveTraversal(r, story, fresh, source, contract) {
  const {
    route,
    freshStep,
    terminal,
    encounters,
    field,
    contacts,
    gates,
    boundary,
    lengths,
    triggerOwners,
    readback,
  } = contract
  const { engine } = r,
    game = engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(r, story, fresh, route, freshStep, boundary)
  assert.deepEqual(
    walks.map((w) => w.length),
    [...lengths, ...(fresh ? [1] : [])],
  )
  const settledSteps = new Set(),
    settlementEdges = new Set(),
    presses = []
  const actions = [...delivered.entries()]
  const calls = [],
    runs = [],
    battles = []
  for (const [i, leg] of route.entries()) {
    const { scene } = leg
    const target = (id, step, ip) => [scene, `e${id}`, ip, ...continuousGrid(step.to, engine)]
    for (const [id, n] of contacts[i]) {
      const step = walks[i][n - 1]
      const [, , ip, team, roster] = encounters.find(([s, who]) => scene === `s0${s}` && id === who)
      const call = target(id, step, ip)
      const fight = r.encounters[battles.length]
      const before = step.order,
        after = walks[i][n].order
      const actor = source.scenes[scene].eventObjects.find((e) => e.id === id)
      if (actor.nSpriteFrames > 0) settledSteps.add(after)
      for (const [index, screen] of fight.screens.entries()) {
        const [action, down] = actions[presses.length]
        assert.deepEqual(
          [action.phase, action.scene, action.key, screen.id, screen.index],
          [leg.id, scene, 'Enter', fight.id, index],
        )
        const up = story.inputs[story.inputs.indexOf(down) + 1]
        assert(
          down.order > before &&
            up.order < after &&
            down.atMs >= screen.atMs &&
            up.type === 'keyup' &&
            up.key === 'Enter',
        )
        settlementEdges.add(down)
        settlementEdges.add(up)
        presses.push(down)
      }
      calls.push(call)
      battles.push({
        id: call[1],
        scene,
        position: call.slice(3),
        team,
        roster,
        leg: leg.id,
        field: typeof field === 'number' ? field : field[Number(scene.slice(1))],
      })
      if (game) runs.push([scene, id, ip], [scene, id, ip + 1])
      else if (triggerOwners.includes(id)) runs.push([scene, id, 'default'])
    }
    if (i < gates.length) {
      const [id, ip] = gates[i]
      calls.push(target(id, walks[i].at(-1), ip))
      runs.push([scene, id, game ? ip : 'default'])
      if (contract.entries && contract.entries[i] !== null) {
        const [enter, authored] = contract.entries[i]
        if (game || authored) runs.push([leg.completion.scene, null, game ? enter : 'onEnter'])
      }
    }
  }
  assert.deepEqual(
    r.encounters.map(({ id, scene, position, team, roster, leg, field }) => ({
      id,
      scene,
      position,
      team,
      roster,
      leg,
      field,
    })),
    battles,
  )
  assert.deepEqual(
    actions.slice(presses.length).map(([a]) => [a.phase, a.key]),
    game && fresh ? [['terminal-save', 'F5']] : [],
  )
  const started = interactiveRuns(story, game)
  assert.deepEqual(
    started.map((c) =>
      game
        ? [c.scene, c.actor, c.ip]
        : contract.entries && c.author?.slot === 'onEnter' && c.author.hook === 'default'
          ? [c.scene, null, c.author.slot]
          : [c.scene, Number(c.author?.entity?.slice(1)), c.author?.behavior],
    ),
    runs,
  )
  const { scene, actors, control, routeReady, routeDialogue } = story.final
  if (!fresh && game) assert.equal(actors.party.walking, r.world.gs.walkingFrame.walking)
  const verifyLanding =
    !fresh && game && actors.party.walking
      ? verifyCaveLanding(r, story, walks.at(-1).at(-1))
      : undefined
  assert.deepEqual(
    [
      scene,
      continuousGrid(actors.party.position, engine),
      actors.party.facing,
      actors.party.walking,
      control,
      routeReady,
      routeDialogue,
    ],
    [terminal.scene, terminal.position, terminal.facing, Boolean(verifyLanding), true, true, false],
  )
  if (fresh && !readback) assert.deepEqual(interactiveRuns(fresh, game), [])
  if (fresh && readback) {
    const [id, ip] = readback
    const threshold = interactiveRuns(fresh, game)
    assert.equal(threshold.length, 1)
    const [first] = threshold
    assert(first.order > walks.at(-1)[0].order)
    assert.deepEqual(
      game
        ? [first.scene, first.actor, first.ip]
        : [first.scene, first.author.entity, first.author.behavior],
      game ? [terminal.scene, id, ip] : [terminal.scene, `e${id}`, 'default'],
    )
  }
  return {
    verifyLanding,
    steps: walks.map((s) => s.length),
    delivered,
    calls,
    battles,
    walks,
    presses,
    stride: { settledSteps, settlementEdges },
  }
}
