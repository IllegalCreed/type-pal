import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as gameOpcodeIds from '../../packages/game/src/core/script-opcode-ids.ts'
import { parseSpriteChunk } from '../../packages/shared/src/rle.ts'
import { instrumentErrandTrace } from './errand-trace-plugin.mjs'
import { installFairyPoolGameObserver } from './fairy-island-pool-game-observer.mjs'
import { islandGameObserverScript } from './island-game-observer.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { actualFunction, gameFile, source } from './trace-source-fixture.mjs'
import { installWaterMoonPalaceGameObserver } from './water-moon-palace-game-observer.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

function eventScope(eventSource) {
  return {
    ...gameOpcodeIds,
    ...Object.fromEntries(
      [...eventSource.matchAll(/export const (OP_\w+) = (0x[\da-f]+|\d+)/gu)].map((match) => [
        match[1],
        Number(match[2]),
      ]),
    ),
    applyPlayerOpcode: () => false,
    runPlayerPoisonEntrySync() {},
  }
}

test('both island Game recorders record native costume commits before any completed draw', () => {
  const bootstrapFile = 'packages/game/src/shell/bootstrap.ts'
  const bootstrap = instrumentErrandTrace(source(bootstrapFile), bootstrapFile).code
  const [installSelector] = bootstrap.match(/^globalThis\.__e2eGameLeaderSprite = .*;$/gmu)
  const installNativeSelector = new Function(
    'globalThis',
    'playerRoles',
    actualFunction(source('packages/game/src/core/game-state.ts'), 'getOverworldSpriteNum') +
      installSelector,
  )
  const eventSource = source(gameFile)
  const apply = new Function(
    'scope',
    `with(scope) {
      ${actualFunction(instrumentErrandTrace(eventSource, gameFile).code, 'applyRawOpcode')};
      return applyRawOpcode;
    }`,
  )
  const playerRoles = JSON.parse(source('data/extracted/data/player-roles.json'))
  const primary = JSON.parse(source('data/extracted/events/all.json')).segments[0].commands
  const scope = eventScope(eventSource)
  const appearanceCommands = [5243, 5334, 5451, 5479, 5491, 5560]
  for (const [install, read] of [
    [installFairyPoolGameObserver, '__fairyPoolGameArchive'],
    [installWaterMoonPalaceGameObserver, '__waterMoonGameArchive'],
  ]) {
    const host = {
      addEventListener() {},
      __routeGameReadiness: () => ({ routeReady: false, routeDialogue: false }),
      __routeObserve() {},
    }
    installNativeSelector(host, playerRoles)
    new Function('globalThis', islandGameObserverScript(install))(host)
    const gs = {
      wNumScene: 17,
      frameNum: 1,
      npcs: [],
      party: { x: 304, y: 824, facing: 'up' },
      partyMembers: [0],
      inventory: [],
      PlayerRolesRuntime: { rgwSpriteNum: [0] },
    }
    host.__errandGame(gs, 'commit:scene-ready')
    const applyRawOpcode = apply({ ...scope, globalThis: host })
    for (const address of appearanceCommands) {
      const { opcode, operands } = primary[address]
      assert.equal(opcode, 0x65)
      applyRawOpcode(gs, opcode, operands)
    }
    const log = host[read]()
    assert.deepEqual(log.errors, [])
    assert(!log.events.some(({ kind }) => kind === 'world-draw'))
    const moves = log.events.filter(({ kind, id }) => kind === 'actor' && id === 'party')
    assert.deepEqual(
      moves.map(({ state }) => state.sprite),
      [2, 361, 2, 193, 2, 193, 2],
    )
    for (const commit of moves.slice(1)) {
      assert.equal(commit.source, 'commit:applyRawOpcode')
      assert.deepEqual(commit.state.position, [304, 824])
    }
    const wrongDraw = completedWorldDraw({ engine: 'game', actors: { party: { assetId: 193 } } })
    host.__errandGame(gs, 'render:world', wrongDraw)
    assert.equal(host[read]().events.at(-1).actors.party.assetId, 193)
    assert.equal(moves.at(-1).state.sprite, 2)
    assert.equal(log.events.filter(({ kind }) => kind === 'actor').length, 7)
    assert.deepEqual(host[read]().errors, [])
    host.__errandGame(gs, 'render:world')
    assert.match(host[read]().errors[0] ?? '', /missing completed world draw pass/)
    delete host.__e2eGameLeaderSprite
    host.__errandGame(gs, 'render:world', wrongDraw)
    assert.match(host[read]().errors.at(-1), /missing native Game party sprite selection/)
  }
})

