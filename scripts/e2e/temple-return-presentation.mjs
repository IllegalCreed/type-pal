import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertDialogueCursors, compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import { compositeSamples, vector } from './story-world-frames.mjs'
import { inspectReturnBattleFrames } from './temple-return-battle-compare.mjs'
import {
  TEMPLE_RETURN_END,
  TEMPLE_RETURN_MAPS,
  TEMPLE_RETURN_SCENES,
  TEMPLE_RETURN_START,
} from './temple-return-route.mjs'

const mapFor = new Map(
  TEMPLE_RETURN_SCENES.map((id, i) => [
    id,
    `map-${String(TEMPLE_RETURN_MAPS[i]).padStart(3, '0')}`,
  ]),
)
const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const normalized = (text) =>
  String(text)
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
const sprite = (asset) => (typeof asset === 'string' ? Number(asset.split('.').at(-1)) : asset)
const pointKey = (scene, position) => `${scene}/${position.join(',')}`
const actorKey = (scene, id) => `${scene}/${id}`
const directions = ['down', 'left', 'up', 'right']
const envoys = ['e171', 'e172']
const profiles = {
  e171: { start: [1440, 912], initialFacing: 'right', contactFacing: 'left', turn: 'left' },
  e172: { start: [1472, 928], initialFacing: 'down', contactFacing: 'down', turn: 'down' },
}

function drawPose(pose, engine) {
  return {
    id: pose.id,
    sprite: sprite(pose.asset),
    position: pose.position,
    facing: pose.facing,
    frame: pose.frame,
    rect: pose.rect.map(
      (n, i) => n - (i === 1 && engine === 'reforge' && pose.id === 'party' ? 3 : 0),
    ),
  }
}

function sceneViews(presentation) {
  const { frames, worlds, pixels, engine } = presentation
  assertDialogueCursors(presentation)
  assert.equal(presentation.overflow, false)
  assert.deepEqual(presentation.errors, [])
  assert.deepEqual([presentation.width, presentation.height], [64, 40])
  assert(frames.length && worlds.length)
  const light = pixels.map((p) => {
    const bytes = Buffer.from(p, 'base64')
    assert.equal(bytes.length, 2560)
    return {
      black: bytes.every((n) => n <= 7),
      solidBlack: bytes.every((n) => n === 0),
      lit: bytes.filter((n) => n >= 15).length / bytes.length,
    }
  })
  return frames.map((frame, i) => {
    assert.equal(frame.id, i)
    assert(Number.isFinite(frame.atMs) && (!i || frame.atMs > frames[i - 1].atMs))
    const {
      world,
      slots,
      marks: rawInk,
      image,
      backdropImage,
    } = compositeSamples(frame, presentation, light)
    const cast = world?.cast.map((p) => drawPose(p, engine)) ?? []

    const marks = rawInk.map(([kind, val, x, y, ...size]) => [
      kind,
      kind === 'portrait' ? sprite(val) : kind === 'cursor' ? null : normalized(val),
      Math.round(x),
      Math.round(y),
      ...size,
    ])
    return {
      ...frame,
      world,
      cast,
      slots,
      marks,
      black: image.black,
      solidBlack: image.solidBlack,
      underlying: backdropImage,
      party: cast.find((a) => a.id === 'party'),
      fade:
        frame.effects.held ||
        frame.effects.blackHold ||
        (engine === 'game' ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0),
    }
  })
}

export function collectCuts(rows, cuts, issue, battle) {
  const blackouts = []
  const handoffs = cuts.map((cut) => {
    const { id, from, to, atMs, trigger, arrival } = cut
    const start = rows.findIndex((r) => r.atMs >= atMs)
    const black = rows.findIndex((r, i) => i >= start && r.solidBlack)
    const reveal = rows.findIndex((r, i) => i > black && !r.solidBlack)
    const ready = rows.find((r, i) => i >= reveal && r.painted && !r.fade)
    if (start < 0 || black < start || reveal <= black || !ready) {
      issue('missing-cut', rows[start], { id })
      return { id }
    }
    blackouts.push([black, reveal])
    const wrongSource = rows
      .slice(start, black)
      .find((r) => r.world?.scene !== from || !equal(r.party?.position, foot(trigger)))
    const wrongTarget = rows
      .slice(reveal, ready.id + 1)
      .find((r) => r.world?.scene !== to || !equal(r.party?.position, foot(arrival)))
    if (wrongSource || wrongTarget)
      issue('wrong-visible-scene-handoff', wrongSource ?? wrongTarget, { id, trigger, arrival })
    const first = rows[reveal]
    return {
      id,
      source: { atMs: rows[Math.max(0, start - 1)].atMs },
      firstTargetDialogue: { atMs: ready.atMs },
      firstVisible: {
        frame: first.id,
        atMs: first.atMs,
        scene: first.world?.scene,
        camera: first.world?.camera,
        cast: first.cast,
      },
    }
  })
  for (const row of rows)
    if (
      row.solidBlack &&
      !(battle && row.id >= battle.start && row.id <= battle.end) &&
      !blackouts.some(([first, last]) => first <= row.id && row.id < last)
    )
      issue('unexpected-black-world-frame', row)
  return handoffs
}

