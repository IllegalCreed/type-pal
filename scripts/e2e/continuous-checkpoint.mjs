import assert from 'node:assert/strict'
import { assertBoatStoryEnd } from './boat-contract.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { assertErrandEndWorld } from './errand-contract.mjs'
import { assertInnStoryHandoff } from './inn-contract.mjs'
import { assertKitchenStoryEnd } from './kitchen-contract.mjs'
import { assertMealEndWorld, mealSaveView } from './meal-contract.mjs'

/** Adapt the same 003 handoff predicate to the chapter's live recorder. */
export function readContinuousKitchenHandoff(engine) {
  const { final } = window.__readErrandStatus()
  if (!final) return { final: null }
  const state = window.__rfWorld?.script?.entityState
  const persistent =
    engine === 'game'
      ? { e19: final.persistent.e19, e56: final.actors.e56 }
      : { e19: { state: state?.s001?.e19 }, e56: { state: state?.s003?.e56 } }
  return { final: { scene: final.scene, control: final.routeReady, persistent } }
}

/** Require 004's native attendant return and a draw in the same visit before leaving. */
export function readContinuousAttendantReturn({ engine, after }) {
  const { final } = window.__readErrandStatus()
  const attendant = final?.actors.e26
  const position = engine === 'game' ? [1328, 1048] : [107, 24, 0]
  const atTarget = (state) =>
    state?.visible &&
    state.facing === 'left' &&
    position.every((coordinate, index) => state.position[index] === coordinate)
  if (final?.scene !== 's001' || !final.routeReady || !atTarget(attendant)) return null
  if (engine === 'game' && attendant.autoIp !== 543) return null
  const { causes, events, worldRenders, errors, overflow } = window.__readErrandNpcTrace(['e26'])
  if (overflow || errors.length) throw new Error('attendant return recording failed')
  const paint = worldRenders.at(-1)
  if (paint?.scene !== 's001' || paint.order <= after) return null
  const sameVisit = (event) => event.scene === paint.scene && event.sceneVisit === paint.sceneVisit
  const rendered = events.findLast(
    (event) =>
      event.kind === 'actor-render' &&
      event.id === 'e26' &&
      sameVisit(event) &&
      event.throughRenderId === paint.renderId &&
      atTarget(event.state) &&
      event.state.drawStatus === 'drawn' &&
      event.state.frame === 3,
  )
  if (!rendered) return null
  const start =
    engine === 'reforge' &&
    causes.findLast(
      (event) =>
        event.phase === 'run-started' &&
        event.order > after &&
        sameVisit(event) &&
        event.author?.entity === 'e26' &&
        event.author.channel === 'auto' &&
        event.author.behavior === 'legacy-003',
    )
  const terminal = causes.findLast(
    (event) =>
      sameVisit(event) &&
      event.order > after &&
      event.order < paint.order &&
      (engine === 'game'
        ? event.phase === 'auto-step' && event.actor === 26 && event.after?.ip === 543
        : start &&
          event.phase === 'run-ended' &&
          event.runId === start.runId &&
          event.aborted === false),
  )
  return terminal ? { paint, terminal: terminal.order, actor: rendered.state } : null
}

/** Reuse the standalone story oracle against live, detached state; never create a save slot. */
export function assertContinuousWorldCheckpoint({
  fragment,
  engine,
  payload,
  predecessor,
  contract,
}) {
  if (fragment === '001') {
    if (engine === 'game') {
      assert.equal(payload.gs.wNumScene, 2)
      assert.deepEqual(payload.gs.party, { x: 1344, y: 288, facing: 'down' })
      assert.equal(payload.gs.dwCash, 0)
      assert.deepEqual(payload.gs.partyMembers, [0])
    } else {
      assert.deepEqual(payload.position, {
        sceneId: 's001',
        col: 60,
        row: -24,
        height: 0,
        facing: 'down',
      })
      assert.equal(payload.world.money, 0)
      assert.deepEqual(
        payload.world.party.map((actor) => actor.id),
        ['li-xiaoyao'],
      )
    }
  } else if (fragment === '002') assertInnStoryHandoff(payload, engine)
  else if (fragment === '003') assertKitchenStoryEnd(payload, engine, predecessor, contract)
  else if (fragment === '004' || fragment === '005') {
    const view = engine === 'game' ? mealSaveView(payload, engine) : payload
    if (fragment === '004') assertMealEndWorld(view, engine)
    else assertErrandEndWorld(view, engine)
  } else assert.equal(fragment, '006', 'unknown story checkpoint')
}