test('native boat steering leaves the primary down picture intact; real opposite frame changes drawn pixels', () => {
  const primary = JSON.parse(source('data/extracted/events/all.json')).segments[0].commands
  const eventSource = source(gameFile)
  const presentFile = 'packages/game/src/present/present.ts'
  const rendered = []
  const frames = parseSpriteChunk(
    gunzipSync(readFileSync(new URL('../../data/extracted/data/sprite/2.rle', import.meta.url))),
  ).map((frame) => ({
    ...frame,
    indices: frame.pixels,
    anchorX: Math.floor(frame.width / 2),
    anchorY: frame.height,
  }))
  const scope = {
    ...eventScope(eventSource),
    SDLPAL_DIR_TO_FACING: { 0: 'down', 1: 'left', 2: 'up', 3: 'right' },
    FACING_TO_DIRECTION: { down: 0, left: 1, up: 2, right: 3 },
    SCREEN_W: 320,
    SCREEN_H: 200,
    getSeamCoverage: () => new Uint8Array(320 * 200),
    drawTilemap() {},
    repairTilemapSeams() {},
    addCoverTileEntries() {},
    drawDialogOverlay() {},
    getPartyWalkFrames: () => 3,
    getOverworldSpriteNum: () => 2,
    computeFollowerRenderItems: () => [],
    globalThis: {
      __openingMatrixGame: (_gs, point, evidence) => {
        if (point === 'render:world') rendered.push(evidence)
      },
    },
  }
  const native = new Function(
    'scope',
    `with(scope) {
    ${actualFunction(eventSource, 'applyRawOpcode')};
    ${actualFunction(eventSource, 'partyRideEventObject')};
    ${actualFunction(source('packages/game/src/present/draw-sprite.ts'), 'drawSprite')};
    ${actualFunction(source('packages/game/src/present/framebuffer.ts'), 'createFramebuffer')};
    ${actualFunction(source(presentFile), 'pixelToScreen')};
    ${actualFunction(instrumentOpeningTrace(source(presentFile), presentFile).code, 'presentFrame')};
    return { applyRawOpcode, partyRideEventObject, presentFrame, createFramebuffer };
  }`,
  )(scope)
  const gs = {
    frameNum: 1,
    wNumScene: 6,
    npcs: [],
    party: { x: 1216, y: 1376, facing: 'up' },
    camera: { x: 1056, y: 1264 },
    partyMembers: [0],
    partyScriptedFrame: [],
    walkingFrame: { walking: true, stepFrame: 0 },
    trail: [],
    followers: [],
    wLayer: 0,
    wScreenWave: 0,
    sWaveProgression: 0,
    menuStack: [],
    shakeTime: 0,
  }
  const setter = primary[1513]
  assert.deepEqual(setter.operands, [0, 0, 0])
  native.applyRawOpcode(gs, setter.opcode, setter.operands)
  const ride = primary[1516]
  native.partyRideEventObject(gs, { x: 1184, y: 1424 }, ...ride.operands, 2)
  assert.equal(gs.party.facing, 'up')
  assert.equal(gs.partyScriptedFrame[0], 0)
  const fb = native.createFramebuffer()
  const ctx = {
    partyFrames: frames,
    npcSprites: new Map(),
    npcSpriteFrames: new Map([[2, frames]]),
  }
  native.presentFrame(fb, gs, ctx)
  assert.equal(rendered[0].actors.party.frame, 0)
  const correctPixels = new Uint8Array(fb.indices)
  gs.partyScriptedFrame[0] = 6 // Legal resource, unchanged steering, position and draw count.
  native.presentFrame(fb, gs, ctx)
  assert.equal(rendered[1].actors.party.frame, 6)
  assert.equal(rendered[1].actors.party.facing, rendered[0].actors.party.facing)
  assert.notDeepEqual(fb.indices, correctPixels)
})
test('suspending the Game frame leaves world observations untouched', () => {
  const game = 'packages/game/src/present/present.ts'
  const gamePoints = []
  const present = new Function(
    'globalThis',
    `${actualFunction(instrumentOpeningTrace(source(game), game).code, 'presentFrame')}; return presentFrame;`,
  )({
    __openingMatrixGame: (_state, point) => gamePoints.push(point),
  })
  present({}, { suspendRaf: true }, {})
  assert.deepEqual(gamePoints, [])
})

