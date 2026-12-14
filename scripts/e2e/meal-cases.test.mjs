import assert from 'node:assert/strict'
import test from 'node:test'
import { sha256 } from './browser-journey.mjs'
import {
  assertMealCaseReport,
  assertMealSuite,
  MEAL_ROWS,
  mealArguments,
  mealCasePlan,
} from './meal-contract.mjs'

test('004 defaults to uninterrupted story; explicit specialist cases cannot weaken full coverage', () => {
  assert.equal(mealArguments(['--from', 'genuine003']).case, 'story')
  const story = mealCasePlan('story'),
    items = mealCasePlan('items'),
    saves = mealCasePlan('saves')
  assert.equal(story.holdAunt, false)
  assert.equal(story.saveRestore, false)
  assert.equal(story.itemChecks, false)
  assert.equal(story.gift, true)
  assert.equal(items.itemChecks, true)
  assert.equal(items.gift, false)
  assert.equal(items.saveRestore, false)
  assert.equal(saves.itemChecks, false)
  assert.equal(saves.holdAunt, true)
  assert.equal(saves.saveRestore, true)
  assert.equal(saves.gift, true)
  for (const [args, expected] of [
    [['--from', '003', '--case', 'all'], /unknown 004 case/],
    [['--from', '003', '--case', 'story', '--case', 'items'], /one single-engine case/],
    [
      ['--from', '003', '--expect-stationary-no-gift'],
      /unknown argument --expect-stationary-no-gift/,
    ],
    [['--from', '003', '--baseline', 'previous'], /unknown argument --baseline/],
    [['--game-report', 'g', '--reforge-report', 'r', '--case', 'story'], /both requires all six/],
  ])
    assert.throws(() => mealArguments(args, args.includes('--game-report')), expected)
})

