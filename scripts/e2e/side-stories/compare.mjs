import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { browserJourneySources, repoRoot, sha256 } from '../browser-journey.mjs'
import { continuousGrid } from '../continuous-route.mjs'
import { verifyDialoguePresentation } from '../dialogue-presentation-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from '../evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from '../evidence-dependencies.mjs'
import { assertInputLedger } from '../input-ledger.mjs'
import { readLongEvidenceArtifact } from '../long-evidence.mjs'
import { verifyTempleRestore } from '../mountain-temple-checkpoint.mjs'
import { comparePatrolCover } from '../patrol-cover.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from '../rendered-dialogue-comparison.mjs'
import { checkSecretPassagePersistence } from '../secret-passage-persistence.mjs'
import { cityPages } from './city-dialogue.mjs'
import { inspectCityBranch } from './city-proof.mjs'
import {
  inspectDingHouseFade,
  inspectDingHousePatrol,
  inspectMarketClosure,
  inspectPharmacyKnocks,
} from './night-proof.mjs'
import { inspectDeparturePharmacy } from './pharmacy-proof.mjs'
import { sideStories } from './routes.mjs'
import {
  canonicalAsset,
  completePageFrame,
  inspectComposites,
  inspectFollowerDraws,
  outsideStreetCamera,
  physicalCast,
} from './scene-composition.mjs'
import { inspectRevisitAmbient, revisitAmbientActors } from './shoes-revisit-cast.mjs'
import { sideStorySources } from './sources.mjs'
import { inspectStreetBranch, marketPageCounts, marketTiles } from './suzhou-market-proof.mjs'
import { verifyTerminal } from './terminal.mjs'
import { inspectVillagePatrol } from './village-patrol.mjs'
import { inspectVillageService } from './village-service-proof.mjs'

const villageErrand = ['s001', 741, 767]
const bootsBeforeInvitation = ['s004', 1281, 1284]
const wangXiaohuPatrol = new Set(['e76'])
const sourceWindows = {
  '027-errand': [
    ['s023', 6321, 6338],
    ['s023', 6339, 6342],
  ],
  '027-market': [
    ['s023', 6417, 6419],
    ['s023', 6379, 6388],
    ['s023', 6389, 6390],
    ['s023', 6391, 6393],
    ['s023', 7567, 7568],
    ['s023', 6394, 6402],
    ['s023', 6403, 6409],
    ['s023', 6410, 6416],
    ['s023', 6417, 6419],
  ],
  '005-shoes': [
    villageErrand,
    ['s004', 1263, 1280],
    bootsBeforeInvitation,
    ['s004', 1237, 1251],
    ['s004', 1285, 1296],
    ['s004', 1297, 1302],
  ],
  '005-shoes-revisit': [
    ['s004', 1256, 1261],
    ['s004', 1252, 1255],
    ['s004', 1252, 1255],
  ],
  '005-fence-day': [['s004', 3332, 3339]],
  '005-blacksmith': [villageErrand, ['s012', 3356, 3361]],
  '005-huangfu': [villageErrand, ['s009', 3860, 3913], ['s009', 3914, 3918], ['s009', 3919, 3923]],
  '006-doctor': [
    ['s002', 1026, 1060],
    ['s010', 2018, 2024],
    ['s010', 2025, 2030],
  ],
  '007-sailor': [
    ['s014', 4251, 4253],
    ['s014', 4254, 4258],
    ['s014', 4259, 4266],
  ],
  '014-doctor': [
    ['s003', 1838, 1890],
    ['s008', 2059, 2066],
    ['s004', 2075, 2123],
    ['s008', 2124, 2153],
    ['s008', 2158, 2188],
  ],
  '014-night-market': [
    ['s003', 1838, 1890],
    ['s004', 3517, 3530],
  ],
  '017-carpenter': [
    ['s013', 3362, 3370],
    ['s013', 3371, 3374],
  ],
  '024-pharmacy': [
    ['s002', 3198, 3206, 'bottom'],
    ['s004', 3539, 3543, 'bottom'],
    ['s010', 3320, 3331],
    ['s010', 3309, 3319],
  ],
  '024-farewell': [
    ['s002', 3198, 3206, 'bottom'],
    ['s004', 3539, 3543, 'bottom'],
    ['s004', 3271, 3274],
    ['s004', 3275, 3276],
    ['s004', 3266, 3270],
    ['s008', 3254, 3258],
    ['s008', 3259, 3260],
  ],
}

