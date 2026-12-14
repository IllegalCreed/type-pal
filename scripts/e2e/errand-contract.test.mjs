import assert from 'node:assert/strict'
import test from 'node:test'
import { sha256 } from './browser-journey.mjs'
import {
  assertErrandBackground,
  assertErrandCaseReport,
  assertErrandRestored,
  assertErrandSuite,
  ERRAND_GUARD_ROWS,
  ERRAND_PHASE_ROWS,
  errandArguments,
  errandCaseRows,
  errandScene,
  validateErrandPredecessor,
} from './errand-contract.mjs'

test('005 scene identity covers both village and docks, not kitchen two-scene fallback', () => {
  for (const [sid, scene] of [
    ['s001', 2],
    ['s003', 4],
    ['s004', 5],
    ['s005', 6],
  ]) {
    assert(errandScene({ scene }, 'game', sid))
    assert(errandScene({ scene: sid }, 'reforge', sid))
  }
  assert.equal(errandScene({ scene: 4 }, 'game', 's005'), false)
})
test('005 requires explicit genuine predecessor and separates specialist cases', () => {
  assert.equal(errandArguments(['--from', '/report']).case, 'story')
  for (const [args, reason] of [
    [[], /required genuine 004/],
    [['--from'], /missing --from/],
    [['--from', 'a', '--capture'], /unknown argument/],
    [['--from', 'a', '--case', 'bogus'], /unknown 005 case/],
    [['--from', 'a', '--headed', '--headless'], /choose one browser mode/],
  ])
    assert.throws(() => errandArguments(args), reason)
  for (const caseName of ['story', 'items'])
    assert.throws(
      () => validateErrandPredecessor({ case: caseName }, {}, 'game', '{}'),
      /004 saves/,
    )
  assert.throws(
    () => validateErrandPredecessor({ case: 'saves', profile: 'capture' }, {}, 'game', '{}'),
    /capture/,
  )
  assert.throws(
    () => validateErrandPredecessor({ case: 'saves', engine: 'reforge' }, {}, 'game', '{}'),
    /wrong engine/,
  )
})
test('005 original closure includes shrimp reminder, no later ZhangSi repeat in normal story', () => {
  assert(ERRAND_PHASE_ROWS.aunt.includes(223))
  assert(!errandCaseRows('story').includes('dlg.524'))
  assert(errandCaseRows('guards').includes('dlg.524'))
  assert.deepEqual(ERRAND_PHASE_ROWS.zhang, [515, 516, 517, 518, 519, 521, 522])
  assert.deepEqual(ERRAND_PHASE_ROWS.news, [282, 283, 284, 286, 288, 289, 290, 292, 293])
})
test('005 background continuation requires actual post-restore walk commits and free control', () => {
  const path = [
    [1688, 1388],
    [1684, 1390],
    [1680, 1392],
    [1676, 1394],
  ]
  const trace = {
    worldRenders: [],
    events: path.slice(1).map((position, seq) => ({
      seq,
      order: seq + 1,
      atMs: seq * 200 + 2,
      kind: 'actor',
      id: 'e83',
      scene: 's004',
      source: 'commit:npcWalkTo',
      before: { position: path[seq] },
      state: { position },
    })),
    pages: [],
    gameRestores: [{ seq: 0, order: 0, atMs: 1 }],
    restoreCommits: [],
    saveCaptures: [],
    saveCompletions: [],
    inputs: [],
    errors: [],
    overflow: false,
    final: { control: true },
  }
  const continuation = { from: path[0], to: path[3] }
  assertErrandBackground(trace, 'game', continuation)
  assertErrandBackground(trace, 'game', { from: path[0], to: path[1] })
  for (const [mutate, reason] of [
    [
      (t) => {
        for (const e of t.events) e.source = 'commit:applyRawOpcode'
      },
      /no actual background walk/,
    ],
    [
      (t) => {
        t.final.control = false
      },
      /blocks foreground control/,
    ],
    [
      (t) => {
        t.events[0].before.position = path[1]
      },
      /background start/,
    ],
  ]) {
    const bad = structuredClone(trace)
    mutate(bad)
    assert.throws(() => assertErrandBackground(bad, 'game', continuation), reason)
  }
  assert.throws(
    () => assertErrandBackground(trace, 'game', { from: [0, 0], to: path[1] }),
    /background start/,
  )
  assert.throws(
    () => assertErrandBackground(trace, 'game', { from: path[2], to: path[1] }),
    /background end.*after/,
  )
})
test('005 keeps the committed restore distinct from a load request and the original input', () => {
  const payload = {
    version: 12,
    contentVersion: 23,
    projectId: 'pal',
    position: { sceneId: 's004' },
    // Only the world projection consumed by assertErrandRestored is used here.
    world: {
      party: [{ id: 'role.0' }],
      money: 550,
      script: {
        behaviors: {
          entities: {
            s004: { e83: { auto: { selection: { kind: 'use', value: 'legacy-002' } } } },
          },
        },
      },
    },
  }
  const restored = {
    worldRenders: [],
    events: [],
    pages: [],
    restoreCommits: [
      {
        seq: 0,
        order: 0,
        atMs: 1,
        source: 'commit:restorePayload',
        payload: structuredClone(payload),
      },
    ],
    gameRestores: [],
    saveCaptures: [],
    saveCompletions: [],
    inputs: [],
    errors: [],
    overflow: false,
  }
  assert.throws(() => assertErrandRestored(restored, {}, 'game'), /restore commit/)
  assertErrandRestored(restored, payload, 'reforge')
  const missing = structuredClone(restored)
  delete missing.restoreCommits[0].payload.world.script.behaviors.entities.s004.e83.auto
  assert.throws(() => assertErrandRestored(missing, payload, 'reforge'), /persistent state/)
  const money = structuredClone(restored)
  money.restoreCommits[0].payload.world.money = 600
  assert.throws(() => assertErrandRestored(money, payload, 'reforge'), /persistent state/)
  const echo = structuredClone(restored)
  echo.restoreCommits[0].source = 'requested:load'
  assert.throws(() => assertErrandRestored(echo, payload, 'reforge'), /commit:restorePayload/)
})

