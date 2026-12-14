import assert from 'node:assert/strict'
import { parseTerminalJson } from './terminal-json.mjs'
import { testingBattleSessionSourcePath } from './testing-battle-publication.mjs'
import {
  encounterHistory,
  encounterReferences,
  battleFoundationPublication as publication,
  readPublishedTestingMetadata,
  restoreEncounterSourceBindings,
  restorePublishedSourceBindings,
  battleSessionEvidencePath as sessionEvidencePath,
  battleSessionId as sessionId,
} from './testing-published-source-bindings.mjs'
import { testingBridgeSources } from './testing-source-bridge.mjs'

// Source rebindings for world controls and the published Q2 story route.

const openingTraceTest = 'scripts/e2e/opening-trace.test.mjs'
const reforgeMain = 'packages/reforge/src/main.ts'
const reforgeBattleHost = 'packages/reforge/src/battle/battle-host.ts'
const gameBootstrap = 'packages/game/src/shell/bootstrap.ts'

export const testingWorldItemTargetPublicationBase = '0daf5f51472d793258dd8d3a331ae60e95bc881b'
const worldItemMenuSession = 'packages/reforge/src/menu/menu-session.ts'
const worldItemTargetRanges = new Map([
  [worldItemMenuSession, { '105-128': '106-130' }],
  ['packages/reforge/src/menu/menu-session.test.ts', { '9-32': '9-32' }],
])
const worldItemTargetStage = {
  ranges: worldItemTargetRanges,
  normalizeExcerpt: (excerpt, ref) =>
    ref.path === worldItemMenuSession ? excerpt.replace('  #lastUseTargetIdx = 0\n', '') : excerpt,
  base: testingWorldItemTargetPublicationBase,
  action: 'q2-world-item-target-source-rebinding',
  date: '2026-11-19',
}
const worldItemTargetBindings = new Map([
  [
    'domains/runtime/menu/menu-session/evidence.json',
    { id: 'reforge-menu-session', paths: [...worldItemTargetRanges.keys()] },
  ],
])

export const isTestingWorldItemTargetSource = (path) => worldItemTargetRanges.has(path)

export function restoreTestingWorldItemTargetSourceBindings(path, bytes, inputs) {
  return restoreEncounterSourceBindings(
    path,
    bytes,
    inputs,
    worldItemTargetStage,
    worldItemTargetBindings,
  )
}

export const testingWorldAwarenessPublicationBase = '5e3c1f59de533fa43ceed1ac052c9bcd84f1849b'
const worldScenePresentation = 'packages/reforge/src/world-scene-presentation.ts'
const worldScenePresentationTest = 'packages/reforge/src/world-scene-presentation.test.ts'
const worldAwarenessStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '414-421': '414-421',
        '455-462': '455-462',
        '1269-1367': '1269-1367',
        '441-452': '441-452',
        5769: '5784',
      },
    ],
    [worldScenePresentation, { '71-88': '72-89' }],
    [worldScenePresentationTest, { '82-105': '82-105' }],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingWorldAwarenessPublicationBase,
  action: 'q2-world-incense-source-rebinding',
  date: '2026-11-19',
}
const worldAwarenessBindings = new Map([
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
    {
      id: 'runtime-world-owners',
      paths: [reforgeMain, worldScenePresentation, worldScenePresentationTest],
    },
  ],
  [publication.evidence, { id: publication.id, paths: [reforgeMain], artifactClaims: true }],
])

export const isTestingWorldAwarenessSource = (path) => worldAwarenessStage.ranges.has(path)

export function restoreTestingWorldAwarenessSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    worldAwarenessStage,
    worldAwarenessBindings,
  )
}

export const testingSceneItemExitPublicationBase = '25b4d5430f7daa410cef5e91447ac02e1dc00c3d'
const sceneItemExitStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '414-421': '415-422',
        '455-462': '456-463',
        '1269-1367': '1286-1384',
        '441-452': '442-453',
        5784: '5841',
      },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingSceneItemExitPublicationBase,
  action: 'q2-scene-item-exit-source-rebinding',
  date: '2026-11-19',
}
const sceneItemExitBindings = new Map(
  [...worldAwarenessBindings].map(([path, binding]) => [
    path,
    { ...binding, paths: [reforgeMain] },
  ]),
)

export const isTestingSceneItemExitSource = (path) => sceneItemExitStage.ranges.has(path)

export function restoreTestingSceneItemExitSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    sceneItemExitStage,
    sceneItemExitBindings,
  )
}