function pagesFromFrames(rows, report, groups, locale, issue) {
  const draw = compareRenderedDialogue(
    rows.map((r) => ({ scene: r.world?.scene, atMs: r.atMs, slots: r.slots })),
    groups,
    locale,
  )
  for (const finding of draw.findings) issue(finding.issue, null, { finding })
  assert.equal(report.pages.length, groups.length)
  return groups.map((group, i) => {
    const page = report.pages[i],
      ids = group.rows.map((t) => t.id)
    const text = normalized(group.rows.map((t) => t.text).join(''))
    const previous = report.pages[i - 1]?.atMs ?? 0
    const complete = rows.filter(
      (r) =>
        r.painted &&
        !r.black &&
        !r.fade &&
        r.atMs > previous &&
        r.atMs <= page.atMs &&
        r.world.scene === group.scene &&
        r.slots.some((s) => s.slot === group.slot && normalized(s.lines.join('')) === text),
    )
    const row = complete.at(-1)
    if (
      !row ||
      normalized(page.text) !== text ||
      (report.engine === 'game'
        ? page.caller !== group.rows.at(-1).ip + 1
        : !equal(page.textIds, ids))
    ) {
      issue('unbound-complete-page', row, { id: ids[0], page })
      return { ids }
    }
    if (!row.underlying || row.underlying.lit < 0.08)
      issue('black-scene-under-dialogue', row, { id: ids[0] })
    const cursor = row.marks.filter(([kind]) => kind === 'cursor')
    const active = cursor.find(([, , , y]) => (group.slot === 'bottom' ? y >= 100 : y < 100))
    if (!active) issue('missing-waiting-page-cursor', row, { id: ids[0], cursor })
    return {
      ids,
      frame: row.id,
      atMs: row.atMs,
      scene: group.scene,
      camera: row.world.camera,
      cast: row.cast,
      ink: row.marks
        .filter(([kind]) => kind !== 'cursor')
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      cursor: active,
    }
  })
}

