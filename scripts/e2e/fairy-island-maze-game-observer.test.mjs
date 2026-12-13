import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { gunzipSync } from 'node:zlib'
import { parseSpriteChunk } from '../../packages/shared/src/rle.ts'
import { evidenceObserverScript } from './evidence-recorder.mjs'
import {
  assertFairyMazeGameFreshTrace,
  assertFairyMazeGameTrace,
  installFairyMazeGameObserver,
} from './fairy-island-maze-game-observer.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('008 Game binds completed statue and party frames to native states while keeping route receipts', async () => {
  const browser = vm.createContext({
    addEventListener() {},
    performance,
    structuredClone,
    TextEncoder,
    __e2eGameLeaderSprite: (gs) => gs.partyLeaderSpriteId,
    __routeGameReadiness: (gs) => ({ routeReady: !gs.eventCursor, routeDialogue: false }),
    __routeObserve() {},
  })
  vm.runInContext(evidenceObserverScript(installFairyMazeGameObserver), browser)
  const statue = { id: 241, x: 576, y: 976, sState: 2, spriteNum: 66, facing: 'down' }
  const raft = { id: 243, x: 576, y: 1152 }
  const floor = { id: 262, sState: 1, scriptedFrame: 0 }
  const gs = {
    wNumScene: 18,
    frameNum: 1,
    partyLeaderSpriteId: 2,
    party: { x: 576, y: 1152, facing: 'up' },
    npcs: [statue, raft, floor],
  }
  const select = ({ x, y, facing }, assetId, frame, drawOrder, anchorY) => {
    const path = new URL(`../../data/extracted/data/sprite/${assetId}.rle`, import.meta.url)
    const pixels = parseSpriteChunk(gunzipSync(readFileSync(path)))[frame]
    const { width, height } = pixels
    return {
      frame,
      assetId,
      drawOrder,
      facing,
      position: [x, y],
      frameResourceId: browser.__e2eRecordSpriteFrame(pixels),
      geometry: { worldRect: [x - Math.floor(width / 2), y + anchorY - height, width, height] },
    }
  }

  browser.__errandGameRestored(gs)
  browser.__errandGame(gs, 'commit:scene-materialized')
  const e241 = select(statue, 66, 2, 0, 7)
  const party = select(gs.party, 2, 6, 1, 4)
  const packet = () => completedWorldDraw({ engine: 'game', actors: { e241, party } })
  browser.__errandGame(gs, 'render:world', packet())
  browser.__errandGame(gs, 'render:world', packet())
  const trace = structuredClone(browser.__fairyMazeGameArchive())
  assertFairyMazeGameTrace(trace)
  assertFairyMazeGameFreshTrace(trace)
  assert.deepEqual(
    trace.events
      .filter(({ kind }) => kind === 'ready')
      .map(({ scene, position, sceneVisit }) => [scene, position, sceneVisit]),
    [['s017', [576, 1152], 1]],
  )
  for (const [id, sprite] of [
    ['e241', 66],
    ['party', 2],
  ]) {
    const [committed, rendered] = trace.events.filter(({ id: actor }) => actor === id)
    assert.equal(committed.kind, 'actor')
    assert.equal(committed.source, 'commit:scene-materialized')
    assert.equal(committed.state.sprite, sprite)
    assert.equal(rendered.kind, 'actor-render')
    assert.equal(rendered.renderId, trace.worldRenders[0].renderId)
    assert.equal(rendered.throughRenderId, trace.worldRenders[1].renderId)
  }

  const root = fileURLToPath(new URL('../../', import.meta.url))
  const valid = await checkSpriteResources(trace, 'game', root)
  assert.equal(valid.status, 'proved')
  assert.equal(valid.draws, 4)
  const missing = structuredClone(trace)
  delete missing.events.find(({ kind, id }) => kind === 'actor' && id === 'e241').state.sprite
  const unknown = await checkSpriteResources(missing, 'game', root)
  assert.equal(unknown.status, 'unknown')
  assert.equal(unknown.witness.rule, 'committed-sprite-resource')
  const wrong = structuredClone(trace)
  wrong.events.find(({ kind, id }) => kind === 'actor' && id === 'e241').state.sprite = 2
  const rejected = await checkSpriteResources(wrong, 'game', root)
  assert.equal(rejected.status, 'rejected')
  assert.equal(rejected.witness.rule, 'draw-resource-pixels')

  gs.eventCursor = { triggerOwnerId: 243, ip: 4000 }
  gs.party.x = raft.x = 592
  floor.scriptedFrame = 1
  browser.__errandGame(gs, 'commit:partyRideEventObject')
  const moved = structuredClone(browser.__fairyMazeGameArchive())
  assert.throws(
    () => assertFairyMazeGameFreshTrace(moved),
    /changed an actor after its native initial state/,
  )
  const { events } = moved
  const rideIndex = events.findIndex(({ kind }) => kind === 'raft-motion')
  assert.equal(events[rideIndex - 1].id, 'party')
  assert.equal(events[rideIndex - 1].source, 'commit:partyRideEventObject')
  assert.equal(events[rideIndex - 1].order + 1, events[rideIndex].order)
  assert.deepEqual(events[rideIndex].party, events[rideIndex].raft)
  assert.deepEqual(
    events.filter(({ kind }) => kind === 'floor-frame').map(({ frame }) => frame),
    [0, 1],
  )
  browser.__errandGame(gs, 'render:world')
  const missingPass = structuredClone(browser.__fairyMazeGameArchive())
  assert.throws(() => assertFairyMazeGameTrace(missingPass), /observer error/)
  assert.match(missingPass.errors.at(-1), /missing completed world draw pass/)
})