export const testingStoryPresentationPublicationBase = '759886346d091f3dc2c0b67f72547c6861b81b6a'
const storyPresentationStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '415-422': '416-423',
        '456-463': '458-465',
        '1286-1384': '1289-1387',
        '442-453': '443-455',
        5841: '5833',
      },
    ],
    [worldScenePresentation, { '72-89': '72-88' }],
    [worldScenePresentationTest, { '82-105': '82-105' }],
  ]),
  normalizeExcerpt(excerpt, ref) {
    if (ref.path === reforgeMain && ref.lines === '442-453')
      return excerpt.replace('  const screenShake = new ScreenShakePresentation()\n', '')
    if (ref.path === worldScenePresentation)
      return excerpt
        .replace(
          'visual overrides, wave phase/canvas',
          'visual overrides, shake, wave phase/canvas',
        )
        .replace(
          '  private readonly wave = ',
          '  private shakeFx: { untilMs: number; level: number } | null = null\n  private readonly wave = ',
        )
    return excerpt
  },
  base: testingStoryPresentationPublicationBase,
  action: 'q2-story-presentation-source-rebinding',
  date: '2026-11-19',
}

export const isTestingStoryPresentationSource = (path) => storyPresentationStage.ranges.has(path)

export function restoreTestingStoryPresentationSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    storyPresentationStage,
    worldAwarenessBindings,
  )
}

export const testingCliffEntryPublicationBase = 'abfc31fcfd9a4ef16380ef4ae054604ad6159762'
const cliffEntryStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '416-423': '416-423',
        '458-465': '458-465',
        '1289-1387': '1289-1387',
        '443-455': '443-455',
        5833: '5840',
      },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingCliffEntryPublicationBase,
  action: 'q2-cliff-entry-source-rebinding',
  date: '2026-11-19',
}

export const isTestingCliffEntrySource = (path) => cliffEntryStage.ranges.has(path)

export function restoreTestingCliffEntrySourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, cliffEntryStage, sceneItemExitBindings)
}

export const testingPartyPosePublicationBase = 'aee2d69c439378a5be98b154c2b788fbfed0a594'
const storyComparator = 'scripts/e2e/recompare-recording.mjs'
const routedStoryReports = new Map([
  ['docs/testing/e2e/stages/007-island-entrance/report.md', 'e2e-007'],
  ['docs/testing/e2e/stages/009-fairy-island-pool/report.md', 'e2e-009'],
  ['docs/testing/e2e/stages/010-water-moon-palace/report.md', 'e2e-010'],
])
const partyPoseStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '416-423': '416-423',
        '458-465': '458-465',
        '1289-1387': '1290-1388',
        '443-455': '443-455',
        5840: '5854',
      },
    ],
    [worldScenePresentation, { '72-88': '72-89' }],
    [storyComparator, { '33-37': '33-41', '42-45': '46-49', '46-49': '50-53' }],
  ]),
  normalizeExcerpt(excerpt, ref) {
    if (ref.path === worldScenePresentation)
      return excerpt.replace(
        "  private readonly followerPoses = new Map<PartyMember['id'], { facing: Facing; gesture: number }>()\n",
        '',
      )
    if (ref.path === storyComparator && ref.lines === '33-37')
      return excerpt.replace(
        "  if (fragment === 'dragon-pillar') {\n    const { recomparePillar } = await import('./dragon-pillar/compare.mjs')\n    return recomparePillar(root, resolve(gamePath), resolve(reforgePath))\n  }\n",
        '',
      )
    return excerpt
  },
  base: testingPartyPosePublicationBase,
  action: 'fragment-party-pose-source-rebinding',
  date: '2026-11-19',
}
const partyPoseBindings = new Map([
  ...[...sceneItemExitBindings].map(([path, binding]) => [
    path,
    {
      ...binding,
      paths:
        binding.id === 'runtime-world-owners'
          ? [reforgeMain, worldScenePresentation]
          : [reforgeMain],
    },
  ]),
  ...[...routedStoryReports.values()].map((id) => [
    `e2e/evidence/${id}.json`,
    { id, paths: [storyComparator], artifactClaims: true },
  ]),
])

export const isTestingPartyPoseSource = (path) => partyPoseStage.ranges.has(path)

