import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertDependencyClosure,
  hashRepositoryFiles,
  recordingDependencies,
} from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectRouteLeaderPaints } from './ordinary-player-stride.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { assertStoryRecordingContexts, readLongStoryCheckpoint } from './story-checkpoint-input.mjs'
import { hillsideVisualPaths, readHillsideVisualOracle } from './temple-return-battle-compare.mjs'
import { verifyAmbientActors, verifyTimedCast } from './temple-return-cast-compare.mjs'
import {
  inspectContinuousChaseLineage,
  inspectRestoredChaseLineage,
  readChaseLineage,
} from './temple-return-chase-compare.mjs'
import { verifyEnvoyDepartures } from './temple-return-envoys.mjs'
import { inspectInnDoorPatrol } from './temple-return-inn-door-patrol.mjs'
import {
  compareReturnViews,
  inspectRestoredArrival,
  inspectReturnViews,
} from './temple-return-presentation.mjs'
import {
  returnPageContents,
  TEMPLE_RETURN_CHECKPOINT,
  TEMPLE_RETURN_END,
  TEMPLE_RETURN_FRESH,
  TEMPLE_RETURN_ROUTE,
  TEMPLE_RETURN_SCENES,
  TEMPLE_RETURN_STANDING_START,
  TEMPLE_RETURN_START,
} from './temple-return-route.mjs'
import { verifyReturnEncounter } from './temple-return-settlement.mjs'

const read = async (file) => JSON.parse(await readFile(resolve(repoRoot, file), 'utf8'))
const originalCuts = [
  { from: 's011', to: 's007', entity: 'e194', ip: 2201, transfer: 2201, arrival: [76, 12] },
  { from: 's007', to: 's006', entity: 'e169', ip: 1643, transfer: 1646, arrival: [18, 5] },
  { from: 's006', to: 's004', entity: 'e148', ip: 1635, transfer: 1636, arrival: [93, 79] },
  { from: 's004', to: 's003', entity: 'e94', ip: 43, transfer: 44, arrival: [137, 71] },
]
const leaf = (row) => row.occurrence?.command?.command
const asset = (id) => (typeof id === 'string' ? Number(id.split('.').at(-1)) : id)

function verifyLeg(leg, spec, trace, engine) {
  const { inputPlan, replay, startOrder, endOrder } = leg
  assert.deepEqual(inputPlan, fixedRoutePlan(engine, spec))
  const end = spec.completion
  const dialogue = end.mode === 'dialogue'
  const actual = committedRouteReceipt({
    id: spec.id,
    engine,
    trace,
    startOrder,
    endOrder,
    scene: spec.scene,
    end: {
      position: inputPlan.completion.position,
      scene: engine === 'game' ? Number(end.scene.slice(1)) + 1 : end.scene,
      ...(dialogue && (engine === 'game' ? { dialog: true } : { runtime: { dialogue: true } })),
    },
    ready: !dialogue,
    inputCount: replay.steps.length,
  })
  assert.deepEqual(actual, replay)
  assert.deepEqual(
    actual.steps.map(({ order: _order, ...step }) => step),
    inputPlan.steps,
  )
  return {
    scene: spec.scene,
    to: end.scene,
    startOrder,
    endOrder,
    steps: actual.steps.map(({ key, to, order }) => ({
      key,
      grid: continuousGrid(to, engine),
      order,
    })),
  }
}

function verifyInnGreetingWait(run) {
  // The previous scene ends at the door. Only e56's own trigger can supply
  // this pause, even when other actors are waiting in the same scene.
  const commands = run.filter((row) => row.phase === 'command')
  const speech = commands.findIndex((row) => leaf(row)?.kind === 'dialog')
  assert(speech >= 3, 'inn-host-turn missing first line')
  const target = { scene: 's003', entity: 'e56' }
  assert.deepEqual(
    commands.slice(speech - 3, speech).map(leaf),
    [
      { kind: 'faceEntityToParty', target },
      { kind: 'setEntityFrame', target, frame: 0 },
      { kind: 'wait', ms: 200 },
    ],
    'inn-host-turn sequence',
  )
  const wait = commands[speech - 1]
  const events = run.filter((row) => row.occurrence?.id === wait.occurrence.id)
  assert.deepEqual(
    events.map((row) => row.phase),
    ['command', 'wait-start', 'wait-end', 'leaf-completed'],
    'inn-host-turn wait lifecycle',
  )
  const [, start, end, done] = events
  assert(
    Number.isSafeInteger(start.waitId) &&
      start.waitId === end.waitId &&
      start.ms === leaf(wait).ms &&
      end.reason === 'deadline' &&
      wait.order < start.order &&
      start.order < end.order &&
      end.order < done.order &&
      done.order < commands[speech].order,
    'inn-host-turn wait ownership',
  )
  const elapsed = end.clock.now - start.clock.now
  assert(
    Number.isFinite(elapsed) &&
      elapsed + 0.25 >= start.ms &&
      end.clock.now <= commands[speech].clock.now,
    'inn-host-turn ended before its deadline',
  )
}

