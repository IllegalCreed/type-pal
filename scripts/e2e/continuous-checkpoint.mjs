import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'

/** The opening world has no separate final route. Check the detached world before 002. */
export function assertContinuousWorldCheckpoint({ fragment, engine, payload }) {
  assert.equal(fragment, '001')
  assert(engine === 'game' || engine === 'reforge')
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
}
/** The last guest may disappear a draw before the aunt completes her hallway action. */
export function assertInnLiveHandoff(engine, state) {
  assert(['game', 'reforge'].includes(engine), `unknown continuous engine ${engine}`)
  const actual = engine === 'game' ? state?.scene : (state?.scene ?? state?.runtime?.sceneId),
    expected = engine === 'game' ? 4 : 's003'
  assert.equal(
    actual,
    expected,
    `continuous ${engine} 002 stopped at scene ${String(actual)}; expected ${expected}`,
  )

  const trio = state?.trio ?? []
  assert.equal(trio.length, 3, `continuous ${engine} 002 missing trio state`)
  assert.deepEqual(
    trio.map((actor) => actor.id).sort(),
    ['e59', 'e60', 'e61'],
    '002 guest identities differ',
  )
  assert(
    trio.every((actor) => actor.visible === false),
    `continuous ${engine} 002 ended before all three Miao guests left the corridor`,
  )
  const actualPosition =
    engine === 'game'
      ? continuousGrid(state.position, engine)
      : [state.runtime.position.col, state.runtime.position.row]
  assert.deepEqual(
    actualPosition,
    [126, 46],
    `continuous ${engine} 002 ended at an unexpected party position; expected 126,46`,
  )
  if (engine === 'reforge') {
    const aunt = state.script?.behaviors?.entities?.s003?.e56
    assert.equal(
      aunt?.auto?.cursor?.at?.kind,
      'completed',
      'continuous reforge 002 ended before Li Daniang finished the hallway auto phase',
    )
    assert.deepEqual(
      [state.script?.entityPos?.s003?.e56?.col, state.script?.entityPos?.s003?.e56?.row],
      [137, 66],
      'continuous reforge 002 ended with a stale Li Daniang auto position',
    )
  }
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