export function restoreTestingPartyPoseSourceBindings(path, bytes, inputs) {
  if (routedStoryReports.has(path)) {
    const previous = inputs.readBase(path)
    const prior = readPublishedTestingMetadata(previous)
    const current = readPublishedTestingMetadata(bytes)
    const before = parseTerminalJson(prior.json)
    const now = parseTerminalJson(current.json)
    assert.equal(before.id, routedStoryReports.get(path))
    const touched = encounterReferences(
      before.sourceRefs,
      now.sourceRefs,
      [storyComparator],
      {
        source: testingBridgeSources(inputs.readSource),
        fixed: testingBridgeSources(inputs.readFixed),
        predecessor: testingBridgeSources(inputs.readBase),
      },
      partyPoseStage,
    )
    const history = encounterHistory(
      before.revision.history,
      now.revision.history,
      touched,
      inputs.readSource,
      partyPoseStage,
    )
    assert.deepEqual(
      { ...now, sourceRefs: before.sourceRefs, revision: { ...now.revision, history } },
      before,
    )
    const around = (metadata) =>
      metadata.text.slice(0, metadata.start) +
      metadata.text.slice(metadata.start + metadata.json.toString().length)
    assert.equal(
      around(current),
      around(prior),
      'offline dispatch binding may not change the accepted fragment report',
    )
    return previous
  }
  return restorePublishedSourceBindings(path, bytes, inputs, partyPoseStage, partyPoseBindings)
}

export const testingQ2CoveragePublicationBase = '45e199287d99ed0e2e4ed3f0bb8dd716f6d9d335'
const q2CoverageBattleRanges = new Map([
  ['scripts/e2e/battle-game-adapter.mjs', { 480: '486' }],
  ['scripts/e2e/battle-reforge-adapter.mjs', { 179: '179' }],
  ['scripts/e2e/battle-trace-contract.mjs', { 973: '1014' }],
  ['scripts/e2e/battle-reforge-instrumentation.mjs', { 17: '18' }],
  ['packages/content/src/rewards.ts', { 260: '268' }],
  ['scripts/e2e/battle-world-review-split.mjs', { 25: '25' }],
])
const q2CoverageStage = {
  ranges: new Map([
    ...q2CoverageBattleRanges,
    [
      reforgeMain,
      {
        '416-423': '416-423',
        '458-465': '458-465',
        '1290-1388': '1291-1389',
        '443-455': '443-455',
        5854: '5869',
      },
    ],
    [openingTraceTest, { '554-669': '560-675' }],
    [worldItemMenuSession, { '106-130': '107-131' }],
    ['packages/reforge/src/menu/menu-session.test.ts', { '9-32': '9-32' }],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2CoveragePublicationBase,
  action: 'q2-coverage-and-scene-fade-source-rebinding',
  date: '2026-11-19',
}
const q2CoverageBindings = new Map([
  ...worldItemTargetBindings,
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
  ['e2e/evidence/e2e-common-issues.json', { id: 'e2e-common-issues', paths: [openingTraceTest] }],
  ['e2e/evidence/e2e-001.json', { id: 'e2e-001', paths: [openingTraceTest] }],
  [
    publication.evidence,
    {
      id: publication.id,
      paths: [...q2CoverageBattleRanges.keys(), reforgeMain],
      artifactClaims: true,
    },
  ],
])

export const isTestingQ2CoverageSource = (path) => q2CoverageStage.ranges.has(path)

export function restoreTestingQ2CoverageSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, q2CoverageStage, q2CoverageBindings)
}

export const testingQ2PlacementPublicationBase = 'cb83b4f76a150915105121482cbef9e4edd58d58'
const placementSourceStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '416-423': '416-423',
        '458-465': '458-465',
        '1291-1389': '1291-1389',
        '443-455': '443-455',
        5869: '5878',
      },
    ],
    [worldItemMenuSession, { '107-131': '108-132' }],
    ['packages/reforge/src/menu/menu-session.test.ts', { '9-32': '10-33' }],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2PlacementPublicationBase,
  action: 'q2-placement-feedback-source-rebinding',
  date: '2026-11-19',
}
const placementSourceBindings = new Map([
  [
    'domains/runtime/menu/menu-session/evidence.json',
    worldItemTargetBindings.get('domains/runtime/menu/menu-session/evidence.json'),
  ],
  ...[
    'domains/runtime/scene/active-scene/evidence.json',
    'domains/runtime/battle/battle-host/evidence.json',
    'domains/runtime/world/world-runtime/evidence.json',
  ].map((path) => [path, q2CoverageBindings.get(path)]),
  [publication.evidence, { id: publication.id, paths: [reforgeMain], artifactClaims: true }],
])

export const isTestingQ2PlacementSource = (path) => placementSourceStage.ranges.has(path)

export function restoreTestingQ2PlacementSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    placementSourceStage,
    placementSourceBindings,
  )
}

export const testingQ2PeachPublicationBase = 'b1d046a12de4ec4082a5acbae64be24253881990'
const peachSourceStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '416-423': '417-424',
        '458-465': '459-466',
        '443-455': '444-456',
        '1291-1389': '1298-1396',
        5878: '5890',
      },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2PeachPublicationBase,
  action: 'q2-peach-grove-source-rebinding',
  date: '2026-11-20',
}
const peachSourceBindings = new Map(
  [
    'domains/runtime/scene/active-scene/evidence.json',
    'domains/runtime/battle/battle-host/evidence.json',
    'domains/runtime/world/world-runtime/evidence.json',
    publication.evidence,
  ].map((path) => [path, placementSourceBindings.get(path)]),
)

