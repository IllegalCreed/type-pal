import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual as same } from 'node:util'
import { markdownLinks } from './markdown.mjs'
import { decodeTerminalUtf8, parseTerminalJson } from './terminal-json.mjs'
import { assertTestingBridgeReference, testingBridgeSources } from './testing-source-bridge.mjs'

export const testingE2EStorySourceBase = '00cb78ca0a8c6eeaf992c78fa4eb190e25bdcc7b'

const catalogPath = 'docs/testing/catalog.json'
export const testingE2EStoryContractPath = 'docs/testing/e2e/contract.md'
export const testingE2EOpeningOraclePath = 'scripts/e2e/opening-trace.test.mjs'
export const testingE2EChapterOneMotionSourcePath = 'packages/reforge/src/world-motion-runtime.ts'
export const testingE2EChapterOneErrandSourcePath = 'scripts/e2e/errand-observer.mjs'
export const testingE2EChapterOneDockDialogueSourcePath = 'scripts/e2e/errand-contract.mjs'
export const testingE2EChapterOneInnFadeCallerPath = 'scripts/e2e/inn-departure.mjs'
export const testingE2EChapterOneInnFadeOraclePath = 'scripts/e2e/inn-departure-compare.mjs'
export const testingE2EChapterOneInnFadeWitnessPath = 'scripts/e2e/inn-departure-fade.mjs'
export const testingE2EChapterOneCommonIssuesPath = 'docs/testing/e2e/cross-stage/common-issues.md'
const errandObserver = testingE2EChapterOneErrandSourcePath
const errandObserverRangeSha256 = 'f52e0634666f4826c1178a3b5b274d1e5c4da52af6a64e3ba3d5cbeb31d26ef9'
const recompare = 'scripts/e2e/recompare-recording.mjs'
const islandComparison = 'scripts/e2e/island-entrance-comparison.mjs'
const islandAnimation = 'scripts/e2e/island-hostile-animation.mjs'
const islandReturnSourceAction = 'island-return-hostile-escape'
const islandReturnIntervalSourceAction = 'island-return-route-interval-source-rebinding'
const peachGrove = 'projects/pal/content/scenes/s016.json'
const peachGroveLabelAction = 'inn-door-return-grove-label-source-rebinding'
const bootstrap = 'packages/reforge/src/main.ts'
const battleHost = 'packages/reforge/src/battle/battle-host.ts'
const battleSession = 'packages/reforge/src/battle/battle-session.ts'
const rewards = 'packages/content/src/rewards.ts'
const sharedScripts = 'projects/pal/content/shared-scripts.json'
const innAmbushSourceAction = 'inn-ambush-encounter-source-rebinding'
const bindings = new Map([
  ['e2e-001', testingE2EOpeningOraclePath],
  ['e2e-common-issues', testingE2EOpeningOraclePath],
  ['e2e-005', errandObserver],
  ['e2e-006', 'scripts/e2e/boat-game-save-domain.mjs'],
  ['e2e-007', recompare],
  ['e2e-009', recompare],
  ['e2e-010', recompare],
  ['runtime-active-scene', bootstrap],
  ['runtime-battle-host', bootstrap],
  ['runtime-battle-session-owners', battleSession],
  ['runtime-world-owners', bootstrap],
  ['q2-battle-foundation', bootstrap],
])
export const testingE2EChapterOneWorldSourcePath =
  'packages/reforge/src/world-scene-presentation.ts'
const worldPresentation = [
  testingE2EChapterOneWorldSourcePath,
  'packages/reforge/src/world-scene-presentation.test.ts',
]
const secondaryBindings = new Map([
  ['runtime-world-owners', worldPresentation],
  ['runtime-battle-host', [battleHost]],
  ['e2e-007', [islandComparison]],
  ['e2e-009', [peachGrove]],
  ['q2-battle-foundation', [rewards, battleHost, sharedScripts]],
])
const successors = new Set([...bindings.values(), ...secondaryBindings.values()].flat())
const receipts = new Map([
  [
    'reforge-blackout-recorder-fixture-source-rebinding',
    'evidence/reforge-runtime-source-applicability.md',
  ],
  ['reforge-palace-overnight-source-rebinding', 'evidence/reforge-runtime-source-applicability.md'],
  [
    'reforge-blackout-narration-source-rebinding',
    'evidence/reforge-runtime-source-applicability.md',
  ],
  ['inn-recovery-source-rebinding', 'cards/E2E-013-1-inn-recovery.md'],
  ['night-exit-add-comparison-entry', 'cards/E2E-014-1-night-exit-to-hillside.md'],
  ['temple-return-comparison-registry', 'cards/E2E-017-1-temple-return.md'],
  ['temple-return-arrival-touch', 'cards/E2E-017-1-temple-return.md'],
  ['temple-return-chase-frames', 'cards/E2E-017-1-temple-return.md'],
  ['island-chase-world-clock', 'cards/E2E-017-1-temple-return.md'],
  ['inn-rescue-hidden-exp-source', 'cards/E2E-018-1-inn-bedroom-rescue.md'],
  [islandReturnSourceAction, 'cards/E2E-019-1-island-return.md'],
  [islandReturnIntervalSourceAction, 'cards/E2E-019-1-island-return.md'],
  ['palace-farewell-touch-formation-source-rebinding', 'cards/E2E-020-1-palace-farewell.md'],
  ['inn-door-return-remote-pose-source-rebinding', 'cards/E2E-021-1-inn-door-return.md'],
  [peachGroveLabelAction, 'cards/E2E-021-1-inn-door-return.md'],
  [innAmbushSourceAction, 'cards/E2E-022-1-inn-ambush.md'],
  ['inn-departure-blackout-source-rebinding', 'cards/E2E-023-1-inn-departure.md'],
])

