import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import locale from '../../projects/pal/content/locale.json' with { type: 'json' }
import { repoRoot, sha256 } from './browser-journey.mjs'
import { sourceDialogueText } from './causal-recording-contract.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import {
  LONG_EVIDENCE_MAX_BYTES,
  longEvidenceArtifact,
  readLongEvidenceArtifact,
} from './long-evidence.mjs'
import {
  assertMealCaseReport,
  assertMealDialogue,
  mealSaveView,
  readMealContract,
} from './meal-contract.mjs'
import { openingFrameMatches } from './opening-frame.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

export const ERRAND_PHASE_ROWS = {
  aunt: [211, 212, 213, 214, 215, 217, 219, 221, 223],
  fish: [603, 604, 605, 606],
  water: [552, 553, 554, 555, 557, 558, 560, 561, 562, 564, 565],
  zhang: [515, 516, 517, 518, 519, 521, 522],
  news: [282, 283, 284, 286, 288, 289, 290, 292, 293],
}

/** A runtime-ready flag alone cannot close the story before its first successful draw. */
export function errandReadyPresentation(trace) {
  const cleared = trace.pages.at(-1),
    draw = trace.worldRender,
    control = trace.control
  return !!(
    cleared &&
    cleared.page === null &&
    draw &&
    control?.state === true &&
    draw.order >= control.order &&
    cleared.order > control.order &&
    draw.sceneVisit === control.sceneVisit &&
    cleared.sceneVisit === draw.sceneVisit
  )
}

export function assertErrandStoryBoundary(trace, report) {
  const end = report.storyScope?.end?.afterOrder
  assert(Number.isSafeInteger(end), '005 story end missing')
  assert.equal(end, report.milestones.news.order, '005 scope must bind the ready milestone')
  const through = (event) => event.order <= end
  assert(
    errandReadyPresentation({
      pages: trace.pages.filter(through),
      worldRender: trace.worldRenders.findLast(through),
      control: trace.events.findLast((event) => event.kind === 'control' && through(event)),
    }),
    '005 story end lacks a completed control-ready draw and dialogue clear',
  )
}
// Bound the compact physical archive, not its repeatedly expanded snapshot projection.
export const ERRAND_TRACE_MAX_BYTES = LONG_EVIDENCE_MAX_BYTES
export function errandTraceArtifact(trace) {
  return longEvidenceArtifact(trace, ERRAND_TRACE_MAX_BYTES)
}
export const ERRAND_GUARD_ROWS = {
  auntRepeat: [129, 130],
  zhangReminder: [524, 525, 526, 527],
  zhangPrayer: [529, 530, 531],
}
export function errandCaseRows(caseName) {
  assert(['story', 'guards', 'saves'].includes(caseName), 'unknown 005 case')
  return [
    ...ERRAND_PHASE_ROWS.aunt,
    ...(caseName === 'guards' ? ERRAND_GUARD_ROWS.auntRepeat : []),
    ...ERRAND_PHASE_ROWS.fish,
    ...ERRAND_PHASE_ROWS.water,
    ...ERRAND_PHASE_ROWS.zhang,
    ...(caseName === 'guards'
      ? [...ERRAND_GUARD_ROWS.zhangReminder, ...ERRAND_GUARD_ROWS.zhangPrayer]
      : []),
    ...ERRAND_PHASE_ROWS.news,
  ].map((id) => `dlg.${id}`)
}

