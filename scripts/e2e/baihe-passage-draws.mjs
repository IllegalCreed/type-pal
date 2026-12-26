import assert from 'node:assert/strict'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { PASSAGE, PASSAGE_SCENES } from './baihe-passage-route.mjs'
import { PASSAGE_GATES } from './baihe-passage-walk.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { formation } from './jade-gate-party.mjs'
import { asset, sprite } from './story-world-frames.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { suzhouEntry, suzhouPrevious } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'

const members = ['party', 'party-member-1', 'party-member-2']
const musicAt = (scene) => (['s057', 's054'].includes(scene) ? 78 : 60)
// The first released beat may precede the first legal keydown. At the turn
// west, one such beat puts the lantern exactly on Yueru's trailing tile.
// Admit neither a missing leader step nor a different blocking sprite.
function verifyCrossing(room, beats, steps, offsets) {
  const moving = steps.map((step) => room.find((q) => q.pass.order >= step.order))
  const ages = moving.map((q) => beats.findIndex((t) => t.tick === q.pass.tick) + 1)
  const shift = ages[0] - 1
  assert(shift === 0 || shift === 1, 'invalid first move phase')
  assert.deepEqual(
    ages,
    steps.map((_, i) => i + shift + 1),
    'lost cadence on the cemetery road',
  )
  const view = moving[139]
  const point = shift ? [672, 1056] : [664, 1060],
    pose = shift ? 8 : 6
  const blocker = sprite(view.row, 'e1210')
  assert.deepEqual([blocker.position, blocker.frame, blocker.facing], [point, pose, 'up'])
  assert.deepEqual(
    offsets,
    shift
      ? [
          {
            scene: 's063',
            step: 140,
            frame: view.row.id,
            member: 'party-member-2',
            nominal: [672, 1056],
            actual: [688, 1048],
            by: 'e1210',
            point,
            pose,
          },
        ]
      : [],
  )
  return { shift, point, frame: view.row.id }
}
function verifyParty(ctx, source, rooms, fresh, fights) {
  const game = ctx.r.engine === 'game'
  const path = [],
    offsets = []
  for (const [index, room] of [...rooms, ...fresh].entries()) {
    const { scene } = room[0].pass
    const terrain = source.terrain[source.scenes[scene].mapNum]
    const trace = index < rooms.length ? ctx.story : ctx.fresh
    const events = Map.groupBy(
      trace.events.filter((e) => e.kind === 'actor'),
      (e) => e.id,
    )
    const steps = index === 4 ? [] : ctx.steps.walks[index > 4 ? 4 : index]
    let direction = [3, 3, 2, 1, 2, 2][index]
    const origin = steps.length ? pixel(steps[0].from, game) : [416, 1840]
    const history = [{ pos: origin, dir: direction }]
    let positions = [0, 1, 2].map((n) => [
      origin[0] + (direction < 2 ? 16 : -16) * n,
      origin[1] + (direction === 0 || direction === 3 ? -8 : 8) * n,
    ])
    let rear = direction,
      cursor = 0
    for (const { row, pass } of room) {
      const key = `${scene} formation ${row.id}`
      if (steps[cursor]?.order <= pass.order) {
        const step = steps[cursor++]
        direction = directions.indexOf(step.key.slice(5).toLowerCase())
        history.push({ pos: pixel(step.to, game), dir: direction })
        ;[positions, rear] = formation(history, terrain, pass, game, events)
        // Keep the actual party oracle exact. The same tile is available to both
        // trails unless a proven moving actor currently owns that position.
        const [nominal] = formation(history, terrain, { actors: [] }, game, events)
        for (let i = 1; i < positions.length; i++) {
          if (positions[i] === nominal[i] || positions[i].every((v, k) => v === nominal[i][k]))
            continue
          const [x, y] = nominal[i]
          const blockers = row.cast.filter(
            (a) =>
              !members.includes(a.id) &&
              Math.abs(a.position[0] - x) + 2 * Math.abs(a.position[1] - y) < 16 &&
              events.get(a.id)?.findLast((e) => e.order < pass.order)?.state.state >= 2,
          )
          assert.equal(blockers.length, 1, `missing visible blocker ${key}`)
          const { id, position, frame } = blockers[0]
          offsets.push({
            scene,
            step: cursor,
            frame: row.id,
            member: members[i],
            nominal: nominal[i],
            actual: positions[i],
            by: id,
            point: position,
            pose: frame,
          })
        }
        path.push([nominal, direction, rear])
      }
      const crew = members.map((id) => sprite(row, id))
      const foot = crew[0].frame % 3
      assert.deepEqual(
        crew.map((a) => [a?.asset, a?.position, a?.frame]),
        positions.map((p, i) => [[2, 3, 7][i], p, 3 * (i === 0 ? direction : rear) + foot]),
        key,
      )
    }
    assert.equal(cursor, steps.length, `${scene} missing party step`)
  }
  const road = rooms[3]
  const beats = caveBeats(ctx.story, game, fights).get(road[0].pass.sceneVisit)
  const crossing = verifyCrossing(road, beats, ctx.steps.walks[3], offsets)
  return { path, offsets, crossing }
}