export const isTestingE2EStorySource = (path) => successors.has(path)

function primaryBinding(id, { readBase, readFixed }) {
  const path = bindings.get(id)
  return path === battleSession && readBase(path).equals(readFixed(path)) ? undefined : path
}

const receiptDirectory = 'docs/tasks/evidence/'
const suzhouArrivalReceipt = 'E2E-024-1-suzhou-arrival-20261205.json'
const suzhouArrivalOwner = 'docs/tasks/cards/E2E-024-1-suzhou-arrival.md'
export const testingE2ESuzhouArrivalReceiptPath = `${receiptDirectory}${suzhouArrivalReceipt}`
export const testingE2ESuzhouArrivalSourcePath = bootstrap
const beforeSuzhouArrivalReveal = `        case 'fade':
          // fade-out 已在切换逻辑世界前完成；这里先露出黑幕后的 target，再 fade-in。
          sceneEntrySession.complete(entry.token)
          await hostFade('in', reveal.inMs, 'black', signal)
          break
        case 'cut':
          sceneEntrySession.complete(entry.token)
          break`
const suzhouArrivalReveal = `        case 'fade':
          fadeCurtain = 'black'
          fadeDirection = 'in'
          sceneEntrySession.complete(entry.token)
          await fadeDriver.begin(
            0,
            entry.fadeFromFirstFrame ? undefined : frames.now,
            reveal.inMs,
            signal,
          )
          break
        case 'cut':
          sceneEntrySession.complete(entry.token)
          break`
const suzhouArrivalEntryPlan = `            sceneEntrySession.begin(
              fromSceneId,
              sceneId,
              sourceFrame ?? ctx.getImageData(0, 0, canvas.width, canvas.height),
              entry,
            )`
const beforeSuzhouArrivalEntryPlan = suzhouArrivalEntryPlan.replace(
  '              entry,',
  '              entry.reveal,',
)
const beforeChapterOneEntryHold = `    advanceEntityActions: (dt) => {
      entityActions.advance(dt, (id, source, owner) => {`
const chapterOneEntryHold = `    advanceEntityActions: (dt) => {
      // The target keeps its projected ambient phase until the entry stops owning the reveal.
      const entryHeld =
        autoRunnersPendingForEntry &&
        sceneEntrySession.active?.targetSceneId === activeScene.scene.id
      entityActions.advance(dt, (id, source, owner) => {`

const manualInteractionPartyPose = `    if (triggerEntity?.pages?.[0]?.trigger?.on === 'interact') {
      const layout = activeScene.entitySpriteDefs.get(triggerEntity.id)?.layout
      const frame = worldPresentation.renderedEntityFrame(triggerEntity.id)
      if (
        layout?.kind === 'directional' &&
        frame !== undefined &&
        frame < layout.framesPerDir * 4
      ) {
        // Face the manual interaction as a party. Foreground commands may override the pose.
        for (const follower of world.party.slice(1))
          worldPresentation.setFollowerPose(follower.id, facing, 0)
      }
    }
`
const standingPartyDuringDialogue = `    // Keep the standing party fixed until the last dialogue slot has cleared.
    const canPartyYield = canWriteParty && !dialogBox.visible
`

/** Preserve the older whole-file binding around the exact manual interaction addition. */
export function restoreTestingE2ESideStoryInteractionSource(current, previous, expectedHash) {
  assert(
    current && createHash('sha256').update(current).digest('hex') === expectedHash,
    'side story interaction source differs from the admitted bytes',
  )
  let restored = decodeTerminalUtf8(current)
  for (const [successor, predecessor] of [
    [manualInteractionPartyPose, ''],
    [standingPartyDuringDialogue, ''],
    [
      '      partyCanYield: canPartyYield && !pendingTouchTrigger.pending,',
      '      partyCanYield: canWriteParty && !pendingTouchTrigger.pending,',
    ],
    [
      "        if (canPartyYield && !authority.has('party') && !playerMoved) {",
      "        if (canWriteParty && !authority.has('party') && !playerMoved) {",
    ],
  ]) {
    assert(restored.split(successor).length === 2, 'side story interaction block changed')
    restored = restored.replace(successor, predecessor)
  }
  assert(
    previous?.equals(Buffer.from(restored)),
    'side story interaction changed outside its admitted block',
  )
  return previous
}