export const isTestingQ2PeachSource = (path) => peachSourceStage.ranges.has(path)

export function restoreTestingQ2PeachSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, peachSourceStage, peachSourceBindings)
}

export const testingQ2NoticePublicationBase = '0b315ffc89248b157112ca83ebf77d557d6224ad'
const noticeSourceStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '417-424': '417-424',
        '459-466': '459-466',
        '444-456': '444-456',
        '1298-1396': '1298-1396',
        5890: '5883',
      },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2NoticePublicationBase,
  action: 'q2-world-notice-source-rebinding',
  date: '2026-11-20',
}

export const isTestingQ2NoticeSource = (path) => noticeSourceStage.ranges.has(path)

export function restoreTestingQ2NoticeSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, noticeSourceStage, peachSourceBindings)
}

export const testingQ2EntryAutoPublicationBase = '814bd6c6195232e432cd39ccbcd450e78b9e2f95'
const entryAutoSourceStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '417-424': '417-424',
        '459-466': '459-466',
        '444-456': '444-456',
        '1298-1396': '1298-1396',
        5883: '5893',
      },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2EntryAutoPublicationBase,
  action: 'q2-entry-auto-source-rebinding',
  date: '2026-11-20',
}

export const isTestingQ2EntryAutoSource = (path) => entryAutoSourceStage.ranges.has(path)

export function restoreTestingQ2EntryAutoSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    entryAutoSourceStage,
    peachSourceBindings,
  )
}

export const testingQ2RooftopPublicationBase = '7488f2961b0ef59a6020b6fe8bf419ccda8f1bc9'
const rooftopSplitSource = 'scripts/e2e/battle-world-review-split.mjs'
const rooftopSourceStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '417-424': '417-424',
        '459-466': '459-466',
        '444-456': '444-456',
        '1298-1396': '1298-1396',
        5893: '5900',
      },
    ],
    [reforgeBattleHost, { '72-88': '72-88', '277-288': '277-288', 289: '289' }],
    ['scripts/e2e/battle-world-review-split.mjs', { 25: '25' }],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2RooftopPublicationBase,
  action: 'q2-yangzhou-rooftop-source-rebinding',
  date: '2026-11-20',
}
const rooftopSourceBindings = new Map([
  ...peachSourceBindings,
  [
    publication.evidence,
    {
      id: publication.id,
      paths: [reforgeMain, reforgeBattleHost, rooftopSplitSource],
      artifactClaims: true,
    },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: [reforgeMain, reforgeBattleHost] },
  ],
])

export const isTestingQ2RooftopSource = (path) => rooftopSourceStage.ranges.has(path)

export function restoreTestingQ2RooftopSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    rooftopSourceStage,
    rooftopSourceBindings,
  )
}

export const testingQ2RingPublicationBase = '99e87957d4c286470a0a827d8b473b4c782d638c'
const ringSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/battle/battle-host.ts',
      { 289: '289', '72-88': '72-88', '277-288': '277-288' },
    ],
    ['scripts/e2e/battle-world-review-split.mjs', { 25: '25' }],
    [
      'packages/reforge/src/main.ts',
      {
        5900: '5918',
        '1298-1396': '1298-1396',
        '417-424': '417-424',
        '459-466': '459-466',
        '444-456': '444-456',
      },
    ],
    ['packages/game/src/shell/bootstrap.ts', { 354: '356' }],
    ['packages/game/src/core/scene-system.ts', { 46: '46' }],
    [
      'packages/reforge/src/battle/battle-session.ts',
      { '251-253': '251-253', '426-438': '423-435', '1305-1314': '1279-1288' },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2RingPublicationBase,
  action: 'q2-lin-family-ring-source-rebinding',
  date: '2026-11-20',
}
const ringSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    {
      id: 'q2-battle-foundation',
      paths: [
        'packages/reforge/src/battle/battle-host.ts',
        'scripts/e2e/battle-world-review-split.mjs',
        'packages/reforge/src/main.ts',
      ],
      artifactClaims: true,
    },
  ],
  [
    'domains/cross-phase/script-corrections/evidence.json',
    {
      id: 'game-script-corrections',
      paths: ['packages/game/src/shell/bootstrap.ts'],
      artifactClaims: true,
    },
  ],
  [
    'domains/phase1-runtime/control-rotation/evidence.json',
    {
      id: 'game-input-rotation',
      paths: ['packages/game/src/core/scene-system.ts'],
      artifactClaims: true,
    },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    {
      id: 'runtime-battle-host',
      paths: ['packages/reforge/src/main.ts', 'packages/reforge/src/battle/battle-host.ts'],
    },
  ],
  [
    'domains/runtime/battle/battle-session-owners/evidence.json',
    {
      id: 'runtime-battle-session-owners',
      paths: ['packages/reforge/src/battle/battle-session.ts'],
    },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
])