function audio({ r, story, recording, rows }, fights) {
  const game = r.engine === 'game',
    live = r.mode === 'continuous'
  const { events } = recording
  const at = (id) => rows[id - rows[0].id].atMs
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  const sequence = [
    ...(game && !live ? [4, -4] : []),
    ...(live ? [] : [78]),
    60,
    ...fights.flatMap(() => [-60, 40, 3, 60]),
  ]
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    sequence.map((n) => [n < 0 ? 'music-stop' : 'music-start', Math.abs(n), 'running']),
  )
  const gesture = events.filter((e) => e.kind === 'cave-audio-gesture')
  assert.deepEqual(
    gesture.map((e) => e.trusted),
    game || live ? [] : [true],
  )
  if (!live) {
    const first = rows.find((q) => q.lit && sprite(q).position[0] !== 1184)
    assert(tracks[game ? 2 : 0].atMs < first.atMs)
    if (!game) assert(gesture[0].atMs < first.atMs)
  }
  for (const [i, f] of fights.entries()) {
    const [stop, start, win, back] = tracks.slice(tracks.length - 4 * (fights.length - i))
    assert(
      at(f.before - 1) < stop.atMs &&
        stop.atMs <= at(f.entry) &&
        stop.atMs < start.atMs &&
        start.atMs <= r.encounters[i].menu &&
        r.encounters[i].menu < win.atMs &&
        win.atMs < back.atMs &&
        back.atMs < at(f.firstLight),
      f.id,
    )
  }
  for (const row of rows)
    if (row.lit && !row.fading)
      assert.equal(asset(row.effects.music), musicAt(row.world.scene), `field BGM ${row.id}`)
  return {
    music: [78, 60, ...fights.flatMap(() => [40, 3, 60])],
    ...cemeteryAmbience(story, events, game, fights, at, r),
  }
}
function ambientOwner(story, command, id) {
  const began = (c) =>
    c.phase === 'run-started' &&
    c.runId === command.runId &&
    c.activityId === command.activityId &&
    c.scene === command.scene
  const here = story.causes.find(
    (c) => began(c) && c.sceneVisit === command.sceneVisit && c.order < command.order,
  )
  if (here) return here.author
  // Scene visit numbers restart in the next receipt. Match the live actor,
  // session and activation across the cut before borrowing its start.
  const prior = suzhouPrevious(story)
  assert(prior && command.sceneVisit === 1, 'missing ambient owner')
  const scan = (c) => c.phase === 'cadence' && c.scene === command.scene
  const activation = (c) => c.lifecycle.activations.find((a) => a.entity === id)
  const last = prior.causes.findLast(scan)
  const active = activation(last)
  assert(active && !active.aborted && active.activityId === command.activityId)
  assert.deepEqual(activation(story.causes.find(scan)), active)
  const owner = prior.causes.find(
    (c) => began(c) && c.sceneVisit === last.sceneVisit && c.order < last.order,
  )
  assert(owner, 'missing prior sound activation')
  return owner.author
}