/** Replay the historical binding before the source-world touch landing paint. */
export function restoreTestingE2EVisibleTouchSource(current, currentSha256, previousSha256) {
  const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
  assert(
    current && sha256(current) === currentSha256,
    'visible touch source differs from the admitted bytes',
  )
  let restored = decodeTerminalUtf8(current)
  for (const [start, end] of [
    ['  function canPaintUncoveredWorld()', '  const executeProjectScriptEffect = async ('],
    [
      '      beforeEntityStateChange:',
      '      executeEffect: (command, context, signal, commitControl) => {',
    ],
  ]) {
    const first = restored.indexOf(start)
    const next = restored.indexOf(end, first + start.length)
    assert(
      first >= 0 && first === restored.lastIndexOf(start) && next > first,
      'visible touch source block changed',
    )
    restored = restored.slice(0, first) + restored.slice(next)
  }
  for (const [successor, predecessor, count = 1] of [
    ['  spriteScreenY,\n', ''],
    [", eventObjectInViewport, spriteBlitRect } from './render.js'", " } from './render.js'"],
    [
      '  let touchLandingSceneSession: string | undefined\n  let worldOutputComposed = false',
      '  let touchLandingNeedsPaint = false',
    ],
    [
      'const retainLandingTrail =\n        signal && touchLandingSceneSession !== undefined',
      'const retainLandingTrail = signal && touchLandingNeedsPaint',
    ],
    [
      "command.kind === 'nudgeParty' &&\n      (touchLandingSceneSession !== undefined",
      "command.kind === 'nudgeParty' && (touchLandingNeedsPaint",
    ],
    [
      '(touchLandingSceneSession !== undefined || (presentedWorldDialogue',
      '(touchLandingNeedsPaint || (presentedWorldDialogue',
    ],
    [
      "              const previousStepWasSlow =\n                meta.slot?.kind === 'move' && meta.slot.slowCadence && meta.slot.speed === 'slow'",
      '              motion.clearExplicitAnimation(meta.entity.id)',
    ],
    [
      "                if (previousStepWasSlow && automatic.slowCadence && automatic.speed === 'slow')\n                  automatic.slowRestPending = true\n                else motion.clearExplicitAnimation(meta.entity.id)\n",
      '',
    ],
    [
      '                  previousStepWasSlow,\n                )\n              } else {\n                motion.clearExplicitAnimation(meta.entity.id)\n                clearEntityGait(meta.entity.id)\n              }',
      '                )\n              } else clearEntityGait(meta.entity.id)',
    ],
    ['touchLandingSceneSession = currentMotionSceneSessionId()', 'touchLandingNeedsPaint = true'],
    ['touchLandingSceneSession = undefined', 'touchLandingNeedsPaint = false', 2],
    ['\n    worldOutputComposed = false', ''],
    ['\n    worldOutputComposed = true', ''],
    [
      '    presentWorld: (frameAt, reportVisibleWorldPaint) => {',
      '    presentWorld: (frameAt) => {',
    ],
    ['      const canExposeWorld = canPaintUncoveredWorld()\n', ''],
    ['      if (canExposeWorld && worldOutputComposed) reportVisibleWorldPaint?.()\n', ''],
  ]) {
    const parts = restored.split(successor)
    assert.equal(parts.length, count + 1, 'visible touch source block changed')
    restored = parts.join(predecessor)
  }
  const bytes = Buffer.from(restored)
  assert.equal(sha256(bytes), previousSha256, 'visible touch changed outside its admitted blocks')
  return bytes
}

/** The opening fixture gained the same render scratch field as the runtime. */
export function restoreTestingE2EOpeningRenderFixture(current, previous) {
  const text = decodeTerminalUtf8(current)
  const line = '    worldOutputComposed: false,\n'
  const parts = text.split(line)
  assert(
    parts.length === 2 && previous?.equals(Buffer.from(parts.join(''))),
    'opening render fixture changed outside its admitted field',
  )
  return previous
}

/** Keep historical motion receipts tied to their runtime before the slow gait handoff. */
export function restoreTestingE2EChapterOneMotionSource(current, previous) {
  let text = decodeTerminalUtf8(current)
  for (const [successor, predecessor] of [
    ['      slowStepPhase?: number\n', ''],
    ['    previousStepWasSlow = false,\n', ''],
    [
      '    const explicit = this.explicitAnimations.get(id)\n    this.clearExplicitAnimation(id)\n    this.clearGait(id)\n    this.scriptGaitHandoffs.set(id, {',
      '    this.clearGait(id)\n    this.scriptGaitHandoffs.set(id, {',
    ],
    [
      '      ...(previousStepWasSlow\n        ? { slowStepPhase: explicit === undefined ? phase : explicit + 1 }\n        : {}),\n',
      '',
    ],
    [
      "    if (slot.speed === 'slow' && slot.slowCadence && handoff.slowStepPhase !== undefined) {\n      this.walkPhases.set(id, handoff.slowStepPhase)\n      slot.slowRestPending = true\n    } else this.walkPhases.set(id, handoff.phase)",
      '    this.walkPhases.set(id, handoff.phase)',
    ],
  ]) {
    const parts = text.split(successor)
    assert.equal(parts.length, 2, 'chapter one slow gait source block changed')
    text = parts.join(predecessor)
  }
  assert(previous?.equals(Buffer.from(text)), 'chapter one slow gait changed outside its blocks')
  return previous
}

/** Preserve the 024 source audit when chapter one holds ambient actions through reveal. */
export function restoreTestingE2EChapterOneEntrySource(
  current,
  previous,
  admitted,
  entrySource = admitted,
) {
  assert(current && admitted?.equals(current), 'chapter one entry hold source differs from Git')
  let restored = decodeTerminalUtf8(entrySource)
  for (const [successor, predecessor] of [
    [
      suzhouArrivalReveal.replace('          sceneEntrySession.complete(entry.token)\n', ''),
      suzhouArrivalReveal,
    ],
    [chapterOneEntryHold, beforeChapterOneEntryHold],
    [
      `            (entryHeld ||\n              (authority.get(id)?.kind === 'script' && !transporting) ||`,
      `            ((authority.get(id)?.kind === 'script' && !transporting) ||`,
    ],
  ]) {
    const start = restored.indexOf(successor)
    assert(
      start >= 0 && start === restored.lastIndexOf(successor),
      'chapter one entry hold block changed',
    )
    restored = restored.replace(successor, predecessor)
  }
  assert(
    previous?.equals(Buffer.from(restored)),
    'chapter one entry hold changed outside its blocks',
  )
  return previous
}

