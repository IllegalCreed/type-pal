import assert from 'node:assert/strict'
import { testingBattleSessionSourcePath } from './testing-battle-publication.mjs'
import {
  testingCatalogPath as catalogPath,
  battleFoundationPublication as publication,
  reportWithoutTestingMetadata,
  restorePublishedSourceBindings,
  battleSessionEvidencePath as sessionEvidencePath,
  battleSessionId as sessionId,
} from './testing-published-source-bindings.mjs'

// Retain earlier publications through independently reviewed Reforge runtime changes.

const reforgeMain = 'packages/reforge/src/main.ts'
const openingTraceTest = 'scripts/e2e/opening-trace.test.mjs'
const reforgeBattleHostTest = 'packages/reforge/src/battle/battle-host.test.ts'
const worldItemMenuSession = 'packages/reforge/src/menu/menu-session.ts'

export const testingMenuIsolationPublicationBase = '10378100a33013d8c2030ca266e125b913e9c6a7'
const itemUseTestSource = 'packages/reforge/src/menu/item-use-session.test.ts'
const menuSessionEvidence = 'domains/runtime/menu/menu-session/evidence.json'
const menuIsolationStage = {
  ranges: new Map([[itemUseTestSource, { '5-22': '5-22' }]]),
  base: testingMenuIsolationPublicationBase,
  receipt: 'docs/tasks/evidence/reforge-menu-item-use-source.md',
  action: 'item-use-isolation-source-rebinding',
  date: '2026-11-21',
}
const menuIsolationBindings = new Map([
  [
    menuSessionEvidence,
    { id: 'reforge-menu-session', paths: [itemUseTestSource], artifactClaims: true },
  ],
])
const menuIsolationReports = new Map([
  ['docs/testing/domains/runtime/menu/menu-session/report.md', menuSessionEvidence],
])
export const isTestingMenuIsolationSource = (path) => menuIsolationStage.ranges.has(path)

export function restoreTestingMenuIsolationSourceBindings(path, bytes, inputs) {
  if (
    path !== catalogPath &&
    path !== `docs/testing/${menuSessionEvidence}` &&
    !menuIsolationReports.has(path)
  )
    return bytes
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    menuIsolationStage,
    menuIsolationBindings,
    menuIsolationReports,
  )
}

export const testingRuntimeOwnershipPublicationBase = 'c749075e5ae84004789de2fcce0345279dddc7e7'
const runtimeOwnershipStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '418-425': '417-424',
        '457-464': '456-463',
        '442-454': '441-453',
        '1300-1398': '1300-1398',
        6009: '6009',
      },
    ],
    [worldItemMenuSession, { '108-132': '107-130' }],
    ['packages/reforge/src/menu/menu-box.ts', { 169: '169' }],
  ]),
  normalizeExcerpt(excerpt, reference) {
    if (reference.path !== worldItemMenuSession) return excerpt
    return excerpt.replace(
      '  #overwriteYes = false\n',
      '  #overwriteYes = false\n  #systemPlaceholder: string | undefined\n',
    )
  },
  base: testingRuntimeOwnershipPublicationBase,
  receipt: 'docs/tasks/evidence/reforge-runtime-source-applicability.md',
  action: 'reforge-runtime-ownership-source-rebinding',
  date: '2026-11-21',
}
const runtimeOwnershipBindings = new Map([
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: [reforgeMain] },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: [reforgeMain] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: [reforgeMain] },
  ],
  [menuSessionEvidence, { id: 'reforge-menu-session', paths: [worldItemMenuSession] }],
  [
    publication.evidence,
    {
      id: publication.id,
      paths: [reforgeMain, 'packages/reforge/src/menu/menu-box.ts'],
      artifactClaims: true,
    },
  ],
])
const runtimeOwnershipReports = new Map(
  [...runtimeOwnershipBindings.keys()].map((path) => [
    `docs/testing/${path.replace(/evidence\.json$/u, 'report.md')}`,
    path,
  ]),
)
const previousRuntimeReportPointers = new Map([
  [
    reforgeMain,
    { '416-423': '417-424', '458-465': '456-463', '443-455': '441-453', '1289-1387': '1300-1398' },
  ],
  [worldItemMenuSession, { '106-130': '107-130' }],
])

