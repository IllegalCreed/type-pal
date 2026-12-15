import assert from 'node:assert/strict'
import test from 'node:test'
import { sha256 } from './browser-journey.mjs'
import { validatePredecessor } from './inn-contract.mjs'

// Only the world fields consumed by the 001 -> 002 handoff. The digest covers
// the checkpoint's projection, independently of the SHA of the serialized save.
const digest = (value) => sha256(JSON.stringify(value))
function admission(engine) {
  const game = engine === 'game'
  const party = { x: 1344, y: 288, facing: 'down' }
  const roles = { rgwHP: [150], rgwLevel: [1] }
  const payload = game
    ? {
        format: 'type-pal-save',
        gs: {
          wNumScene: 2,
          party,
          dwCash: 0,
          partyMembers: [0],
          PlayerRolesRuntime: roles,
          inventory: [],
          rgScene: [],
          rgObject: [],
          rgEventObject: [],
          allEventObjects: [],
        },
      }
    : {
        version: 12,
        contentVersion: 23,
        projectId: 'pal',
        position: { sceneId: 's001', pos: { col: 60, height: 0, row: -24 }, facing: 'down' },
        world: { money: 0, party: [{ id: 'li-xiaoyao', hp: 150 }], skillUseCounts: {} },
      }
  const sha = game
    ? digest({
        scene: 2,
        party,
        members: [0],
        roles,
        cash: 0,
        inventory: [],
        scenes: [],
        objects: [],
        eventObjects: [],
        actors: [],
      })
    : digest(payload)
  const summary = {
    sha256: sha,
    scene: 2,
    party,
    members: [0],
    cash: 0,
    inventory: [],
    levels: [1],
    hp: [150],
    persistentActors: 0,
  }
  const frame = { width: 320, height: 200, nonBlack: 50000, sha256: 'b'.repeat(64) }
  const report = {
    name: `${engine}-001`,
    fragment: '001',
    profile: 'verify',
    engine: game ? 'phase1-game' : 'reforge',
    status: 'passed',
    revision: 'a'.repeat(40),
    checkpoint: { path: '001.end.save.json', sha256: digest(payload) },
    timing: { status: 'passed' },
    matrixVerdict: { status: 'passed' },
    endFrame: frame,
    restoredFrame: { ...frame },
    ...(game
      ? { endWorld: summary, restoredWorld: structuredClone(summary) }
      : { endWorldHash: sha, restoredWorldHash: sha }),
  }
  const bytes = JSON.stringify(payload)
  const verify = (change = {}, value = payload, data = bytes) =>
    validatePredecessor({ ...report, ...change }, value, engine, data)
  assert.equal(verify().sha256, sha256(bytes))
  const rebind = (value) =>
    verify(
      { checkpoint: { ...report.checkpoint, sha256: digest(value) } },
      value,
      JSON.stringify(value),
    )
  return { verify, rebind, payload }
}

test('002 requires a passed 001 verification for the matching engine and checkpoint bytes', () => {
  for (const engine of ['game', 'reforge']) {
    const { verify, payload } = admission(engine)
    assert.throws(() => verify({ status: 'failed' }), /did not pass/)
    assert.throws(() => verify({}, payload, `${JSON.stringify(payload)} `), /bytes differ/)
    for (const change of [
      { name: `${engine}-002` },
      { fragment: '002' },
      { engine: engine === 'game' ? 'reforge' : 'phase1-game' },
    ])
      assert.throws(() => verify(change), /wrong predecessor/)
  }
})
test('002 requires both restored worlds and the two matching rendered frames', () => {
  for (const engine of ['game', 'reforge']) {
    const { verify } = admission(engine)
    assert.throws(() => verify({ endFrame: undefined }), /restored canvas/)
    assert.throws(() => verify({ restoredFrame: undefined }), /restored canvas/)
    assert.throws(
      () =>
        verify(engine === 'game' ? { restoredWorld: undefined } : { restoredWorldHash: undefined }),
      /restore differs/,
    )
  }
})
for (const engine of ['game', 'reforge']) {
  test(`002 rebinding the ${engine} checkpoint SHA cannot legitimize modified HP`, () => {
    const { rebind, payload } = admission(engine)
    if (engine === 'game') payload.gs.PlayerRolesRuntime.rgwHP[0]--
    else payload.world.party[0].hp--
    assert.throws(() => rebind(payload), /actual end world/)
  })
}
test('002 checks the opening cash and both Reforge version fields on the bound bytes', () => {
  const game = admission('game')
  game.payload.gs.dwCash = 500
  assert.throws(() => game.rebind(game.payload), { actual: 500, expected: 0 })
  const rf = admission('reforge')
  for (const [key, actual, expected] of [
    ['version', 8, 12],
    ['contentVersion', 22, 23],
  ]) {
    assert.throws(() => rf.rebind({ ...rf.payload, [key]: actual }), { actual, expected })
  }
})