function inspectEnvoys(rows, pages, issue) {
  const result = {}
  const grounds = rows.filter((r) => r.painted && !r.fade && r.world?.scene === 's007')
  for (const [id, profile] of Object.entries(profiles)) {
    const poses = []
    for (const r of grounds) {
      const actor = r.cast.find((a) => a.id === id)
      if (actor && !equal(poses.at(-1)?.pose, actor))
        poses.push({ atMs: r.atMs, frame: r.id, pose: actor })
    }
    if (
      !poses.length ||
      !equal(poses[0].pose.position, profile.start) ||
      poses[0].pose.facing !== profile.initialFacing
    ) {
      issue('envoy-missing-or-wrong-initial-pose', grounds[0], { id, first: poses[0] })
      continue
    }
    const moves = poses.filter(
      ({ pose }, i) => i > 0 && !equal(pose.position, poses[i - 1].pose.position),
    )
    if (!moves.length) {
      issue('envoy-never-walked', grounds[0], { id })
      continue
    }
    const route = poses
      .map((r) => r.pose.position)
      .filter((p, i, a) => i === 0 || !equal(p, a[i - 1]))
    if (
      !route.every(
        ([x, y], i) =>
          x >= profile.start[0] &&
          x <= 1600 &&
          2 * (y - profile.start[1]) === x - profile.start[0] &&
          (!i || x > route[i - 1][0]),
      )
    ) {
      issue('wrong-envoy-departure-path', grounds[0], { id, route })
    }
    const strideCount = new Set(moves.map(({ pose }) => pose.frame)).size
    if (strideCount < 2) issue('envoy-walked-in-a-frozen-pose', grounds[0], { id })
    for (const p of pages.slice(1, 4)) {
      const actor = p.cast?.find((actor) => actor.id === id)
      if (!actor || !equal(actor.position, profile.start) || actor.facing !== profile.contactFacing)
        issue('envoy-moved-before-thanking-the-player', rows[p.frame], { id, cue: p.ids, actor })
    }
    const turned = poses.find(
      (p) =>
        p.atMs > moves[0].atMs &&
        p.pose.facing === profile.turn &&
        p.pose.frame === directions.indexOf(profile.turn) * 3,
    )
    // L_3969 advances 4x2 pixels every second world tick. The held conversation
    // freezes the two ordered walks between the return turn and the last reply.
    const approach = moves.filter((p) => p.atMs <= (turned?.atMs ?? -1))
    const intervals = approach.slice(1).map((p, i) => p.atMs - approach[i].atMs)
    if (
      !approach.length ||
      !approach.every(({ pose }, i) =>
        equal(pose.position, [profile.start[0] + 4 * (i + 1), profile.start[1] + 2 * (i + 1)]),
      ) ||
      intervals.some((ms) => Math.abs(ms - 200) > 60)
    )
      issue('wrong-envoy-stride-or-cadence', grounds[0], { id, approach, intervals })
    const during = grounds.filter(
      (r) => r.atMs >= (pages[4].atMs ?? Infinity) && r.atMs <= (pages[6].atMs ?? -Infinity),
    )
    const misplaced = during.find(
      (r) =>
        !equal(
          r.cast.find((a) => a.id === id),
          turned?.pose,
        ),
    )
    if (misplaced) issue('envoy-drifted-between-dialogue-pages', misplaced, { id })
    if (!moves.some((p) => p.atMs > (pages[6].atMs ?? Infinity)))
      issue('envoy-did-not-resume-leaving', grounds.at(-1), { id })
    if (!turned) issue('missing-envoy-turn-and-stop', grounds[0], { id })
    for (const p of pages.slice(4, 7)) {
      const actual = p.cast?.find((a) => a.id === id)
      if (!actual || !turned || !equal(actual, turned.pose))
        issue('envoy-walked-through-follow-up-dialogue', rows[p.frame], {
          id,
          cue: p.ids,
          actual,
          expected: turned?.pose,
        })
    }
    result[id] = {
      first: poses[0],
      firstMove: moves[0],
      approachIntervalsMs: intervals,
      approachFrames: approach.map((p) => p.pose.frame),
      turnAfterLastStepMs: turned && approach.length ? turned.atMs - approach.at(-1).atMs : null,
      turned,
      last: poses.at(-1),
      path: route,
      animatedFrames: strideCount,
    }
  }
  if (result.e171 && result.e172) {
    const { e171, e172 } = result
    const staggerMs = e171.firstMove.atMs - e172.firstMove.atMs
    const patterns = [
      { stagger: 100, questioner: [10, 9, 11, 9], firstTurn: 100, secondTurn: 100 },
      { stagger: 300, questioner: [10, 9, 11, 3], firstTurn: 0, secondTurn: 200 },
    ]
    const observed = patterns.find(
      (p) =>
        Math.abs(p.stagger - staggerMs) <= 60 &&
        equal(p.questioner, e171.approachFrames) &&
        equal([10, 9, 11, 9, 10], e172.approachFrames) &&
        e171.turnAfterLastStepMs !== null &&
        Math.abs(p.firstTurn - e171.turnAfterLastStepMs) <= 60 &&
        e172.turnAfterLastStepMs !== null &&
        Math.abs(p.secondTurn - e172.turnAfterLastStepMs) <= 60,
    )
    if (!observed) issue('wrong-paired-envoy-turn-cadence', null, { staggerMs, e171, e172 })
    result.staggerMs = observed?.stagger
  }
  return result
}

