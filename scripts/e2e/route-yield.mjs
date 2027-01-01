import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { kitchenReady } from './kitchen-contract.mjs'

// Game checks |dx| + 2|dy| <= 12 in world pixels, including sub-tile walkers.
function overlaps([col, row], [x, y]) {
  const dc = col - x
  const dr = row - y
  return 16 * (Math.abs(dc - dr) + Math.abs(dc + dr)) <= 12
}

const isParty = (event) => event.kind === 'actor' && event.id === 'party'
const moved = (event) => !equal(event.before?.position, event.state.position)
const oneStep = (from, to) => Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) === 1

function contacts(events, index, engine, from) {
  const push = events[index]
  const source = engine === 'game' ? 'commit:npcWalkTo' : 'commit:meta.entity.pos'
  const matches = []
  for (let i = index - 1; i >= 0; i--) {
    const e = events[i]
    if (e.kind !== 'actor') continue
    if (e.sceneVisit !== push.sceneVisit || e.tick !== push.tick || e.scene !== push.scene) break
    const chase = engine === 'game' && e.source === 'commit:monsterChasePlayer'
    if ((!chase && e.source !== source) || isParty(e) || !e.before || !moved(e)) continue
    const { visible, state, position } = e.state
    if (visible && state >= 2 && overlaps(continuousGrid(position, engine), from)) matches.push(e)
  }
  return matches
}

// Reforge also writes player.pos after an authored NPC has committed a move.
// A load, mount or scripted relocation can use the same hook. Require the
// collision on the same world beat to attribute it to an NPC.
function displacement(events, index, engine) {
  const e = events[index]
  const generic = engine === 'reforge' && e.source === 'commit:player.pos'
  const direct =
    engine === 'game' ? 'commit:pushPartyAwayFromBlockingNpcs' : 'commit:player.passive-yield'
  if (!generic && e.source !== direct) return null
  const from = continuousGrid(e.before?.position, engine)
  const to = continuousGrid(e.state.position, engine)
  assert(from && to, `missing passive movement position at ${e.order}`)
  const blockers = generic && !oneStep(from, to) ? [] : contacts(events, index, engine, from)
  const identity = `${e.scene} visit ${e.sceneVisit} tick ${e.tick} order ${e.order}: [${from}] → [${to}]`
  return { event: e, generic, from, to, blockers, identity }
}

// A known chase landing is specified by the authored walk, never the
// recording. Even a second, identical push must stop the route.
export function assertNoUnplannedYield({ events }, engine, walks = []) {
  const expected = walks.filter((leg) => leg.chaseYield)
  let control
  for (const [index, e] of events.entries()) {
    if (e.kind === 'control') control = e
    if (!isParty(e) || !moved(e)) continue
    const move = displacement(events, index, engine)
    if (!move) continue
    if (move.generic && !move.blockers.length) {
      // The initial restore writes a spawn point on tick zero. Unattributed
      // moves under player control must still stop a fixed walking route.
      if (e.tick !== 0 && (control?.sceneVisit !== e.sceneVisit || control.state !== false))
        assert.fail(`unexplained free movement at ${move.identity}`)
      continue
    }
    const leg = expected.shift()
    if (leg) {
      const { blocker, from, facing } = leg.chaseYield
      assert.equal(engine, 'game')
      assert.equal(move.blockers.length, 1, 'ambiguous chase yield')
      const [npc] = move.blockers
      assert(
        control?.state === true &&
          control.tick + 1 === e.tick &&
          control.sceneVisit === e.sceneVisit,
      )
      assert(npc.order > control.order && npc.order < e.order && oneStep(move.from, move.to))
      assert.deepEqual(
        [e.scene, move.from, move.to, npc.source, npc.id, npc.state.position, npc.state.facing],
        [
          leg.scene,
          from,
          leg.completion.position,
          'commit:monsterChasePlayer',
          leg.landingContact,
          blocker,
          facing,
        ],
        'unexpected chase yield',
      )
      assert.deepEqual(e.state, { ...e.before, position: e.state.position })
      const next = events.find((q) => q.kind === 'control' && q.order > e.order)
      assert(
        next?.state === false &&
          next.sceneVisit === e.sceneVisit &&
          next.scene === e.scene &&
          next.tick === e.tick + 1,
      )
      continue
    }
    const actors = move.blockers.map((row) => row.id).join(',')
    assert.fail(`${e.source} at ${move.identity}${actors ? ` / ${actors}` : ''}`)
  }
  assert.equal(expected.length, 0, 'missing chase yield')
}

