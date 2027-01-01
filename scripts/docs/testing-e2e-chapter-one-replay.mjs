import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { decodeTerminalUtf8 } from './terminal-json.mjs'

// These patches are tied to published sources. The caller supplies immutable snapshots.
// Every substitution must match exactly once unless the publication records a count.
function replacePublishedBlocks(text, changes, diagnostic) {
  for (const [successor, predecessor, count = 1] of changes) {
    const parts = text.split(successor)
    assert.equal(parts.length, count + 1, diagnostic)
    text = parts.join(predecessor)
  }
  return text
}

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
  restored = replacePublishedBlocks(
    restored,
    [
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
    ],
    'visible touch source block changed',
  )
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
  text = replacePublishedBlocks(
    text,
    [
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
    ],
    'chapter one slow gait source block changed',
  )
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
  restored = replacePublishedBlocks(
    restored,
    [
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
    ],
    '005 dock assertion import or caller changed',
  )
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
  const expected = replacePublishedBlocks(
    decodeTerminalUtf8(previous),
    changes,
    '023 room fade predecessor anchor changed',
  )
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

// Each insertion has a fixed boundary and digest. Recover the whole predecessor
// before checking any earlier publication.
const baiheContract = {
  name: 'Baihe',
  heading: '片段 [042–052](stages/042-052-baihe-return/report.md)',
  sha256: 'a7f132db90d3eeb460e6b02e979c18f3f3cd893efa562c421b084ff02bd7add0',
  predecessor: '041',
  edits: [
    ['Last reviewed: 2026-12-26', 'Last reviewed: 2026-12-03'],
    [
      '[滚动流程攻略](../../lore/timeline.md)',
      '[滚动流程攻略](../../lore/timeline.md#盛渔村开场滚动攻略)',
    ],
  ],
}
const guiyinContract = {
  name: 'Guiyin',
  heading: '第四章 [053–065](stages/053-065-guiyin/report.md)',
  sha256: 'a32822e26d1761487727079d41229a022160206aed209d40c5a0292304131ab0',
  predecessor: '052',
  edits: [['Last reviewed: 2026-12-27', 'Last reviewed: 2026-12-26']],
}

const yangzhouContract = {
  name: 'Yangzhou',
  heading: '[第五、六章联跑](',
  sha256: 'd5d9f513ef8f89c7e17433a0639da6c9dead9b33e2605435c6068367d9aef116',
  predecessor: '065',
  edits: [
    [
      '遇到布包这类两地交接，分别核两条面向条件、物品扣除、目标和返回边，不能把第一个未命中分支当成普通提示。',
      '',
    ],
  ],
}

const capitalContract = {
  name: 'Capital',
  heading: '[第七章京城蝶恋](',
  sha256: 'a1052abb5c8a3281441a406e79414a97c9de303fc39a86a3c7f9fdfc47d39cb8',
  predecessor: '096',
  edits: [
    ['Last reviewed: 2026-12-29', 'Last reviewed: 2026-12-27'],
    [
      '台账沿用`plan-status-v1`，唯一的 `json script-progress-ledger` 围栏列出有序分卷。按[批次追加](cross-stage/script-progress.md#批次追加与复验)，跨卷连续核对全部事件。',
      '台账沿用`plan-status-v1`，仅其唯一`json script-progress-ledger`命名围栏保存机器事件；',
    ],
  ],
}