export const isTestingRuntimeOwnershipSource = (path) => runtimeOwnershipStage.ranges.has(path)

export function restoreTestingRuntimeOwnershipSourceBindings(path, bytes, inputs) {
  const report = runtimeOwnershipReports.get(path)
  if (report) {
    let expected = reportWithoutTestingMetadata(inputs.readBase(path))
    for (const source of runtimeOwnershipBindings.get(report).paths) {
      for (const [previous, current] of Object.entries(
        previousRuntimeReportPointers.get(source) ?? {},
      )) {
        expected = expected.replace(`\`${source}:${previous}\``, `\`${source}:${current}\``)
      }
    }
    // The independently published quest report changed prose. Replay still checks its live metadata
    // against the admitted runtime source bindings below.
    if (report === publication.evidence && inputs.readQ2QuestReport)
      expected = reportWithoutTestingMetadata(inputs.readQ2QuestReport(path))
    assert.equal(
      reportWithoutTestingMetadata(bytes),
      expected,
      'runtime ownership report changed outside its source links',
    )
  }
  if (
    path !== catalogPath &&
    !report &&
    ![...runtimeOwnershipBindings.keys()].some((evidence) => path === `docs/testing/${evidence}`)
  )
    return bytes
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    runtimeOwnershipStage,
    runtimeOwnershipBindings,
    runtimeOwnershipReports,
  )
}

export const testingBattleQualityPublicationBase = '3f1f672ab878521fa58a443a72781adc9602c187'
const battleQualityStage = {
  ranges: new Map([
    ['scripts/e2e/battle-reforge-instrumentation.mjs', { 18: '18' }],
    ['packages/reforge/src/battle/battle-command-selection.ts', { 59: '59' }],
    ['packages/reforge/src/battle/settlement.ts', { 322: '311' }],
    ['packages/reforge/src/battle/battle-core.ts', { 2528: '2533' }],
  ]),
  base: testingBattleQualityPublicationBase,
  receipt: 'docs/tasks/evidence/reforge-battle-source-applicability.md',
  action: 'reforge-battle-quality-source-rebinding',
  date: '2026-11-24',
}
const battleQualityBindings = new Map([
  [
    publication.evidence,
    { id: publication.id, paths: [...battleQualityStage.ranges.keys()], artifactClaims: true },
  ],
])
const battleQualityReport = `docs/testing/${publication.canonical}`
const battleQualityReports = new Map([[battleQualityReport, publication.evidence]])

export const isTestingBattleQualitySource = (path) => battleQualityStage.ranges.has(path)

export function restoreTestingBattleQualitySourceBindings(path, bytes, inputs) {
  if (path === battleQualityReport)
    assert.equal(
      reportWithoutTestingMetadata(bytes),
      reportWithoutTestingMetadata(inputs.readBase(path)),
    )
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    battleQualityStage,
    battleQualityBindings,
    battleQualityReports,
  )
}