export function cemeteryAmbience(story, events, game, fights, at, report) {
  const incoming = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.occurrence.command.opcode === 71
        : c.occurrence.command.command?.kind === 'playSound'),
  )
  const field = events.filter(
    (e) =>
      ['sfx-request', 'sfx-start', 'sfx-duplicate'].includes(e.kind) &&
      !fights.some((f) => at(f.entry) <= e.atMs && e.atMs < at(f.closing)),
  )
  const requests = field.filter((e) => e.kind === 'sfx-request')
  const decisions = field.filter((e) => e.kind !== 'sfx-request')
  const outcomes = new Map(decisions.map((event) => [event.cue, event]))
  assert.equal(outcomes.size, decisions.length, 'multiple audio outcomes for one cue')
  assert.equal(
    new Set(requests.map((e) => e.cue)).size,
    requests.length,
    'duplicate request identity',
  )
  assert.equal(decisions.length, requests.length)
  // A pre-seal capture exported the battle tap after video encoding.
  // Keep every outcome, including any later ambient playback. Only events
  // beyond BOTH the stopped media and the last native tick are off film.
  let cut = Infinity
  if (report?.profile === 'capture' && report?.media?.browser?.phase === 'stopped') {
    const stop = report.media.browser.wallAt
    assert(stop >= report.storyBounds.endAtMs)
    cut = Math.max(stop, story.worldRenders.at(-1).atMs, story.causes.at(-1).atMs)
  }
  const tail = requests.filter((e) => e.atMs > cut)
  assert.deepEqual(requests.slice(incoming.length), tail)
  for (const e of tail) {
    assert(['s064', 's061'].includes(story.worldRenders.at(-1).scene))
    assert([60, 61, 62].includes(e.asset))
  }
  const expected = { s061: 1179, s063: 1206, s064: 1221 }
  const heard = {}
  for (const [i, request] of requests.entries()) {
    const outcome = outcomes.get(request.cue)
    const cue = request.asset
    if (![60, 61, 62].includes(cue)) assert.fail('unexpected field sound')
    if (i < incoming.length) {
      const c = incoming[i]
      const {
        scene,
        occurrence: { command, ip },
      } = c
      assert.equal(cue, game ? command.operands[0] : asset(command.command.asset))
      assert(expected[scene] && [60, 61, 62].includes(cue))
      if (game)
        assert.deepEqual([c.actor, ip], [expected[scene], { 60: 38660, 61: 38664, 62: 38667 }[cue]])
      else {
        const owner = ambientOwner(story, c, `e${expected[scene]}`)
        assert.deepEqual(
          [owner.entity, owner.channel, c.occurrence.path[2]],
          [`e${expected[scene]}`, 'auto', 'call:environment-sound-three-stage'],
        )
      }
      assert(Math.abs(c.atMs - request.atMs) < 100)
      heard[scene] ??= []
      const score = heard[scene]
      const last = score.at(-1)
      assert(
        last === undefined
          ? cue === 60
          : last === 61
            ? cue === 62
            : last === 60
              ? cue !== 60
              : true,
        'invalid ambient sequence',
      )
      score.push(cue)
    }
    assert(
      outcome && outcome.order > request.order && outcome.atMs >= request.atMs,
      'absent or premature sound outcome',
    )
    assert.deepEqual([request.asset, outcome.asset], [cue, cue])

    const frames = [148911, 170775, 222622][cue - 60]
    const lastStart = events.findLast((e) => e.kind === 'sfx-start' && e.order < request.order)
    // Both native players keep the last sound, resetting on end or on a
    // different start. A request without an observed decision always fails.
    if (outcome.kind === 'sfx-duplicate') {
      assert(
        lastStart &&
          lastStart.asset === cue &&
          lastStart.frames === frames &&
          lastStart.context === 'running',
        'no preceding playback of this asset',
      )
      assert(
        request.atMs >= lastStart.atMs && request.atMs - lastStart.atMs < frames / 48,
        'duplicate after the prior buffer ended',
      )
    } else {
      assert.deepEqual(
        [outcome.kind, outcome.frames, outcome.context],
        ['sfx-start', frames, 'running'],
      )
    }
  }
  return {
    ambient: new Set(requests.map((e) => e.cue)),
    heard,
  }
}