export function assertErrandCaseReport(report) {
  assert(['game', 'reforge'].includes(report.engine))
  assert.equal(report.fragment, '005')
  assert.equal(report.kind, 'verify')
  assert.equal(report.profile, 'verify')
  assert.equal(report.name, `${report.engine}-005-${report.case}`)
  assert.equal(report.status, 'passed')
  assert.equal(report.core?.status, 'passed')
  assert.equal(report.route?.status, 'passed')
  assert.equal(report.sourceHashesStable, true)
  assert.deepEqual(report.errors, [])
  assert.match(report.revision, /^[a-f0-9]{40}$/)
  assert.match(report.predecessor.sha256, /^[a-f0-9]{64}$/)
  assert(Object.keys(report.core.sourceHashes).length > 0)
  for (const hash of Object.values(report.core.sourceHashes)) assert.match(hash, /^[a-f0-9]{64}$/)
  assert.deepEqual(report.core.rows, errandCaseRows(report.case))
  const checks = [
    ...Object.keys(ERRAND_PHASE_ROWS),
    'causality',
    'end',
    ...(report.case === 'guards' ? Object.keys(ERRAND_GUARD_ROWS) : []),
    ...(report.case === 'saves' ? ['endRestore', 'backgroundContinuation'] : []),
  ]
  assert.deepEqual(Object.keys(report.checks).sort(), checks.sort(), 'incomplete 005 case checks')
  for (const check of checks) assert.equal(report.checks[check], 'passed')
  assert.equal(report.contexts.length, report.case === 'saves' ? 2 : 1)
  for (const context of report.contexts) assert.deepEqual(context.initialDatabases, [])
  assert.equal(report.contextTraces.length, report.contexts.length)
  for (const artifact of report.contextTraces) {
    assert.match(artifact.sha256, /^[a-f0-9]{64}$/)
    assert(
      Number.isInteger(artifact.byteLength) &&
        artifact.byteLength > 0 &&
        artifact.byteLength <= ERRAND_TRACE_MAX_BYTES,
      'invalid or excessive trace byte size',
    )
  }
  assert.equal(report.storyEndWorldHash, sha256(JSON.stringify(report.storyEndWorld)))
  assertErrandEndWorld(report.storyEndWorld, report.engine)
  assert(openingFrameMatches(report.endFrame), '005 end canvas invalid')
  if (report.case === 'saves') {
    assert.equal(report.checkpoint?.path, '005.end.save.json')
    assert.match(report.checkpoint.sha256, /^[a-f0-9]{64}$/)
    assert.equal(report.endWorldHash, sha256(JSON.stringify(report.endWorld)))
    assert.equal(report.restoredWorldHash, sha256(JSON.stringify(report.restoredWorld)))
    assert.deepEqual(
      report.restoredWorld,
      report.endWorld,
      '005 saved persistent state not restored',
    )
    assert(openingFrameMatches(report.restoredFrame))
    assertErrandEndWorld(report.endWorld, report.engine)
    assert.notDeepEqual(
      report.backgroundContinuation.from,
      report.backgroundContinuation.to,
      'no background continuation displacement',
    )
    assert.match(report.frameContract, /no whole-canvas pixel equality/)
  } else {
    for (const key of ['checkpoint', 'restoredWorld', 'restoredFrame', 'backgroundContinuation'])
      assert.equal(report[key], undefined, 'story/guards cannot claim saves coverage')
  }
}
export function assertErrandEndWorld(world, engine) {
  if (engine === 'game') {
    assert.equal(world.scene, 5, '005 must end in village, not inside inn')
    assert.equal(world.cash, 550)
    assert.equal(
      world.actors.find((actor) => actor.id === 83)?.triggerLabel,
      'L_955',
      'report did not finish',
    )
    assert.equal(
      world.actors.find((actor) => actor.id === 19)?.sState,
      0,
      'illness aftermath missing',
    )
  } else {
    assert.equal(world.position.sceneId, 's004')
    assert.equal(world.world.money, 550)
    const xianglan = world.world.script.behaviors.entities.s004.e83
    assert.equal(xianglan.trigger.selection.value, 'report-aunt-illness')
    assert.equal(
      xianglan.trigger.cursor.at.stage,
      'urge-return',
      'report foreground did not finish',
    )
    assert.equal(xianglan.auto.selection.value, 'legacy-002', 'background return missing')
    assert.equal(world.world.script.entityState.s001.e19, 0)
  }
}
export async function readErrandReceipt(path, contract) {
  const report = JSON.parse(await readFile(path, 'utf8'))
  assertErrandCaseReport(report)
  assert.deepEqual(
    report.contextTraces.map((r) => r.path),
    report.case === 'saves'
      ? ['005-before-restore.trace.json', '005-latest.trace.json']
      : ['005-latest.trace.json'],
  )
  const traces = []
  for (const artifact of report.contextTraces) {
    assert(
      ['005-before-restore.trace.json', '005-latest.trace.json'].includes(artifact.path),
      'unknown 005 trace path',
    )
    const loaded = await readLongEvidenceArtifact(dirname(path), artifact)
    assert.equal(loaded.binding.status, 'verified')
    const trace = loaded.value
    assertErrandCollector(trace)
    traces.push(trace)
  }
  const story = traces[0],
    rows = errandCaseRows(report.case).map((id) => contract.rows.find((row) => row.id === id))
  assert(rows.every(Boolean))
  const shown = assertMealDialogue(story, report.engine, { ...contract, rows })
  assertErrandStory(story, report.engine, shown)
  assertErrandStoryBoundary(story, report)
  const predecessor = await readCheckpointInput(report.predecessor, report.engine, '004')
  assertErrandRestored(story, predecessor.payload, report.engine)
  if (report.engine === 'reforge') assertReforgeRestoreInput(story, predecessor.payload)
  if (report.case === 'saves') {
    const bytes = await readFile(resolve(dirname(path), '005.end.save.json'), 'utf8')
    assert.equal(sha256(bytes), report.checkpoint.sha256, '005 saved bytes changed')
    const payload = JSON.parse(bytes)
    assert.deepEqual(errandSaveView(payload, report.engine), report.endWorld)
    if (report.engine === 'game') assertErrandSaved(story, payload, report.saveCapture)
    assertErrandRestored(traces[1], payload, report.engine)
    if (report.engine === 'reforge') assertReforgeRestoreInput(traces[1], payload)
    assertErrandBackground(traces[1], report.engine, report.backgroundContinuation)
  }
  return report
}