function verifyCalls(trace, route, engine, commands, { fresh = false, continuous = false } = {}) {
  const game = engine === 'game'
  const calls = trace.causes.filter((row) =>
    game ? row.phase === 'command' : row.phase === 'run-started',
  )
  const triggers = calls.filter((r) =>
    game ? r.channel === 'trigger' : r.author?.channel === 'trigger',
  )
  const entry = (scene, entity, ip) => {
    const hits = triggers.filter(
      (r) =>
        r.scene === scene &&
        (game ? r.actor === Number(entity.slice(1)) && r.ip === ip : r.author.entity === entity),
    )
    assert.equal(hits.length, 1, `${scene}/${entity} requires one actual trigger`)
    return hits[0]
  }
  const expectedCuts = fresh
    ? originalCuts.slice(-1)
    : continuous
      ? originalCuts.slice(0, -1)
      : originalCuts
  const cuts = expectedCuts.map((cut) => {
    const trigger = entry(cut.from, cut.entity, cut.ip)
    const load = trace.causes.filter(
      (r) =>
        r.runId === trigger.runId &&
        (game
          ? r.phase === 'command' && r.ip === cut.transfer
          : r.phase === 'leaf-completed' && leaf(r)?.kind === 'loadScene'),
    )
    assert.equal(load.length, 1)
    if (game) {
      assert.deepEqual(trigger.command, commands[cut.ip])
      assert.deepEqual(load[0].command, commands[cut.transfer])
      assert.equal(load[0].command.sceneId, Number(cut.to.slice(1)) + 1)
    } else assert.equal(leaf(load[0]).scene, cut.to)
    const leg = route.find((r) => r.scene === cut.from && r.to === cut.to)
    assert(
      leg && trigger.order > leg.steps.at(-1).order && trigger.order <= leg.endOrder,
      'transfer outside its actual input window',
    )
    return {
      ...cut,
      id: cut.entity,
      order: trigger.order,
      transferOrder: load[0].order,
      atMs: trigger.atMs,
      trigger: leg.steps.at(-1).grid,
    }
  })
  if (fresh)
    assert(
      !trace.causes.some((r) =>
        game ? r.command?.op === 'startBattle' : leaf(r)?.kind === 'battle',
      ),
      'unexpected battle',
    )
  if (continuous) {
    assert(!triggers.some((row) => row.scene === 's003'), '017 ran the inn greeting before 018')
  } else {
    const aunt = entry('s003', 'e56', 2369)
    if (game) {
      const show = triggers.filter((r) => r.runId === aunt.runId)
      assert(show.some((r) => r.ip === 2375))
      assert(!show.some((r) => r.ip > 2376), 'arrival advanced beyond the first inn page')
    } else verifyInnGreetingWait(trace.causes.filter((row) => row.runId === aunt.runId))
  }
  if (fresh) return cuts
  const envoys = entry('s007', 'e171', 3930)
  const action = trace.causes.filter((r) => r.runId === envoys.runId)
  if (game) {
    const fg = action.filter((r) => r.phase === 'command')
    assert.deepEqual(
      [...new Set(fg.map((r) => r.ip))],
      Array.from({ length: 39 }, (_, i) => 3930 + i),
    )
    for (const r of fg) assert.deepEqual(r.command, commands[r.ip])
  } else
    assert(
      action.some((r) => r.phase === 'run-ended'),
      'envoy exchange did not return',
    )
  const music = trace.causes.filter((r) =>
    game
      ? r.phase === 'command' && r.command?.opcode === 0x43
      : r.phase === 'leaf-completed' && leaf(r)?.kind === 'playMusic',
  )
  for (const [scene, track] of [
    ['s007', 70],
    ['s004', 49],
  ])
    assert(
      music.some(
        (r) => r.scene === scene && (game ? r.command.operands[0] : asset(leaf(r).asset)) === track,
      ),
      `missing music ${track} in ${scene}`,
    )
  return cuts
}

