import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { sha256 } from './browser-journey.mjs'
import { validatePredecessor } from './inn-contract.mjs'
import {
  assertKitchenEndPayload,
  kitchenArguments,
  validateKitchenPredecessor,
} from './kitchen-contract.mjs'
import { reforgeSaveWorld } from './reforge-save-world.mjs'

test('003 CLI requires the 002 report option for each engine and rejects scene controls', () => {
  assert.throws(() => kitchenArguments([]), /required --from/)
  assert.throws(
    () => kitchenArguments(['--from', 'x', '--headed', '--headless']),
    /one browser mode/,
  )
  assert.throws(() => kitchenArguments(['--scene', 's001']), /unknown argument/)
  assert.throws(() => kitchenArguments(['--game-report', 'x'], true), /required --reforge-report/)
})
test('002 predecessor admission rejects fake bytes, wrong story, missing restore and old versions; 001 admission stays strict', () => {
  const payload = {
    version: 12,
    contentVersion: 23,
    projectId: 'pal',
    position: { sceneId: 's003' },
    world: {
      money: 500,
      party: [{ id: 'li-xiaoyao' }],
      script: {
        flags: {},
        vars: {},
        entityState: { s003: { e59: 0, e60: 0, e61: 0 }, s001: { e24: 2, e25: 2, e26: 2 } },
        behaviors: {
          entities: {
            s003: {
              e56: {
                trigger: { selection: { kind: 'use', value: 'greet-after-guests' } },
                triggerActivation: { kind: 'use', value: { on: 'touch', range: 2 } },
                auto: { selection: { kind: 'use', value: 'legacy-006' } },
              },
            },
          },
        },
      },
    },
  }
  const bytes = JSON.stringify(payload),
    report = {
      status: 'passed',
      profile: 'verify',
      name: 'reforge-002',
      fragment: '002',
      engine: 'reforge',
      revision: 'a'.repeat(40),
      core: { status: 'passed' },
      route: { status: 'passed' },
      choreography: { status: 'passed' },
      endWorld: reforgeSaveWorld(payload),
      restoredWorld: reforgeSaveWorld(payload),
      endWorldHash: sha256(JSON.stringify(reforgeSaveWorld(payload))),
      restoredWorldHash: sha256(JSON.stringify(reforgeSaveWorld(payload))),
      endFrame: { width: 320, height: 200, nonBlack: 50000, sha256: 'b'.repeat(64) },
      restoredFrame: { width: 320, height: 200, nonBlack: 50000, sha256: 'b'.repeat(64) },
      checkpoint: { path: '002.end.save.json', sha256: sha256(bytes) },
    }
  assert.equal(validateKitchenPredecessor(report, payload, 'reforge', bytes).sha256, sha256(bytes))
  for (const [change, reason] of [
    [{ status: 'failed' }, /predecessor did not pass/],
    [{ fragment: '001' }, /wrong predecessor fragment/],
    [{ engine: 'game' }, /wrong predecessor engine/],
    [{ restoredWorldHash: 'c'.repeat(64) }, /restore not verified/],
    [{ restoredFrame: undefined }, /missing 002 actual restore canvas/],
    [
      { restoredFrame: { ...report.restoredFrame, sha256: 'c'.repeat(64) } },
      /actual restored canvas differs/,
    ],
    [{ endFrame: { ...report.endFrame, nonBlack: 0 } }, /actual canvas was black/],
    [{ endWorld: { ...report.endWorld, position: { sceneId: 's001' } } }, /end world hash differs/],
  ])
    assert.throws(
      () => validateKitchenPredecessor({ ...report, ...change }, payload, 'reforge', bytes),
      reason,
    )
  assert.throws(
    () => validateKitchenPredecessor(report, payload, 'reforge', `${bytes} `),
    /bytes differ/,
  )
  for (const [key, actual, expected] of [
    ['version', 8, 12],
    ['contentVersion', 22, 23],
  ]) {
    const older = { ...payload, [key]: actual }
    const original = JSON.stringify(older)
    const bound = { ...report, checkpoint: { ...report.checkpoint, sha256: sha256(original) } }
    assert.throws(() => validateKitchenPredecessor(bound, older, 'reforge', original), {
      actual,
      expected,
    })
  }
  assert.throws(() => validatePredecessor(report, payload, 'reforge', bytes), /wrong predecessor/)
  const altered = structuredClone(payload)
  altered.world.script.vars.extra = 1
  const alteredBytes = JSON.stringify(altered)
  assert.throws(
    () =>
      validateKitchenPredecessor(
        {
          ...report,
          checkpoint: { ...report.checkpoint, sha256: sha256(alteredBytes) },
        },
        altered,
        'reforge',
        alteredBytes,
      ),
    /checkpoint differs from actual end world/,
  )
  const late = structuredClone(payload)
  late.world.script.behaviors.entities.s003.e56.trigger.selection.value = 'legacy-001'
  const lateBytes = JSON.stringify(late),
    lateWorld = reforgeSaveWorld(late)
  assert.throws(
    () =>
      validateKitchenPredecessor(
        {
          ...report,
          endWorld: lateWorld,
          restoredWorld: structuredClone(lateWorld),
          endWorldHash: sha256(JSON.stringify(lateWorld)),
          restoredWorldHash: sha256(JSON.stringify(lateWorld)),
          checkpoint: { ...report.checkpoint, sha256: sha256(lateBytes) },
        },
        late,
        'reforge',
        lateBytes,
      ),
    /must select first-day/,
  )
})
test('002 game admission binds the persistent save fields to actual end/restore, not only updated SHA', () => {
  const gs = {
    wNumScene: 4,
    dwCash: 500,
    party: { x: 1000, y: 1000, facing: 'down' },
    partyMembers: [0],
    PlayerRolesRuntime: { rgwSpriteNum: [2] },
    inventory: [],
    rgScene: [],
    rgObject: [],
    rgEventObject: [],
    allEventObjects: [19, 20, 24, 25, 26, 56, 59, 60, 61, 62].map((id) => ({
      id,
      x: 1,
      y: 1,
      sState: [24, 25, 26, 56, 62].includes(id) ? 2 : 0,
      triggerLabel: { 19: 'L_557', 20: 'L_579', 56: 'L_355', 62: 'L_601' }[id] ?? `L_${id}`,
      triggerMode: id === 56 ? 6 : 1,
    })),
  }
  const payload = { format: 'type-pal-save', gs },
    bytes = JSON.stringify(payload)
  const endWorld = {
    scene: gs.wNumScene,
    party: gs.party,
    members: gs.partyMembers,
    roles: gs.PlayerRolesRuntime,
    cash: gs.dwCash,
    inventory: gs.inventory,
    scenes: gs.rgScene,
    objects: gs.rgObject,
    eventObjects: gs.rgEventObject,
    actors: gs.allEventObjects,
  }
  const frame = { width: 320, height: 200, nonBlack: 50000, sha256: 'b'.repeat(64) }
  const report = {
    status: 'passed',
    fragment: '002',
    engine: 'game',
    name: 'game-002',
    revision: 'a'.repeat(40),
    core: { status: 'passed' },
    route: { status: 'passed' },
    choreography: { status: 'passed' },
    endWorld,
    restoredWorld: structuredClone(endWorld),
    endWorldHash: sha256(JSON.stringify(endWorld)),
    restoredWorldHash: sha256(JSON.stringify(endWorld)),
    endFrame: frame,
    restoredFrame: frame,
    checkpoint: { path: '002.end.save.json', sha256: sha256(bytes) },
  }
  validateKitchenPredecessor(report, payload, 'game', bytes)
  const altered = structuredClone(payload)
  altered.gs.allEventObjects[0].triggerResume = { ip: 19 }
  const alteredBytes = JSON.stringify(altered)
  assert.throws(
    () =>
      validateKitchenPredecessor(
        {
          ...report,
          checkpoint: { ...report.checkpoint, sha256: sha256(alteredBytes) },
        },
        altered,
        'game',
        alteredBytes,
      ),
    /checkpoint differs from actual end world/,
  )
})
// Only the persisted fields used by the handoff. The actual behaviors come from the PAL project.
function kitchenHandoff() {
  const scene = JSON.parse(
    readFileSync(new URL('../../projects/pal/content/scenes/s001.json', import.meta.url), 'utf8'),
  )
  const contract = { scenes: { s001: scene } }
  const payload = {
    version: 12,
    contentVersion: 23,
    position: { sceneId: 's001' },
    world: {
      money: 500,
      inventory: [],
      party: [{ id: 'li-xiaoyao', template: 'li-xiaoyao' }],
      script: {
        flags: {},
        vars: {},
        entityState: {
          s001: { e19: 2, e20: 1, e24: 2, e25: 2, e26: 2 },
          s003: { e56: 0, e59: 0, e60: 0, e61: 0 },
        },
        behaviors: {
          entities: {
            s001: {
              e19: {
                trigger: {
                  selection: { kind: 'use', value: 'serve-guests' },
                  cursor: { behavior: 'serve-guests', at: { kind: 'stage', stage: 'initial' } },
                },
              },
              e20: { trigger: { selection: { kind: 'use', value: 'take-dishes' } } },
            },
          },
        },
      },
    },
  }
  const predecessor = {
    world: {
      party: structuredClone(payload.world.party),
      inventory: [],
      script: { flags: {}, vars: {} },
    },
  }

  const behavior = (id, key) => scene.entities.find((e) => e.id === id).behaviors.trigger[key].flow
  const check = () => assertKitchenEndPayload(payload, 'reforge', predecessor, contract)
  check()
  return {
    payload,
    check,
    aunt: behavior('e19', 'serve-guests'),
    dish: behavior('e20', 'take-dishes'),
  }
}