/** Rebind historical world evidence after the verified event-sprite viewport change. */
export function restoreTestingE2EChapterOneWorldSource(current, previous, admitted) {
  assert(current && admitted?.equals(current), 'chapter one world source differs from Git')
  let restored = decodeTerminalUtf8(current)
  for (const addition of [
    '        eventObject: true,\n',
    `    const eventViewport = {
      width: this.host.canvas.width / this.host.worldScale,
      height: this.host.canvas.height / this.host.worldScale,
    }\n`,
    '        eventViewport,\n',
    '        layers: { eventViewport },\n',
  ]) {
    const start = restored.indexOf(addition)
    assert(
      start >= 0 && start === restored.lastIndexOf(addition),
      'chapter one viewport block changed',
    )
    restored = restored.replace(addition, '')
  }
  assert(
    previous?.equals(Buffer.from(restored)),
    'chapter one world changed outside its viewport blocks',
  )
  return previous
}

/** Keep the historical errand draw audit tied to its recorded observer. */
export function restoreTestingE2EChapterOneErrandSource(current, previous, admitted) {
  assert(current && admitted?.equals(current), 'chapter one errand observer differs from Git')
  let restored = decodeTerminalUtf8(current)
  for (const [successor, predecessor] of [
    [
      `      hasPass = evidence?.actors !== null && evidence?.actors !== undefined,
      viewportCull =
        !drawn && hasPass
          ? recorder.recordViewportCull(evidence.actors, id, pointRender.atMs)
          : null`,
      '      hasPass = evidence?.actors !== null && evidence?.actors !== undefined',
    ],
    [
      `      geometry:
        drawn?.geometry ?? viewportCull?.geometry ?? evidence?.candidates?.[id]?.geometry ?? null,`,
      '      geometry: drawn?.geometry ?? evidence?.candidates?.[id]?.geometry ?? null,',
    ],
    ['      ...(viewportCull ? { viewportCull } : {}),\n', ''],
  ]) {
    const start = restored.indexOf(successor)
    assert(
      start >= 0 && start === restored.lastIndexOf(successor),
      'chapter one errand viewport block changed',
    )
    restored = restored.replace(successor, predecessor)
  }
  assert(
    previous?.equals(Buffer.from(restored)),
    'chapter one errand observer changed outside its viewport blocks',
  )
  return previous
}

/** Historical 005 receipts precede the dock dialogue assertions. Recover their exact source. */
export function restoreTestingE2EChapterOneDockDialogueSource(current, previous) {
  assert(Buffer.isBuffer(current) && Buffer.isBuffer(previous), '005 dock source bytes missing')
  if (current.equals(previous)) return previous
  const text = decodeTerminalUtf8(current)
  const anchor = "const dockScene = 's005'\n"
  const story = 'export function assertErrandStory(trace, engine, shown) {'
  const start = text.indexOf(anchor)
  const end = text.indexOf(story)
  assert(
    start >= 0 &&
      start === text.lastIndexOf(anchor) &&
      end > start &&
      end === text.lastIndexOf(story),
    '005 dock assertion boundaries changed',
  )
  assert.equal(
    createHash('sha256').update(text.slice(start, end)).digest('hex'),
    '2ede2c5f3f7d40ef6e35ce32c6f4c43316b737ba2aa689a936ab5466f80124ed',
    '005 dock assertion block differs from the admitted bytes',
  )
  let restored = text.slice(0, start) + text.slice(end)
  const paths = "import { dirname, resolve } from 'node:path'\n"
  const browserJourney = "import { repoRoot, sha256 } from './browser-journey.mjs'\n"
  const approach = "  assert(arrival.length > 1, 'missing actual Xianglan approach')\n"
  for (const [successor, predecessor] of [
    [
      paths +
        "import { isDeepStrictEqual } from 'node:util'\n" +
        "import locale from '../../projects/pal/content/locale.json' with { type: 'json' }\n",
      paths,
    ],
    [
      browserJourney +
        "import { sourceDialogueText } from './causal-recording-contract.mjs'\n" +
        "import { canonicalPosition } from './coordinate-evidence.mjs'\n",
      browserJourney,
    ],
    [`${approach}  return assertErrandDockDialogue(trace, engine)\n}`, `${approach}}`],
  ]) {
    const parts = restored.split(successor)
    assert.equal(parts.length, 2, '005 dock assertion import or caller changed')
    restored = parts.join(predecessor)
  }
  assert(previous.equals(Buffer.from(restored)), '005 source changed outside its dock assertions')
  return previous
}

const innFadeImport = "import { assertInnDepartureAuntRoomFade } from './inn-departure-fade.mjs'\n"

function restoreInnFadeSource(current, previous, witness, changes, source) {
  assert(Buffer.isBuffer(current) && Buffer.isBuffer(previous), '023 fade source bytes missing')
  if (current.equals(previous)) return previous
  assert(
    Buffer.isBuffer(witness) &&
      createHash('sha256').update(witness).digest('hex') ===
        '363719bf09a5ad302b35e84678505dd93911e9a77418d29663eb4c6338fe3d82',
    '023 room fade witness differs from its admitted source',
  )
  let expected = decodeTerminalUtf8(previous)
  for (const [before, after] of changes) {
    const parts = expected.split(before)
    assert.equal(parts.length, 2, '023 room fade predecessor anchor changed')
    expected = parts.join(after)
  }
  assert(
    current.equals(Buffer.from(expected)),
    `023 ${source} changed outside the room fade witness`,
  )
  return previous
}

