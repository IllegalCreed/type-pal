import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { parseIndexedRleChunk } from '../../packages/shared/src/rle.ts'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { browserJourneySources, repoRoot, sha256 } from './browser-journey.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { inspectAftermath } from './inn-ambush-aftermath.mjs'
import { nativeBattle } from './inn-ambush-battle-evidence.mjs'
import { INN_AMBUSH_END, INN_AMBUSH_FRESH, INN_AMBUSH_START } from './inn-ambush-route.mjs'
import {
  collect,
  inspectCalls,
  inspectHall,
  maps,
  read,
  verifyRoute,
} from './inn-ambush-route-evidence.mjs'
import { innAmbushSources, readInnAmbushSource } from './inn-ambush-sources.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import {
  actorPose,
  asset,
  crew,
  displayRows,
  inspectDraws,
  sorted,
  standing,
  witness,
} from './story-world-frames.mjs'

const fragment = '022'
const pin = ({ path, sha256, byteLength }) => ({ path, sha256, byteLength })
async function sourceFacts() {
  const [source, disk, locale, { assets }, items, enemies, magicObjects, magicTable, { skills }] =
    await Promise.all([
      readInnAmbushSource(),
      read('data/extracted/events/all.json'),
      read('projects/pal/content/locale.json'),
      read('projects/pal/assets/index.json'),
      read('projects/pal/content/items.json'),
      read('projects/pal/content/enemies.json'),
      read('data/extracted/data/object-magics.json'),
      read('data/extracted/data/magic.json'),
      read('projects/pal/content/skills.json'),
    ])
  const { commands } = disk.segments.find(({ name }) => name === 'all')
  assert.deepEqual(commands[2721].operands, [19, 41075, 0])
  assert.deepEqual([commands[41282].opcode, commands[41282].operands], [0x79, [37, 41284, 0]])
  assert.deepEqual(
    [2755, 2813].map((ip) => [commands[ip].opcode, commands[ip].operands]),
    [
      [0x7a, [35, 105, 0]],
      [0x7a, [34, 104, 0]],
    ],
  )
  assert(
    commands.slice(2756, 2813).every(({ op, opcode, operands }) => {
      if (op === 'setDialogStyleBottom' || op === 'showDialog') return true
      if (op !== 'raw') return false
      if (opcode === 0x05 || opcode === 0x09) return operands[2] === 0
      return [0x16, 0x24, 0x47, 0x49, 0x7d, 0x7e, 0x8e].includes(opcode)
    }),
    'the original intervening script must preserve the stored walking phase',
  )
  const battlePages = sourceDialogueGroups(commands, [{ scene: 's003', first: 41284, last: 41365 }])
  const pages = sourceDialogueGroups(commands, [
    { scene: 's003', first: 2742, last: 2856 },
    { scene: 's001', first: 2879, last: 2882 },
  ])
  assert.deepEqual(
    [battlePages.length, pages.filter(({ scene }) => scene === 's003').length, pages.length],
    [20, 16, 17],
  )
  const reward = ['exp', 'cash'].map((field) =>
    source.nativeEnemies.reduce((sum, actor) => sum + actor[field], 0),
  )
  const first = source.nativeEnemies[0]
  const escort = {
    id: source.slots[0],
    level: first.level,
    attackStrength: first.attackStrength,
    equivalentItemRate: first.attackEquivItemRate,
  }
  const authoredEscort = enemies.find(({ id }) => id === escort.id)
  assert.deepEqual(
    [escort.level, escort.attackStrength, escort.equivalentItemRate],
    [
      authoredEscort.stats.level,
      authoredEscort.stats.attackStrength,
      authoredEscort.attackEquivItem?.rate ?? 0,
    ],
  )
  const itemDefense = new Map(
    items
      .filter(({ equip }) => equip)
      .map(({ id, equip }) => [
        id,
        equip.effects
          .filter(({ kind, stat }) => kind === 'statBonus' && stat === 'defense')
          .reduce((sum, { delta }) => sum + delta, 0),
      ]),
  )
  const throws = new Map(
    items
      .filter(({ throw: spec }) => spec?.presentation?.kind === 'magic')
      .map(
        ({
          id,
          throw: {
            presentation: { animation },
          },
        }) => [
          id,
          {
            chunk: animation.effectSprite,
            sound: asset(animation.sound),
          },
        ],
      ),
  )
  const leader = source.nativeEnemies[1]
  const leaderId = source.slots[1]
  const leaderAuthor = enemies.find(({ id }) => id === leaderId)
  const magicObject = magicObjects.find(({ id }) => id === leader.magic)
  const magic = magicTable.find(({ id }) => id === magicObject.magicNumber)
  const spell = String(magicObject.id)
  const authored = skills.find(({ id }) => id === spell)
  const { animation } = authored
  const signed = (value) => (value << 16) >> 16
  assert.deepEqual(
    [
      leaderId,
      spell,
      magicObject.flags.applyToAll,
      magic.type,
      magic.fireDelay,
      magic.effectTimes,
      magic.shake,
    ],
    ['enemy-485', '338', true, 'attackWhole', 0, 0, 0],
  )
  assert.deepEqual([leader.dualMove, leader.magicSound, authored.target], [1, -483, 'allEnemies'])
  assert.deepEqual(
    [
      leaderAuthor.ai.fallback.action,
      leaderAuthor.sounds.magic,
      leaderAuthor.sounds.suppressMagicEffectSound,
    ],
    [{ kind: 'cast', skillId: spell }, 'sound.pal.483', true],
  )
  assert.deepEqual(
    [
      animation.effectSprite,
      animation.placement,
      animation.xOffset,
      animation.yOffset,
      animation.speed,
    ],
    [magic.effect, magic.type, signed(magic.xOffset), signed(magic.yOffset), magic.speed],
  )
  const leaderCast = {
    enemy: leaderId,
    spell,
    chunk: magic.effect,
    sound: Math.abs(leader.magicSound),
    suppressedSound: magic.sound,
    // Enemy AttackWhole anchors at (240,150) per PAL_BattleShowEnemyMagicAnim.
    anchor: [240 + signed(magic.xOffset), 150 + signed(magic.yOffset)],
    frameMs: (magic.speed + 5) * 10,
    windupMs: (leader.magicFrames + leader.attackFrames + 1) * leader.actWaitFrames * 40,
  }
  const legacy = (kind, id) => `${kind}.${String(id).padStart(3, '0')}`
  async function frameSizes(id) {
    const descriptor = assets[id]
    assert(descriptor && descriptor.origin.kind === 'legacy-migrated')
    const bytes = await readFile(resolve(repoRoot, 'projects/pal', descriptor.path))
    assert.equal(sha256(bytes), descriptor.sha256)
    return parseIndexedRleChunk(gunzipSync(bytes), 'legacy-migrated').frames.map(
      ({ width, height }) => [width, height],
    )
  }
  const [enemy, player, effectSheets] = await Promise.all([
    Promise.all(
      source.nativeEnemies.map(({ id }) => frameSizes(legacy('battle-sprite.pal.enemy', id))),
    ),
    Promise.all([0, 1].map((i) => frameSizes(legacy('battle-sprite.pal.player', i)))),
    Promise.all(
      [
        ...new Set([
          leaderCast.chunk,
          ...['67', '68', '69', '70', '71', '115', '179'].map((id) => throws.get(id).chunk),
        ]),
      ].map(async (chunk) => [chunk, await frameSizes(legacy('effect-sprite.pal.magic', chunk))]),
    ),
  ])
  return {
    ...source,
    commands,
    locale,
    reward,
    escort,
    itemDefense,
    pages,
    battlePages,
    throws,
    leaderCast,
    atlas: new Map(),
    fighterSheets: { enemy, player },
    effectSheets: new Map(effectSheets),
    enemyIdleCounts: source.nativeEnemies.map(({ idleFrames }) => idleFrames),
  }
}