/** The independent final world is the endpoint, not the last route sampling record. */
export function assertRecordedStoryEndpoint(state, engine, report) {
  if (report.fragment === '001') return // Fixed opening handoff is checked by the world oracle.
  const world = report.storyEndWorld ?? report.endWorld
  assert(world, `missing independent ${report.fragment} final world`)
  if (report.fragment === '006') {
    assertBoatStoryEnd(state, engine)
    assert.equal(world.controlReturned, true, 'independent 006 control return is missing')
    assert.deepEqual(world.arrivalDialogue, [], 'independent 006 arrival dialogue is unfinished')
  }
  const party = engine === 'game' ? (world.party ?? world.position?.pos) : world.position
  assert(party, 'missing independent final party')
  const pos = party.pos ?? party
  const expected = engine === 'game' ? [pos.x, pos.y] : [pos.col, pos.row, pos.height]
  assert(expected.every(Number.isFinite), 'invalid independent final position')
  assert.deepEqual(
    state.position,
    expected,
    `continuous ${report.fragment} final position differs from independent run`,
  )
  if (party.facing !== undefined)
    assert.equal(
      engine === 'game' ? state.facing : state.runtime?.facing,
      party.facing,
      `continuous ${report.fragment} final facing differs from independent run`,
    )
}

// Only these drivers publish *already converted* grid pairs. In particular,
// 018 returns its native action observation, even between two grid-pair drivers.
const gridPairDrivers = new Set(['017', '019', '020', '021', '022', '023', '024'])
const gridTripleDrivers = new Set(['004', '005', '006'])

/** Bind the driver's exact coordinate representation to its detached native world. */
export function assertContinuousEndpoint({ engine, fragment, world, endWorld, state }) {
  assert(engine === 'game' || engine === 'reforge', 'unknown chapter engine')
  const game = engine === 'game'
  const actor = game ? world.gs.party : world.position
  assert(
    game
      ? Number.isSafeInteger(world.gs.wNumScene) && world.gs.wNumScene > 0
      : typeof actor.sceneId === 'string' && actor.sceneId.length > 0,
    'missing native scene',
  )
  assert(['up', 'down', 'left', 'right'].includes(actor.facing), 'missing or invalid native facing')
  const scene = game ? `s${String(world.gs.wNumScene - 1).padStart(3, '0')}` : actor.sceneId
  const native = game ? [actor.x, actor.y] : [actor.col, actor.row, actor.height]
  assert(native.every(Number.isFinite), 'missing exact end positions')
  const position = canonicalPosition(native)
  let expected = native
  if (gridPairDrivers.has(fragment)) expected = position
  else if (game && gridTripleDrivers.has(fragment)) expected = [...position, 0]
  else if (!game && fragment === '001')
    expected = { col: actor.col, row: actor.row, height: actor.height }
  assert.deepEqual(
    [endWorld.scene, endWorld.position, endWorld.facing],
    [scene, expected, actor.facing],
    `${engine} ${fragment} stage end differs from native detached world`,
  )
  assert.deepEqual(
    [state.scene, state.position, state.facing ?? state.runtime?.facing],
    [game ? world.gs.wNumScene : scene, native, actor.facing],
    `${engine} ${fragment} terminal control observation differs from the captured world`,
  )
  return { scene, position, facing: actor.facing }
}