const receipt = (engine, caseName) => {
  const plan = mealCasePlan(caseName)
  const world =
    engine === 'game'
      ? {
          scene: 4,
          cash: 500,
          inventory: [],
          roles: { rgwSpriteNum: [2] },
          actors: [15, 16, 20, 62]
            .map((id) => ({ id, sState: 0 }))
            .concat({ id: 19, triggerLabel: 'L_741' }),
        }
      : {
          position: { sceneId: 's003' },
          world: {
            money: 500,
            inventory: [],
            party: [{ appearance: { spriteId: 'li-xiaoyao' } }],
            script: {
              entityState: { s001: { e15: 0, e16: 0, e20: 0 }, s003: { e62: 0 } },
              behaviors: {
                entities: {
                  s001: { e19: { trigger: { selection: { value: 'c8-74bc98f07f8e' } } } },
                },
              },
            },
          },
        }
  const carried = structuredClone(world)
  if (engine === 'game') carried.roles.rgwSpriteNum[0] = 208
  else carried.world.party[0].appearance.spriteId = 'sprite-208'
  const frame = { width: 320, height: 200, nonBlack: 40000, sha256: '1'.repeat(64) }
  const restored = (value) => ({
    endWorld: value,
    restoredWorld: structuredClone(value),
    endWorldHash: sha256(JSON.stringify(value)),
    restoredWorldHash: sha256(JSON.stringify(value)),
    endFrame: frame,
    restoredFrame: frame,
  })
  return {
    fragment: '004',
    engine,
    case: caseName,
    name: `${engine}-004-${caseName}`,
    scope: plan.scope,
    kind: 'verify',
    status: 'passed',
    sourceHashesStable: true,
    revision: 'a'.repeat(40),
    errors: [],
    warnings: [],
    predecessor: {
      report: `/${engine}/003/report.json`,
      revision: 'b'.repeat(40),
      sha256: 'c'.repeat(64),
    },
    core: {
      status: 'passed',
      rows: plan.rows.map((id) => `dlg.${id}`),
      sourceHashes: { 'source.ts': 'd'.repeat(64) },
    },
    route: { status: 'passed' },
    storyEndControl: true,
    checks: {
      pickup: 'passed',
      serve: 'passed',
      ...(plan.itemChecks
        ? { cancel: 'passed', invalidUse: 'passed' }
        : { gift: 'passed', end: 'passed' }),
      ...(plan.saveRestore ? { pose: 'passed', carryRestore: 'passed', endRestore: 'passed' } : {}),
    },
    contexts: Array.from({ length: plan.saveRestore ? 3 : 1 }, () => ({ initialDatabases: [] })),
    ...(plan.saveRestore
      ? {
          checkpoint: { path: '004.end.save.json', sha256: 'e'.repeat(64) },
          carryCheckpoint: { path: '004.carry.save.json', ...restored(carried) },
          ...restored(world),
          pickupPoseHold: { durationMs: 3100 },
        }
      : caseName === 'story'
        ? {
            storyEndControl: true,
            storyEndWorld: world,
            storyEndWorldHash: sha256(JSON.stringify(world)),
            endFrame: frame,
          }
        : { cancelUse: { dispatches: 0 }, invalidUse: { dispatches: 1 } }),
  }
}
test('004 suite requires six distinct current case receipts, not two story passed labels', () => {
  const reports = ['game', 'reforge'].flatMap((engine) =>
    ['story', 'items', 'saves'].map((c) => receipt(engine, c)),
  )
  assertMealSuite(reports)
  assert.throws(() => assertMealSuite(reports.filter((r) => r.case === 'story')), /six/)
  for (const [expected, corrupt] of [
    [
      /duplicate\/missing 004 case/,
      (r) => {
        r[2] = structuredClone(r[0])
      },
    ],
    [
      /unknown 004 case/,
      (r) => {
        delete r[0].case
      },
    ],
    [
      /wrong 004 case scope/,
      (r) => {
        r[1].scope = r[0].scope
      },
    ],
    [
      /004 cancel not verified/,
      (r) => {
        r[1].checks.cancel = 'not-run'
      },
    ],
    [
      /different genuine 003 predecessors/,
      (r) => {
        r[4].predecessor.sha256 = '2'.repeat(64)
      },
    ],
    [
      /different genuine 003 predecessors/,
      (r) => {
        r[4].predecessor.report = '/other/003/report.json'
      },
    ],
    [
      /ran different sources/,
      (r) => {
        r[4].core.sourceHashes['source.ts'] = '2'.repeat(64)
      },
    ],
    [
      /ran different revisions/,
      (r) => {
        r[4].revision = '2'.repeat(40)
      },
    ],
    [
      /cannot claim persistence coverage/,
      (r) => {
        r[0].checkpoint = { path: '004.end.save.json' }
      },
    ],
    [
      /restored world hash mismatch/,
      (r) => {
        r[5].restoredWorld.world.money = 2
      },
    ],
    [
      /dialogue rows differ/,
      (r) => {
        r[5].core.rows = MEAL_ROWS.slice(0, 15).map((id) => `dlg.${id}`)
      },
    ],
    [
      /004 engine errors/,
      (r) => {
        r[0].errors = ['unobserved move']
      },
    ],
  ]) {
    const bad = structuredClone(reports)
    corrupt(bad)
    assert.throws(() => assertMealSuite(bad), expected)
  }
  assertMealCaseReport(receipt('game', 'story'))
})

test('004 restore requires the original canvas at both the carry and terminal saves', () => {
  const end = receipt('game', 'saves')
  delete end.endFrame
  assert.throws(() => assertMealCaseReport(end), /restore canvas/)
  const carry = receipt('reforge', 'saves')
  delete carry.carryCheckpoint.endFrame
  assert.throws(() => assertMealCaseReport(carry), /restore canvas/)
})

test('004 retains browser advisories verbatim without confusing them with engine errors or static diagnostics', () => {
  const report = receipt('reforge', 'story')
  report.warnings = [
    'Failed to load resource: the server responded with a status of 404 (Not Found)',
    'Canvas2D: Multiple readback operations using getImageData are faster with the willReadFrequently attribute set to true. See: https://html.spec.whatwg.org/multipage/canvas.html#concept-canvas-will-read-frequently',
  ]
  const before = structuredClone(report)
  assertMealCaseReport(report)
  assert.deepEqual(report, before, 'receipt validator must not erase or rewrite advisories')
  for (const warnings of [undefined, {}, 'Canvas2D advisory'])
    assert.throws(() => assertMealCaseReport({ ...report, warnings }), /warnings.*array/)
  assert.throws(
    () => assertMealCaseReport({ ...report, errors: ['[script] actual engine failure'] }),
    /004 engine errors/,
  )
  assert.throws(() => assertMealCaseReport({ ...report, scope: 'unverified scope' }), /scope/)
})