export function assertErrandSaved(trace, payload, receipt) {
  assertErrandCollector(trace)
  // Each fresh context stages one input save, then the journey issues one real F5.
  assert.equal(trace.saveCaptures.length, 2, 'expected staged input and one final save')
  assert.equal(trace.saveCompletions.length, 2, 'expected two actual save acknowledgements')
  const capture = trace.saveCaptures[1],
    completion = trace.saveCompletions[1]
  assert.equal(capture.source, 'before:Save.saveSlot:deepClone')
  assert.equal(completion.source, 'commit:Save.saveSlot')
  assert.equal(capture.slot, 1)
  assert.equal(completion.captureSeq, capture.seq)
  assert(completion.order > capture.order)
  assert.deepEqual(receipt, { order: capture.order, acknowledgementOrder: completion.order })
  assert.deepEqual(
    errandSaveView(capture.payload, 'game'),
    errandSaveView(payload, 'game'),
    'save differs from synchronous actual input',
  )
}
export function assertErrandSuite(reports) {
  assert.equal(reports.length, 6, '005 full suite requires six independent cases')
  assert.deepEqual(
    reports.map((r) => `${r.engine}/${r.case}`).sort(),
    ['game', 'reforge'].flatMap((e) => ['story', 'guards', 'saves'].map((c) => `${e}/${c}`)).sort(),
  )
  for (const report of reports) {
    assertErrandCaseReport(report)
    assert.equal(report.revision, reports[0].revision, '005 cases use different frozen revisions')
    assert.deepEqual(
      report.core.sourceHashes,
      reports[0].core.sourceHashes,
      '005 cases use different sources',
    )
    assert.deepEqual(
      report.predecessor,
      reports.find((r) => r.engine === report.engine).predecessor,
    )
  }
}
export function errandSaveView(payload, engine) {
  if (engine === 'reforge') return mealSaveView(payload, engine)
  return {
    ...mealSaveView(payload, engine),
    allActors: payload.gs.allEventObjects,
    enterOverrides: payload.gs.sceneOnEnterOverride ?? {},
    teleportOverrides: payload.gs.sceneOnTeleportOverride ?? {},
  }
}
export function assertErrandCollector(trace, fragment = '005') {
  assert.equal(trace.overflow, false, `${fragment} collector overflow`)
  assert.deepEqual(trace.errors, [], `${fragment} collector error`)
  const lists = [
    ...(Object.hasOwn(trace, 'resources') ? ['resources'] : []),
    ...(Object.hasOwn(trace, 'causes') ? ['causes'] : []),
    'worldRenders',
    'events',
    'pages',
    'restoreCommits',
    'gameRestores',
    'saveCaptures',
    'saveCompletions',
    'inputs',
  ]
  const ordered = []
  for (const name of lists) {
    assert(Array.isArray(trace[name]), `missing ${name}`)
    trace[name].forEach((event, index) => {
      assert.equal(event.seq, index, `lost ${name} sequence`)
      ordered.push(event)
    })
  }
  ordered
    .sort((a, b) => a.order - b.order)
    .forEach((event, index) => {
      assert.equal(event.order, index, `${fragment} global event gap`)
    })
}
export const errandArmed = (state, engine) =>
  engine === 'game'
    ? state.hooks?.[5] === 903
    : state.hooks?.s004?.onEnter?.selection?.value === 'legacy-003'