function verifyEnvoyInputs(report) {
  assert.deepEqual(
    report.actions
      .filter((a) => a.kind === 'press' && ['dawn', 'envoys'].includes(a.phase))
      .map((a) => [a.phase, a.key]),
    [['dawn', 'Enter'], ...Array.from({ length: 6 }, () => ['envoys', 'Enter'])],
  )
}

function verifyInnDoorWorld(report, saved, predecessor) {
  const { engine } = report
  const game = engine === 'game'
  const position = saved.position?.pos ?? saved.position
  const pos = game
    ? continuousGrid([saved.gs.party.x, saved.gs.party.y], engine)
    : [position.col, position.row]
  assert.deepEqual(
    [
      game ? saved.gs.wNumScene : saved.position.sceneId,
      pos,
      game ? saved.gs.party.facing : saved.position.facing,
    ],
    [game ? 5 : 's004', [95, 16], 'up'],
  )
  if (!game) assert.equal(position.height, 0, 'inn door save height differs')
  const inventory = game ? saved.gs.inventory : saved.world.inventory
  const incoming = game ? predecessor.gs.inventory : predecessor.world.inventory
  const other = (rows) => rows.filter((r) => Number(r.itemId) !== 115)
  const honeycombs = (rows) => rows.find((r) => Number(r.itemId) === 115)?.count ?? 0
  assert.deepEqual(other(inventory), other(incoming))
  assert.equal(honeycombs(incoming), report.encounters[0].before.hive)
  assert.equal(honeycombs(inventory), report.encounters[0].after.hive)
  const skills = game
    ? saved.gs.PlayerRolesRuntime.rgwMagic.map(([n]) => String(n))
    : saved.world.learnedSkills['li-xiaoyao']
  assert.equal(skills.filter((id) => id === '345').length, 1)
  for (const [scene, id] of [
    ['s011', 195],
    ['s007', 171],
    ['s007', 172],
  ]) {
    assert.equal(
      game
        ? saved.gs.allEventObjects.find((e) => e.id === id).sState
        : saved.world.script.entityState[scene][`e${id}`],
      0,
    )
  }
}

function inspectReturnLeader(report, trace, presentation) {
  const legs = report.route.legs.slice(0, TEMPLE_RETURN_ROUTE.length - 1)
  const { standingInputs } = report
  const { route, findings } = inspectRouteLeaderPaints(legs, trace, presentation, {
    threeFrameWalk: true,
    standingInputs,
  })
  const anchored = []
  assert(standingInputs, 'missing standing input receipts')
  for (const [phase, standing] of Object.entries(TEMPLE_RETURN_STANDING_START)) {
    const leg = legs.find((item) => item.phase === phase)
    const finding = standingInputFinding(leg, trace.inputs, standingInputs[phase], standing)
    if (finding) findings.push(finding)
    else anchored.push(phase)
  }
  return { route, findings, anchored }
}