export const isTestingQ2RingSource = (path) => ringSourceStage.ranges.has(path)

export function restoreTestingQ2RingSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, ringSourceStage, ringSourceBindings)
}

export const testingQ2InnPublicationBase = '19f77feda2bb26bc4bf69d479fb8e513c3277878'
const innSourceStage = {
  ranges: new Map([
    ['scripts/e2e/battle-world-review-split.mjs', { 25: '25' }],
    [
      'packages/reforge/src/battle/battle-session.ts',
      { '251-253': '251-253', '423-435': '423-435', '1279-1288': '1279-1288' },
    ],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2InnPublicationBase,
  action: 'q2-inn-boss-source-rebinding',
  date: '2026-11-20',
}
const innSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    {
      id: 'q2-battle-foundation',
      paths: ['scripts/e2e/battle-world-review-split.mjs'],
      artifactClaims: true,
    },
  ],
  [
    'domains/runtime/battle/battle-session-owners/evidence.json',
    {
      id: 'runtime-battle-session-owners',
      paths: ['packages/reforge/src/battle/battle-session.ts'],
    },
  ],
])

export const isTestingQ2InnSource = (path) => innSourceStage.ranges.has(path)

export function restoreTestingQ2InnSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, innSourceStage, innSourceBindings)
}

export const testingQ2EscortsPublicationBase = '92ff3fcef43905f172b41fb5411b8852ef7f6bf3'
const escortsSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/main.ts',
      {
        5918: '5953',
        '1298-1396': '1298-1396',
        '417-424': '417-424',
        '459-466': '459-466',
        '444-456': '444-456',
      },
    ],
    ['packages/reforge/src/world-motion-runtime.ts', { '167-193': '169-195' }],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2EscortsPublicationBase,
  action: 'q2-inn-escorts-source-rebinding',
  date: '2026-11-20',
}
const escortsSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: ['packages/reforge/src/main.ts'], artifactClaims: true },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    {
      id: 'runtime-world-owners',
      paths: ['packages/reforge/src/main.ts', 'packages/reforge/src/world-motion-runtime.ts'],
    },
  ],
])

export const isTestingQ2EscortsSource = (path) => escortsSourceStage.ranges.has(path)

export function restoreTestingQ2EscortsSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    escortsSourceStage,
    escortsSourceBindings,
  )
}

export const testingQ2TombPublicationBase = 'fa362b07eedf6d472e215d71b951bf22c9d8b826'
const tombSourceStage = {
  ranges: new Map([
    ['scripts/e2e/battle-world-review-split.mjs', { 25: '25' }],
    [
      'packages/reforge/src/main.ts',
      {
        5953: '5951',
        '1298-1396': '1295-1393',
        '417-424': '417-424',
        '459-466': '456-463',
        '444-456': '441-453',
      },
    ],
    ['scripts/e2e/opening-trace.test.mjs', { '560-675': '560-675' }],
  ]),
  normalizeExcerpt: (excerpt) => excerpt,
  base: testingQ2TombPublicationBase,
  action: 'q2-tomb-source-rebinding',
  date: '2026-11-20',
}
const tombSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    {
      id: 'q2-battle-foundation',
      paths: ['scripts/e2e/battle-world-review-split.mjs', 'packages/reforge/src/main.ts'],
      artifactClaims: true,
    },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
  ['e2e/evidence/e2e-001.json', { id: 'e2e-001', paths: ['scripts/e2e/opening-trace.test.mjs'] }],
  [
    'e2e/evidence/e2e-common-issues.json',
    { id: 'e2e-common-issues', paths: ['scripts/e2e/opening-trace.test.mjs'] },
  ],
])

export const isTestingQ2TombSource = (path) => tombSourceStage.ranges.has(path)

export function restoreTestingQ2TombSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, tombSourceStage, tombSourceBindings)
}