export const errandZhangSelected = (state, engine) =>
  engine === 'game'
    ? state.persistent?.e123?.trigger === 'L_1436'
    : state.persistent?.s005?.e123?.trigger?.selection?.value === 'legacy-001'

const dockScene = 's005'
const dockPages = [
  {
    actor: 127,
    rows: ERRAND_PHASE_ROWS.fish,
    pose: { position: [114, 67], facing: 'down', frame: 0, sprite: 51 },
    gameEntry: 1606,
    gameHeading: 1606,
    gameEnd: 1611,
    gameResult: 'dialog-end',
    gameWait: 'waiting-end-key',
  },
  {
    actor: 124,
    rows: ERRAND_PHASE_ROWS.water.slice(0, 4),
    pose: { position: [122, 57], facing: 'left', frame: 1, sprite: 41 },
    gameEntry: 1528,
    gameHeading: 1530,
    gameEnd: 1535,
    gameResult: 'page-advance',
    gameWait: 'waiting-page-key',
  },
]
const dialogueText = (text) => text.replace(/\s/gu, '')

function oneDockReceipt(events, predicate, label) {
  const matches = events.filter(predicate)
  assert.equal(matches.length, 1, `expected one ${label}`)
  return matches[0]
}

function gameDockPage(events, page, expectedText) {
  const commands = events.filter(
    (event) =>
      event.phase === 'command' && event.channel === 'trigger' && event.actor === page.actor,
  )
  const start = oneDockReceipt(commands, (event) => event.ip === page.gameEntry, 'trigger entry')
  const belongs = (event) => event.runId === start.runId && event.sceneVisit === start.sceneVisit
  const body = commands.filter(belongs)
  const open = oneDockReceipt(body, (event) => event.ip === page.gameHeading, 'page heading')
  const rows = body.filter((event) => event.ip > page.gameHeading && event.ip < page.gameEnd)
  assert.deepEqual(
    rows.map((event) => event.command.messageIndex),
    page.rows,
    'original row order',
  )
  assert.equal(
    dialogueText(rows.map((event) => sourceDialogueText(event.command.text)).join('')),
    expectedText,
  )
  const confirm = oneDockReceipt(
    events,
    (event) =>
      belongs(event) &&
      event.phase === 'dialog-input' &&
      event.occurrence?.ip === page.gameEnd &&
      event.result === page.gameResult,
    'page confirmation',
  )
  const instance = rows[0].dialogue?.instance
  assert(Number.isSafeInteger(instance), 'first row lacks its drawn dialogue instance')
  assert(
    start.order <= open.order && open.order < rows[0].order && rows.at(-1).order < confirm.order,
  )
  return { open, confirm, instance, instanceField: 'instance', waitPhase: page.gameWait }
}

