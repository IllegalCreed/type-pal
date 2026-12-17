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

function observeMaze() {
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
  return browser
}

test('maze statue and party draws retain native sprite selection across two paints', async () => {
  const browser = observeMaze()
  const statue = {
    id: 241,
    x: 576,
    y: 976,
    sState: 2,
    spriteNum: 66,
    scriptedFrame: 2,
    facing: 'down',
  }
  // The first e241 draw in the recorded approach sits above the camera's top edge.
  const gs = {
    wNumScene: 18,
    frameNum: 4512,
    partyLeaderSpriteId: 2,
    party: { x: 688, y: 1096, facing: 'up' },
    npcs: [statue],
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
  const party = select(gs.party, 2, 8, 1, 4)
  const packet = () => {
    const draw = completedWorldDraw({ engine: 'game', actors: { e241, party } })
    draw.view.camera = { x: 528, y: 984 }
    return draw
  }
  browser.__errandGame(gs, 'render:world', packet())
  browser.__errandGame(gs, 'render:world', packet())
  const trace = structuredClone(browser.__fairyMazeGameArchive())
  assertFairyMazeGameFreshTrace(trace)
  assert.deepEqual(
    trace.events
      .filter(({ kind }) => kind === 'ready')
      .map(({ scene, position, sceneVisit }) => [scene, position, sceneVisit]),
    [['s017', [688, 1096], 1]],
  )
  for (const [id, sprite] of [
    ['e241', 66],
    ['party', 2],
  ]) {
    const records = trace.events.filter(({ id: actor }) => actor === id)
    assert.deepEqual(
      records.map(({ kind }) => kind),
      ['actor', 'actor-render'],
      id,
    )
    const [committed, rendered] = records
    assert.equal(committed.source, 'commit:scene-materialized')
    assert.equal(committed.state.sprite, sprite)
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

  browser.__errandGame(gs, 'render:world')
  const missingPass = structuredClone(browser.__fairyMazeGameArchive())
  assert.throws(() => assertFairyMazeGameTrace(missingPass), /observer error/)
  assert.match(missingPass.errors.at(-1), /missing completed world draw pass/)
})

test('e243 retains the committed rider before movement and the separate dismount footpoint', () => {
  const browser = observeMaze()
  const raft = { id: 243, x: 944, y: 888 }
  const gs = {
    wNumScene: 18,
    frameNum: 6326,
    partyLeaderSpriteId: 2,
    party: { x: 944, y: 888, facing: 'left' },
    npcs: [raft],
  }
  browser.__errandGameRestored(gs)
  browser.__errandGame(gs, 'commit:scene-materialized')
  gs.eventCursor = { triggerOwnerId: 243, ip: 4055 }
  // Each half-cell on the first crossing advances the party and the raft together.
  for (let step = 1; step <= 10; step++) {
    gs.frameNum++
    raft.x -= 8
    raft.y -= 4
    gs.party.x = raft.x
    gs.party.y = raft.y
    browser.__errandGame(gs, 'commit:partyRideEventObject')
  }
  // The first step off the raft occurs in the last ride tick.
  gs.eventCursor.ip = 4056
  gs.party.x = 856
  gs.party.y = 844
  browser.__errandGame(gs, 'commit:partyWalkTo')
  const moved = structuredClone(browser.__fairyMazeGameArchive())
  assert.throws(
    () => assertFairyMazeGameFreshTrace(moved),
    /changed an actor after its native initial state/,
  )
  const { events } = moved
  const rideIndex = events.findIndex(({ kind }) => kind === 'raft-motion')
  assert(rideIndex > 0, 'missing e243 ride')
  const rider = events[rideIndex - 1]
  assert.equal(rider.id, 'party')
  assert.equal(rider.source, 'commit:partyRideEventObject')
  assert.equal(rider.order + 1, events[rideIndex].order)
  const samples = events.filter(({ kind }) => kind === 'raft-motion')
  assert.equal(samples.length, 11)
  const endpoints = [samples[0], samples.at(-1)]
  assert.deepEqual(
    endpoints.map(({ tick, owner, ip, party, raft }) => [tick, owner, ip, party, raft]),
    [
      [6327, 243, 4055, [936, 884], [936, 884]],
      [6336, 243, 4056, [856, 844], [864, 848]],
    ],
  )
})

test('e262 first records frame zero on activation, then retains only changes', () => {
  const browser = observeMaze()
  const floor = { id: 262, sState: 0, scriptedFrame: 0 }
  const gs = {
    wNumScene: 18,
    frameNum: 6552,
    partyLeaderSpriteId: 2,
    party: { x: 544, y: 960, facing: 'right' },
    npcs: [floor],
  }
  browser.__errandGame(gs, 'commit:scene-materialized')
  floor.sState = 1
  for (const tick of [6553, 6554, 6556]) {
    gs.frameNum = tick
    floor.scriptedFrame = tick === 6556 ? 1 : 0
    browser.__errandGame(gs, 'commit:applyRawOpcode')
  }
  const trace = structuredClone(browser.__fairyMazeGameArchive())
  assertFairyMazeGameTrace(trace)
  assert.deepEqual(
    trace.events
      .filter(({ kind }) => kind === 'floor-frame')
      .map(({ tick, frame }) => [tick, frame]),
    [
      [6553, 0],
      [6556, 1],
    ],
  )
})