function inspectInnGreeting(rows, issue) {
  const drawn = rows.filter((r) => r.world?.scene === 's003' && r.painted && !r.black)
  const pose = (r) => r?.cast.find((p) => p.id === 'e56')
  const down = drawn.findIndex((r) => pose(r)?.facing === 'down')
  const firstDialogue = drawn.findIndex((r) =>
    r.slots.some((s) => s.speaker || s.portrait || s.lines.some(Boolean)),
  )
  const fullyRevealed = drawn.findIndex((r) => !r.fade)
  const wrong = drawn.find((r, i) => {
    const p = pose(r)
    return (
      !p ||
      !equal(p.position, [1088, 1648]) ||
      p.facing !== (i < down ? 'left' : 'down') ||
      p.frame !== (i < down ? 3 : 0)
    )
  })
  if (wrong || down <= 0 || firstDialogue <= down)
    issue('inn-host-did-not-turn-to-arriving-player', wrong ?? drawn[Math.max(0, down)], {
      down,
      firstDialogue,
    })
  if (fullyRevealed < 0 || fullyRevealed >= down)
    issue('inn-host-turned-before-first-fully-revealed-entrance', drawn[Math.max(0, down)], {
      fullyRevealed,
      down,
    })
  const checkpoint = (r) => r && { frame: r.id, atMs: r.atMs, pose: pose(r) }
  return {
    first: checkpoint(drawn[0]),
    fullyRevealed: checkpoint(drawn[fullyRevealed]),
    turn: checkpoint(drawn[down]),
    dialogue: checkpoint(drawn[firstDialogue]),
  }
}

function verifyDayPalette(row, engine, issue) {
  if (row.fade) return
  if (engine === 'game') {
    if (row.effects.nightPalette !== false || row.effects.paletteNumber !== 0)
      issue('wrong-day-palette', row)
    return
  }
  // The white tint is an identity operation. Require samples from both sides of it.
  const { before, after } = row.tintAudit ?? {}
  if (
    !equal(row.effects.tint, [255, 255, 255]) ||
    !vector(before, 3) ||
    !before.every((channel) => channel >= 0 && channel <= 255) ||
    !equal(before, after)
  )
    issue('wrong-day-palette', row)
}

function collectReturnActors(r, key, sceneActors, frameCounts, actors, issue) {
  const { world } = r
  for (const [index, actor] of r.cast.entries()) {
    const p = world.cast[index]
    const expected = p.id === 'party' ? 2 : sceneActors?.[p.id]?.spriteNum
    const count = frameCounts[`sprite.pal.${String(expected).padStart(3, '0')}`]
    if (
      actor.sprite !== expected ||
      !Number.isInteger(actor.frame) ||
      !Number.isInteger(p.frameResourceId) ||
      !directions.includes(actor.facing) ||
      !actor.rect.every(Number.isFinite) ||
      !count ||
      actor.frame < 0 ||
      actor.frame >= count
    ) {
      issue('invalid-drawn-actor-resource-or-state', r, { id: p.id, expected, count, actor })
    }
    if (p.id === 'party' || r.fade) continue
    const id = actorKey(world.scene, p.id)
    const a = actors.get(id) ?? {
      first: actor,
      poses: new Map(),
      cells: new Set(),
      interior: false,
      minCull: Infinity,
    }
    const [x, y, w, h] = actor.rect,
      [cx, cy] = world.camera
    if (x + w > cx + 4 && y + h > cy + 4 && x < cx + 316 && y < cy + 196) a.interior = true
    a.minCull = Math.min(a.minCull, actor.position[1] - cy + 11 - h)
    a.cells.add(key)
    a.poses.set(JSON.stringify(actor), actor)
    actors.set(id, a)
  }
}