function reforgeDockPage(events, page, rowIds) {
  const entity = `e${page.actor}`
  const start = oneDockReceipt(
    events,
    (event) =>
      event.phase === 'run-started' &&
      event.stage === 'initial' &&
      event.parentRunId === null &&
      event.author?.kind === 'entity-behavior' &&
      event.author.scene === dockScene &&
      event.author.entity === entity &&
      event.author.channel === 'trigger' &&
      event.author.behavior === 'default',
    'trigger entry',
  )
  const belongs = (event) => event.runId === start.runId && event.sceneVisit === start.sceneVisit
  const command = oneDockReceipt(
    events,
    (event) => {
      const occurrence = event.occurrence,
        leaf = occurrence?.command?.command
      return (
        belongs(event) &&
        event.phase === 'command' &&
        occurrence?.self?.entity === entity &&
        occurrence.self.scene === dockScene &&
        occurrence.timing === 'interactive' &&
        occurrence.path?.length === 2 &&
        occurrence.path[0] === 'initial' &&
        leaf?.kind === 'dialog' &&
        leaf.cue?.rows?.[0]?.text === rowIds[0]
      )
    },
    'dialogue command',
  )
  const cue = command.occurrence.command?.command
  assert.equal(cue?.kind, 'dialog')
  assert.deepEqual(
    cue.cue.rows.map(({ text }) => text),
    rowIds,
    'canonical row order',
  )
  const lifecycle = events.filter(
    (event) =>
      belongs(event) &&
      event.phase === 'dialogue' &&
      event.occurrence?.id === command.occurrence.id,
  )
  const open = oneDockReceipt(lifecycle, (event) => event.source === 'open', 'page opening')
  const confirm = oneDockReceipt(
    lifecycle,
    (event) =>
      event.source === 'advance' && event.before?.phase === 'waiting-input' && event.after === null,
    'page confirmation',
  )
  const instance = open.after?.dialogueInstance
  assert(
    Number.isSafeInteger(instance) && confirm.before.dialogueInstance === instance,
    'confirmation belongs to another dialogue instance',
  )
  assert(start.order < command.order && command.order < open.order && open.order < confirm.order)
  return { open, confirm, instance, instanceField: 'presentationId', waitPhase: 'waiting-input' }
}

function dockActorDraws(trace, worlds, draws, page, engine) {
  const id = `e${page.actor}`
  const spans = trace.events.filter(
    (event) =>
      event.kind === 'actor-render' &&
      event.scene === dockScene &&
      event.sceneVisit === worlds[0].sceneVisit &&
      event.id === id &&
      event.source === 'render:world',
  )
  const expected = {
    ...page.pose,
    sprite:
      engine === 'game'
        ? page.pose.sprite
        : `sprite.pal.${String(page.pose.sprite).padStart(3, '0')}`,
    height: 0,
  }
  const projected = worlds.map((world, index) => {
    const hits = spans.filter((span) =>
      span.renderId === world.renderId
        ? world.order < span.order && span.order < draws[index].order
        : span.renderId < world.renderId &&
          world.renderId <= span.throughRenderId &&
          world.order <= span.throughOrder,
    )
    const hit = hits.length === 1 ? hits[0] : null,
      state = hit?.state
    const pose =
      state?.visible === true &&
      state.frameSource === 'drawn' &&
      state.drawStatus === 'drawn' &&
      Number.isSafeInteger(state.frameResourceId)
        ? {
            position: canonicalPosition(state.position),
            facing: state.facing,
            frame: state.frame,
            sprite: engine === 'game' ? state.assetId : state.resourceAssetId,
            height: state.position?.[2] ?? 0,
          }
        : null
    return {
      renderId: world.renderId,
      order: world.order,
      actorOrder: hit?.order ?? null,
      frameResourceId: state?.frameResourceId ?? null,
      pose,
    }
  })
  const mismatch = projected.find(({ pose }) => !isDeepStrictEqual(pose, expected))
  return {
    expected,
    first: projected[0],
    last: projected.at(-1),
    frames: projected.length,
    mismatch,
  }
}