test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing', () => {
  const file = 'packages/game/src/present/present.ts'
  const raw = source(file),
    code = instrumentOpeningTrace(raw, file).code
  const rendered = [],
    draws = []
  const fallback = { width: 8, height: 8, anchorX: 4, anchorY: 8, label: 'fallback-zero' }
  const second = { width: 8, height: 8, anchorX: 4, anchorY: 8, label: 'second-actor' }
  const originalError = new Error('actual draw failed')
  const scope = {
    globalThis: {
      __openingMatrixGame: (_gs, point, evidence) => {
        if (point === 'render:world') rendered.push(evidence)
      },
    },
    FACING_TO_DIRECTION: { down: 0, left: 1, up: 2, right: 3 },
    SCREEN_W: 320,
    SCREEN_H: 200,
    getSeamCoverage: () => new Uint8Array(1),
    drawTilemap() {},
    repairTilemapSeams() {},
    getPartyWalkFrames: () => 3,
    partyFrameIndex: () => 0,
    getOverworldSpriteNum: () => undefined,
    computeFollowerRenderItems: () => [],
    addCoverTileEntries() {},
    drawDialogOverlay() {},
    drawSprite: (_fb, sprite) => {
      draws.push(sprite)
      if (scope.throwDraw && sprite === second) throw originalError
    },
    throwDraw: false,
  }
  const compile = (text) =>
    new Function(
      'scope',
      `with(scope) { ${actualFunction(raw, 'pixelToScreen')}; ${actualFunction(text, 'presentFrame')}; return presentFrame; }`,
    )(scope)
  const npc = {
    id: 56,
    x: 40,
    y: 40,
    sState: 2,
    facing: 'right',
    spriteNum: 55,
    nSpriteFrames: 3,
    scriptedFrame: 1,
  }
  const gs = {
    frameNum: 17,
    wNumScene: 4,
    npcs: [npc, { ...npc, id: 57, spriteNum: 56, x: 44, y: 42 }],
    party: { x: 10, y: 10, facing: 'down' },
    camera: { x: 0, y: 0 },
    partyMembers: [0],
    partyScriptedFrame: [],
    walkingFrame: { walking: false, stepFrame: 0 },
    trail: [],
    followers: [],
    wLayer: 0,
    wScreenWave: 0,
    sWaveProgression: 0,
    menuStack: [],
    shakeTime: 0,
  }
  const ctx = {
    partyFrames: [],
    npcSprites: new Map(),
    npcSpriteFrames: new Map([
      [55, [fallback]],
      [56, [second]],
    ]),
  }
  const fb = { width: 320, height: 200, clear() {} }
  compile(raw)(fb, structuredClone(gs), ctx)
  assert.deepEqual(draws, [fallback, second])
  draws.length = 0
  const present = compile(code)
  present(fb, gs, ctx)
  assert.deepEqual(draws, [fallback, second], 'instrumentation does not replace selected resource')
  assert.equal(rendered.length, 1)
  assert(rendered[0], 'successful real draw must provide renderer evidence')
  assert.equal(rendered[0].tick, 17)
  assert.equal(rendered[0].actors.e56.frame, 0)
  assert.equal(rendered[0].actors.e56.fallback, true)
  assert.equal(rendered[0].actors.e56.drawStatus, 'drawn')
  assert.equal(rendered[0].actors.e56.drawOrder, 0)
  assert.deepEqual(rendered[0].actors.e56.position, [40, 40])
  assert.equal(rendered[0].actors.e57.drawOrder, 1)
  assert.deepEqual(rendered[0].actors.e57.position, [44, 42])
  assert.deepEqual(Object.keys(rendered[0].actors), ['e56', 'e57'])
  assert.deepEqual(rendered[0].actors.e56.geometry, { worldRect: [36, 39, 8, 8] })
  assert.deepEqual(rendered[0].view, {
    camera: { x: 0, y: 0 },
    canvasSize: [320, 200],
    transform: [1, 0, 0, 1, 0, 0],
    pixelRounding: 'unrounded',
  })
  const offscreen = structuredClone(gs)
  offscreen.camera = { x: 500, y: 500 }
  draws.length = 0
  present(fb, offscreen, ctx)
  assert.deepEqual(draws, [], 'real Game culling skips offscreen sprite callbacks')
  assert.deepEqual(rendered[1].actors, {})
  assert.deepEqual(rendered[1].candidates.e56.geometry, { worldRect: [36, 39, 8, 8] })
  assert.equal(rendered[1].candidates.e56.frame, 0, 'culled selection is not a drawn frame')
  assert.deepEqual(rendered[1].view.camera, offscreen.camera)
  draws.length = 0
  scope.throwDraw = true
  assert.throws(
    () => present(fb, gs, ctx),
    (error) => error === originalError,
  )
  assert.equal(rendered.length, 2)
  assert.deepEqual(draws, [fallback, second], 'failure occurred after the first successful entry')
})
