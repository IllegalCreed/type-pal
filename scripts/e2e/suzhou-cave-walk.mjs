import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { CAVE_FIGHTS } from './suzhou-cave-admission.mjs'
import { CAVE_END, CAVE_ROUTE, CAVE_STEP } from './suzhou-cave-route.mjs'
import { interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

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
  const { engine } = r,
    game = engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(r, story, fresh, CAVE_ROUTE, CAVE_STEP, boundary)
  assert.deepEqual(
    walks.map((w) => w.length),
    [291, 89, 225, 22, 301, 18, 197, 48, 17, ...(fresh ? [1] : [])],
  )
  const settledSteps = new Set(),
    settlementEdges = new Set(),
    presses = []
  const actions = [...delivered.entries()]
  const calls = [],
    runs = [],
    battles = []
  for (const [i, leg] of CAVE_ROUTE.entries()) {
    const { scene } = leg
    const target = (id, step, ip) => [scene, `e${id}`, ip, ...continuousGrid(step.to, engine)]
    for (const [id, n] of contacts[i]) {
      const step = walks[i][n - 1]
      const [, , ip, team, roster] = CAVE_FIGHTS.find(
        ([s, who]) => scene === `s0${s}` && id === who,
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
        field: 27,
      })
      if (game) runs.push([scene, id, ip], [scene, id, ip + 1])
      else if ([702, 709, 740, 652].includes(id)) runs.push([scene, id, 'default'])
    }
    if (i < gates.length) {
      const [id, ip] = gates[i]
      calls.push(target(id, walks[i].at(-1), ip))
      runs.push([scene, id, game ? ip : 'default'])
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
        : [c.scene, Number(c.author?.entity?.slice(1)), c.author?.behavior],
    ),
    runs,
  )
  const { scene, actors, control, routeReady, routeDialogue } = story.final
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
    [CAVE_END.scene, CAVE_END.position, CAVE_END.facing, false, true, true, false],
  )
  if (fresh) {
    const threshold = interactiveRuns(fresh, game)
    assert.equal(threshold.length, 1)
    const [first] = threshold
    assert(first.order > walks.at(-1)[0].order)
    assert.deepEqual(
      game
        ? [first.scene, first.actor, first.ip]
        : [first.scene, first.author.entity, first.author.behavior],
      game ? ['s041', 671, 9472] : ['s041', 'e671', 'default'],
    )
  }
  return {
    steps: walks.map((s) => s.length),
    delivered,
    calls,
    battles,
    walks,
    presses,
    stride: { settledSteps, settlementEdges },
  }
}