export function assertYieldControl(trace, mark) {
  assert(Number.isSafeInteger(mark.order) && mark.sceneVisit > 0, 'missing trial boundary')
  assert.equal(trace.final.scene, mark.scene)
  assert.deepEqual([trace.overflow, trace.errors], [false, []])
  assert.deepEqual(
    [trace.final.control, trace.final.routeReady, trace.final.routeDialogue],
    [true, true, false],
  )
  assert(!trace.pages.some((p) => p.order > mark.order && p.page), 'dialogue during recovery')
  for (const e of trace.events) {
    if (e.order <= mark.order) continue
    assert(
      e.kind !== 'scene' && e.kind !== 'scene-lifecycle' && e.kind !== 'control',
      'scene or control changed during recovery',
    )
    if (isParty(e))
      assert(e.scene === mark.scene && e.sceneVisit === mark.sceneVisit, 'different visit')
  }
}

export function assertClearDetour(snapshot, engine, plan) {
  assert(
    kitchenReady(snapshot, engine) &&
      (engine === 'game' || snapshot.runtime.dialogueSlots?.length === 0),
    'not in free control',
  )
  assert.equal(continuousScene(snapshot, engine), plan.steps[0].scene)
  assert.deepEqual(snapshot.position, plan.steps[0].from)
  for (const { to } of plan.steps) {
    const cell = continuousGrid(to, engine)
    assert(
      !snapshot.routeActors.some(({ col, row }) => overlaps([col, row], cell)),
      `recovery path occupied at [${cell}]`,
    )
  }
}

// Calibration only. No retries, synthetic moves, menu keys or target discovery.
// A trial supplies a reviewed corridor, including the final approach for an interaction.
export function planYieldDetour({ trace, engine, mark, leg }) {
  assertYieldControl(trace, mark)
  const held = new Set()
  for (const edge of trace.inputs) {
    assert(edge.order <= mark.order, 'unexpected input while waiting for contact')
    if (edge.type === 'keydown') held.add(edge.key)
    if (edge.type === 'keyup') held.delete(edge.key)
  }
  assert.equal(held.size, 0, 'input still held before contact')
  const indices = []
  for (const [index, e] of trace.events.entries()) {
    if (e.order > mark.order && isParty(e) && moved(e)) indices.push(index)
  }
  assert.equal(indices.length, 1, 'expected exactly one displacement')
  const move = displacement(trace.events, indices[0], engine)
  assert(move && move.blockers.length === 1, 'missing or ambiguous NPC contact')
  const {
    event,
    from,
    to,
    blockers: [blocker],
  } = move
  assert(
    blocker.order > mark.order && blocker.order < event.order && Number.isSafeInteger(event.tick),
    'unbound contact',
  )
  if (move.generic) assert.equal(blocker.state.frameDebug?.gaitOwner?.source, 'auto')
  assert.notEqual(
    blocker.source,
    'commit:monsterChasePlayer',
    'battle contact is not a trial detour',
  )
  assert(oneStep(from, to), 'not a single yield')
  assert.deepEqual(
    [event.before.position, event.state.position],
    [mark.position, trace.final.actors.party.position],
  )
  const plan = fixedRoutePlan(engine, leg)
  const { completion, steps } = plan
  assert.deepEqual(
    [leg.scene, completion.scene, completion.mode],
    [mark.scene, mark.scene, 'ready'],
  )
  assert.deepEqual(steps[0].from, event.state.position)
  assert.deepEqual(steps.at(-1).to, completion.position)
  if (leg.facing) {
    assert.deepEqual(completion.position, mark.position, 'precise return missed its anchor')
    assert.equal(steps.at(-1).key.toLowerCase(), `arrow${leg.facing}`, 'wrong final approach')
  }
  return { plan, event, blocker }
}