// Before the capture tap starts, a fresh stationary formation can already
// be exposed by the renderer. Rebuild only from a proven prior native pass.
export function restoredReveal(
  trace,
  pass,
  { position: [col, row], facing, frame } = { position: [128, 102], facing: 'up', frame: 6 },
) {
  const prior = trace.worldRenders.findLast((p) => p.renderId < pass.renderId)
  if (!prior || prior.sceneVisit !== pass.sceneVisit) return
  const samePose = trace.events.find(
    (e) =>
      e.kind === 'actor-render' &&
      e.id === 'party' &&
      e.renderId <= prior.renderId &&
      (e.throughRenderId ?? e.renderId) >= pass.renderId,
  )
  assert(
    samePose &&
      samePose.state.frame === frame &&
      samePose.state.visible &&
      samePose.state.facing === facing,
  )
  assert.deepEqual(samePose.state.position, [col, row, 0])
  assert.deepEqual(prior.view.camera, pass.view.camera)
  const { trail, frozen } = suzhouEntry(trace, false).payload.formation
  assert.deepEqual(frozen, [])
  assert.deepEqual(
    trail.slice(0, 3).map((e) => [e.pos.col, e.pos.row, e.pos.height, e.dir]),
    [0, 1, 2].map((n) => [col, row + (facing === 'up' ? n : -n), 0, facing]),
  )
  return prior
}

export function passageStage(ctx, source) {
  const { story, fresh, rows, reloaded, r, recording } = ctx
  const game = r.engine === 'game',
    config = { ...source, game, report: r, story },
    sources = sceneActors(source.scenes)
  const { fights, hidden } = caveBattles(config, rows, recording.events, sources)
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  windows(
    field,
    PASSAGE_SCENES.map((s) => [s, 'day']),
  )
  const ports = PASSAGE_GATES.map(([, ip], i) => [
    ip + 1,
    fixedRoutePlan('game', PASSAGE[i]).steps.at(-1).to,
  ])
  const { fades, masked } = caveTransfers(config, field, PASSAGE_SCENES, ports)
  for (const q of field) {
    exposure(q, game)
    assert(!q.slots.length && !q.marks.length && !q.dialogueWait, `unexpected dialogue ${q.id}`)
    if (!masked.has(q) && !hidden.has(q))
      assert(q.lit && !q.fading && !q.backdropBlack, `blackout ${q.id}`)
  }
  const alive = (id, row) =>
    !['e927', 'e929'].includes(id) && !fights.some((f) => f.id === id && row.id > f.before)
  const parts = PASSAGE_SCENES.map((scene) =>
    rows.filter((q) => q.painted && !q.effects.battle && q.world?.scene === scene),
  )
  const stage = caveStage(config, story, parts, sources, alive)
  const rooms = stage.rooms.map((room) => room.filter(({ row }) => row.lit))
  const restored = fresh
    ? caveStage(
        game ? config : { ...config, restoredReveal },
        fresh,
        windows(reloaded, [['s064', 'day']]),
        sources,
        alive,
      ).rooms
    : []
  for (const row of reloaded) {
    assert(row.lit && !row.fading && !row.backdropBlack && !row.slots.length && !row.marks.length)
    exposure(row, game)
    assert.equal(asset(row.effects.music), 60)
  }
  for (const view of restored.flat()) {
    assert(checkPose(view, game, 'e1232', [416, 1728], 0, 0))
    assert(!sprite(view.row, 'e1220'))
  }
  const { path, offsets, crossing } = verifyParty(ctx, source, rooms, restored, fights)
  const pursuit = checkPassageChase({ ...config, fights, trace: story }, rooms, sources, alive)
  const { music, ambient, heard } = audio(ctx, fights)
  const witnesses = [
    witness(rows[0], r.markers.start, 'vanished-temple-control'),
    ...fades.map((f, i) => ({ id: `reveal-${i + 1}`, frame: f.firstLight })),
    ...fights.flatMap((f) => [
      { id: `contact-${f.id}`, frame: f.before },
      { id: `return-${f.id}`, frame: f.firstLight },
    ]),
    witness(rows.at(-1), r.markers.end, 'cemetery-entrance-control'),
  ]
  return {
    music,
    ambient,
    formation: path,
    witnesses,
    cast: {
      offsets,
      crossing,
      visible: stage.visible,
      overlays: stage.overlays,
      fades,
      pursuit,
      heard,
    },
  }
}
