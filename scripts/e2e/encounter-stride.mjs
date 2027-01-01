import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'

const settlement = 'confirm the displayed cave victory settlement'

// Some contact cells start a scripted walk. The exit of that walk
// can be in combat range before the next key. Authenticate the landing
// and the brief return to player control before accepting that battle.
function scriptedLanding(trace, report, last, menu, plan) {
  const range = trace.events.filter((q) => q.order > last.order && q.atMs < menu)
  const release = range.find((q) => q.kind === 'control' && q.state === true)
  assert(release && release.sceneVisit === last.sceneVisit && release.scene === last.scene)
  const movement = range.findLast(
    (q) =>
      q.order < release.order &&
      q.kind === 'actor' &&
      q.id === 'party' &&
      q.before &&
      q.before.position.join() !== q.state.position.join(),
  )
  assert(movement && movement.sceneVisit === last.sceneVisit)
  assert.deepEqual(
    [movement.source, continuousGrid(movement.state.position, report.engine)],
    [
      report.engine === 'game' ? 'commit:partyWalkTo' : 'commit:player.pos',
      plan.completion.position,
    ],
  )
  const stand = range.findLast(
    (q) =>
      q.kind === 'actor' &&
      q.id === 'party' &&
      q.order < release.order &&
      q.state.walking === false,
  )
  assert(
    stand &&
      stand.order >= movement.order &&
      stand.tick === movement.tick &&
      stand.tick === release.tick,
  )
  assert.deepEqual(
    [stand.state.position, stand.state.facing],
    [movement.state.position, movement.state.facing],
  )
  if (stand !== movement)
    assert(
      range.some(
        (q) =>
          q.kind === 'actor' &&
          q.id === 'party' &&
          q.order > movement.order &&
          q.order <= stand.order &&
          q.before?.walking === true &&
          q.state.walking === false,
      ),
    )
  return stand
}

// Call after verifySuzhouWalk. It binds each route to native movement,
// checks the control interval around the actual menu and rejects idle beats.
// The encounter comparator still authenticates the owner, menu and rewards.
export function withEncounterStride(report, trace, source, steps) {
  if (!report.encounters?.length) return steps
  assert.equal(steps.stride, undefined, 'duplicate battle stride owner')
  const settledSteps = new Set(),
    settlementEdges = new Set()
  const commits = new Map(
    trace.events.filter((q) => q.kind === 'actor' && q.id === 'party').map((q) => [q.order, q]),
  )
  const landings = new Map()
  const presses = [...steps.delivered].filter(([a]) => a.reason === settlement)
  let cursor = 0,
    previous = 0
  for (const battle of report.encounters) {
    const { id, scene, leg, menu, screens } = battle
    const index = report.route.legs.findIndex((l) => l.context === 'story' && l.phase === leg)
    assert(index >= 0, `unbound encounter leg ${leg}`)
    const walk = steps.walks[index]
    const at = walk.findLastIndex((q) => commits.get(q.order).atMs < menu)
    const plan = source.spec.walks[index]
    const landing = plan.landingContact === id
    assert(
      at >= 0 && (landing ? at + 1 === walk.length : at + 1 < walk.length),
      `encounter outside movement ${id}`,
    )
    const last = commits.get(walk[at].order)
    const scripted =
      landing &&
      !plan.chaseYield &&
      continuousGrid(last.state.position, report.engine).join() !== plan.completion.position.join()
    const from =
      landing && plan.chaseYield
        ? trace.events.find(
            (q) =>
              q.order > last.order &&
              q.atMs < menu &&
              q.source === 'commit:pushPartyAwayFromBlockingNpcs',
          )
        : scripted
          ? scriptedLanding(trace, report, last, menu, plan)
          : last
    const to = commits.get(landing ? steps.walks[index + 1][0].order : walk[at + 1].order)
    if (landing) {
      assert(from && from.sceneVisit === last.sceneVisit && !landings.has(id))
      assert.deepEqual(from.state.position, to.before.position)
      const changes = trace.events.filter(
        (q) => q.kind === 'control' && from.order < q.order && q.order < to.order,
      )
      assert.deepEqual(
        changes.map((q) => [q.sceneVisit, q.scene, q.state]),
        [
          ...(scripted ? [[from.sceneVisit, scene, true]] : []),
          [from.sceneVisit, scene, false],
          [from.sceneVisit, scene, true],
        ],
      )
      assert(changes.at(-2).atMs < menu && screens.at(-1).atMs < changes.at(-1).atMs)
      for (const q of commits.values())
        if (q.order > from.order && q.order < to.order)
          assert.deepEqual(q.state.position, from.state.position)
      landings.set(id, from)
    }
    assert(previous <= from.order && from.atMs < menu && menu < to.atMs && screens.length)
    assert.deepEqual(
      [from.scene, to.scene, to.sceneVisit, continuousGrid(from.state.position, report.engine)],
      [scene, scene, from.sceneVisit, battle.position],
    )
    const owner = source.scenes[scene].eventObjects.find((v) => `e${v.id}` === id)
    assert(
      Number.isSafeInteger(owner?.nSpriteFrames) && owner.nSpriteFrames >= 0,
      `missing native layout ${id}`,
    )
    const retired = trace.events.filter(
      (q) =>
        q.kind === 'actor' &&
        q.id === id &&
        q.scene === scene &&
        q.sceneVisit === from.sceneVisit &&
        q.atMs >= menu &&
        q.order < to.order &&
        q.before?.visible &&
        !q.state.visible,
    )
    assert.equal(retired.length, 1, `unbound encounter exit ${id}`)
    // PAL settles exactly once on a directional contact, even if the
    // selected pose was already a stand. A static sprite does not turn.
    if (owner.nSpriteFrames > 0 && !plan.chaseYield && !scripted) {
      const stops = [...commits.values()].filter(
        (q) =>
          q.order > from.order &&
          q.order < to.order &&
          q.atMs < menu &&
          q.before?.walking === true &&
          q.state.walking === false,
      )
      assert.equal(stops.length, 1, `directional stop ${id}`)
      const [stop] = stops
      assert.deepEqual(
        [
          stop.scene,
          stop.sceneVisit,
          stop.before.position,
          stop.state.position,
          stop.before.facing,
          stop.state.facing,
        ],
        [
          scene,
          from.sceneVisit,
          from.state.position,
          from.state.position,
          from.state.facing,
          from.state.facing,
        ],
      )
      settledSteps.add(to.order)
    }
    if (plan.chaseYield || scripted) assert.equal(from.state.walking, false)
    previous = to.order
    for (const [i, screen] of screens.entries()) {
      const [action, down] = presses[cursor++] ?? []
      assert(action && down, `missing settlement input ${id}`)
      assert.deepEqual(
        [screen.id, screen.index, action.phase, action.scene, action.key],
        [id, i, leg, scene, 'Enter'],
      )
      const edge = trace.inputs.indexOf(down)
      assert(edge >= 0)
      const up = trace.inputs[edge + 1]
      assert(
        up &&
          down.order > from.order &&
          down.order < up.order &&
          up.order < to.order &&
          menu < screen.atMs &&
          screen.atMs <= down.atMs,
      )
      assert.deepEqual(
        [down, up].map((e) => [e.type, e.key, e.trusted, e.repeat]),
        [
          ['keydown', 'Enter', true, false],
          ['keyup', 'Enter', true, false],
        ],
      )
      settlementEdges.add(down)
      settlementEdges.add(up)
    }
  }
  assert.equal(cursor, presses.length, 'extra settlement input')
  return { ...steps, stride: { settledSteps, settlementEdges, landings } }
}