export function inspectReturnViews(
  presentation,
  {
    cuts,
    groups,
    locale,
    originalActors,
    report,
    route,
    spriteProof,
    encounter,
    visualOracle,
    end = TEMPLE_RETURN_END,
  },
) {
  const rows = sceneViews(presentation),
    engine = presentation.engine
  const findings = new Map()
  const issue = (kind, r, detail = {}) => {
    const key = JSON.stringify([kind, r?.world?.scene, detail.id])
    if (!findings.has(key))
      findings.set(key, {
        issue: kind,
        scene: r?.world?.scene,
        frame: r?.id,
        atMs: r?.atMs,
        ...detail,
      })
  }
  const battle = inspectReturnBattleFrames(
    rows,
    encounter,
    issue,
    presentation.pixels,
    visualOracle,
  )
  const entersInn = end.scene === TEMPLE_RETURN_END.scene
  const coverage = requireSceneTransferCoverage(
    rows,
    entersInn ? TEMPLE_RETURN_SCENES : TEMPLE_RETURN_SCENES.slice(0, -1),
  )
  if (coverage) issue(coverage.issue, rows[0], coverage)
  const castByCell = new Map(),
    actors = new Map(),
    music = []
  const allowed = new Set(
    route.flatMap((leg) => leg.steps.map((s) => pointKey(leg.scene, foot(s.grid)))),
  )
  for (const point of [
    TEMPLE_RETURN_START,
    ...cuts.map((c) => ({ scene: c.to, position: c.arrival })),
  ])
    allowed.add(pointKey(point.scene, foot(point.position)))
  const dialogueFootpoints = new Set([
    pointKey('s007', foot(cuts[0].arrival)),
    pointKey(
      's007',
      foot(route.find((l) => l.scene === 's007' && l.to === 's007').steps.at(-1).grid),
    ),
    ...(entersInn ? [pointKey(end.scene, foot(end.position))] : []),
  ])
  const points = new Set()
  for (const r of rows) {
    if (r.cinematic) issue('unexpected-film', r)
    if (r.effects.battle || (battle && r.id >= battle.start && r.id <= battle.end && !r.painted))
      continue
    const track = sprite(r.effects.music) ?? 0
    if (music.at(-1) !== track) music.push(track)
    if (r.black) continue
    const { world, party } = r
    if (
      !world ||
      !party ||
      world.map !== mapFor.get(world.scene) ||
      world.ambience !== 'day' ||
      !equal(world.camera, [party.position[0] - 160, party.position[1] - 112])
    ) {
      issue('wrong-lit-map-camera-or-party', r, {
        actual: { scene: world?.scene, map: world?.map, camera: world?.camera, party },
      })
      continue
    }
    const key = pointKey(world.scene, party.position)
    if (!allowed.has(key)) issue('unexpected-party-footpoint', r, { id: key })
    const drawing =
      r.marks.some(([kind]) => kind !== 'cursor') ||
      r.slots.some((s) => s.lines.some(Boolean) || s.speaker || s.portrait)
    if (drawing && !dialogueFootpoints.has(key))
      issue('dialogue-left-on-walking-frame', r, { position: party.position, ink: r.marks })
    if (!r.painted) continue
    if (r.dialogue == null || r.backdrop == null) issue('missing-overlay-or-world-background', r)
    verifyDayPalette(r, engine, issue)
    if (!r.fade) {
      if (!r.underlying || r.underlying.lit < 0.08) issue('black-or-missing-daytime-background', r)
      points.add(key)
    }
    collectReturnActors(r, key, originalActors[world.scene], spriteProof.frameCounts, actors, issue)
    if (r.fade) continue
    // Bind repeated camera visits to the sorted static cast. Autonomous paths are verified separately.
    const stationary = r.cast.filter(
      (a) =>
        a.id !== 'party' &&
        !originalActors[world.scene][a.id]?.autoLabel &&
        !envoys.includes(a.id) &&
        !(world.scene === 's004' && a.id === 'e88') &&
        !(world.scene === 's003' && a.id === 'e56'),
    )
    const variants = castByCell.get(key) ?? []
    if (!variants.some((s) => equal(s, stationary))) variants.push(stationary)
    castByCell.set(key, variants)
  }
  const handoffs = collectCuts(rows, cuts, issue, battle)
  const storyRows = rows.filter(
    (r) =>
      !battle?.notices.some(
        (n) => r.id >= n.firstFrame && r.id <= (n.fade?.lastFrame ?? n.lastFrame),
      ),
  )
  const pages = pagesFromFrames(storyRows, report, groups, locale, issue)
  const stable = rows.filter((r) => r.painted && !r.black && !r.fade && r.party)
  for (const [row, p] of [
    [stable[0], TEMPLE_RETURN_START],
    [stable.at(-1), end],
  ]) {
    if (
      !row ||
      row.world.scene !== p.scene ||
      !equal(row.party.position, foot(p.position)) ||
      (p.facing && row.party.facing !== p.facing)
    )
      issue('wrong-start-or-end-image', row, { id: p.scene, party: row?.party })
  }
  const last = stable.at(-1)
  const greeting = entersInn ? inspectInnGreeting(rows, issue) : undefined
  if (entersInn) {
    if (
      !last?.slots.some(
        (s) =>
          normalized(s.lines.join('')) ===
          normalized(
            groups
              .at(-1)
              .rows.map((t) => t.text)
              .join(''),
          ),
      )
    )
      issue('inn-first-page-not-held-at-stop', last)
  } else if (
    rows.some((r) => r.world?.scene === TEMPLE_RETURN_END.scene) ||
    last?.marks.length ||
    last?.slots.some((slot) => slot.lines.some(Boolean) || slot.speaker || slot.portrait)
  ) {
    issue('inn-dialogue-or-entrance-before-next-fragment', last)
  }
  for (const leg of route)
    for (const s of leg.steps.slice(0, leg.scene !== leg.to ? -1 : undefined))
      if (!points.has(pointKey(leg.scene, foot(s.grid))))
        issue('committed-walk-without-drawn-footpoint', null, { id: leg.scene, grid: s.grid })
  const envoyViews = inspectEnvoys(rows, pages, issue)
  if (!equal(music, [86, 0, 70, 49])) issue('wrong-music-sequence', null, { music })
  return {
    findings: [...findings.values()],
    handoffs,
    battle,
    pages,
    music,
    initial: stable[0]?.cast,
    terminal: last?.cast,
    terminalFrame: last?.id,
    frameCount: rows.length,
    drawnWalkCells: points.size,
    actors: Object.fromEntries(
      [...actors].map(([id, a]) => [
        id,
        { ...a, poses: [...a.poses.values()], cells: [...a.cells] },
      ]),
    ),
    staticByCell: Object.fromEntries(castByCell),
    envoys: envoyViews,
    greeting,
  }
}