export const testingQ2TowerFoxPublicationBase = '725e768fc2964cb051b624797cdec50bcf9bb313'
const towerFoxSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/battle/battle-host.ts',
      { 289: '289', '72-88': '72-88', '277-288': '277-288' },
    ],
    [
      'packages/reforge/src/main.ts',
      {
        5951: '5969',
        '1295-1393': '1297-1395',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
      },
    ],
    ['scripts/e2e/opening-trace.test.mjs', { '560-675': '563-678' }],
  ]),
  normalizeExcerpt(excerpt, ref) {
    return ref.path === 'packages/reforge/src/battle/battle-host.ts' && ref.lines === '277-288'
      ? excerpt.replace(
          'presentation?.holdVictoryFrame === true',
          'presentation?.fadeOnVictory === true',
        )
      : excerpt
  },
  base: testingQ2TowerFoxPublicationBase,
  action: 'q2-tower-fox-source-rebinding',
  date: '2026-11-20',
}
const towerFoxSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    {
      id: 'q2-battle-foundation',
      paths: ['packages/reforge/src/battle/battle-host.ts', 'packages/reforge/src/main.ts'],
      artifactClaims: true,
    },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    {
      id: 'runtime-battle-host',
      paths: ['packages/reforge/src/main.ts', 'packages/reforge/src/battle/battle-host.ts'],
    },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
  ['e2e/evidence/e2e-001.json', { id: 'e2e-001', paths: ['scripts/e2e/opening-trace.test.mjs'] }],
  [
    'e2e/evidence/e2e-common-issues.json',
    { id: 'e2e-common-issues', paths: ['scripts/e2e/opening-trace.test.mjs'] },
  ],
])

export const isTestingQ2TowerFoxSource = (path) => towerFoxSourceStage.ranges.has(path)

export function restoreTestingQ2TowerFoxSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    towerFoxSourceStage,
    towerFoxSourceBindings,
  )
}

export const testingQ2TianGhostPublicationBase = 'ff8308de5330908af0492578a91c97631551fde3'
const tianGhostSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/main.ts',
      {
        5969: '5970',
        '1297-1395': '1297-1395',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
      },
    ],
  ]),
  base: testingQ2TianGhostPublicationBase,
  action: 'q2-tian-ghost-source-rebinding',
  date: '2026-11-20',
}
const tianGhostSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: ['packages/reforge/src/main.ts'], artifactClaims: true },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
])

export const isTestingQ2TianGhostSource = (path) => tianGhostSourceStage.ranges.has(path)

export function restoreTestingQ2TianGhostSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    tianGhostSourceStage,
    tianGhostSourceBindings,
  )
}

export const testingQ2TowerMingPublicationBase = '67e2f50b38d16ebcbb67fb20e01959f3d9597d28'
const towerMingSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/main.ts',
      {
        5970: '5974',
        '1297-1395': '1297-1395',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
      },
    ],
  ]),
  base: testingQ2TowerMingPublicationBase,
  action: 'q2-tower-ming-source-rebinding',
  date: '2026-11-20',
}
const towerMingSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: ['packages/reforge/src/main.ts'], artifactClaims: true },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
])

export const isTestingQ2TowerMingSource = (path) => towerMingSourceStage.ranges.has(path)

export function restoreTestingQ2TowerMingSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    towerMingSourceStage,
    towerMingSourceBindings,
  )
}

export const testingQ2GaiLuojiaoPublicationBase = '11898d694b9dbcd48a8fe6d76d31be9d9796c58d'
const gaiLuojiaoSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/main.ts',
      {
        5974: '5977',
        '1297-1395': '1297-1395',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
      },
    ],
  ]),
  base: testingQ2GaiLuojiaoPublicationBase,
  action: 'q2-gai-luojiao-source-rebinding',
  date: '2026-11-20',
}
const gaiLuojiaoSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: ['packages/reforge/src/main.ts'], artifactClaims: true },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
])

export const isTestingQ2GaiLuojiaoSource = (path) => gaiLuojiaoSourceStage.ranges.has(path)

export function restoreTestingQ2GaiLuojiaoSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    gaiLuojiaoSourceStage,
    gaiLuojiaoSourceBindings,
  )
}

export const testingQ2PhoenixPublicationBase = '31a5141224a4f03688d15c1f9277a6e43d946341'
const phoenixSourceStage = {
  ranges: new Map([
    [
      'packages/reforge/src/main.ts',
      {
        5977: '5977',
        '1297-1395': '1297-1395',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
      },
    ],
  ]),
  base: testingQ2PhoenixPublicationBase,
  action: 'q2-phoenix-source-rebinding',
  date: '2026-11-20',
}
const phoenixSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: ['packages/reforge/src/main.ts'], artifactClaims: true },
  ],
  [
    'domains/runtime/battle/battle-host/evidence.json',
    { id: 'runtime-battle-host', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/scene/active-scene/evidence.json',
    { id: 'runtime-active-scene', paths: ['packages/reforge/src/main.ts'] },
  ],
  [
    'domains/runtime/world/world-runtime/evidence.json',
    { id: 'runtime-world-owners', paths: ['packages/reforge/src/main.ts'] },
  ],
])

export const isTestingQ2PhoenixSource = (path) => phoenixSourceStage.ranges.has(path)

export function restoreTestingQ2PhoenixSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    phoenixSourceStage,
    phoenixSourceBindings,
  )
}