const caseReceipt = (engine, caseName) => {
  const world =
    engine === 'game'
      ? {
          scene: 5,
          cash: 550,
          actors: [
            { id: 83, triggerLabel: 'L_955' },
            { id: 19, sState: 0 },
          ],
        }
      : {
          position: { sceneId: 's004' },
          world: {
            money: 550,
            script: {
              entityState: { s001: { e19: 0 } },
              behaviors: {
                entities: {
                  s004: {
                    e83: {
                      trigger: {
                        selection: { value: 'report-aunt-illness' },
                        cursor: { at: { stage: 'urge-return' } },
                      },
                      auto: { selection: { value: 'legacy-002' } },
                    },
                  },
                },
              },
            },
          },
        }
  const frame = { width: 320, height: 200, nonBlack: 40000, sha256: 'd'.repeat(64) }
  const contexts = Array.from({ length: caseName === 'saves' ? 2 : 1 }, () => ({
    initialDatabases: [],
  }))
  const checks = [
    ...Object.keys(ERRAND_PHASE_ROWS),
    'causality',
    'end',
    ...(caseName === 'guards' ? Object.keys(ERRAND_GUARD_ROWS) : []),
    ...(caseName === 'saves' ? ['endRestore', 'backgroundContinuation'] : []),
  ]
  return {
    engine,
    case: caseName,
    fragment: '005',
    kind: 'verify',
    profile: 'verify',
    name: `${engine}-005-${caseName}`,
    status: 'passed',
    sourceHashesStable: true,
    errors: [],
    revision: 'a'.repeat(40),
    predecessor: { sha256: 'b'.repeat(64) },
    core: {
      status: 'passed',
      sourceHashes: { 'fixture.js': 'c'.repeat(64) },
      rows: errandCaseRows(caseName),
    },
    route: { status: 'passed' },
    checks: Object.fromEntries(checks.map((key) => [key, 'passed'])),
    contexts,
    contextTraces: contexts.map(() => ({ sha256: 'e'.repeat(64), byteLength: 100 })),
    storyEndWorld: world,
    storyEndWorldHash: sha256(JSON.stringify(world)),
    endFrame: frame,
    ...(caseName === 'saves'
      ? {
          checkpoint: { path: '005.end.save.json', sha256: 'f'.repeat(64) },
          endWorld: world,
          endWorldHash: sha256(JSON.stringify(world)),
          restoredWorld: structuredClone(world),
          restoredWorldHash: sha256(JSON.stringify(world)),
          restoredFrame: frame,
          backgroundContinuation: { from: [1, 1], to: [2, 2] },
          frameContract: 'dynamic: no whole-canvas pixel equality',
        }
      : {}),
  }
}
test('005 suite refuses missing specialists, duplicate cases, stale revisions, partial rows and false save claims', () => {
  const reports = ['game', 'reforge'].flatMap((engine) =>
    ['story', 'guards', 'saves'].map((caseName) => caseReceipt(engine, caseName)),
  )
  assert.throws(() => assertErrandSuite([]), /six independent/)
  assertErrandSuite(reports)
  for (const mutate of [
    (r) => {
      r.pop()
    },
    (r) => {
      r[1] = structuredClone(r[0])
    },
    (r) => {
      r[1].revision = 'b'.repeat(40)
    },
    (r) => {
      r[0].core.rows.pop()
    },
    (r) => {
      delete r[2].checks.endRestore
    },
    (r) => {
      r[0].checkpoint = { path: 'fake' }
    },
    (r) => {
      r[2].restoredWorld.cash = 600
      r[2].restoredWorldHash = sha256(JSON.stringify(r[2].restoredWorld))
    },
    (r) => {
      r[2].backgroundContinuation.to = [1, 1]
    },
    (r) => {
      r[0].storyEndWorld.scene = 2
      r[0].storyEndWorldHash = sha256(JSON.stringify(r[0].storyEndWorld))
    },
  ]) {
    const bad = structuredClone(reports)
    mutate(bad)
    assert.throws(() => assertErrandSuite(bad), assert.AssertionError)
  }
  assertErrandCaseReport(reports[0])
})