export function inspectRestoredArrival(presentation, cut, group, arrivalPage, story, locale) {
  const rows = sceneViews(presentation)
  const findings = []
  const issue = (issue, row, detail = {}) =>
    findings.push({ issue, frame: row?.id, atMs: row?.atMs, ...detail })
  const route = requireSceneTransferCoverage(rows, ['s004', 's003'])
  if (route) issue(route.issue, rows[0], route)
  const [handoff] = collectCuts(rows, [cut], issue)
  const [page] = pagesFromFrames(
    rows,
    { engine: presentation.engine, pages: [arrivalPage] },
    [group],
    locale,
    issue,
  )
  const actual = rows.filter((r) => r.painted && !r.black)
  for (const row of actual) {
    verifyDayPalette(row, presentation.engine, issue)
    if (
      !row.party ||
      row.world.ambience !== 'day' ||
      row.world.map !== mapFor.get(row.world.scene) ||
      !equal(row.world.camera, [row.party.position[0] - 160, row.party.position[1] - 112])
    )
      issue('wrong-map-or-camera-on-fresh-inn-entry', row)
  }
  for (const field of ['ink', 'cursor', 'camera', 'cast'])
    if (!equal(page[field], story[field]))
      issue('fresh-inn-first-page-differs-from-story', rows[page.frame], {
        field,
        story: story[field],
        actual: page[field],
      })
  return { findings, handoff, page, greeting: inspectInnGreeting(rows, issue) }
}

export function compareInnDoorCast(game, reforge) {
  const findings = []
  const reviewedDifferences = []
  const match = (issue, a, b, id) => {
    if (!equal(a, b)) findings.push({ issue, id, game: a, reforge: b })
  }
  const patrol = (side) => side.terminal?.find(({ id }) => id === 'e93')
  const [left, right] = [game.doorPatrol, reforge.doorPatrol]
  findings.push(...(left?.findings ?? []), ...(right?.findings ?? []))
  if (
    !left?.paints?.length ||
    !right?.paints?.length ||
    !left.spriteSha256 ||
    left.spriteSha256 !== right.spriteSha256 ||
    !patrol(game) ||
    !patrol(reforge)
  ) {
    findings.push({ issue: 'inn-door-patrol-missing-paired-draw', id: 's004/e93' })
  } else if (patrol(game).frame !== patrol(reforge).frame) {
    const nativeBody = (cast) =>
      cast.map((pose) => {
        if (pose.id !== 'e93') return pose
        const { frame: _frame, rect: _rect, ...body } = pose
        return body
      })
    match('inn-door-cast', nativeBody(game.terminal), nativeBody(reforge.terminal))
    reviewedDifferences.push({
      id: 's004/e93',
      aspect: 'original-patrol-branch-at-inn-door',
      game: left.paints.at(-1),
      reforge: right.paints.at(-1),
    })
  } else match('inn-door-cast', game.terminal, reforge.terminal)
  if (left?.paints?.length && right?.paints?.length)
    match(
      'inn-door-native-patrol-draw-order',
      left.paints.at(-1).cast.drawOrder,
      right.paints.at(-1).cast.drawOrder,
      's004/e93',
    )
  return { findings, reviewedDifferences }
}