async function recordingSourceChanges(report, engine, fragment) {
  assert.deepEqual(report.hashes, report.dependencies?.hashes, 'source hashes differ from manifest')
  const current = await recordingDependencies(repoRoot, {
    entry: 'scripts/e2e/side-stories/play.mjs',
    traceConfig: `scripts/e2e/side-stories/${engine}.config.mts`,
    packageName: engine,
    declared: browserJourneySources(sideStorySources(fragment, engine, sideStories[fragment])),
  })
  // Incomplete receipts are invalid. A complete recording of a different
  // revision stays inspectable, with each changed input attributed to its side.
  assertDependencyClosure(report.dependencies, current)
  return Object.entries(current.hashes)
    .filter(([path, digest]) => report.hashes[path] !== digest)
    .map(([path]) => ({ engine, path }))
}

async function readSide(path, engine, fragment, source, locale, village) {
  const reportPath = resolve(path)
  const raw = await readFile(reportPath)
  const report = JSON.parse(raw)
  const directory = dirname(reportPath)
  assert.deepEqual(
    [report.fragment, report.engine, report.status, report.route.status],
    [fragment, engine, 'passed', 'passed'],
  )
  assert(['verify', 'capture'].includes(report.profile))
  const sourceChanges = await recordingSourceChanges(report, engine, fragment)
  const cityTurns = sideStories[fragment].city
    ? sideStories[fragment].itinerary
        .filter((act) => act.owner)
        .map((act) => cityPages(source, act))
    : null
  const windows = (sourceWindows[fragment] ?? [])
    .filter((window) => report.profile !== 'capture' || window !== bootsBeforeInvitation)
    .map(([scene, first, last, initialSlot = 'top']) => ({ scene, first, last, initialSlot }))
  const groups = cityTurns?.flat() ?? sourceDialogueGroups(source, windows)
  assert.deepEqual(report.errors, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  const opening = await readCheckpointInput(
    report.predecessor,
    engine,
    sideStories[fragment].preceding,
  )
  assert.equal(opening.artifacts[0].sha256, report.predecessor.reportSha256)
  const terminal = await readEvidenceArtifact(directory, report.checkpoint)
  assert.equal(terminal.binding.status, 'verified')
  assert.equal(report.contextTraces.length, 2)
  const [start, fresh] = await Promise.all(
    report.contextTraces.map((ref) => readLongEvidenceArtifact(directory, ref)),
  )
  for (const trace of [start, fresh]) {
    assert.equal(trace.binding.status, 'verified')
    assert.deepEqual(trace.value.errors, [])
    assert.equal(trace.value.overflow, false)
  }
  verifyTempleRestore(engine, start.value, opening.payload)
  verifyTempleRestore(engine, fresh.value, terminal.value)
  verifyTerminal(report, terminal.value, start.value, fresh.value, engine, sideStories[fragment])
  const presentation = await readEvidenceArtifact(directory, report.presentation)
  assert.equal(presentation.binding.status, 'verified')
  const rendered = presentation.value
  assertDialogueCursors(rendered)
  assert.equal(rendered.engine, engine)
  assert.deepEqual(rendered.errors, [])
  assert.equal(rendered.overflow, false)
  assert(rendered.frames.length > 1)
  let preceding = -Infinity
  const draws = rendered.frames.flatMap((frame) => {
    assert(frame.atMs >= preceding)
    preceding = frame.atMs
    const slots = rendered.dialogues[frame.dialogue]
    if (!frame.painted && !slots) return []
    assert(Array.isArray(slots), 'composite points at unknown dialogue drawing')
    return [{ scene: rendered.worlds[frame.world]?.scene, atMs: frame.atMs, slots }]
  })
  const suzhou = sideStories[fragment].suzhou
  const dialogue =
    cityTurns || suzhou || fragment === '005-shoes-revisit'
      ? compareRevisitDialogue(
          draws,
          groups,
          locale,
          report.phases,
          suzhou ? marketPageCounts(fragment) : cityTurns?.map((g) => g.length),
        )
      : compareRenderedDialogue(draws, groups, locale)
  const record = { engine, report, reportPath, reportSha256: sha256(raw), rendered, dialogue }
  const marketClosure =
    fragment === '014-night-market' ? inspectMarketClosure(record, start.value) : null
  const pages =
    dialogue.checked?.map((check) =>
      check.firstComplete ? completePageFrame(record, check) : null,
    ) ?? []
  const findings = dialogue.findings.map((finding) => ({ engine, ...finding }))
  let city = null
  if (cityTurns) {
    try {
      city = await inspectCityBranch(
        record,
        start.value,
        fresh.value,
        opening.payload,
        terminal.value,
        source,
        findings,
      )
    } catch (error) {
      if (error.code !== 'ERR_ASSERTION') throw error
      findings.push({
        engine,
        issue: 'invalid-city-branch',
        message: error.message,
        origin: error.stack.split('    at ')[1]?.split('\n')[0],
      })
    }
  }
  let market = null
  if (suzhou) {
    try {
      market = await inspectStreetBranch(
        record,
        start.value,
        fresh.value,
        opening.payload,
        terminal.value,
        source,
        findings,
      )
    } catch (error) {
      if (error.code !== 'ERR_ASSERTION') throw error
      findings.push({ engine, issue: 'invalid-street-branch', message: error.message })
    }
  }
  if (fragment === '005-shoes') {
    const invitation = report.phases.find(({ id }) => id === 'xianglan-invitation')
    assert(invitation, 'missing Xianglan invitation')
    const displaced = start.value.events.find(
      ({ kind, id, atMs, before, state }) =>
        kind === 'actor' &&
        id === 'party' &&
        atMs >= invitation.startedAt &&
        atMs <= invitation.endedAt &&
        before &&
        !equal(before.position, state.position),
    )
    if (displaced)
      findings.push({
        engine,
        issue: 'party-displaced-during-invitation',
        order: displaced.order,
        source: displaced.source,
        from: displaced.before.position,
        to: displaced.state.position,
      })
  }
  const patrol = village
    ? fragment === '005-shoes-revisit'
      ? await inspectRevisitAmbient(record, start.value, village)
      : inspectVillagePatrol(engine, start.value, village.commands, village.actors[76])
    : null
  if (patrol) {
    const recordedMap = report.hashes[village.mapPath]
    if (recordedMap !== village.mapSha256)
      patrol.findings.push({
        engine,
        issue: 'village-patrol-unbound-map',
        mapPath: village.mapPath,
        recordedMap,
      })
    findings.push(...patrol.findings)
  }
  const farewellFade =
    fragment === '014-doctor' ? inspectDingHouseFade(rendered, start.value) : null
  const pharmacy =
    fragment === '024-pharmacy'
      ? inspectDeparturePharmacy(record, {
          trace: start.value,
          fresh: fresh.value,
          source,
          spec: sideStories[fragment],
        })
      : null
  if (pharmacy) findings.push(...pharmacy.findings)
  // L_2134 and L_3326 keep their dialogue visible during the fade.
  // Each original transition has its own frame-by-frame proof.
  const otherEvents = start.value.causes.filter(
    (event) => event !== farewellFade?.command && event !== pharmacy?.carriedFade,
  )
  let lifecycle
  try {
    lifecycle = verifyDialoguePresentation(otherEvents, start.value.worldRenders, engine)
  } catch (error) {
    const finding = { engine, issue: 'invalid-native-dialogue-lifecycle', message: error.message }
    findings.push(finding)
    lifecycle = { status: 'rejected', finding }
  }
  for (const finding of farewellFade?.proof.findings ?? []) findings.push({ engine, ...finding })
  const secretPassage =
    fragment === '014-night-market' || fragment === '014-doctor'
      ? checkSecretPassagePersistence({
          engine,
          trace: start.value,
          terminal: terminal.value,
          fresh: fresh.value,
          presentation: rendered,
        })
      : null
  if (secretPassage) findings.push(...secretPassage.findings)
  const composites = inspectComposites(rendered, start.value)
  for (const finding of composites.findings) findings.push({ engine, ...finding })
  const followers = await inspectFollowerDraws(rendered, start.value)
  for (const finding of followers.findings) findings.push({ engine, ...finding })
  const knocks = fragment === '014-doctor' ? inspectPharmacyKnocks(report, start.value) : null
  for (const finding of knocks?.findings ?? []) findings.push({ engine, ...finding })
  const dingHousePatrol =
    fragment === '014-doctor' ? inspectDingHousePatrol(record, start.value) : null
  for (const finding of dingHousePatrol?.findings ?? []) findings.push({ engine, ...finding })
  if (draws.at(-1).slots.length)
    findings.push({ engine, issue: 'dialogue-remains-on-last-presented-frame' })
  for (const [index, page] of pages.entries()) {
    if (!page) continue
    if (page.black.some(Boolean))
      findings.push({ engine, index, issue: 'dialogue-without-visible-scene' })
    if (!page.cast.length) findings.push({ engine, index, issue: 'dialogue-without-visible-cast' })
  }
  if (fragment === '005-shoes-revisit') {
    const final = start.value.events.findLast(
      ({ scene, id, kind }) => scene === 's004' && id === 'e83' && kind === 'actor',
    )?.state
    const nextReminder =
      engine === 'game'
        ? final?.trigger === 'L_1256' && final.resume?.ip === 1252
        : final?.behavior?.trigger?.cursor?.at?.stage === 'laba-reminder'
    if (!nextReminder) findings.push({ engine, issue: 'unrepeatable-invitation-reminder', final })
    for (const [index, step] of report.phases.entries()) {
      const first = dialogue.checked[index]?.firstComplete
      if (!first) continue
      const fixedCast = (cast) => cast.filter(({ id }) => !revisitAmbientActors.has(id))
      const unsteady = rendered.frames.find(
        ({ painted, atMs, world, dialogue: slot }) =>
          painted &&
          atMs >= first.atMs &&
          atMs <= step.endedAt &&
          rendered.dialogues[slot].length > 0 &&
          !equal(
            fixedCast(physicalCast(rendered.worlds[world], engine)),
            fixedCast(pages[index].cast),
          ),
      )
      if (unsteady)
        findings.push({
          engine,
          issue: 'participant-changed-during-reminder',
          page: index + 1,
          frame: unsteady.id,
        })
    }
  }
  if (fragment === '005-fence-day' || fragment === '005-blacksmith')
    findings.push(...inspectVillageService(record, start.value))
  return {
    ...record,
    sourceChanges,
    city,
    market,
    pages,
    findings,
    lifecycle,
    composites,
    followers,
    knocks,
    dingHousePatrol,
    patrol,
    marketClosure,
    pharmacy,
    secretPassage,
    farewellFade: farewellFade?.proof ?? null,
    trace: { presentation: report.presentation, ...report.checkpointWorld },
  }
}

function compareRevisitDialogue(draws, groups, locale, phases, counts = phases.map(() => 1)) {
  // Identical reminders can occur at different points in a conversation.
  // Bind each turn to its own consumed interaction and cleared final slot.
  assert.equal(phases.length, counts.length)
  assert.equal(
    groups.length,
    counts.reduce((a, b) => a + b, 0),
  )
  let offset = 0
  const results = phases.map(({ startedAt, endedAt, id }, index) => {
    const window = draws.filter(({ atMs }) => startedAt <= atMs && atMs <= endedAt)
    const expected = groups.slice(offset, offset + counts[index])
    offset += counts[index]
    const result = compareRenderedDialogue(window, expected, locale)
    const last = window.at(-1)
    if (
      !last ||
      last.slots.length ||
      (expected.length && !(last.atMs > result.checked?.at(-1)?.firstComplete?.atMs))
    )
      result.findings.push({ issue: 'revisit-dialogue-remains-after-confirm', id, last })
    return result
  })
  const findings = results.flatMap((result) => result.findings)
  const outside = draws.find(
    ({ atMs, slots }) =>
      slots.length && phases.every(({ startedAt, endedAt }) => atMs < startedAt || atMs > endedAt),
  )
  if (outside) findings.push({ issue: 'unexpected-revisit-dialogue-outside-interaction', outside })
  return {
    status: findings.length ? 'rejected' : 'passed',
    findings,
    checked: results.flatMap((result) => result.checked ?? []),
  }
}

function certifyIslandBoat(record) {
  // The seated boat has a free-running two-frame animation. Independently require
  // both native frames at the same stationary point, outside the dialogue clock.
  const boats = record.rendered.frames.flatMap(
    (frame) => record.rendered.worlds[frame.world]?.cast.filter(({ id }) => id === 'e203') ?? [],
  )
  assert.deepEqual([...new Set(boats.map(({ frame }) => frame))].sort(), [0, 1])
  assert(
    boats.every(
      ({ position, facing, asset }) =>
        equal(position, [688, 936]) && facing === 'down' && canonicalAsset(asset) === 196,
    ),
  )
}

function inspectSailorPresentation(record) {
  certifyIslandBoat(record)
  const findings = []
  const frames = record.rendered.frames
  for (const frame of frames) {
    const world = record.rendered.worlds[frame.world]
    const poses = world && physicalCast(world, record.engine)
    const sailor = poses?.find(({ id }) => id === 'e201')
    if (
      !frame.painted ||
      world?.scene !== 's014' ||
      !sailor ||
      !equal(sailor.position, [704, 832]) ||
      sailor.facing !== 'up' ||
      sailor.asset !== 13 ||
      sailor.frame !== 6 ||
      !equal(sailor.rect, [694, 790, 21, 49])
    ) {
      findings.push({
        engine: record.engine,
        issue: 'sailor-draw-at-each-composite',
        frame: frame.id,
        sailor,
      })
    }
  }
  const look = (frame) => record.rendered.dialogues[frame.dialogue]
  const reply = frames.findIndex((frame) =>
    look(frame).some(({ lines }) => lines.join('').startsWith('不！')),
  )
  assert(reply >= 0, 'the final reply must be drawn')
  const clear = frames.findIndex((frame, index) => index > reply && look(frame).length === 0)
  assert(clear > reply, 'the reply and previous dialogue have no drawn clearing frame')
  for (const frame of frames.slice(reply, clear)) {
    if (
      !look(frame).some(
        ({ slot, lines }) => slot === 'top' && lines.includes('村里那些三姑六婆捏造出来的'),
      )
    ) {
      findings.push({
        engine: record.engine,
        issue: 'missing-sailor-upper-box-during-reply',
        frame: frame.id,
      })
    }
  }
  return findings
}

function inspectChoices(record, expected, groupIds) {
  const { engine, report, rendered, dialogue } = record
  if (report.choices.length !== expected.length) return [{ engine, issue: 'wrong-choice-count' }]
  const findings = []
  for (const [index, choice] of report.choices.entries()) {
    if (
      choice.questionAck ||
      choice.default.selectedYes ||
      !choice.yes.selectedYes ||
      choice.default.owner !== choice.yes.owner ||
      (engine === 'game' && choice.default.owner !== expected[index])
    )
      findings.push({ engine, issue: 'choice-input-sequence', index, choice })
    const group = dialogue.checked.find(({ rows }) => rows[0].id === groupIds[index])
    const prior = rendered.frames.find(({ atMs }) => atMs === group?.firstComplete?.atMs)
    const pixels = (frame) => {
      const sample = rendered.pixels[frame?.pixels]
      // The options occupy the lower half. Bind the upper dialogue pixels to
      // the last actual complete question in both drawn selection states.
      return (
        sample && Buffer.from(sample, 'base64').subarray(0, (rendered.width * rendered.height) / 2)
      )
    }
    for (const mark of [choice.default, choice.yes]) {
      const drawn = rendered.frames.find(({ atMs }) => atMs >= mark.atMs && atMs <= mark.atMs + 35)
      if (!prior || !drawn || !pixels(prior).equals(pixels(drawn)))
        findings.push({
          engine,
          issue: 'prompt-pixels-missing-from-displayed-choice',
          index,
          selectedYes: mark.selectedYes,
        })
    }
  }
  return findings
}

function pageVisit(counts, index) {
  let cumulative = 0
  return counts.findIndex((count) => {
    cumulative += count
    return cumulative > index
  })
}

function pickupPose(engine, pose) {
  // 026-revival saves the trailing party formation in Game. Reforge rebuilds
  // that trail on restore. Only this stationary pickup precedes the first step.
  const [x, y] = engine === 'game' ? [856, 1004] : [880, 1016]
  assert.deepEqual(pose.position, [x, y], 'sword pickup formation')
  const [left, top, w, h] = pose.rect
  return { ...pose, position: 'checkpoint', rect: [left - x, top - y, w, h] }
}

// L7102 can keep the waiter offscreen for a whole conversation. Game also
// suspends its patrol during dialogue. Reforge continues the authored route.
// Require both native routes, their actual occlusion checks and the same map.
async function innPatrolMap(fragment, game, reforge) {
  if (!['027-guests', '027-diners'].includes(fragment)) return null
  const path = 'projects/pal/content/maps/map-026.json'
  const bytes = await readFile(resolve(repoRoot, path))
  const hash = sha256(bytes)
  for (const side of [game, reforge]) {
    const waiter = side.city?.patrol.e480
    if (!waiter?.samples || waiter.porter?.scene !== 's025' || side.report.hashes[path] !== hash)
      return null
  }
  return JSON.parse(bytes)
}

export async function compareSideStory(fragment, gamePath, reforgePath) {
  assert(
    Object.hasOwn(sourceWindows, fragment) || sideStories[fragment]?.city,
    'no first-party dialogue windows registered for this branch',
  )
  const [source, locale] = await Promise.all([
    readFile(resolve(repoRoot, 'data/extracted/events/all.json')).then(JSON.parse),
    readFile(resolve(repoRoot, 'projects/pal/content/locale.json')).then(JSON.parse),
  ])
  const commands = source.segments[0].commands
  const definition = sideStories[fragment]
  const street = definition.suzhou || (definition.city && definition.scenes.includes('s023'))
  const pickup = fragment === '027-blade'
  const mapPath = street
    ? 'projects/pal/content/maps/map-023.json'
    : pickup
      ? 'projects/pal/content/maps/map-018.json'
      : definition.patrolMap
  let terrain = null
  if (mapPath) {
    const [actors, map, scene] = await Promise.all([
      readFile(resolve(repoRoot, 'data/extracted/data/event-objects.json'), 'utf8'),
      readFile(resolve(repoRoot, mapPath)),
      fragment === '005-shoes-revisit'
        ? readFile(resolve(repoRoot, 'projects/pal/content/scenes/s004.json'), 'utf8').then(
            JSON.parse,
          )
        : null,
    ])
    terrain = {
      commands,
      actors: JSON.parse(actors).eventObjects,
      authored: scene && Object.fromEntries(scene.entities.map((entity) => [entity.id, entity])),
      map: JSON.parse(map),
      mapPath,
      mapSha256: sha256(map),
    }
  }
  const village = street || pickup ? null : terrain
  const [game, reforge] = await Promise.all([
    readSide(gamePath, 'game', fragment, commands, locale, village),
    readSide(reforgePath, 'reforge', fragment, commands, locale, village),
  ])
  const findings = [...game.findings, ...reforge.findings]
  const checkedStreet =
    street &&
    ((game.market && reforge.market) || (game.city && reforge.city)) &&
    !findings.length &&
    [game, reforge].every((r) => r.report.hashes[mapPath] === terrain.mapSha256)
  const tiles = checkedStreet ? await marketTiles() : null
  const inn = findings.length ? null : await innPatrolMap(fragment, game, reforge)
  const counts =
    checkedStreet || (game.city && reforge.city)
      ? definition.city
        ? definition.itinerary
            .filter((turn) => turn.owner)
            .map((turn) => cityPages(commands, turn).length)
        : marketPageCounts(fragment)
      : []
  const patrolPages = []
  const match = (issue, left, right) => {
    if (!equal(left, right)) findings.push({ issue, game: left, reforge: right })
  }
  if (game.city && reforge.city)
    match('city-actors-inputs-and-resources', game.city.shared, reforge.city.shared)
  if (game.market && reforge.market)
    match('street-actors-and-inputs', game.market.shared, reforge.market.shared)
  match('terminal-control', game.report.checkpointWorld, reforge.report.checkpointWorld)
  const visits = (record) =>
    record.composites.visits.map(({ scene, firstLit }) => {
      if (!firstLit) return { scene, firstLit: null }
      const { frame: _frame, ...view } = firstLit
      return { scene, ...view }
    })
  match('first-visible-scene-composition', visits(game), visits(reforge))
  match(
    'item-changes',
    game.report.items.map(({ phase, id, actual, before }) => [phase, id, actual - before]),
    reforge.report.items.map(({ phase, id, actual, before }) => [phase, id, actual - before]),
  )
  for (const record of [game, reforge]) {
    if (fragment === '005-huangfu')
      findings.push(...inspectChoices(record, [3862, 3868], ['dlg.1457', 'dlg.1459']))
    if (fragment === '027-market') findings.push(...inspectChoices(record, [7568], ['dlg.2679']))
  }
  let shop = null
  const shopId = sideStories[fragment].shopId
  if (shopId) {
    const [stores, items] = await Promise.all(
      ['stores', 'items'].map((file) =>
        readFile(resolve(repoRoot, `data/extracted/data/${file}.json`)).then(JSON.parse),
      ),
    )
    const store = stores.find(({ id }) => id === shopId)
    assert(store?.items.length, 'original shop stock is missing')
    const prices = store.items.map((id) => {
      const item = items.find((item) => item.id === id)
      assert(item && Number.isFinite(item.price))
      return [String(id), item.price]
    })
    for (const record of [game, reforge]) {
      match(
        `shop-${record.engine}-stock`,
        prices.map(([id]) => id),
        record.report.shop?.products,
      )
      match(`shop-${record.engine}-rendered-prices`, prices, record.report.shop?.prices)
    }
    shop = { id: store.id, prices, game: game.report.shop, reforge: reforge.report.shop }
  }
  const marketClosure =
    fragment === '014-night-market'
      ? [game, reforge].map((record) => {
          findings.push(
            ...record.marketClosure.findings.map((finding) => ({
              engine: record.engine,
              ...finding,
            })),
          )
          return { engine: record.engine, ...record.marketClosure }
        })
      : null
  if (fragment === '006-doctor') {
    assert(
      game.report.shop?.products?.length && reforge.report.shop?.products?.length,
      'shop needs a native stock draw from each engine',
    )
    match('pharmacy-stock', game.report.shop.products, reforge.report.shop.products)
  }
  const moves = (record) =>
    record.report.route.legs.map(({ phase, replay }) => [
      phase,
      replay.steps.map(({ key, from, to }) => [
        key,
        continuousGrid(from, record.engine),
        continuousGrid(to, record.engine),
      ]),
    ])
  match('consumed-movement-sequence', moves(game), moves(reforge))
  if (fragment === '007-sailor')
    for (const record of [game, reforge]) findings.push(...inspectSailorPresentation(record))
  for (const [index, left] of game.pages.entries()) {
    const right = reforge.pages[index]
    if (!left || !right) continue
    const independentPatrol =
      village &&
      left.scene === 's004' &&
      right.scene === left.scene &&
      left.map === 'map-001' &&
      right.map === left.map &&
      equal(left.camera, right.camera) &&
      !game.patrol.findings.length &&
      !reforge.patrol.findings.length
    // Street actors with random pauses are checked against their own commands,
    // including every drawn pose. Compare the addressed actor on both sides too.
    const independentStreet =
      checkedStreet &&
      left.scene === 's023' &&
      right.scene === left.scene &&
      left.map === 'map-023' &&
      right.map === left.map &&
      equal(left.camera, right.camera)
    const pickupFrame =
      pickup &&
      index === 0 &&
      !findings.length &&
      equal(left.camera, right.camera) &&
      [left, right].every((p) => p.scene === 's021' && p.map === 'map-018') &&
      [game, reforge].every(
        (r) => r.report.hashes[mapPath] === terrain.mapSha256 && r.city?.visits[0]?.id === 'e398',
      )
    const checkedDrink =
      left.scene === 's025' &&
      right.scene === left.scene &&
      [game, reforge].every((r) => r.city?.patrol.e482?.drink)
    const waitingTables =
      inn &&
      !findings.length &&
      checkedDrink &&
      equal(left.camera, right.camera) &&
      left.map === 'map-026' &&
      right.map === left.map &&
      [game, reforge].every((r) => {
        const actor = r.city.visits[pageVisit(counts, index)]?.id
        return actor && actor !== 'e480'
      })
    const doorStep =
      fragment === '028-guard' &&
      index === 0 &&
      !findings.length &&
      [game, reforge].every(({ city }, side) => {
        const page = side ? right : left
        const door = city?.door
        return (
          door &&
          page.id >= door.first &&
          page.id <= door.last &&
          [10, 11].includes(door.arrival) &&
          page.cast.find((p) => p.id === 'party')?.frame === door.arrival
        )
      })
    let background = null
    let drinking = false
    if (independentStreet || checkedDrink) {
      const visit = pageVisit(counts, index)
      assert(visit >= 0)
      const actor = (game.market ?? game.city).visits[visit].id
      assert.equal(actor, (reforge.market ?? reforge.city).visits[visit].id)
      if (independentStreet)
        background = new Set(['e425', 'e427', 'e429', 'e434'].filter((id) => id !== actor))
      if (waitingTables) background = new Set(['e480'])
      drinking = checkedDrink && actor !== 'e482'
    }
    const ambientIds = pickupFrame
      ? new Set(['party-member-1'])
      : (background ?? (fragment === '005-shoes-revisit' ? revisitAmbientActors : wangXiaohuPatrol))
    const page = (engine, { id, cast, cover, ...geometry }, other) => {
      let explained = []
      if (independentPatrol || independentStreet || pickupFrame || waitingTables) {
        explained = cover.filter(
          (tile) =>
            // A street patrol may enqueue an extra tile entirely outside the viewport.
            // Keep every visible pixel and require a unique, map-proven source below.
            (!independentStreet || outsideStreetCamera(tile, tiles)) &&
            !other.cover.some((candidate) => equal(tile, candidate)) &&
            comparePatrolCover(
              tile,
              { ...geometry, cast },
              other,
              waitingTables ? inn : terrain.map,
              terrain.actors,
              ambientIds,
            ),
        )
        patrolPages.push({
          page: index + 1,
          engine,
          nativeFrame: id,
          ...(independentStreet || pickupFrame || waitingTables || fragment === '005-shoes-revisit'
            ? { poses: cast.filter((entry) => ambientIds.has(entry.id)) }
            : { pose: cast.find((entry) => entry.id === 'e76') ?? null }),
          cover: explained,
        })
      }
      if (drinking) {
        const drinker = cast.find((actor) => actor.id === 'e482')
        if (drinker) patrolPages.push({ page: index + 1, engine, nativeFrame: id, pose: drinker })
      }
      return {
        ...geometry,
        cover: cover.filter((tile) => !explained.includes(tile)),
        cast: cast
          .filter((pose) => !background?.has(pose.id))
          .filter((pose) => !independentPatrol || !ambientIds.has(pose.id))
          .map((pose) => {
            if (doorStep && pose.id === 'party') {
              patrolPages.push({ page: index + 1, engine, nativeFrame: id, pose })
              return { ...pose, frame: 'verified-leading-foot' }
            }
            if (pickupFrame && pose.id === 'party-member-1') return pickupPose(engine, pose)
            if (drinking && pose.id === 'e482') return { ...pose, frame: 'verified-drink' }
            return fragment === '007-sailor' && pose.id === 'e203' ? { ...pose, frame: null } : pose
          }),
      }
    }
    match(`page-${index + 1}-presentation`, page('game', left, right), page('reforge', right, left))
  }
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  assert.equal(game.report.profile, reforge.report.profile)
  return {
    kind: game.report.profile,
    fragment,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge].map(
      ({
        engine,
        reportPath,
        reportSha256,
        report,
        trace,
        dialogue,
        lifecycle,
        composites,
        followers,
        knocks,
        dingHousePatrol,
        market,
        city,
        farewellFade,
        pharmacy,
        secretPassage,
        patrol,
      }) => ({
        engine,
        report: reportPath,
        reportSha256,
        revision: report.revision,
        predecessor: report.predecessor,
        startAtMs: report.storyStart,
        endAtMs: report.storyEnd,
        trace,
        dialogue,
        lifecycle,
        composites,
        followers,
        knocks,
        ...(dingHousePatrol ? { dingHousePatrol } : {}),
        farewellFade,
        ...(market ? { market } : {}),
        ...(city ? { city } : {}),
        ...(pharmacy ? { pharmacy } : {}),
        ...(secretPassage ? { secretPassage } : {}),
        ...(patrol ? { patrol } : {}),
      }),
    ),
    sourceChanges,
    comparison: {
      findings,
      ...(patrolPages.length ? { patrolPages } : {}),
      ...(marketClosure ? { marketClosure } : {}),
      ...(shop ? { [fragment === '017-carpenter' ? 'woodshop' : 'shop']: shop } : {}),
      presentationEquivalences:
        reforge.composites.playerRevealFrames > 0
          ? [
              {
                decision: 'D27',
                path: 'docs/phase2/decisions.md',
                frames: reforge.composites.playerRevealFrames,
              },
            ]
          : [],
    },
  }
}