export const testingQ2StoneElderPublicationBase = '32e520895b58d09174cc74a56d1ca7b8c432be57'
const stoneElderCore = 'packages/reforge/src/battle/battle-core.ts'
const stoneElderSession = 'packages/reforge/src/battle/battle-session.ts'
const stoneElderShared = 'projects/pal/content/shared-scripts.json'
const stoneElderSessionEvidence = 'domains/runtime/battle/battle-session-owners/evidence.json'
const stoneElderSourceStage = {
  ranges: new Map([
    [stoneElderCore, { 2506: '2528' }],
    [stoneElderSession, { '251-253': '252-254', '423-435': '424-436', '1279-1288': '1305-1314' }],
    [stoneElderShared, { 2: '2' }],
  ]),
  base: testingQ2StoneElderPublicationBase,
  action: 'q2-stone-elder-source-rebinding',
  date: '2026-11-20',
}
const stoneElderSourceBindings = new Map([
  [
    'domains/cross-phase/battle-foundation/evidence.json',
    { id: 'q2-battle-foundation', paths: [stoneElderCore, stoneElderShared], artifactClaims: true },
  ],
  [stoneElderSessionEvidence, { id: 'runtime-battle-session-owners', paths: [stoneElderSession] }],
])
const stoneElderReports = new Map([
  [
    'docs/testing/domains/runtime/battle/battle-session-owners/report.md',
    stoneElderSessionEvidence,
  ],
])
export const isTestingQ2StoneElderSource = (path) => stoneElderSourceStage.ranges.has(path)

export function restoreTestingQ2StoneElderSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    stoneElderSourceStage,
    stoneElderSourceBindings,
    stoneElderReports,
  )
}

export const testingQ2ForestInnPublicationBase = 'e00b63b7eda5c33be3e9e26afca6d9a253601c8b'
const forestInnSplit = 'scripts/e2e/battle-world-review-split.mjs'
const forestInnSourceStage = {
  ranges: new Map([
    [stoneElderShared, { 2: '2' }],
    [forestInnSplit, { 25: '65' }],
  ]),
  base: testingQ2ForestInnPublicationBase,
  action: 'q2-forest-inn-source-rebinding',
  date: '2026-11-20',
}
const forestInnSourceBindings = new Map([
  [
    publication.evidence,
    { id: publication.id, paths: [stoneElderShared, forestInnSplit], artifactClaims: true },
  ],
])

export const isTestingQ2ForestInnSource = (path) => forestInnSourceStage.ranges.has(path)

export function restoreTestingQ2ForestInnSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    forestInnSourceStage,
    forestInnSourceBindings,
  )
}

export const testingQ2ShangshuPublicationBase = '6669ad19b74513d1c5eea8c5420e05ef8d434286'
const shangshuSourceStage = {
  ranges: new Map([
    [
      reforgeMain,
      {
        '1297-1395': '1298-1396',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
        5977: '5983',
      },
    ],
    [forestInnSplit, { 65: '65' }],
  ]),
  base: testingQ2ShangshuPublicationBase,
  action: 'q2-shangshu-entry-source-rebinding',
  date: '2026-11-20',
}
const shangshuSourceBindings = new Map([
  ...phoenixSourceBindings,
  [
    publication.evidence,
    { id: publication.id, paths: [reforgeMain, forestInnSplit], artifactClaims: true },
  ],
])
const shangshuReports = new Map(
  [...shangshuSourceBindings.keys()].map((path) => [
    `docs/testing/${path.replace(/evidence\.json$/u, 'report.md')}`,
    path,
  ]),
)

export const isTestingQ2ShangshuSource = (path) => shangshuSourceStage.ranges.has(path)

export function restoreTestingQ2ShangshuSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    shangshuSourceStage,
    shangshuSourceBindings,
    shangshuReports,
  )
}

export const testingQ2DaliPublicationBase = '8dd8dc609bfa428c27f9c2c13ab339d4c9d5b639'
const daliSourceStage = {
  ranges: new Map([[forestInnSplit, { 65: '66' }]]),
  base: testingQ2DaliPublicationBase,
  action: 'q2-dali-split-source-rebinding',
  date: '2026-11-20',
}
const daliSourceBindings = new Map([
  [publication.evidence, { id: publication.id, paths: [forestInnSplit], artifactClaims: true }],
])

export const isTestingQ2DaliSource = (path) => daliSourceStage.ranges.has(path)

export function restoreTestingQ2DaliSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(path, bytes, inputs, daliSourceStage, daliSourceBindings)
}