function compareChasePhases(game, reforge, match, reviewedDifferences) {
  const inherited = new Set()
  for (const [id, a] of Object.entries(game.chaseLineage.actors)) {
    const b = reforge.chaseLineage.actors[id],
      key = `s006/${id}`
    const ga = game.autonomous[key]?.animation,
      rb = reforge.autonomous[key]?.animation
    if (!ga || !rb || !b) continue
    match(
      'incoming-chase-cycle-source',
      [a.source, a.period, a.sprite, a.origin],
      [b.source, b.period, b.sprite, b.origin],
      key,
    )
    match('incoming-chase-cycle-game', ga.entranceFrame, a.frame, key)
    match('incoming-chase-cycle-reforge', rb.entranceFrame, b.frame, key)
    if (
      ga.valid &&
      rb.valid &&
      ga.entranceFrame === a.frame &&
      rb.entranceFrame === b.frame &&
      a.period === b.period &&
      a.source === b.source &&
      a.sprite === b.sprite &&
      a.origin === b.origin
    ) {
      inherited.add(id)
      if (a.frame !== b.frame)
        reviewedDifferences.push({
          id: key,
          aspect: 'original-chase-phase-from-native-save-ticks',
          game: a,
          reforge: b,
        })
    }
  }
  return inherited
}

function compareArrivalPoses(game, reforge, hillActors, inherited, match) {
  for (const [i, cut] of game.handoffs.entries()) {
    const a = cut.firstVisible,
      b = reforge.handoffs[i].firstVisible
    for (const field of ['scene', 'camera'])
      match(`first-visible-${field}`, a?.[field], b?.[field], cut.id)
    if (!a || !b) continue
    match(
      'first-visible-actor-order',
      a.cast.map((p) => p.id),
      b.cast.map((p) => p.id),
      cut.id,
    )
    for (const actor of a.cast) {
      const right = b.cast.find((p) => p.id === actor.id)
      if (right && a.scene === 's006' && inherited.has(actor.id)) {
        const base = directions.indexOf(actor.facing) * hillActors[actor.id].nSpriteFrames
        match(
          'first-visible-game-chase-phase',
          actor.frame,
          base + game.chaseLineage.actors[actor.id].frame,
          actor.id,
        )
        match(
          'first-visible-reforge-chase-phase',
          right.frame,
          base + reforge.chaseLineage.actors[actor.id].frame,
          actor.id,
        )
        match('first-visible-chase-body', { ...actor, frame: right.frame }, right, actor.id)
        continue
      }
      match('first-visible-actor-pose', actor, right, `${a.scene}/${actor.id}`)
    }
  }
}