/** Scope each first dock page to its actual source trigger and confirmation. */
export function assertErrandDockDialogue(trace, engine) {
  assert(['game', 'reforge'].includes(engine), 'unknown 005 dialogue engine')
  const events = trace.causes.filter(
    (event) => event.engine === engine && event.scene === dockScene,
  )
  const results = [],
    errors = []
  for (const page of dockPages) {
    try {
      const rowIds = page.rows.map((id) => `dlg.${id}`)
      const lines = rowIds.map((id) => locale[id])
      assert(
        lines.every((line) => typeof line === 'string' && line.length > 0),
        'missing source text',
      )
      const expected = dialogueText(lines.join(''))
      const { open, confirm, instance, instanceField, waitPhase } =
        engine === 'game'
          ? gameDockPage(events, page, expected)
          : reforgeDockPage(events, page, rowIds)
      const within = (event) =>
        event.scene === dockScene &&
        event.sceneVisit === open.sceneVisit &&
        open.order < event.order &&
        event.order < confirm.order
      const worlds = trace.worldRenders.filter(within)
      const draws = events.filter(
        (event) => event.phase === 'dialogue-presentation' && within(event),
      )
      assert(worlds.length > 0, 'missing native world frames')
      assert.deepEqual(
        draws.map((event) => event.renderId),
        worlds.map((event) => event.renderId),
        'missing or misbound dialogue draw',
      )
      const actorDraws = dockActorDraws(trace, worlds, draws, page, engine)
      if (actorDraws.mismatch)
        errors.push(
          `${dockScene}/e${page.actor}: wrong actor pose at render ${actorDraws.mismatch.renderId} ` +
            `(order ${actorDraws.mismatch.order}), expected ${JSON.stringify(actorDraws.expected)}, ` +
            `observed ${JSON.stringify(actorDraws.mismatch.pose)}`,
        )
      let firstText,
        complete,
        previous = ''
      for (const [index, draw] of draws.entries()) {
        assert(draw.source === 'draw' && worlds[index].order < draw.order, 'not a native draw')
        const slot = oneDockReceipt(
          draw.slots ?? [],
          (slot) =>
            slot.active &&
            slot.owner?.runId === open.runId &&
            slot.owner.occurrence?.id === open.occurrence.id &&
            slot[instanceField] === instance,
          'active drawn page from this trigger',
        )
        assert.equal(slot.slot, 'top', `wrong drawn slot at order ${draw.order}`)
        if (engine === 'reforge') assert.deepEqual(slot.pageTextIds, rowIds, 'wrong drawn rows')
        assert.equal(typeof slot.visibleText, 'string', 'missing displayed text')
        const text = dialogueText(slot.visibleText)
        assert(
          expected.startsWith(text) && text.startsWith(previous),
          `wrong drawn message at order ${draw.order}`,
        )
        previous = text
        if (text && firstText === undefined) firstText = draw.order
        if (text === expected && complete === undefined) complete = draw.order
        if (index === draws.length - 1)
          assert.equal(slot.phase, waitPhase, 'last drawn page did not await its confirmation')
      }
      assert(
        firstText !== undefined && complete !== undefined,
        'whole message never drawn before confirmation',
      )
      results.push({
        entity: `e${page.actor}`,
        runId: open.runId,
        slot: 'top',
        rowIds,
        firstDraw: draws[0].order,
        firstText,
        complete,
        confirm: confirm.order,
        draws: draws.length,
        actorDraws,
      })
    } catch (error) {
      if (!(error instanceof assert.AssertionError)) throw error
      errors.push(`${dockScene}/e${page.actor}: ${error.message}`)
    }
  }
  assert(errors.length === 0, errors.join('\n'))
  return results
}