async function readSide(
  file,
  engine,
  commands,
  groups,
  locale,
  originalActors,
  opposition,
  { toDoor = false } = {},
) {
  const dir = dirname(file)
  const raw = await readEvidenceArtifact(dir, { path: basename(file) })
  const report = raw.value
  assert.deepEqual(
    [
      report.engine,
      report.fragment,
      report.case,
      report.status,
      report.route.status,
      report.checks.terminalSave,
      report.checks.terminalRestore,
    ],
    [engine, '017', 'story', 'passed', 'passed', 'passed', 'passed'],
  )
  assertStoryRecordingContexts(report)
  assert.deepEqual(report.errors, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  const def = report.dependencies.definition
  assert.deepEqual(
    [def.entry, def.traceConfig, def.packageName],
    ['scripts/e2e/temple-return.mjs', `scripts/e2e/temple-return-${engine}.config.mts`, engine],
  )
  const current = await recordingDependencies(repoRoot, def)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, hash]) => current.hashes[file] !== hash)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  const prior = await readLongStoryCheckpoint(
    report.predecessor.report,
    engine,
    '016',
    TEMPLE_RETURN_START.scene,
  )
  assert.deepEqual(prior.predecessor, report.predecessor)
  const original = prior.artifacts[0].value
  const priorTrace = await readLongEvidenceArtifact(
    dirname(prior.artifacts[0].path),
    original.contextTraces[1],
  )
  assert.equal(priorTrace.binding.status, 'verified')
  assert.equal(report.contextTraces.length, 2)
  const [presentation, terminal, story, fresh] = await Promise.all([
    readEvidenceArtifact(dir, report.presentation),
    readEvidenceArtifact(dir, report.checkpoint),
    ...report.contextTraces.map((ref) => readLongEvidenceArtifact(dir, ref)),
  ])
  assert([presentation, terminal, story, fresh].every((r) => r.binding.status === 'verified'))
  assert.equal(presentation.value.engine, engine, 'wrong presentation engine')
  assert.deepEqual(
    report.checks.predecessorRestore,
    verifyTempleRestore(engine, story.value, prior.payload),
  )
  const { arrivalPage, ...restore } = report.persistence
  assert.deepEqual(restore, {
    ...verifyTempleRestore(engine, fresh.value, terminal.value),
    freshContext: true,
  })
  const game = engine === 'game'
  const arrival = groups.at(-1)
  const finalPage = report.pages.at(-1)
  assert.deepEqual(
    [returnPageContents(engine, arrivalPage), arrivalPage.scene],
    [returnPageContents(engine, finalPage), arrival.scene],
  )
  const nativeArrival = fresh.value.pages
    .filter((row) => row.scene === arrival.scene && row.page)
    .at(-1)
  assert(nativeArrival && !nativeArrival.control)
  if (game)
    assert.deepEqual(
      nativeArrival.page.lines,
      arrival.rows.map((r) => r.text),
    )
  else
    assert.deepEqual(
      nativeArrival.page.pageTextIds,
      arrival.rows.map((r) => r.id),
    )
  verifyEnvoyInputs(report)
  // The checkpoint is at the door. The first greeting inside belongs
  // to the next scene and intentionally no longer has player control.
  assert.deepEqual(
    report.checkpointWorld,
    { ...TEMPLE_RETURN_CHECKPOINT, controlReturned: true },
    'wrong inn door checkpoint',
  )
  assert.deepEqual(
    report.endWorld,
    {
      scene: TEMPLE_RETURN_END.scene,
      position: game ? [1056, 1664] : [...TEMPLE_RETURN_END.position, 0],
      facing: 'up',
      controlReturned: false,
    },
    'wrong inn arrival summary',
  )
  const saved = terminal.value
  if (game) {
    const capture = story.value.saveCaptures.at(-1)
    assert.equal(story.value.saveCompletions.at(-1).captureSeq, capture.seq)
    assertBoatGameSaveCapture(saved, capture.payload)
  }
  verifyInnDoorWorld(report, saved, prior.payload)
  assert.equal(report.route.legs.length, TEMPLE_RETURN_ROUTE.length + 1)
  const legs = report.route.legs.map((leg, i) =>
    verifyLeg(
      leg,
      i === TEMPLE_RETURN_ROUTE.length ? TEMPLE_RETURN_FRESH : TEMPLE_RETURN_ROUTE[i],
      i === TEMPLE_RETURN_ROUTE.length ? fresh.value : story.value,
      engine,
    ),
  )
  const route = legs.slice(0, -1)
  const cuts = verifyCalls(story.value, route, engine, commands)
  const [arrivalCut] = verifyCalls(fresh.value, legs.slice(-1), engine, commands, { fresh: true })
  const [spriteProof, restoredSprites] = await Promise.all([
    checkSpriteResources(story.value, engine, repoRoot),
    checkSpriteResources(fresh.value, engine, repoRoot),
  ])
  assert.equal(
    restoredSprites.status,
    'proved',
    `restored sprite resource mismatch: ${JSON.stringify(restoredSprites.witness)}`,
  )
  assert.equal(spriteProof.status, 'proved', JSON.stringify(spriteProof.witness))
  const encounter = verifyReturnEncounter(report, story.value, commands, saved, opposition)
  const chaseLineage = await readChaseLineage(
    prior,
    engine,
    presentation.value,
    originalActors.s006,
    commands,
    spriteProof,
  )
  encounter.entranceBeeFrame = chaseLineage.actors.e165.frame
  const views = inspectReturnViews(presentation.value, {
    encounter,
    visualOracle: opposition.visualOracle,
    cuts,
    groups,
    locale,
    originalActors,
    report,
    route,
    spriteProof,
  })
  const autonomous = verifyAmbientActors(
    views,
    story.value,
    engine,
    originalActors,
    commands,
    prior.payload,
    spriteProof,
  )
  const restored = await readEvidenceArtifact(dir, report.freshPresentation)
  assert.equal(restored.binding.status, 'verified')
  assert.equal(restored.value.engine, engine, 'wrong restored presentation engine')
  const freshArrival = inspectRestoredArrival(
    restored.value,
    arrivalCut,
    groups.at(-1),
    arrivalPage,
    views.pages.at(-1),
    locale,
  )
  const departures = verifyEnvoyDepartures(presentation.value, story.value, report, cuts[1], views)
  const timedCast = verifyTimedCast(presentation.value, story.value)
  const restoredCast = verifyTimedCast(restored.value, fresh.value)
  const leader = inspectReturnLeader(report, story.value, presentation.value)
  views.findings.push(...freshArrival.findings, ...timedCast.findings, ...restoredCast.findings)
  views.findings.push(...leader.findings)
  let comparedViews = views
  let doorPatrol
  if (toDoor) {
    const next = route.at(-1).steps[0]
    const save = story.value.saveCaptures.at(-1)
    const boundary = story.value.inputs.find(
      (row) =>
        row.type === 'keydown' &&
        row.key === 'F5' &&
        row.order < save.order &&
        row.order > route.at(-2).endOrder,
    )
    assert(next && boundary && save.order < next.order, 'native inn-door cut missing')
    const beforeSave = presentation.value.frames.filter((frame) => frame.atMs < boundary.atMs)
    comparedViews = inspectReturnViews(
      { ...presentation.value, frames: beforeSave },
      {
        encounter,
        visualOracle: opposition.visualOracle,
        cuts: cuts.slice(0, -1),
        groups: groups.slice(0, -1),
        locale,
        originalActors,
        report: { ...report, pages: report.pages.slice(0, -1) },
        route: route.slice(0, -1),
        spriteProof,
        end: TEMPLE_RETURN_CHECKPOINT,
      },
    )
    comparedViews.findings.push(...views.findings)
    doorPatrol = inspectInnDoorPatrol(
      report,
      story.value,
      presentation.value,
      comparedViews.terminalFrame,
      commands,
      originalActors.s004.e93,
      spriteProof,
    )
  }
  return {
    engine,
    freshArrival,
    autonomous,
    chaseLineage,
    timedCast,
    departures,
    doorPatrol,
    leader,
    restoredCast,
    encounter,
    report: file,
    revision: report.revision,
    profile: report.profile,
    sourceChanges,
    originals: [
      raw,
      ...prior.artifacts,
      priorTrace,
      presentation,
      restored,
      terminal,
      story,
      fresh,
    ].map(({ path, sha256, byteLength }) => ({ path, sha256, byteLength })),
    moves: (toDoor ? route.slice(0, -1) : legs).map(({ steps }) =>
      steps.map(({ key, grid }) => [key, grid]),
    ),
    spriteProof,
    ...comparedViews,
  }
}