async function inspectRecording(path, engine, source) {
  const reportFile = await readEvidenceArtifact(dirname(path), { path: basename(path) })
  const report = reportFile.value
  const { checks, markers, storyBounds, contextTraces } = report
  assert.deepEqual(
    [report.fragment, report.engine, report.case, report.status, report.route?.status],
    [fragment, engine, 'story', 'passed', 'passed'],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.kind, report.profile)
  assert.deepEqual(
    [checks.terminalSave, checks.terminalRestore, report.persistence.freshContext],
    ['passed', 'passed', true],
  )
  assert.equal(contextTraces.length, 2)
  assert.deepEqual(report.checkpointWorld, { ...INN_AMBUSH_END, controlReturned: true })
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  const { findings, issue } = collect(engine)
  const { dependencies } = report
  assert.deepEqual(report.hashes, dependencies.hashes)
  const current = await recordingDependencies(repoRoot, {
    entry: 'scripts/e2e/inn-ambush.mjs',
    traceConfig: 'scripts/e2e/inn-ambush.config.mts',
    packageName: engine,
    declared: browserJourneySources(innAmbushSources(engine, source)),
  })
  try {
    assertDependencyClosure(dependencies, current)
  } catch (error) {
    issue('inn-ambush-capture-dependency-closure', null, { message: error.message })
  }
  const sourceChanges = Object.entries(report.hashes).flatMap(([file, recorded]) =>
    current.hashes[file] === recorded
      ? []
      : [{ engine, file, recorded, current: current.hashes[file] }],
  )
  const bound = async (descriptor, loader = readEvidenceArtifact, directory = dirname(path)) => {
    const artifact = await loader(directory, descriptor)
    assert.equal(artifact.binding.status, 'verified', `unbound ${artifact.path}`)
    return artifact
  }
  const [prior, presentation, recording, story, save, fresh, freshPresentation] = await Promise.all(
    [
      readCheckpointInput(report.predecessor, engine, '021'),
      bound(report.presentation),
      bound(report.battleTrace),
      bound(contextTraces[0], readLongEvidenceArtifact),
      bound(report.checkpoint),
      bound(contextTraces[1], readLongEvidenceArtifact),
      bound(report.freshPresentation),
    ],
  )
  const [boot, bootSave] = prior.artifacts
  assert.equal(boot.sha256, report.predecessor.reportSha256)
  assert.deepEqual(
    [boot.value.profile, boot.value.checks.terminalRestore, boot.value.case],
    ['verify', 'passed', 'story'],
  )
  assert.deepEqual(boot.value.checkpointWorld, { ...INN_AMBUSH_START, controlReturned: true })
  assert.deepEqual([presentation.value.engine, freshPresentation.value.engine], [engine, engine])
  for (const { value } of [presentation, freshPresentation]) {
    for (const world of value.worlds) {
      for (const pose of world.cast) {
        const sprite = `data/extracted/data/sprite/${asset(pose.asset)}.rle`
        assert(Object.hasOwn(current.hashes, sprite), `undeclared inn sprite: ${sprite}`)
      }
    }
  }
  assertActorRecording(story.value, engine)
  assertActorRecording(fresh.value, engine)
  assert.deepEqual(
    verifyTempleRestore(engine, story.value, prior.payload),
    checks.predecessorRestore,
  )
  assert.deepEqual(
    verifyTempleRestore(engine, fresh.value, save.value),
    Object.fromEntries(
      Object.entries(report.persistence).filter(([name]) => name !== 'freshContext'),
    ),
  )
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1),
      completed = story.value.saveCompletions.at(-1)
    assert(capture && completed && capture.order < completed.order)
    assert.equal(completed.captureSeq, capture.seq)
    assertBoatGameSaveCapture(save.value, capture.payload)
  }
  const priorDraw = await bound(
    boot.value.freshPresentation,
    readEvidenceArtifact,
    dirname(boot.path),
  )
  const pose = { presentation: priorDraw.value, frame: boot.value.markers.freshStart.frameId }
  return inspectInnAmbushJourney({
    engine,
    file: reportFile,
    presentation,
    battle: recording,
    story,
    predecessor: prior.payload,
    predecessorRecord: { checkpoint: report.predecessor.sha256 },
    origin: pose,
    fresh: { trace: fresh, presentation: freshPresentation },
    source,
    sourceChanges,
    findings,
    issue,
    originals: [
      reportFile,
      presentation,
      recording,
      story,
      save,
      fresh,
      freshPresentation,
      boot,
      bootSave,
    ],
  })
}

