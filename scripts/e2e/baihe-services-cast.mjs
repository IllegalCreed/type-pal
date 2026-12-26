import assert from 'node:assert/strict'
import {
  animates,
  baiheEvents,
  baihePatrol,
  checkBaiheActor,
  observeBaiheActor,
} from './baihe-background.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { restoredStride } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, leader, pixel } from './suzhou-world-draws.mjs'
import { checkPartyPair, partyFormation } from './suzhou-xiaohui-party.mjs'

export function serviceAmbience(ctx, source, views, scripted = new Set(), checkAction) {
  const game = ctx.r.engine === 'game'
  const watched = (id, a) => a.sState > 0 && !scripted.has(id)
  const totals = new Map()
  const medicine = []
  const ask = scripted.has('e846')
    ? undefined
    : [...ctx.steps.delivered].find(([a]) => a.reason === 'ask e846')?.[1]
  // A native Enter edge can precede the final idle turn of the same tick.
  // Only commands belonging to the actual interaction own the facing.
  const turn = ctx.story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 846 && c.channel === 'trigger'
        : c.occurrence.timing === 'interactive' && c.occurrence.self?.entity === 'e846'),
  )
  if (ask) assert(turn.length && turn[0].order > ask.order)
  // Game submits the search turn before dispatching the first dialogue opcode.
  const opening =
    ask && game
      ? ctx.story.events.find(
          (e) =>
            e.kind === 'actor' &&
            e.id === 'e846' &&
            e.order > ask.order &&
            e.order < turn[0].order &&
            e.source === 'commit:tickSceneInput',
        )
      : turn[0]
  if (ask) assert(opening)
  const resume =
    ask &&
    ctx.story.causes.find(
      (c) =>
        c.order > turn.at(-1).order &&
        c.phase === 'command' &&
        (game
          ? c.actor === 846 && c.channel === 'auto' && c.ip === 35633
          : c.occurrence.timing === 'auto' &&
            c.occurrence.self?.entity === 'e846' &&
            c.occurrence.command.command?.kind === 'setEntityFacing'),
    )
  for (const [index, view] of views.entries()) {
    const trace = index ? ctx.fresh : ctx.story
    // Each archive owns its restore position and cause numbers. Movement
    // between the last watched frame and the save is already in the snapshot.
    const tracks = baihePatrol(source, { ...ctx, story: trace }, watched)
    const events = baiheEvents(trace, game, tracks)
    const stir = trace.causes.filter((c) => animates(c, game))
    let i = 0,
      j = 0,
      phase
    const poses = new Set()
    for (const part of view.rooms)
      for (const { pass, row } of part) {
        while (events[i]?.order <= pass.order || events[i]?.renderId === pass.renderId) {
          const e = events[i++]
          observeBaiheActor(tracks.get(e.id), e, game)
        }
        while (stir[j]?.order < pass.order) j++
        for (const [id, t] of tracks) {
          if (t.scene !== pass.scene) continue
          if (
            id === 'e846' &&
            ask &&
            !index &&
            pass.order >= opening.order &&
            (!resume || pass.order < resume.order)
          ) {
            checkPose({ pass, row }, game, id, t.point, 2, 2)
            continue
          }
          if (checkAction?.(t, { row, pass }, id, game, source.commands, trace)) continue
          const { dir, f, drawn, key } = checkBaiheActor(t, row, pass, id, game, source)
          if (id === 'e897') {
            phase ??= (f + j) % 2
            assert.deepEqual([dir, f], [0, (phase + j) % 2], key)
            if (drawn) poses.add(f)
          }
        }
      }
    for (const [id, t] of tracks) totals.set(id, (totals.get(id) ?? 0) + t.moves)
    if (tracks.has('e897')) {
      if (!index) assert.equal(poses.size, 2)
      medicine.push({ phase, turns: j, poses: [...poses] })
    }
  }
  return {
    medicine,
    actors: totals.size,
    moves: Object.fromEntries([...totals].filter(([, moves]) => moves)),
  }
}