export const testingReforgeBattleCloseoutBase = 'cd6cd4ddb48d1e51b5726faa25284d6d69fa4bbb'
const readinessTestPath = 'packages/reforge/src/battle/battle-turn-readiness.test.ts'
const battleCloseoutStage = {
  ranges: new Map([
    [reforgeBattleHostTest, { '14-37': '14-37' }],
    [
      testingBattleSessionSourcePath,
      { '252-254': '251-253', '427-439': '426-438', '1313-1322': '1312-1321' },
    ],
    [readinessTestPath, { '37-60': '36-58' }],
    ['packages/reforge/src/battle/battle-command-selection.test.ts', { '72-95': '73-96' }],
    ['scripts/e2e/battle-reforge-instrumentation.mjs', { 18: '18' }],
    ['packages/reforge/src/battle/battle-core.ts', { 2533: '2509' }],
  ]),
  normalizeExcerpt(excerpt, ref) {
    if (ref.path !== readinessTestPath) return excerpt
    // The same assertions now consume a real battle state and detach the same poison slots.
    return excerpt
      .replace(
        `    const state = createBattleState({
      players: [wfPlayer('hero', { poisons: [{ poisonId: 561, tickIndex: 2 }] })],
      enemySlots: [null, wfEnemy('viper')],
    })
    const enemy = state.enemies[1]!
    enemy.poisons.push({ poisonId: 562, tickIndex: 4 })
    state.pendingActions.set(0, { kind: 'defend' })`,
        `    const playerPoison = { poisonId: 561, tickIndex: 2 }
    const enemyPoison = { poisonId: 562, tickIndex: 4 }
    const state = {
      turn: 7,
      pendingActions: new Map([[0, { kind: 'defend' }]]),
      players: [{ poisons: [playerPoison] }],
      enemies: [null, { poisons: [enemyPoison] }],
    } as unknown as BattleState`,
      )
      .replace(
        '    state.players[0]!.poisons[0]!.tickIndex = 9\n    enemy.poisons[0]!.tickIndex = 10',
        '    playerPoison.tickIndex = 9\n    enemyPoison.tickIndex = 10',
      )
  },
  base: testingReforgeBattleCloseoutBase,
  receipt: battleQualityStage.receipt,
  action: 'reforge-battle-review-source-rebinding',
  date: '2026-11-25',
}
const battleCloseoutBindings = new Map([
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: [reforgeBattleHostTest] },
  ],
  [
    sessionEvidencePath.slice('docs/testing/'.length),
    {
      id: sessionId,
      paths: [
        testingBattleSessionSourcePath,
        readinessTestPath,
        'packages/reforge/src/battle/battle-command-selection.test.ts',
      ],
    },
  ],
  [
    publication.evidence,
    {
      id: publication.id,
      paths: [
        'scripts/e2e/battle-reforge-instrumentation.mjs',
        'packages/reforge/src/battle/battle-core.ts',
      ],
      artifactClaims: true,
    },
  ],
])
const battleCloseoutReports = new Map(
  [...battleCloseoutBindings.keys()].map((path) => [
    `docs/testing/${path.replace(/evidence\.json$/, 'report.md')}`,
    path,
  ]),
)

export const isTestingReforgeBattleCloseoutSource = (path) => battleCloseoutStage.ranges.has(path)

export function restoreTestingReforgeBattleCloseoutBindings(path, bytes, inputs) {
  if (battleCloseoutReports.has(path))
    assert.equal(
      reportWithoutTestingMetadata(bytes),
      reportWithoutTestingMetadata(inputs.readBase(path)),
    )
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    battleCloseoutStage,
    battleCloseoutBindings,
    battleCloseoutReports,
  )
}

export const testingReforgeWorldControlsBase = 'c409a1654b010543dc84d2ad71e692c8b9f07433'
const worldControlsStage = {
  ranges: new Map([
    [
      'packages/reforge/src/main.ts',
      {
        '417-424': '417-424',
        '456-463': '456-463',
        '1300-1398': '1300-1398',
        '441-453': '441-453',
        6009: '6009',
      },
    ],
    [
      'packages/reforge/src/battle/battle-session.ts',
      { '251-253': '251-253', '426-438': '426-438', '1312-1321': '1312-1321' },
    ],
    ['packages/reforge/src/menu/menu-session.ts', { '107-130': '108-131' }],
    ['packages/reforge/src/menu/menu-session.test.ts', { '10-33': '11-34' }],
    ['packages/reforge/src/menu/item-use-session.test.ts', { '5-22': '5-22' }],
  ]),
  base: testingReforgeWorldControlsBase,
  receipt: 'docs/tasks/evidence/reforge-runtime-source-applicability.md',
  action: 'reforge-world-controls-source-rebinding',
  date: '2026-11-26',
}
const worldControlsBindings = new Map([
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/battle/battle-session-owners/evidence.json',
    {
      id: 'runtime-battle-session-owners',
      paths: ['packages/reforge/src/battle/battle-session.ts'],
    },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/menu/menu-session/evidence.json',
    {
      id: 'reforge-menu-session',
      paths: [
        'packages/reforge/src/menu/menu-session.ts',
        'packages/reforge/src/menu/menu-session.test.ts',
        'packages/reforge/src/menu/item-use-session.test.ts',
      ],
    },
  ],
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: ['packages/reforge/src/main.ts'], artifactClaims: true },
  ],
])
const worldControlsReports = new Map(
  [...worldControlsBindings.keys()].map((path) => [
    `docs/testing/${path.replace(/evidence\.json$/u, 'report.md')}`,
    path,
  ]),
)