async function inspectInnAmbushJourney({
  engine,
  file,
  presentation,
  battle: battleArtifact,
  story,
  predecessor,
  predecessorRecord,
  origin,
  fresh,
  source,
  sourceChanges,
  findings,
  issue,
  originals,
}) {
  const report = file.value
  const { markers, storyBounds } = report
  assert.deepEqual(
    [report.fragment, report.engine, report.case, report.status, report.route?.status],
    [fragment, engine, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  assert.equal(presentation.value.engine, engine)
  assertActorRecording(story.value, engine)
  const { route, delivered } = verifyRoute(
    report,
    story.value,
    fresh?.trace.value,
    battleArtifact.value,
  )
  const rows = displayRows(presentation.value, storyBounds)
  const starting = standing(rows, markers.start, INN_AMBUSH_START, issue, 'start')
  const terminal = standing(rows, markers.end, INN_AMBUSH_END, issue, 'end')
  const original = displayRows(origin.presentation).find(({ id }) => id === origin.frame)
  assert(original?.lit, 'missing preceding native standing draw')
  const startingCrew = starting?.cast.filter(({ id }) => crew(id)).map(actorPose)
  if (!equal(startingCrew, original.cast.filter(({ id }) => crew(id)).map(actorPose)))
    issue('departure-does-not-use-the-021-native-readback-pose', rows[0], {
      expected: witness(original),
      actual: starting,
    })
  await inspectDraws(rows, story.value, source.atlas, issue, maps)
  const freshFrames = {}
  if (fresh) {
    const restored = displayRows(fresh.presentation.value)
    freshFrames.freshStart = standing(
      restored,
      markers.freshStart,
      INN_AMBUSH_END,
      issue,
      'fresh-start',
    )
    freshFrames.freshStep = standing(
      restored,
      markers.freshStep,
      { ...INN_AMBUSH_FRESH.completion, facing: 'down' },
      issue,
      'fresh-step',
    )
    await inspectDraws(restored, fresh.trace.value, source.atlas, issue, maps)
  }
  const calls = inspectCalls(story.value, engine, source.commands, issue)
  assert(Number.isFinite(battleArtifact.value.timeOrigin), 'missing original browser clock origin')
  if (report.first) assert.equal(battleArtifact.value.timeOrigin, report.first.document)
  const battle = nativeBattle(
    report,
    delivered,
    battleArtifact.value,
    predecessor,
    predecessorRecord,
    source,
    rows,
    calls,
    issue,
  )
  const colors = rows.filter((row) => row.lit && row.atMs >= battle.won.atMs)
  const confirms = presses(report, delivered, 'confirm a fully presented post-battle page')
  assert.equal(confirms.length, source.pages.length)
  const pages = inspectStoryDialogue(
    colors,
    report.pages,
    source.pages,
    source.commands,
    confirms,
    engine,
    source.locale,
    issue,
  )
  const handoffs = inspectHall(rows, report, source, battle, calls, pages, story.value, issue)
  const aftermath = inspectAftermath(
    rows,
    pages,
    battle,
    battleArtifact.value,
    story.value,
    calls,
    issue,
  )
  const witnesses = [
    { id: 'inn-door-control', frame: starting?.frame },
    ...handoffs.flatMap(({ id, black, reveal }) => [
      { id: `${id}-black`, frame: black?.frame },
      { id: `${id}-reveal`, frame: reveal?.frame },
    ]),
    { id: 'first-battle', frame: battle.firstFight },
    ...[...battle.pages, ...pages].map(({ ids, frame }) => ({ id: ids[0], frame })),
    ...battle.settlement.map(({ index, frame }) => ({ id: `settlement-${index}`, frame })),
    ...battle.visuals.effectsDrawn.flatMap(({ id, side, witnesses }) =>
      witnesses.map((frame, index) => ({
        id: `${side === 'enemy' ? id : `item-${id}`}-draw-${index}`,
        frame,
      })),
    ),
    { id: 'battle-first-return', frame: battle.firstReturn.frame },
    { id: 'cloud-palm-first-clear', frame: aftermath.windup?.cleared },
    ...Object.entries(aftermath.motion ?? {}).flatMap(([id, poses]) =>
      poses.map(({ frame }, index) => ({ id: `${id}-${index}`, frame })),
    ),
    ...(aftermath.turnCues ?? []).map(({ id, painted }) => ({ id, frame: painted?.frame })),
    ...(aftermath.partyWalks ?? []).flatMap(({ id, firstClear, steps }) => [
      { id: `xiaoyao-${id}-clear`, frame: firstClear?.frame },
      ...steps.map(({ frame }, i) => ({ id: `xiaoyao-${id}-step-${i + 1}`, frame })),
    ]),
    { id: 'upstairs-control', frame: terminal?.frame },
  ].filter(({ frame }) => Number.isInteger(frame))
  return {
    engine,
    profile: report.profile,
    revision: report.revision,
    report: file.path,
    predecessor: report.predecessor,
    sourceChanges,
    findings: [...findings.values()],
    originals: originals.map(pin),
    route,
    battle,
    pages,
    handoffs,
    aftermath,
    witnesses,
    starting,
    terminal,
    ...freshFrames,
  }
}

function matchProvenEscortDifference(game, reforge) {
  const a = game.escortHit,
    b = reforge.escortHit
  if (
    !a ||
    !b ||
    a.index !== b.index ||
    a.observed === b.observed ||
    a.target.base === b.target.base ||
    !equal(a.target.gear, b.target.gear) ||
    !equal(a.enemy, b.enemy) ||
    !equal(game.rng, reforge.rng)
  )
    return null
  const { orders: _gameOrders, ...gameRolls } = a.rng
  const { orders: _reforgeOrders, ...reforgeRolls } = b.rng
  if (!equal(gameRolls, reforgeRolls)) return null
  const left = game.actionsMade[a.index],
    right = reforge.actionsMade[b.index]
  if (left.deltas[0][0] !== -a.observed || right.deltas[0][0] !== -b.observed) return null
  // Substitute only the first fighter's HP change. Every other part of this action still compares.
  const compare = ({ deltas, ...action }) => ({
    ...action,
    xiaoyaoMpDelta: deltas[0][1],
    otherDeltas: deltas.slice(1),
  })
  if (!equal(compare(left), compare(right))) return null
  return {
    id: 'escort-slot-zero-damage-from-native-021-defense',
    index: a.index,
    reason:
      'The same enemy, equipment and random rolls produced different HP loss from the two native saved base-defense values.',
    sources: [
      'reference/sdlpal/global.c',
      'reference/sdlpal/fight.c',
      'packages/game/src/core/battle/actions/attack.ts',
      'packages/reforge/src/battle/battle-core.ts',
    ],
    game: a,
    reforge: b,
  }
}

function matchCountercastIdleDifference(game, reforge, gameTrack, reforgeTrack) {
  const left = game.countercastSteps,
    right = reforge.countercastSteps
  if (!left || !right || left.frame === right.frame || !equal(left.indices, right.indices))
    return null
  const omitIdleFrame = ({ poses }, { indices }) =>
    poses.map((pose, index) => (indices.includes(index) ? pose.with(2, null) : pose))
  if (!equal(omitIdleFrame(gameTrack, left), omitIdleFrame(reforgeTrack, right))) return null
  return {
    id: 'countercast-approach-keeps-the-acting-enemy-idle-frame',
    reason: 'The two forward steps preserve the idle pose until the first spell gesture.',
    sources: [
      'reference/sdlpal/fight.c',
      'packages/game/src/core/battle/animation/magic-effects.ts',
      'packages/reforge/src/battle/battle-anim.ts',
    ],
    game: left,
    reforge: right,
  }
}

function inspectObservedInnAmbush(
  { report, trace, predecessor, files, presentation, battle, previousReport, previousPresentation },
  source,
  profile,
) {
  const { engine } = report
  assert.equal(report.profile, profile)
  assert.equal(previousReport.fragment, '021')
  const { findings, issue } = collect(engine)
  const continuous = profile === 'continuous'
  if (!continuous) {
    assert.equal(engine, 'reforge')
    const restored = verifyTempleRestore(engine, trace, predecessor)
    assert.deepEqual(report.checks.predecessorRestore, restored)
    assert(trace.inputs.every(({ order }) => order > restored.order))
  }
  const frame = continuous
    ? previousReport.markers.end.frameId
    : displayRows(previousPresentation).find(({ lit }) => lit)?.id
  return inspectInnAmbushJourney({
    engine,
    file: { ...files[0], value: report },
    presentation: { value: presentation },
    battle: { value: battle },
    story: { value: trace },
    predecessor,
    predecessorRecord: continuous
      ? { observedWorldAt: previousReport.finishedAt }
      : { checkpoint: report.restoredHandoff.sha256 },
    origin: { presentation: previousPresentation, frame },
    source,
    sourceChanges: [],
    findings,
    issue,
    originals: files,
  })
}

/** A same-page 021→022 handoff uses actual preceding world and composite data. */
export async function compareContinuousInnAmbush(sides) {
  const source = await sourceFacts()
  const recordings = await Promise.allSettled(
    sides.map(async (side) => inspectObservedInnAmbush(side, source, 'continuous')),
  )
  const findings = recordings.flatMap((result, index) => {
    if (result.status === 'fulfilled') return result.value.findings
    if (!(result.reason instanceof assert.AssertionError)) throw result.reason
    return [
      {
        engine: sides[index].report.engine,
        issue: 'inn-ambush-native-story-oracle-rejected',
        reason: result.reason.message,
      },
    ]
  })
  if (recordings.some(({ status }) => status === 'rejected'))
    return {
      fragment,
      case: 'story',
      kind: 'continuous',
      status: 'needs-review',
      recordings: recordings.map(
        (recording, index) =>
          recording.value ?? { engine: sides[index].report.engine, originals: sides[index].files },
      ),
      findings,
      comparison: { findings },
    }
  const [game, reforge] = recordings.map(({ value }) => value)
  return compareInnAmbushJourneys(game, reforge)
}

export async function compareInnAmbush(gamePath, reforgePath) {
  const source = await sourceFacts()
  const game = await inspectRecording(resolve(gamePath), 'game', source)
  const reforge = await inspectRecording(resolve(reforgePath), 'reforge', source)
  return compareInnAmbushJourneys(game, reforge)
}

export async function compareDiagnosticInnAmbush(gamePath, side) {
  const source = await sourceFacts()
  const [game, reforge] = await Promise.all([
    inspectRecording(resolve(gamePath), 'game', source),
    inspectObservedInnAmbush(side, source, 'continuous-diagnostic'),
  ])
  assert.equal(game.revision, reforge.revision)
  return compareInnAmbushJourneys(game, reforge, 'continuous-diagnostic')
}

function compareInnAmbushJourneys(game, reforge, profile = game.profile) {
  assert.deepEqual(
    [game.profile, reforge.profile],
    profile === 'continuous-diagnostic' ? ['verify', profile] : [profile, profile],
  )
  const { findings: across, issue } = collect('both')
  const leftCommands = game.battle.commands.map(({ atMs: _, ...command }) => command)
  const rightCommands = reforge.battle.commands.map(({ atMs: _, ...command }) => command)
  if (!equal(leftCommands, rightCommands))
    issue('same-encounter-used-different-skill-or-item-orders', null, {
      game: leftCommands,
      reforge: rightCommands,
    })
  const escortDifference = matchProvenEscortDifference(game.battle, reforge.battle)
  for (const id of ['actionsMade', 'audio', 'rng']) {
    const a = game.battle[id],
      b = reforge.battle[id]
    const index = a.findIndex(
      (value, i) => !equal(value, b[i]) && !(id === 'actionsMade' && escortDifference?.index === i),
    )
    if (index >= 0 || a.length !== b.length)
      issue('native-combat-derived-traces-differ', null, {
        id,
        index,
        game: a[index],
        reforge: b[index],
        lengths: [a.length, b.length],
      })
  }
  let countercastDifference
  for (const id of ['opened', 'trajectories']) {
    const a = game.battle.visuals[id],
      b = reforge.battle.visuals[id]
    for (const [i, item] of a.entries()) {
      if (
        (item.pose || item.poses?.length) &&
        (b[i]?.pose || b[i]?.poses?.length) &&
        !equal(item, b[i])
      ) {
        if (id === 'trajectories' && item.id === 'enemy:1') {
          countercastDifference = matchCountercastIdleDifference(
            game.battle.visuals,
            reforge.battle.visuals,
            item,
            b[i],
          )
          if (countercastDifference) continue
        }
        issue('native-battle-visible-fighter-trajectory-differs', null, {
          id: `${id}-${item.id}`,
          game: item,
          reforge: b[i],
        })
      }
    }
  }
  const leftEffects = game.battle.visuals.effectsDrawn,
    rightEffects = reforge.battle.visuals.effectsDrawn
  if (leftEffects.length !== rightEffects.length)
    issue('different-number-of-claimed-native-effect-actions', null, {
      game: leftEffects.length,
      reforge: rightEffects.length,
    })
  for (const [i, left] of leftEffects.entries()) {
    const right = rightEffects[i]
    if (
      !right ||
      !equal(
        [
          left.id,
          left.side,
          left.slot,
          left.turn,
          left.target,
          left.chunk,
          left.sound,
          left.frames,
        ],
        [
          right.id,
          right.side,
          right.slot,
          right.turn,
          right.target,
          right.chunk,
          right.sound,
          right.frames,
        ],
      ) ||
      !Number.isFinite(left.duration) ||
      !Number.isFinite(right.duration) ||
      Math.abs(left.duration - right.duration) > 50
    )
      issue('native-battle-effect-frames-or-duration-differ', null, {
        id: left.id,
        game: left,
        reforge: right,
      })
  }
  for (const [i, left] of game.battle.visuals.idle.entries()) {
    const right = reforge.battle.visuals.idle[i]
    const project = ({ frames }) => frames.map(({ frame, x, y }) => [frame, x, y])
    if (left.frames.length && right.frames.length && !equal(project(left), project(right)))
      issue('visible-battle-opening-actor-changes-differ', null, {
        id: left.id,
        game: left,
        reforge: right,
      })
  }
  for (const [i, page] of game.pages.entries()) {
    const other = reforge.pages[i]
    const cast = page.cast && sorted(page.cast.map(actorPose))
    const opposite = other.cast && sorted(other.cast.map(actorPose))
    if (
      !equal(cast, opposite) ||
      !equal(page.camera, other.camera) ||
      !equal(page.occlusion, other.occlusion)
    )
      issue('wrong-camera-or-visible-cast-at-same-dialogue', null, {
        id: page.ids[0],
        game: page,
        reforge: other,
      })
  }
  for (const [id, motion] of Object.entries(game.aftermath.motion ?? {})) {
    const other = reforge.aftermath.motion?.[id]
    if (
      !other ||
      !equal(
        motion.map(({ occlusion }) => occlusion),
        other.map(({ occlusion }) => occlusion),
      )
    )
      issue('foreground-motion-tile-or-actor-occlusion-differs', null, {
        id,
        game: motion,
        reforge: other,
      })
  }
  const findings = [...game.findings, ...reforge.findings, ...across.values()]
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  const gameFade = game.handoffs[1].fadeClock,
    reforgeFade = reforge.handoffs[1].fadeClock
  const reviewedDifferences =
    gameFade &&
    reforgeFade &&
    !findings.some(
      ({ issue }) =>
        issue === 'wrong-upstairs-composite-fade-cadence' ||
        issue === 'wrong-first-visible-world-after-blackout',
    )
      ? [
          {
            id: 'upstairs-fade-final-palette-commit',
            reason:
              'Both use a 600 ms fade. The Game disk redraw waits on an event tick to commit the full palette after the 60/64 quantized ramp. Reforge finishes the composite curtain on the render clock.',
            sources: [
              'reference/sdlpal/palette.c',
              'packages/game/src/core/event-system.ts',
              'packages/game/src/present/present.ts',
            ],
            game: gameFade,
            reforge: reforgeFade,
          },
        ]
      : []
  if (escortDifference) reviewedDifferences.push(escortDifference)
  if (countercastDifference) reviewedDifferences.push(countercastDifference)
  const [gameGait, reforgeGait] = [game, reforge].map(({ aftermath }) =>
    (aftermath.partyWalks ?? []).map(({ id, frameSequence }) => ({
      ip: id,
      frames: frameSequence,
    })),
  )
  if (
    !findings.length &&
    gameGait.length === 2 &&
    reforgeGait.length === 2 &&
    !equal(gameGait, reforgeGait)
  )
    reviewedDifferences.push({
      id: 'xiaoyao-scripted-walk-cycle-phase',
      reason:
        'The original walk can begin in either stored phase. It paints both alternating feet across four steps and flips the starting foot for the next walk when it stops. Both recordings retain their actual gestures, clearances and footfall clocks.',
      sources: [
        'reference/sdlpal/scene.c',
        'reference/sdlpal/script.c',
        'packages/game/src/core/event-system.ts',
        'packages/game/src/present/present.ts',
      ],
      game: gameGait,
      reforge: reforgeGait,
    })
  return {
    fragment,
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    findings,
    sourceChanges,
    comparison: { findings, reviewedDifferences },
  }
}