export const testingQ2DaliRainPublicationBase = '694b207e0090eeeac045a5548dd6a32a0c97dd1a'
const evidenceRecorder = 'scripts/e2e/evidence-recorder.mjs'
const shrimpEvidence = 'e2e/evidence/e2e-005.json'
const daliRainSourceStage = {
  ranges: new Map([
    [forestInnSplit, { 66: '66' }],
    [evidenceRecorder, { '1-18': '1-18' }],
    [
      reforgeMain,
      {
        '1298-1396': '1298-1396',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
        5983: '5991',
      },
    ],
  ]),
  base: testingQ2DaliRainPublicationBase,
  action: 'q2-dali-rain-source-rebinding',
  date: '2026-11-20',
}
const daliRainRouteBindings = new Map([
  ...phoenixSourceBindings,
  [shrimpEvidence, { id: 'e2e-005', paths: [evidenceRecorder] }],
  [
    publication.evidence,
    { id: publication.id, paths: [forestInnSplit, reforgeMain], artifactClaims: true },
  ],
])
const daliRainRouteReports = new Map([
  ...shangshuReports,
  ['docs/testing/e2e/stages/005-shrimp/report.md', shrimpEvidence],
])
export const isTestingQ2DaliRainSource = (path) => daliRainSourceStage.ranges.has(path)

export function restoreTestingQ2DaliRainSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    daliRainSourceStage,
    daliRainRouteBindings,
    daliRainRouteReports,
  )
}

export const testingQ2PalacePublicationBase = '412572bda94d976c0c18030d0157d6f7da15158f'
const palaceSourceStage = {
  ranges: new Map([
    [forestInnSplit, { 66: '66' }],
    [
      reforgeMain,
      {
        '1298-1396': '1298-1396',
        '417-424': '417-424',
        '456-463': '456-463',
        '441-453': '441-453',
        5991: '6005',
      },
    ],
  ]),
  base: testingQ2PalacePublicationBase,
  action: 'q2-palace-source-rebinding',
  date: '2026-11-20',
}
const palaceSourceBindings = new Map([
  ...phoenixSourceBindings,
  [
    publication.evidence,
    { id: publication.id, paths: [forestInnSplit, reforgeMain], artifactClaims: true },
  ],
])
export const isTestingQ2PalaceSource = (path) => palaceSourceStage.ranges.has(path)

export function restoreTestingQ2PalaceSourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    palaceSourceStage,
    palaceSourceBindings,
  )
}

export const testingQ2DisplayPublicationBase = '9d9015a697dbf944edbdddfb88ed5c82b669bd64'
const signedStatsSource = 'packages/reforge/src/menu/menu-box.ts'
const displaySourceStage = {
  ranges: new Map([
    [
      testingBattleSessionSourcePath,
      { '252-254': '252-254', '424-436': '427-439', '1305-1314': '1313-1322' },
    ],
    [signedStatsSource, { 169: '169' }],
    [gameBootstrap, { 356: '357' }],
    [
      reforgeMain,
      {
        '417-424': '418-425',
        '456-463': '457-464',
        '441-453': '442-454',
        '1298-1396': '1300-1398',
        6005: '6009',
      },
    ],
  ]),
  base: testingQ2DisplayPublicationBase,
  action: 'q2-display-and-save-restore-source-rebinding',
  date: '2026-11-21',
}
const displaySourceBindings = new Map([
  [
    sessionEvidencePath.slice('docs/testing/'.length),
    { id: sessionId, paths: [testingBattleSessionSourcePath] },
  ],
  [
    publication.evidence,
    { id: publication.id, paths: [signedStatsSource, reforgeMain], artifactClaims: true },
  ],
  [
    'domains/cross-phase/script-corrections/evidence.json',
    { id: 'game-script-corrections', paths: [gameBootstrap], artifactClaims: true },
  ],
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
])
const displaySourceReports = new Map([
  [
    'docs/testing/domains/runtime/battle/battle-session-owners/report.md',
    sessionEvidencePath.slice('docs/testing/'.length),
  ],
  [
    'docs/testing/domains/cross-phase/script-corrections/report.md',
    'domains/cross-phase/script-corrections/evidence.json',
  ],
  [
    'docs/testing/domains/runtime/scene/active-scene/report.md',
    'domains/runtime/scene/active-scene/evidence.json',
  ],
  [
    'docs/testing/domains/runtime/battle/battle-host/report.md',
    'domains/runtime/battle/battle-host/evidence.json',
  ],
  [
    'docs/testing/domains/runtime/world/world-runtime/report.md',
    'domains/runtime/world/world-runtime/evidence.json',
  ],
])
export const isTestingQ2DisplaySource = (path) => displaySourceStage.ranges.has(path)

export function restoreTestingQ2DisplaySourceBindings(path, bytes, inputs) {
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    displaySourceStage,
    displaySourceBindings,
    displaySourceReports,
  )
}