function follow(history, source, pass, game) {
  const scene = source.scenes[pass.scene]
  const [[x, y], dir] = partyFormation(
    history,
    history.length - 1,
    false,
    source.terrain[scene.mapNum].cells,
  )
  const occupied = scene.eventObjects.some((a) => {
    if (a.sState < 2) return false
    const live = pass.actors.get(`e${a.id}`)
    if (live && !live.visible) return false
    const [cx, cy] = live ? pixel(live.position, game) : [a.x, a.y]
    return Math.abs(x - cx) + 2 * Math.abs(y - cy) < 16
  })
  return [occupied ? history[Math.max(0, history.length - 3)].pos : [x, y], dir]
}

export function servicePair(ctx, source, views) {
  const { spec } = source,
    game = ctx.r.engine === 'game'
  const contacts = [...ctx.steps.delivered]
    .filter(([a]) => a.reason?.startsWith('ask e') && a.reason !== 'ask e897')
    .map(([, e]) => e)
  const path = []
  let k = 0
  let history =
    spec.shop === 8
      ? [
          { pos: [880, 904], dir: 0 },
          { pos: [864, 896], dir: 1 },
        ]
      : [{ pos: [576, 1632], dir: 2 }]
  let member = spec.shop === 8 ? [[896, 896], 0] : [[560, 1640], 2]
  for (const [j, view] of views.entries()) {
    const moves = j ? ctx.steps.walks.at(-1) : ctx.steps.walks.slice(0, -1).flat()
    const lift = j
      ? restoredStride(
          ctx.fresh,
          game,
          ctx.fresh.events.find((e) => e.order === moves[0].order),
        ).lift
      : undefined
    let i = 0
    for (const [r, room] of view.rooms.entries()) {
      if (r) {
        history = [{ pos: [816, 920], dir: 2 }]
        member = [[800, 928], 2]
      }
      for (const { row, pass } of room) {
        const next = moves[i]
        const advance = next && next.order <= pass.order
        if (advance) {
          assert.equal(next.scene, pass.scene)
          const dir = directions.indexOf(next.key.slice(5).toLowerCase())
          history.push({ dir, pos: pixel(next.to, game) })
          member = follow(history, source, pass, game)
          i++
        }
        const { pos, dir } = history.at(-1)
        while (!j && contacts[k]?.order <= pass.order) {
          member = [member[0], dir]
          k++
        }
        const foot = leader(row).frame % 3
        if (j && advance) assert.equal(foot, lift)
        if (j && i === 0) assert.equal(foot, 0)
        const value = checkPartyPair(row, true, pos, dir, member, foot)
        if (advance || row === room[0].row) path.push(value)
      }
    }
    assert.equal(i, moves.length)
  }
  assert.equal(k, contacts.length)
  return path
}

export function stageChecks(ctx, source, views) {
  const { r, story, fresh, recording, reloaded, rows } = ctx
  const { spec } = source,
    game = r.engine === 'game'
  for (const q of [...rows, ...reloaded]) assert.equal(dialogueCursorIssue(q, q.marks), null)
  assert(reloaded.every((q) => !q.slots.length && !q.marks.length))
  const expected = [
    ...(spec.shop === 9 ? [['s049', 'e829', [81, 24, 0]]] : []),
    ...[...spec.visits, ...(spec.questions ?? [])].map((t) => [
      t.at.scene,
      `e${t.owner}`,
      [...t.at.position, 0],
    ]),
  ]
  const events = recording.events
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    expected,
  )
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    (game ? [4, -4, 12] : [12]).map((t) => [
      t < 0 ? 'music-stop' : 'music-start',
      Math.abs(t),
      'running',
    ]),
  )
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game ? [] : [true],
  )
  assert(!events.some((e) => e.kind === 'prepared'))
  for (const t of [story, fresh])
    assert.deepEqual(
      [t.final.control, t.final.routeReady, t.final.routeDialogue, t.final.scene],
      [true, true, false, spec.end.scene],
    )
  return {
    background: serviceAmbience(ctx, source, views),
    formation: servicePair(ctx, source, views),
  }
}