export function assertErrandStory(trace, engine, shown) {
  assertErrandCollector(trace)
  const progress = trace.events.filter((e) => e.kind === 'progress')
  const rewards = progress.filter((e) => e.before && e.state.money !== e.before.money)
  assert.equal(rewards.length, 1, '005 must grant fifty exactly once')
  assert.equal(rewards[0].before.money, 500)
  assert.equal(rewards[0].state.money, 550)
  assert(rewards[0].order > shown.get('dlg.215'), 'money granted before reward prompt')
  const selected = progress.find((e) => errandZhangSelected(e.state, engine))
  assert(
    selected && selected.order > shown.get('dlg.565') && selected.order < shown.get('dlg.515'),
    'ZhangSi selection must follow WaterSheng and precede his response',
  )
  const armed = progress.find((e) => errandArmed(e.state, engine))
  assert(
    armed && armed.order > shown.get('dlg.522') && armed.order < shown.get('dlg.282'),
    'report armed before correct ZhangSi response',
  )
  const newsPages = trace.pages.filter((e) => e.scene === 's004' && e.page)
  assert(newsPages.length > 0, 'report not actually rendered')
  for (const page of newsPages) {
    assert.deepEqual(
      page.actors.e83.position,
      engine === 'game' ? [1688, 1388] : [139.5, 34, 0],
      'Xianglan report stop differs from verified arrival point',
    )
    assert.equal(page.actors.e83.facing, 'up', 'Xianglan must face the party during report')
  }
  const arrival = trace.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'e83' &&
      e.scene === 's004' &&
      e.before &&
      e.order > armed.order &&
      e.order < newsPages[0].order &&
      e.source === (engine === 'game' ? 'commit:npcWalkTo' : 'commit:meta.entity.pos') &&
      JSON.stringify(e.before.position) !== JSON.stringify(e.state.position),
  )
  assert(arrival.length > 1, 'missing actual Xianglan approach')
  return assertErrandDockDialogue(trace, engine)
}

export function assertErrandBackground(trace, engine, continuation) {
  assertErrandCollector(trace)
  const restores = engine === 'game' ? trace.gameRestores : trace.restoreCommits
  assert.equal(restores.length, 1, 'background proof needs actual restore commit')
  const moves = trace.events.filter(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'e83' &&
      event.scene === 's004' &&
      event.order > restores[0].order &&
      event.source === (engine === 'game' ? 'commit:npcWalkTo' : 'commit:meta.entity.pos') &&
      event.before &&
      JSON.stringify(event.before.position) !== JSON.stringify(event.state.position),
  )
  assert(moves.length > 0, 'no actual background walk after restore')
  assert.equal(trace.final.control, true, 'background return blocks foreground control')
  assert(
    moves.some(
      (event) => JSON.stringify(event.before.position) === JSON.stringify(continuation.from),
    ),
    'reported background start lacks actual walk',
  )
  assert(
    moves.some((event) => JSON.stringify(event.state.position) === JSON.stringify(continuation.to)),
    'reported background end lacks actual walk',
  )
  return moves
}

export function assertErrandRestored(trace, payload, engine) {
  assertErrandCollector(trace)
  const commits = engine === 'game' ? trace.gameRestores : trace.restoreCommits
  assert.equal(commits.length, 1, 'exactly one actual successful restore commit required')
  assert.equal(
    commits[0].source,
    engine === 'game' ? 'commit:loadGameFromSlot' : 'commit:restorePayload',
  )
  const actual = errandSaveView(commits[0].payload, engine)
  assert.deepEqual(
    actual,
    errandSaveView(payload, engine),
    'restored full persistent state differs',
  )
  return actual
}
export const errandScene = (s, engine, sid) =>
  s.scene === (engine === 'game' ? Number(sid.slice(1)) + 1 : sid)

export function errandReforgeTouchDestination(actor) {
  assert(
    actor?.visible && actor.activation?.on === 'touch',
    'actual resolved touch target inactive',
  )
  const { range } = actor.activation,
    [col, row] = actor.position
  assert(Number.isFinite(range) && range >= 0)
  return (c, r) => Math.max(Math.abs(c - col), Math.abs(r - row)) <= range
}