const shushanContract = {
  name: 'Shushan',
  heading: '联跑前按实际主线计划核对每端录像容量。',
  sha256: '5e8be9a7e96ff95939bd0cba30d1f8757ec60453f50b2709a34163f101296f5c',
  predecessor: '120',
  edits: [
    ['Last reviewed: 2026-12-30', 'Last reviewed: 2026-12-29'],
    [
      '追击可能挡路时，按先后顺序核怪物走位、队伍下一落点和交权。平轴会随机选向时，两侧都要验证。任一方向可能挡步，须先调整路线或验证恢复动作再放行。',
      '',
    ],
    [
      '- 同一份共享脚本或道具目录按规范载入后的内容摘要压缩留存一次。共享库与道具可能分别变化，先试当前定义，再核归档原件和组合后的整份旧程序摘要。脚本依赖和道具依赖各自单独核准。仅[同版读档边界](../../phase2/specs/save-system.md#当前读档边界)列出的孤立菜单修正可附旧道具目录。任何已接触该道具的终档回退到接触前，原始作者数据哈希与装载后目录哈希分开核。\n\n',
      '',
    ],
    [
      '- 遇到场景到战斗的对白接续，按[首句合同](../../phase2/specs/script-system.md)核对同一页。逐带查换场底图、实绘叠字和唯一确认。角色伤重等战中自动台词按触发行动、逐字绘制、持续时间和无输入清除单独核验。确认框紧接渐隐时，从选定画面逐帧检查文字、头像及选项一同暗下，核第一亮的场景坐标和人物朝向。只有合成画面而无活跃文字槽的帧仍须验画面。\n',
      '',
    ],
    [
      '\n浏览器录制按实际画布像素数设置 VP9 目标码率，每像素每秒 14 位。分片与连续录制共用同一公式。战斗切入等高变化画面的验收仍逐帧绑定原始绘制与解码帧。因编码失真重新取证时，保留原失败帧及其执行身份。已有下游继续引用实际读取的前驱，另录片段须保留自己配套的验证原件。\n\n剧情战分屏按两次实际缩放核对视频。原始画布以关闭平滑的浏览器采样为准。1280×800 到 64×40 时，偶数边长格取中心四点的左上点，即每格从零数第 9 列、第 9 行。分屏每侧为 640×400，先按发布时的 2×2 面积均值投影源片，在该图与解码后的分屏各取每格第 4 列、第 4 行。两次解码源片须逐帧同时间戳。原始绘制、关键画面与停帧仍分别核验，不能按误差逐帧挑选采样点。\n',
      '',
    ],
  ],
}

const miaoContract = {
  name: 'Miao',
  heading: '[第九章苗疆寻药](',
  sha256: '8422b25c0f2c62e0818d498dc9a90b0d7f9cc54a77a2fe423c2521d9fe0e1275',
  predecessor: '157',
  edits: [
    ['只读实体状态条件引用的未来交谈对象、', ''],
    ['Last reviewed: 2027-01-01', 'Last reviewed: 2026-12-30'],
  ],
}

function restoreChapterContract(body, prior, { name, heading, sha256, predecessor, edits }) {
  const start = body.indexOf(heading)
  const end = body.indexOf('#### 路人推挤和交接', start)
  assert(
    start >= 0 && start === body.lastIndexOf(heading) && end > start,
    `${name} contract boundaries`,
  )
  assert.equal(
    createHash('sha256').update(body.slice(start, end)).digest('hex'),
    sha256,
    `${name} replay instructions changed`,
  )
  const recovered = replacePublishedBlocks(
    body.slice(0, start) + body.slice(end),
    edits,
    `${name} editorial changes`,
  )
  assert(
    prior.equals(Buffer.from(recovered)),
    `contract differs from the ${predecessor} predecessor`,
  )
  return recovered
}

/** Verify the new workflow section before checking the unchanged 024 publication. */
export function restoreTestingE2EChapterOneContinuousContract(
  current,
  previous,
  admittedSha256,
  baiheBase,
  guiyinBase,
  yangzhouBase,
  capitalBase,
  shushanBase,
  miaoBase,
) {
  const digest = createHash('sha256').update(current).digest('hex')
  assert.equal(digest, admittedSha256, 'chapter one continuous contract differs from admission')
  const text = decodeTerminalUtf8(current)
  const beforeMiao = miaoBase ? restoreChapterContract(text, miaoBase, miaoContract) : text
  const beforeShushan = shushanBase
    ? restoreChapterContract(beforeMiao, shushanBase, shushanContract)
    : beforeMiao
  const beforeCapital = capitalBase
    ? restoreChapterContract(beforeShushan, capitalBase, capitalContract)
    : beforeShushan
  const beforeYangzhou = yangzhouBase
    ? restoreChapterContract(beforeCapital, yangzhouBase, yangzhouContract)
    : beforeCapital
  const beforeGuiyin = guiyinBase
    ? restoreChapterContract(beforeYangzhou, guiyinBase, guiyinContract)
    : beforeYangzhou
  const body = baiheBase
    ? restoreChapterContract(beforeGuiyin, baiheBase, baiheContract)
    : beforeGuiyin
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