/** The published 023 report used the comparison before the room fade witness was added. */
export function restoreTestingE2EChapterOneInnFadeOracle(current, previous, witness) {
  const routeImport = "import { fixedRoutePlan } from './fixed-route-plan.mjs'\n"
  const hall =
    '  const hallDeparture = verifyHallDeparture(visual, frameRows, story.value, engine, issue)\n'
  const report = '    nativeDraws,\n    hallDeparture,\n'
  return restoreInnFadeSource(
    current,
    previous,
    witness,
    [
      [routeImport, routeImport + innFadeImport],
      [
        hall,
        hall +
          '  const auntRoomFade = assertInnDepartureAuntRoomFade(presentation.value, story.value, engine)\n',
      ],
      [report, `${report}    auntRoomFade,\n`],
    ],
    'source',
  )
}

/** Recover the continuous caller used by historical 023 evidence. */
export function restoreTestingE2EChapterOneInnFadeCaller(current, previous, witness) {
  const routeImport = "import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'\n"
  const save = '        const savePresentation = async (name) => {\n'
  const exportPresentation = '          return writeEvidenceArtifact(out, name, data)\n'
  const start = `            await page.evaluate(() => window.__palacePresentation.arm())
            await stand(INN_DEPARTURE_START)
`
  const writeMain =
    "          report.presentation = await savePresentation('023-presentation.json')\n"
  const complete = `          if (live) {
            report.route.status = 'passed'
            report.endWorld = { ...INN_DEPARTURE_END, controlReturned: true }
`
  const exportStory = `            report.contextTraces = [
              await writeLongEvidenceArtifact(out, '023-live-trace.json', await archive()),
            ]
`
  return restoreInnFadeSource(
    current,
    previous,
    witness,
    [
      [routeImport, routeImport + innFadeImport],
      [save, '        const savePresentation = async (name, storyTrace) => {\n'],
      [
        exportPresentation,
        `          const proof = await writeEvidenceArtifact(out, name, data)
          if (storyTrace) {
            report.presentation = proof
            report.auntRoomFade = assertInnDepartureAuntRoomFade(data, storyTrace, engine)
          }
          return proof
`,
      ],
      // Only a diagnostic Reforge entry verifies the native 022 restore before presentation.
      [
        start,
        `            if (live.diagnosticStart && !game) {
              const handoff = live.previous.diagnosticHandoff
              const prior = handoff.sceneRuntimeRef
                ? { ...handoff.payload, sceneRuntime: live.previous.world.sceneRuntime }
                : handoff.payload
              report.checks.predecessorRestore = verifyTempleRestore(engine, await archive(), prior)
            }
${start}`,
      ],
      [
        writeMain + complete + exportStory,
        `          const storyTrace = await archive()
          if (live)
            report.contextTraces = [
              await writeLongEvidenceArtifact(out, '023-live-trace.json', storyTrace),
            ]
          report.presentation = await savePresentation('023-presentation.json', storyTrace)
${complete}`,
      ],
    ],
    'continuous caller',
  )
}

/** Restore the historical report after verifying the reviewed chapter one insertion. */
export function restoreTestingE2EChapterOneCommonIssues(current, previous, admitted) {
  assert(current && admitted?.equals(current), 'chapter one common issues differs from Git')
  const body = decodeTerminalUtf8(current)
  const heading = '\n### 2026-12-05 可见演员的原生出屏裁剪\n'
  const start = body.indexOf(heading)
  const end = body.indexOf('\n### 2026-11-04 RF001 观测增补的适用性\n', start + heading.length)
  assert(start >= 0 && start === body.lastIndexOf(heading) && end > start)
  assert(
    previous?.equals(Buffer.from(body.slice(0, start) + body.slice(end))),
    'chapter one common issues changed outside the reviewed insertion',
  )
  return previous
}

/** Verify the new workflow section before checking the unchanged 024 publication. */
export function restoreTestingE2EChapterOneContinuousContract(current, previous, admittedSha256) {
  const digest = createHash('sha256').update(current).digest('hex')
  assert.equal(digest, admittedSha256, 'chapter one continuous contract differs from admission')
  const body = decodeTerminalUtf8(current)
  const heading = '\n### 连续剧情验收\n'
  const start = body.indexOf(heading)
  const end = body.indexOf('\n### 1. 产品定位与前置关系\n', start + heading.length)
  assert(start >= 0 && start === body.lastIndexOf(heading) && end > start)
  assert(
    previous?.equals(Buffer.from(body.slice(0, start) + body.slice(end))),
    'chapter one continuous contract changed outside the reviewed section',
  )
  return previous
}

/** Recover unchanged historical callers after verifying the exact 024 entry-reveal edits. */
export function restoreTestingE2ESuzhouArrivalSource(current, previous, published) {
  assert(
    current && published?.equals(current),
    '024 Reforge entry-reveal source differs from its reviewed Git source',
  )
  let restored = decodeTerminalUtf8(current)
  for (const [successor, predecessor] of [
    [suzhouArrivalReveal, beforeSuzhouArrivalReveal],
    [suzhouArrivalEntryPlan, beforeSuzhouArrivalEntryPlan],
  ]) {
    const start = restored.indexOf(successor)
    assert(
      start >= 0 && start === restored.lastIndexOf(successor),
      '024 Reforge entry-reveal source is missing an exact successor block',
    )
    restored = restored.replace(successor, predecessor)
  }
  assert(
    previous?.equals(Buffer.from(restored)),
    '024 Reforge entry-reveal source changed outside its admitted blocks',
  )
  return previous
}

