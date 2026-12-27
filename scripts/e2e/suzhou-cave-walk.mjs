import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { CAVE_FIGHTS } from './suzhou-cave-admission.mjs'
import { CAVE_END, CAVE_ROUTE, CAVE_STEP } from './suzhou-cave-route.mjs'
import { interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

// A route may split one straight walk across two drivers. Require its
// actual successor and a full cycle of consecutive commits right up to the
// cut. A terminal capture has no media pause and must always be neutral.
function crossingFoot(r, story, step, successor) {
  const { native, media } = r.framePark
  const phase = native.native.stepFrame
  if ([0, 2].includes(phase)) return 0
  assert(successor && [1, 3].includes(phase), 'parked on a raised foot')
  if (r.profile === 'capture') assert.equal(media?.id, native.id, 'missing mid-route media pause')
  assert.deepEqual(
    [successor.scene, successor.start, successor.holds[0][0]],
    [step.scene, continuousGrid(step.to, r.engine), step.key],
  )
  const history = r.route.legs.at(-1).replay.steps.slice(-cycle.length)
  assert.equal(history.length, cycle.length)
  assert.equal(history.at(-1).order, step.order)
  const orders = new Map(story.events.map((e) => [e.order, e]))
  for (const [i, s] of history.entries()) {
    const event = orders.get(s.order)
    assert.deepEqual(
      [s.key, s.scene, event.id, event.source, event.tick, event.state.walking],
      [step.key, step.scene, 'party', step.source, story.final.tick + i + 1 - cycle.length, true],
    )
    if (i) assert.deepEqual(s.from, history[i - 1].to)
  }
  return cycle[phase]
}

// Both engines clear walking on the next input tick. Never synthesize
// that tick: the parked phase is the next driver's input.
export function verifyCaveLanding(r, story, step, successor) {
  const { actors, tick, scene } = story.final
  const { party } = actors
  const { gs } = r.world
  const game = r.engine === 'game'
  const { native: park } = r.framePark
  const up = story.inputs.at(-1),
    release = r.keyReleases.at(-1)
  const move = story.events.findLast((e) => e.id === 'party' && e.kind === 'actor')
  const paint = story.events.findLast((e) => e.id === 'party' && e.kind === 'actor-render')
  const render = story.worldRenders.at(-1)
  const end = r.markers.end
  assert(game || r.engine === 'reforge')
  assert.deepEqual([r.mode, party.walking, party.visible], ['continuous', true, true])
  const foot = crossingFoot(r, story, step, successor)
  if (game) {
    assert.equal(party.scriptedFrame, null)
    assert.deepEqual(gs.walkingFrame, { walking: true, stepFrame: park.native.stepFrame })
  } else {
    assert.equal(party.scriptedFrame, undefined)
    assert.deepEqual(r.world.position, {
      sceneId: scene,
      col: step.to[0],
      row: step.to[1],
      height: step.to[2],
      facing: party.facing,
    })
  }
  assert.deepEqual(
    [move.state, move.before.position, move.order, move.source],
    [party, step.from, step.order, game ? 'commit:tickSceneInput' : 'commit:player.input'],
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
    [
      r.engine,
      park.native.gameplayNow,
      game ? paint.renderId : (paint.throughRenderId ?? paint.renderId),
      tick,
    ],
  )
  assert.deepEqual(
    [
      paint.state.position,
      paint.state.facing,
      paint.state.drawStatus,
      paint.state.frameSource,
      paint.state.fallback,
    ],
    [party.position, party.facing, 'drawn', 'drawn', game ? false : undefined],
  )
  assert.deepEqual(
    [park.native.position, park.native.facing, park.boundary.renderId],
    [party.position, party.facing, end.frameId],
  )
  assert.deepEqual(
    [release.turn, release.key, up.key, up.type, up.repeat, up.trusted, up.frameParkInput],
    [false, step.key, step.key, 'keyup', false, true, { route: release.id, atMs: release.up }],
  )
  const first = game ? render : story.worldRenders.find((p) => p.renderId === paint.renderId)
  assert(move.order < first.order && first.order < paint.order && paint.order < up.order)
  if (game) assert.equal(up.order, story.order)
  else {
    // Reforge reports the commit before painting. Its identical draws are
    // coalesced, so the final submission can be later than the key release.
    assert.equal(first.tick, tick)
    assert.equal(render.causalFrame.frameId, park.lastFrame.frameId)
    assert.equal(paint.throughAtMs ?? paint.atMs, render.atMs)
    assert.equal(story.final.renderEvidence.atMs, render.atMs)
  }
  const times = game
    ? [
        move.atMs,
        render.atMs,
        paint.atMs,
        end.atMs,
        release.notified,
        release.up,
        up.atMs,
        park.requestedAt,
      ]
    : [move.atMs, release.notified, first.atMs, paint.atMs, release.up, up.atMs, park.requestedAt]
  if (!game)
    assert(first.atMs <= render.atMs && render.atMs <= end.atMs && end.atMs <= park.requestedAt)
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
    const members = game ? gs.partyMembers : r.world.world.party
    assert(crew.length > 0 && crew.length === members.length)
    for (const i of members.keys()) {
      const id = i === 0 ? 'party' : `party-member-${i}`
      const drawn = crew.filter((a) => a.id === id)
      assert.equal(drawn.length, 1)
      const [pose] = drawn
      const dir = directions.indexOf(pose.facing)
      assert(
        dir >= 0 && pose.frame === dir * 3 + foot,
        foot ? 'party broke stride at the cut' : 'parked party member is not standing',
      )
      if (i === 0)
        assert.deepEqual(
          [pose.position, pose.facing, pose.frame],
          [pixel(party.position, game), party.facing, paint.state.frame],
        )
      if (!game) {
        const submitted = story.final.renderEvidence.actors[id]
        assert.deepEqual(
          [
            submitted.assetId,
            submitted.drawStatus,
            submitted.frameSource,
            submitted.frame,
            submitted.facing,
            pixel(submitted.position, false),
          ],
          [members[i].id, 'drawn', 'drawn', pose.frame, pose.facing, pose.position],
        )
      }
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
      const [, , ip, team, roster] = encounters.find(
        ([s, who]) => scene === `s${String(s).padStart(3, '0')}` && id === who,
      )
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
        const [enter, authored, hook = 'default'] = contract.entries[i]
        if (game || authored) runs.push([leg.completion.scene, null, game ? enter : hook])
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
        : contract.entries && c.author?.slot === 'onEnter'
          ? [c.scene, null, c.author.hook]
          : [c.scene, Number(c.author?.entity?.slice(1)), c.author?.behavior],
    ),
    runs,
  )
  const { scene, actors, control, routeReady, routeDialogue } = story.final
  if (!fresh && game) assert.equal(actors.party.walking, r.world.gs.walkingFrame.walking)
  const verifyLanding =
    !fresh && actors.party.walking
      ? verifyCaveLanding(r, story, walks.at(-1).at(-1), contract.successor)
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