test('003 serving instruction follows the saved stage of the selected aunt behavior', () => {
  const { aunt, payload, check } = kitchenHandoff()
  const cursor = payload.world.script.behaviors.entities.s001.e19.trigger.cursor
  aunt.stages.push({ id: 'pause', body: [{ kind: 'wait', ms: 100 }] })
  aunt.initial = 'pause'
  check()
  cursor.at.stage = 'pause'
  assert.throws(check, /serving instruction/)
})
test('003 pickup must be available in the initial stage, even if another stage has the right commands', () => {
  const { dish, check } = kitchenHandoff()
  dish.stages.push({ id: 'pause', body: [{ kind: 'wait', ms: 100 }] })
  check()
  dish.initial = 'pause'
  assert.throws(check, /placeholder/)
})
test('003 the pickup must persist the carrying sprite and hide the dish', () => {
  for (const [kind, reason] of [
    ['setActorAppearance', /persistent pickup/],
    ['setEntityState', /hide the dish/],
  ]) {
    const { dish, check } = kitchenHandoff()
    const stage = dish.stages.find((stage) => stage.id === dish.initial)
    stage.body = stage.body.filter((command) => command.kind !== kind)
    assert.throws(check, reason)
  }
})
test('003 projection preserves the party before pickup, ignoring absent optional values', () => {
  const { payload, check } = kitchenHandoff()
  payload.world.party[0].extraPoisonRes = undefined
  payload.world.party[0].extraStatuses = undefined
  check()
  payload.world.party[0].portrait = 'different'
  assert.throws(check, /changed persistent party/)
})
test('003 no early pickup, reward, inventory change or dish activation', () => {
  for (const [corrupt, reason] of [
    [
      (world) => {
        world.party[0].appearance = { spriteId: 'sprite-208' }
      },
      /changed persistent party/,
    ],
    [
      (world) => {
        world.money = 499
      },
      { actual: 499, expected: 500 },
    ],
    [
      (world) => {
        world.inventory = [{ itemId: '272', count: 1 }]
      },
      /inventory changed/,
    ],
    [
      (world) => {
        world.script.entityState.s001.e20 = 0
      },
      { actual: 0, expected: 1 },
    ],
    [
      (world) => {
        world.script.behaviors.entities.s001.e20.trigger.cursor = {
          behavior: 'take-dishes',
          at: { kind: 'stage', stage: 'initial' },
        }
      },
      /already activated/,
    ],
  ]) {
    const { payload, check } = kitchenHandoff()
    corrupt(payload.world)
    assert.throws(check, reason)
  }
})