export const isTestingReforgeWorldControlsSource = (path) => worldControlsStage.ranges.has(path)

export function restoreTestingReforgeWorldControlsBindings(path, bytes, inputs) {
  if (worldControlsReports.has(path))
    assert.equal(
      reportWithoutTestingMetadata(bytes),
      reportWithoutTestingMetadata(inputs.readBase(path)),
    )
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    worldControlsStage,
    worldControlsBindings,
    worldControlsReports,
  )
}

export const testingReforgeSceneOwnershipBase = 'f5727895abbaf41cd835ab447b59621adb5dc5bb'
const worldMotionTest = 'packages/reforge/src/world-motion-runtime.test.ts'
const sceneOwnershipStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '417-424': '409-416',
        '456-463': '448-455',
        '1300-1398': '1294-1392',
        '441-453': '433-445',
        6009: '6008',
      },
    ],
    [worldMotionTest, { '7-30': '7-30' }],
    [openingTraceTest, { '563-678': '566-681' }],
  ]),
  base: testingReforgeSceneOwnershipBase,
  receipt: worldControlsStage.receipt,
  action: 'reforge-scene-ownership-source-rebinding',
  date: '2026-11-27',
}
const sceneOwnershipBindings = new Map(
  [...worldControlsBindings].filter(([, { paths }]) => paths.includes(reforgeMain)),
)
sceneOwnershipBindings.set('domains/runtime/world/world-runtime/evidence.json', {
  id: 'runtime-world-owners',
  paths: [reforgeMain, worldMotionTest],
})
const sceneOwnershipReports = new Map(
  [...sceneOwnershipBindings.keys()].map((path) => [
    `docs/testing/${path.replace(/evidence\.json$/u, 'report.md')}`,
    path,
  ]),
)
for (const [report, evidence, id] of [
  ['e2e/stages/001-opening/report.md', 'e2e/evidence/e2e-001.json', 'e2e-001'],
  ['e2e/cross-stage/common-issues.md', 'e2e/evidence/e2e-common-issues.json', 'e2e-common-issues'],
]) {
  sceneOwnershipReports.set(`docs/testing/${report}`, evidence)
  sceneOwnershipBindings.set(evidence, { id, paths: [openingTraceTest] })
}

export const isTestingReforgeSceneOwnershipSource = (path) => sceneOwnershipStage.ranges.has(path)

export function restoreTestingReforgeSceneOwnershipBindings(path, bytes, inputs) {
  const report = sceneOwnershipReports.get(path)
  if (report) {
    let expected = reportWithoutTestingMetadata(inputs.readBase(path))
    for (const source of sceneOwnershipBindings.get(report).paths) {
      for (const [before, after] of Object.entries(sceneOwnershipStage.ranges.get(source))) {
        expected = expected.replaceAll(`\`${source}:${before}\``, `\`${source}:${after}\``)
      }
    }
    assert.equal(
      reportWithoutTestingMetadata(bytes),
      expected,
      'scene ownership changed published prose',
    )
  }
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    sceneOwnershipStage,
    sceneOwnershipBindings,
    sceneOwnershipReports,
  )
}