export function errandArguments(args) {
  const options = { headless: false, case: 'story' }
  const seen = new Set()
  for (let n = 0; n < args.length; n++) {
    const key = args[n]
    assert(!seen.has(key), `duplicate ${key}`)
    seen.add(key)
    if (key === '--headless' || key === '--headed') {
      assert(!options.mode, 'choose one browser mode')
      options.mode = key
      options.headless = key === '--headless'
    } else {
      assert(['--from', '--case'].includes(key), `unknown argument ${key}`)
      assert(args[n + 1] && !args[n + 1].startsWith('--'), `missing ${key}`)
      options[key === '--case' ? 'case' : 'from'] = args[++n]
    }
  }
  assert(options.from, 'required genuine 004 saves --from report')
  assert(['story', 'saves', 'guards'].includes(options.case), 'unknown 005 case')
  return options
}

export function validateErrandPredecessor(report, payload, engine, bytes) {
  assert.equal(report.case, 'saves', '005 requires 004 saves, not story/items')
  assert.notEqual(report.profile, 'capture', 'capture cannot be a 005 predecessor')
  assert.equal(report.engine, engine, 'wrong engine predecessor')
  assertMealCaseReport(report)
  assert.equal(report.checkpoint.sha256, sha256(bytes), '004 bytes changed')
  assert.deepEqual(payload, JSON.parse(bytes), '004 parsed payload changed')
  assert.deepEqual(mealSaveView(payload, engine), report.endWorld, '004 saved world differs')
  return { sha256: report.checkpoint.sha256, revision: report.revision }
}

export async function readErrandPredecessor(path, engine) {
  const reportPath = resolve(path),
    report = JSON.parse(await readFile(reportPath, 'utf8')),
    bytes = await readFile(resolve(dirname(reportPath), '004.end.save.json'), 'utf8'),
    payload = JSON.parse(bytes)
  return {
    reportPath,
    report,
    bytes,
    payload,
    ...validateErrandPredecessor(report, payload, engine, bytes),
  }
}

export async function readErrandContract(root = repoRoot) {
  const meal = await readMealContract(root),
    hashes = { ...meal.hashes },
    all = JSON.parse(
      await readFile(resolve(root, 'data/extracted/events/all.json'), 'utf8'),
    ).segments.flatMap((s) => s.commands),
    ids = [...Object.values(ERRAND_PHASE_ROWS).flat(), ...Object.values(ERRAND_GUARD_ROWS).flat()],
    rows = []
  for (const [start, end] of [
    [741, 768],
    [1606, 1612],
    [1528, 1552],
    [1436, 1452],
    [903, 943],
    [565, 569],
    [1452, 1465],
  ]) {
    let speaker = null
    for (const command of all.slice(start, end)) {
      if (command.op.startsWith('setDialogStyle')) speaker = null
      if (command.op !== 'showDialog') continue
      if (command.text.endsWith('∶')) speaker = command.text.slice(0, -1)
      else if (ids.includes(command.messageIndex))
        rows.push({ id: `dlg.${command.messageIndex}`, text: command.text, speaker })
    }
  }
  assert.deepEqual(
    rows.map((r) => Number(r.id.slice(4))),
    ids,
    'original 005 rows changed',
  )
  const scenes = {}
  const maps = {}
  for (const sid of ['s001', 's003', 's004', 's005']) {
    const file = `projects/pal/content/scenes/${sid}.json`
    scenes[sid] = JSON.parse(await readFile(resolve(root, file), 'utf8'))
    const mapFile = `projects/pal/content/maps/${scenes[sid].mapId}.json`
    maps[sid] = JSON.parse(await readFile(resolve(root, mapFile), 'utf8'))
    hashes[mapFile] = sha256(await readFile(resolve(root, mapFile)))
  }
  for (const file of [
    'errand-contract.mjs',
    'errand-observer.mjs',
    'errand-trace-plugin.mjs',
    'errand-journey.mjs',
    'errand-game.mjs',
    'errand-reforge.mjs',
    'errand-both.mjs',
    'errand-game.config.mts',
    'errand-reforge.config.mts',
  ])
    hashes[`scripts/e2e/${file}`] = sha256(await readFile(resolve(root, `scripts/e2e/${file}`)))
  hashes['packages/game/src/shell/bootstrap.ts'] = sha256(
    await readFile(resolve(root, 'packages/game/src/shell/bootstrap.ts')),
  )
  return { hashes, rows, scenes, maps, locale: meal.locale }
}