const taskReceipts = new Map([
  ['E2E-011-1-blackout-narration-color-20261128.json', ['011', 'palace-overnight', 'originals']],
  ['E2E-011-1-palace-overnight-20261128.json', ['011', 'palace-overnight', 'archive']],
  ['E2E-012-1-recording-cadence-20261129.json', ['012', 'return-to-inn', 'artifacts']],
  ['E2E-012-1-return-to-inn-20261128.json', ['012', 'return-to-inn', 'artifacts']],
  ['E2E-013-1-inn-recovery-20261129.json', ['013', 'inn-recovery', 'artifacts']],
  [
    'E2E-014-1-night-exit-to-hillside-20261202.json',
    ['014', 'night-exit-to-hillside', 'artifacts'],
  ],
  [
    'E2E-015-1-hillside-to-mountain-temple-20261202.json',
    ['015', 'hillside-to-mountain-temple', 'artifacts'],
  ],
  ['E2E-016-1-jiu-jianxian-teaching-20261202.json', ['016', 'jiu-jianxian-teaching', 'runtime']],
  ['E2E-017-1-temple-return-20261202.json', ['017', 'temple-return', 'runtime']],
  ['E2E-018-1-inn-bedroom-rescue-20261203.json', ['018', 'inn-bedroom-rescue', 'runtime']],
  ['E2E-018-1-inn-bedroom-rescue-tempo-20261203.json', ['018', 'inn-bedroom-rescue', 'runtime']],
  [
    'E2E-018-1-inn-bedroom-rescue-quick-win-20261203.json',
    ['018', 'inn-bedroom-rescue', 'runtime'],
  ],
  ['E2E-019-1-island-return-20261203.json', ['019', 'island-return', 'runtime']],
  ['E2E-020-1-palace-farewell-20261204.json', ['020', 'palace-farewell', 'runtime']],
  ['E2E-021-1-inn-door-return-20261204.json', ['021', 'inn-door-return', 'runtime']],
  ['E2E-022-1-inn-ambush-20261204.json', ['022', 'inn-ambush', 'runtime']],
  ['E2E-023-1-inn-departure-20261205.json', ['023', 'inn-departure', 'runtime']],
  [suzhouArrivalReceipt, ['024', 'suzhou-arrival', 'runtime']],
])
export const storyReceiptTemplateId = 'evidence-receipt-v1'
export const storyReceiptVariant = 'historical-evidence-receipt-artifact-native-v1'
export const isTestingE2EStoryReceipt = (path) =>
  path.startsWith(receiptDirectory) && taskReceipts.has(path.slice(receiptDirectory.length))

function assertStoryReceipt(path, bytes, { readSource, readFixed }) {
  const file = path.slice(receiptDirectory.length)
  const [fragment, slug, references] = taskReceipts.get(file)
  const receipt = parseTerminalJson(bytes)
  assert.equal(receipt.fragment, fragment, `story receipt fragment mismatch: ${path}`)
  assert.equal(receipt.status, 'review', `story receipt execution status changed: ${path}`)
  assert(
    Object.keys(receipt[references] ?? {}).length > 0,
    `story receipt original references missing: ${path}`,
  )
  const owner = readSource(`docs/tasks/cards/E2E-${fragment}-1-${slug}.md`)
  assert(
    owner?.includes(Buffer.from(`(../evidence/${file})`)),
    `story receipt owner link missing: ${path}`,
  )
  assert(
    bytes.equals(readFixed(path)),
    `story receipt differs from its reviewed Git source: ${path}`,
  )
  return receipt
}

function hasDirectLink(markdown, target) {
  return markdownLinks(markdown, { positions: true }).some(
    (link) =>
      link.target === target &&
      markdown.slice(link.start - 2, link.start) === '](' &&
      markdown[link.end] === ')',
  )
}

/** Admit only the fixed 024 receipt and its one paragraph over the 023 contract. */
export function restoreTestingE2ESuzhouArrivalPublication(path, bytes, inputs, readPublished) {
  if (path === testingE2ESuzhouArrivalReceiptPath) {
    const receipt = assertStoryReceipt(path, bytes, { ...inputs, readFixed: readPublished })
    for (const readOwner of [inputs.readSource, readPublished]) {
      const owner = readOwner(suzhouArrivalOwner)
      assert(
        owner && hasDirectLink(decodeTerminalUtf8(owner), `../evidence/${suzhouArrivalReceipt}`),
        `024 story receipt owner link missing: ${suzhouArrivalOwner}`,
      )
    }
    assert.equal(receipt.runtime.status, 'passed', '024 must have passed its formal comparison')
    assert.equal(receipt.media?.status, 'passed', '024 must have passed its recording comparison')
    return bytes
  }

  assert.equal(path, testingE2EStoryContractPath)
  assert(bytes.equals(readPublished(path)), '024 contract differs from its reviewed Git source')
  const predecessor = inputs.readFixed(path)
  const previous = decodeTerminalUtf8(predecessor).split('\n')
  const anchor = previous.findIndex((line) => line.startsWith('片段 `023` '))
  const insertion = anchor + 2
  assert(
    anchor >= 0 &&
      previous[anchor + 1] === '' &&
      previous[insertion]?.startsWith('逐段任务卡引用这条命令的原件和结果。'),
    '024 contract insertion point after 023 is missing',
  )
  const current = decodeTerminalUtf8(bytes).split('\n')
  const paragraph = current[insertion]
  const card = '../../tasks/cards/E2E-024-1-suzhou-arrival.md'
  const fragment = '片段 `024` '
  const link = ` [024 任务卡](${card})`
  assert(
    paragraph?.startsWith(fragment) &&
      !paragraph.includes('\r') &&
      paragraph.endsWith(link) &&
      paragraph.slice(fragment.length, -link.length).trim() &&
      hasDirectLink(paragraph, card) &&
      current[insertion + 1] === '',
    '024 contract must add one paragraph with its owner link after 023',
  )
  assert(
    Buffer.from(current.toSpliced(insertion, 2).join('\n')).equals(predecessor),
    '024 contract changed outside its admitted paragraph',
  )
  return restoreTestingE2EStoryBindings(path, predecessor, inputs)
}