const templeSemanticInputs = [
  'data/extracted/events/all.json',
  'projects/pal/content/locale.json',
  'projects/pal/content/enemy-teams.json',
  'projects/pal/content/enemies.json',
  'data/extracted/data/level-up-exp.json',
  ...TEMPLE_RETURN_SCENES.map((id) => `data/extracted/data/scene/${Number(id.slice(1))}.json`),
]

export const templeReturnSemanticPaths = [...templeSemanticInputs, ...hillsideVisualPaths]

async function inspectContinuousSide(
  side,
  engine,
  commands,
  groups,
  locale,
  originalActors,
  opposition,
  sourceChanges,
  profile = 'continuous',
) {
  const { mode, report, trace, presentation, predecessor, terminal, files } = side
  assert.deepEqual(
    [
      mode,
      report.engine,
      report.fragment,
      report.case,
      report.status,
      report.route.status,
      report.profile,
    ],
    [profile, engine, '017', 'story', 'passed', 'passed', profile],
  )
  assert.deepEqual(report.endWorld, { ...TEMPLE_RETURN_CHECKPOINT, controlReturned: true })
  assert.equal(presentation.engine, engine)
  verifyEnvoyInputs(report)
  verifyInnDoorWorld(report, terminal, predecessor)
  assert.equal(report.route.legs.length, TEMPLE_RETURN_ROUTE.length - 1)
  const route = report.route.legs.map((leg, i) =>
    verifyLeg(leg, TEMPLE_RETURN_ROUTE[i], trace, engine),
  )
  const cuts = verifyCalls(trace, route, engine, commands, { continuous: true })
  const spriteProof = await checkSpriteResources(trace, engine, repoRoot)
  assert.equal(spriteProof.status, 'proved', JSON.stringify(spriteProof.witness))
  const encounter = verifyReturnEncounter(report, trace, commands, terminal, opposition)
  const inspectLineage =
    profile === 'continuous' ? inspectContinuousChaseLineage : inspectRestoredChaseLineage
  const { lineage, sceneRuntime, frames } = inspectLineage(
    side,
    originalActors.s006,
    commands,
    spriteProof,
  )
  encounter.entranceBeeFrame = frames.e165
  const views = inspectReturnViews(presentation, {
    encounter,
    visualOracle: opposition.visualOracle,
    cuts,
    groups,
    locale,
    originalActors,
    report,
    route,
    spriteProof,
    end: TEMPLE_RETURN_CHECKPOINT,
  })
  const autonomous = verifyAmbientActors(
    views,
    trace,
    engine,
    originalActors,
    commands,
    predecessor,
    spriteProof,
    sceneRuntime,
  )
  const departures = verifyEnvoyDepartures(presentation, trace, report, cuts[1], views)
  const timedCast = verifyTimedCast(presentation, trace)
  const doorPatrol = inspectInnDoorPatrol(
    report,
    trace,
    presentation,
    views.terminalFrame,
    commands,
    originalActors.s004.e93,
    spriteProof,
  )
  const leader = inspectReturnLeader(report, trace, presentation)
  views.findings.push(...lineage.findings, ...timedCast.findings, ...leader.findings)
  return {
    engine,
    autonomous,
    chaseLineage: lineage,
    timedCast,
    departures,
    doorPatrol,
    leader,
    encounter,
    revision: report.revision,
    profile: report.profile,
    sourceChanges,
    originals: files,
    moves: route.map(({ steps }) => steps.map(({ key, grid }) => [key, grid])),
    spriteProof,
    ...views,
  }
}