function compareRouteActors(
  game,
  reforge,
  originalActors,
  inherited,
  { match, findings, reviewedDifferences },
) {
  for (const key of new Set([...Object.keys(game.actors), ...Object.keys(reforge.actors)])) {
    const [scene, id] = key.split('/')
    const a = game.actors[key],
      b = reforge.actors[key]
    if (!a || !b) {
      if (!a && key === 's006/e151' && b.minCull >= 200 && reforge.autonomous[key]?.moves === 0)
        reviewedDifferences.push({
          id: key,
          aspect: 'original-bottom-edge-culling',
          minCull: b.minCull,
        })
      else match('actor-appears-on-route', !!a, !!b, key)
      continue
    }
    const ga = game.autonomous[key],
      rb = reforge.autonomous[key]
    if (
      scene === 's004' &&
      ((ga?.chanceCalls > 0 && rb?.chanceCalls > 0) ||
        (id === 'e88' && ga?.source === 'L_836 selects L_840' && rb?.source === ga.source))
    ) {
      if (!equal(a.poses, b.poses))
        reviewedDifferences.push({
          id: key,
          aspect: 'native-village-animation-phase',
          game: { first: a.first, frames: a.poses.length },
          reforge: { first: b.first, frames: b.poses.length },
          source: ga.source,
        })
      continue
    }
    if (envoys.includes(id) || !originalActors[scene][id]?.autoLabel) continue
    const motion = (s) => {
      const pos = new Set(s.poses.map((p) => String(p.position)))
      const frames = new Set(s.poses.map((p) => p.frame))
      return { moving: pos.size > 1, animated: frames.size > 1 }
    }
    const am = motion(a),
      bm = motion(b)
    if (key === 's006/e165') {
      if (ga?.moves !== 0 || rb?.moves !== 0)
        findings.push({
          issue: 'pursuer-moved-before-entrance-encounter',
          id: key,
          game: ga?.moves,
          reforge: rb?.moves,
        })
    }
    match('autonomous-actor-walks', am.moving, bm.moving, key)
    if (am.moving || bm.moving)
      match('autonomous-actor-animates-while-walking', am.animated, bm.animated, key)
    if (!am.moving && !bm.moving) {
      match(
        'stationary-actor-position-and-facing',
        [a.first.position, a.first.facing],
        [b.first.position, b.first.facing],
        key,
      )
      const spriteFrames = (actor) => [...new Set(actor.poses.map((p) => p.frame))]
      const left = spriteFrames(a),
        right = spriteFrames(b)
      if (key === 's006/e165' && inherited.has(id)) {
        match(
          'entrance-bee-contact-turn',
          game.battle.contactPoses.slice(1),
          reforge.battle.contactPoses.slice(1),
          key,
        )
        continue
      }
      if (
        !equal(left, right) &&
        ga?.animation?.scheduledSteps > 0 &&
        rb?.animation?.scheduledSteps > 0 &&
        ga.animation.valid &&
        rb.animation.valid &&
        inherited.has(id) &&
        scene === 's006'
      )
        reviewedDifferences.push({
          id: key,
          aspect: 'different-visible-window-of-verified-chase-cycle',
          source: ga.source,
          game: { visibleFrames: left, ...ga.animation },
          reforge: { visibleFrames: right, ...rb.animation },
        })
      else match('stationary-actor-exact-frames', left, right, key)
    }
  }
}

export function compareReturnViews(game, reforge, originalActors, endpoint = 'inn-arrival-cast') {
  const findings = [game, reforge].flatMap((s) =>
    s.findings.map((f) => ({ engine: s.engine, ...f })),
  )
  const reviewedDifferences = []
  const match = (issue, a, b, id) => {
    if (!equal(a, b)) findings.push({ issue, id, game: a, reforge: b })
  }
  const inherited = compareChasePhases(game, reforge, match, reviewedDifferences)
  match('start-cast', game.initial, reforge.initial)
  if (endpoint === 'inn-door-cast') {
    const door = compareInnDoorCast(game, reforge)
    findings.push(...door.findings)
    reviewedDifferences.push(...door.reviewedDifferences)
  } else match(endpoint, game.terminal, reforge.terminal)
  for (const [i, p] of game.pages.entries())
    for (const field of ['ids', 'camera', 'ink', 'cursor', 'cast']) {
      match(`page-${field}`, p[field], reforge.pages[i][field], p.ids[0])
    }
  compareArrivalPoses(game, reforge, originalActors.s006, inherited, match)
  for (const key of new Set([
    ...Object.keys(game.staticByCell),
    ...Object.keys(reforge.staticByCell),
  ])) {
    const a = game.staticByCell[key],
      b = reforge.staticByCell[key]
    if (!a || !b) continue
    if (
      !a.every((v) => b.some((w) => equal(v, w))) ||
      !b.every((v) => a.some((w) => equal(v, w)))
    ) {
      findings.push({ issue: 'static-actors-at-walk-cell', id: key, game: a, reforge: b })
      break
    }
  }
  compareRouteActors(game, reforge, originalActors, inherited, {
    match,
    findings,
    reviewedDifferences,
  })
  for (const id of envoys) {
    const a = game.envoys[id],
      b = reforge.envoys[id]
    if (!a || !b) continue
    for (const field of ['first', 'turned'])
      match(`envoy-${field}-pose`, a[field]?.pose, b[field]?.pose, id)
  }
  if (
    game.envoys.staggerMs &&
    reforge.envoys.staggerMs &&
    game.envoys.staggerMs !== reforge.envoys.staggerMs
  )
    reviewedDifferences.push({
      id: 's007/e171+e172',
      aspect: 'original-paired-world-tick-phase',
      game: game.envoys.staggerMs,
      reforge: reforge.envoys.staggerMs,
    })
  return { findings, reviewedDifferences }
}