const pointer = ({ path, lines }) => `${path}:${lines}`
const metadata = (text) => /<!-- testing-meta\n([\s\S]*?)\n-->/u.exec(text)

function sourceSlice(reference, sources) {
  const [start, end = start] = reference.lines.split('-').map(Number)
  return decodeTerminalUtf8(sources.read(reference.path))
    .split('\n')
    .slice(start - 1, end)
    .join('\n')
}

function islandReturnCallerSlice(id, path, source) {
  if (id === 'runtime-battle-host' && path === bootstrap)
    return source.replace(
      '      worldDefeatFrameCapture:',
      `      commitEnemyFlight: (owner) => {
        const encounter = hostileEncounter
        if (encounter?.signal === owner) encounter.commitEnemyFlight()
      },
      worldDefeatFrameCapture:`,
    )
  if (path === battleHost)
    return source.replace(
      '    this.ports.finishWorld(session, result)',
      `    this.ports.finishWorld(session, result)
    if (result === 'enemyFled') this.ports.commitEnemyFlight?.(signal)`,
    )
  return source
}

function checkPeachGroveLabels(base, live) {
  const scene = parseTerminalJson(base)
  const exit = scene.entities.find(({ id }) => id === 'e210').behaviors.trigger.default
  assert.equal(exit.label, '默认触发行为')
  assert.equal(exit.flow.stages.length, 1)
  const [step] = exit.flow.stages
  assert.equal(step.id, 'initial')
  assert.equal(step.label, undefined)
  exit.label = '离开桃花林'
  step.label = '走回迷宫外侧'
  assert.deepEqual(parseTerminalJson(live), scene, '009 peach grove changed beyond exit labels')
}

function checkMetadata(before, current, sourcePath, { readSource, readBase, readFixed }) {
  assert.equal(current.sourceRefs.length, before.sourceRefs.length)
  const oldSources = testingBridgeSources(readBase)
  const liveSources = testingBridgeSources(readSource)
  const hasIslandReturn = current.revision.history.some(
    ({ action }) => action === islandReturnSourceAction,
  )
  const secondary = (secondaryBindings.get(before.id) ?? []).filter(
    (path) =>
      (path !== battleHost || hasIslandReturn) &&
      (![rewards, peachGrove, sharedScripts].includes(path) ||
        !readFixed(path).equals(readBase(path))),
  )
  const paths = [sourcePath, ...secondary]
  for (const path of paths)
    assert(liveSources.read(path)?.equals(readFixed(path)), `story source drift: ${path}`)
  if (secondary.includes(peachGrove))
    checkPeachGroveLabels(oldSources.read(peachGrove), liveSources.read(peachGrove))
  const previousRefs = before.sourceRefs.filter((old, index) => {
    const next = current.sourceRefs[index]
    if (!paths.includes(old.path)) {
      assert.deepEqual(next, old, 'source reference outside story bindings')
      return false
    }
    assert(!same(next, old), 'story reference was not rebound')
    assert.deepEqual({ ...next, lines: old.lines, sha256: old.sha256 }, old)
    assertTestingBridgeReference(old, oldSources)
    assertTestingBridgeReference(next, liveSources)
    // Match the render observer range admitted with the opt-in compact collector.
    if (old.path === errandObserver) {
      assert.equal(next.lines, '1-132', '005 must retain its complete render observer range')
      assert.equal(
        createHash('sha256').update(sourceSlice(next, liveSources)).digest('hex'),
        errandObserverRangeSha256,
        '005 render observer range changed',
      )
    } else if (old.path === islandComparison) {
      assert(
        readSource(islandAnimation)?.equals(readFixed(islandAnimation)),
        '007 chase oracle drift',
      )
      const previous = sourceSlice(old, oldSources)
      const expected = previous
        .replace('[eventPath, scriptPath]', '[eventPath, scriptPath, assetsPath]')
        .replace(
          'compareChase(game, reforge, left[1], right[1], originals)',
          'await compareChase(\n        root,\n        game,\n        reforge,\n        left[1],\n        right[1],\n        originals,\n        semanticSources,\n      )',
        )
      assert.equal(sourceSlice(next, liveSources), expected, '007 route and encounter caller drift')
    } else {
      const previous = sourceSlice(old, oldSources)
      assert.equal(
        sourceSlice(next, liveSources),
        hasIslandReturn ? islandReturnCallerSlice(before.id, old.path, previous) : previous,
        'story caller slice changed',
      )
    }
    return true
  })
  assert(previousRefs.length > 0, 'story source binding is missing')

  const history = before.revision.history
  const updatedHistory = current.revision.history
  assert.deepEqual(updatedHistory.slice(0, history.length), history, 'story history was rewritten')
  const appended = updatedHistory.slice(history.length)
  for (const path of paths) {
    const original = previousRefs.filter((ref) => ref.path === path)
    const first = appended.find((entry) =>
      entry.previousSourceRefs.some((ref) => ref.path === path),
    )
    assert(original.length > 0)
    assert.deepEqual(
      first?.previousSourceRefs.filter((ref) => ref.path === path),
      original,
      'story predecessor refs changed',
    )
  }
  for (const entry of appended) {
    const receipt = receipts.get(entry.action)
    assert(
      receipt && entry.evidence === `docs/tasks/${receipt}` && readSource(entry.evidence)?.length,
    )
    assert(/^[a-f0-9]{40}$/u.test(entry.base) && /^\d{4}-\d{2}-\d{2}$/u.test(entry.date))
    const allowed =
      entry.action === 'temple-return-chase-frames'
        ? worldPresentation
        : entry.action === 'island-chase-world-clock'
          ? [islandComparison]
          : entry.action === 'inn-rescue-hidden-exp-source'
            ? [rewards]
            : entry.action === islandReturnSourceAction
              ? [sourcePath, battleHost]
              : entry.action === islandReturnIntervalSourceAction
                ? [errandObserver]
                : entry.action === peachGroveLabelAction
                  ? [peachGrove]
                  : entry.action === innAmbushSourceAction
                    ? [sourcePath, sharedScripts]
                    : [sourcePath]
    assert(
      entry.scope.trim() &&
        entry.previousSourceRefs.length > 0 &&
        entry.previousSourceRefs.every(
          (ref) => paths.includes(ref.path) && allowed.includes(ref.path),
        ),
    )
  }
  assert.deepEqual(
    { ...current, sourceRefs: before.sourceRefs, revision: { ...current.revision, history } },
    before,
    'story publication changed accepted facts outside its source bindings',
  )
  return appended
}