async function compareTempleReturnSides(inputs, mode = 'verify') {
  const continuous = mode === 'continuous'
  const diagnostic = mode === 'continuous-diagnostic'
  const [[events, locale, teams, enemies, levelCosts, ...scenes], visualOracle] = await Promise.all(
    [Promise.all(templeSemanticInputs.map(read)), readHillsideVisualOracle(repoRoot)],
  )
  const commands = events.segments.find((s) => s.name === 'all').commands
  const groups = sourceDialogueGroups(commands, [
    { scene: 's007', first: 2360, last: 2367 },
    { scene: 's007', first: 3930, last: 3968 },
    ...(!continuous ? [{ scene: 's003', first: 2369, last: 2376 }] : []),
  ])
  assert.equal(groups.length, continuous ? 7 : 8)
  const originalActors = Object.fromEntries(
    scenes.map(({ sceneId, eventObjects }) => [
      `s${String(sceneId).padStart(3, '0')}`,
      Object.fromEntries(eventObjects.map((e) => [`e${e.id}`, e])),
    ]),
  )
  const slots = teams.find((t) => t.id === 'team-6').slots
  assert.deepEqual(slots, ['enemy-403', 'enemy-403', 'enemy-403'])
  const enemy = enemies.find((x) => x.id === 'enemy-403')
  const opposition = {
    levelCosts,
    visualOracle,
    slots,
    hp: enemy.stats.health,
    field: 12,
    exp: enemy.stats.exp * slots.length,
    cash: enemy.stats.cash * slots.length,
  }
  const current = (continuous || diagnostic) && {
    ...(await hashRepositoryFiles(repoRoot, templeSemanticInputs)),
    ...visualOracle.sources,
  }
  const sides = await Promise.all(
    inputs.map((input, index) => {
      const engine = ['game', 'reforge'][index]
      if (!continuous && (!diagnostic || engine === 'game'))
        return readSide(
          resolve(input),
          engine,
          commands,
          groups,
          locale,
          originalActors,
          opposition,
          { toDoor: diagnostic },
        )
      const sourceChanges = Object.entries(current).flatMap(([file, hash]) => {
        const recorded = input.report.hashes?.[file] ?? null
        return recorded === hash ? [] : [{ engine, file, recorded, current: hash }]
      })
      return inspectContinuousSide(
        input,
        engine,
        commands,
        diagnostic ? groups.slice(0, -1) : groups,
        locale,
        originalActors,
        opposition,
        sourceChanges,
        mode,
      )
    }),
  )
  const [game, reforge] = sides
  if (diagnostic)
    assert.deepEqual([game.profile, reforge.profile], ['verify', 'continuous-diagnostic'])
  else assert.equal(game.profile, reforge.profile)
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(game.moves, reforge.moves)
  const { findings, reviewedDifferences } = compareReturnViews(
    game,
    reforge,
    originalActors,
    continuous || diagnostic ? 'inn-door-cast' : undefined,
  )
  if (game.leader && reforge.leader) {
    for (const [index, steps] of game.leader.route.entries()) {
      const actual = reforge.leader.route[index]
      const leg = TEMPLE_RETURN_ROUTE[index].id
      const samePhase = game.leader.anchored.includes(leg) && reforge.leader.anchored.includes(leg)
      const comparable = (pose) =>
        pose && [pose.position, pose.facing, ...(samePhase ? [pose.frame] : [])]
      const first = steps.findIndex(
        (pose, step) => !equal(comparable(pose), comparable(actual[step])),
      )
      if (first >= 0)
        findings.push({
          issue: 'return-player-first-painted-step',
          leg,
          step: first + 1,
          game: steps[first],
          reforge: actual[first],
        })
    }
  }
  const gameLanding = game.departures.landing
  const reforgeLanding = reforge.departures.landing
  for (const [index, actor] of gameLanding.actors.entries()) {
    const actual = reforgeLanding.actors[index]
    if (!equal(actor, actual))
      findings.push({
        issue: 'envoy-source-landing-pose-difference',
        id: actor?.id ?? actual?.id,
        game: { frame: gameLanding.frame, actor },
        reforge: { frame: reforgeLanding.frame, actor: actual },
      })
  }
  for (const field of [
    'position',
    'entityId',
    'team',
    'field',
    'enemies',
    'exp',
    'cash',
    'screens',
  ])
    assert.deepEqual(game.encounter[field], reforge.encounter[field])
  if (game.encounter.hive !== reforge.encounter.hive)
    reviewedDifferences.push({
      id: 'e165',
      aspect: 'native-optional-honeycomb-drop',
      game: game.encounter.hive,
      reforge: reforge.encounter.hive,
      source: 'enemy-403/onDefeated branch',
    })
  const sourceChanges = sides.flatMap((s) => s.sourceChanges)
  return {
    fragment: '017',
    kind: continuous ? 'continuous-story-comparison' : 'archived-recording-recomparison',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: sides,
    comparison: { findings, reviewedDifferences },
    sourceChanges,
  }
}

export function compareTempleReturn(gamePath, reforgePath) {
  return compareTempleReturnSides([gamePath, reforgePath])
}

export function compareContinuousTempleReturn(sides) {
  assert.equal(sides.length, 2)
  return compareTempleReturnSides(sides, 'continuous')
}

export function compareDiagnosticTempleReturn(gamePath, reforge) {
  return compareTempleReturnSides([gamePath, reforge], 'continuous-diagnostic')
}