function checkEvidence(before, bytes, entry, appended) {
  const moved = new Map(
    before.sourceRefs.map((old, index) => [pointer(old), pointer(entry.sourceRefs[index])]),
  )
  assert.deepEqual(
    parseTerminalJson(bytes),
    {
      ...before,
      sourceRefs: entry.sourceRefs,
      claims: before.claims.map((claim) => ({
        ...claim,
        evidence: claim.evidence.map((source) => moved.get(source) ?? source),
      })),
      history: [...before.history, ...appended],
    },
    'story source evidence changed past execution or judgments',
  )
}

/** Verify admitted story sources before replaying their earlier publication checks. */
export function restoreTestingE2EStoryBindings(path, bytes, inputs) {
  if (isTestingE2EStoryReceipt(path)) {
    assertStoryReceipt(path, bytes, inputs)
    return bytes
  }
  if (path === testingE2EStoryContractPath) {
    assert(bytes.equals(inputs.readFixed(path)), 'reviewed story E2E contract drift')
    return inputs.readBase(path)
  }
  if (!path.startsWith('docs/testing/')) return bytes
  const beforeCatalog = parseTerminalJson(inputs.readBase(catalogPath))
  const fixedCatalog = parseTerminalJson(inputs.readFixed(catalogPath))
  if (path === catalogPath) {
    assert(bytes.equals(inputs.readFixed(path)), 'story testing catalog drift')
    assert.deepEqual({ ...fixedCatalog, entries: beforeCatalog.entries }, beforeCatalog)
    assert.deepEqual(
      fixedCatalog.entries.map(({ id }) => id),
      beforeCatalog.entries.map(({ id }) => id),
    )
    for (const [index, old] of beforeCatalog.entries.entries()) {
      const entry = fixedCatalog.entries[index]
      const sourcePath = primaryBinding(old.id, inputs)
      if (sourcePath) checkMetadata(old, entry, sourcePath, inputs)
      else assert.deepEqual(entry, old, 'unrelated testing catalog entry changed')
    }
    return inputs.readBase(path)
  }

  const index = beforeCatalog.entries.findIndex(
    ({ id, canonical, evidence }) =>
      primaryBinding(id, inputs) &&
      [canonical, evidence].some((file) => path === `docs/testing/${file}`),
  )
  if (index === -1) return bytes
  const prior = inputs.readBase(path)
  assert(bytes.equals(inputs.readFixed(path)), `story testing publication drift: ${path}`)
  const old = beforeCatalog.entries[index]
  const entry = fixedCatalog.entries[index]
  const appended = checkMetadata(old, entry, primaryBinding(old.id, inputs), inputs)
  if (path.endsWith('.json')) {
    checkEvidence(parseTerminalJson(prior), bytes, entry, appended)
  } else {
    const previous = decodeTerminalUtf8(prior)
    const current = decodeTerminalUtf8(bytes)
    const oldMeta = metadata(previous)
    const meta = metadata(current)
    assert(oldMeta && meta, `story report metadata missing: ${path}`)
    assert.deepEqual(parseTerminalJson(Buffer.from(meta[1])), {
      ...parseTerminalJson(Buffer.from(oldMeta[1])),
      sourceRefs: entry.sourceRefs,
      revision: entry.revision,
    })
    assert.equal(
      current.replace(meta[0], () => oldMeta[0]),
      previous,
      'story report prose changed',
    )
  }
  return prior
}
