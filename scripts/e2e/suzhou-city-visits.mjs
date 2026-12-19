import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { cityRoutes } from './side-stories/city-routes.mjs'
import { waitRefresh } from './suzhou-city-exits.mjs'
import { directions, leader, member, pixel } from './suzhou-world-draws.mjs'

// A world cadence update can precede a 100ms deadline by one refresh.
// Bind both waits to the landing, then require the very first eligible
// refresh of each command and its presentation on that same frame.
function dogWaits(story, start, contact) {
  const arrival = contact[0].pass
  const step = story.events.findLast(
    (e) =>
      e.order < start.order &&
      e.id === 'party' &&
      e.kind === 'actor' &&
      e.source === 'commit:player.input',
  )
  assert(
    step &&
      step.tick === arrival.tick &&
      start.order < arrival.order &&
      equal(start.clock, arrival.causalFrame),
    'e467 landing clock',
  )
  const calls = story.causes.filter((c) => c.runId === start.runId)
  const commands = calls.filter((c) => c.phase === 'command').slice(0, 5)
  const target = { scene: 's024', entity: 'e467' }
  assert.deepEqual(
    commands.slice(0, 4).map((c) => c.occurrence.command.command),
    [
      { kind: 'faceEntityToParty', target },
      { kind: 'setEntityFrame', target, frame: 0 },
      { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
      { kind: 'wait', ms: 100 },
    ],
    'e467 touch commands',
  )
  assert.equal(commands[4]?.occurrence.command.command.kind, 'dialog', 'e467 first cue')
  const deadline = waitRefresh(story, contact, 'e467')
  const turn = deadline(commands[0], start.clock)
  const cue = deadline(commands[3], turn)
  const frame = contact.find((v) => v.pass.causalFrame.frameId === turn.frameId)
  assert(
    frame && frame.pass.tick === arrival.tick + 1 && commands[3].order < frame.pass.order,
    'e467 turn submission',
  )
  assert.deepEqual(
    [commands[1].clock, commands[2].clock, commands[4].clock, contact.at(-1).pass.causalFrame],
    [turn, turn, cue, cue],
    'e467 command refresh',
  )
  return frame.pass.order
}

function dogContact(frames, views, at, id, game, story, start) {
  const first = frames.indexOf(views[0])
  const prior = frames.findLastIndex((x, i) => i < first && !equal(leader(x.row).position, at))
  assert(prior >= 0, 'missing approach to e467')
  const arrival = frames[prior + 1]
  const contact = frames.slice(prior + 1, frames.indexOf(views.at(-1)) + 1)
  const cue = contact.find((x) => x.row.slots.length)
  assert(cue && cue.pass.tick === arrival.pass.tick + 2, 'e467 greeting cadence')
  const opening = contact.slice(0, contact.indexOf(cue) + 1)
  const turn = game
    ? opening.find((x) => x.pass.tick === arrival.pass.tick + 1)?.pass.order
    : dogWaits(story, start, opening)
  assert(turn, 'missing e467 turn')
  for (const { row, pass } of opening) {
    const a = row.cast.find((o) => o.id === id)
    assert.deepEqual(
      [a?.facing, a?.frame],
      pass.order < turn ? ['right', 9] : ['left', 3],
      'e467 landing and turn',
    )
    if (row !== cue.row) assert(!row.slots.length && !row.marks.length, 'e467 early cue')
  }
  return turn
}

function bladeTaken(frames, views, id) {
  const last = frames.findLastIndex((x) => x.row.slots.length)
  const hide = frames[last + 1]
  assert(last >= frames.indexOf(views[0]) && hide, 'missing blade cue or clear')
  for (const [i, { row }] of frames.entries())
    assert.equal(
      row.cast.some((a) => a.id === id),
      i <= last,
      `wrong sword pickup at ${row.id}`,
    )
}

export function cityVisits({ story, game, report, scenes }, frames) {
  const seen = new Set(),
    visits = []
  const events = story.events.filter((e) => e.kind === 'control')
  for (const c of story.causes) {
    if (
      game
        ? c.phase !== 'command' || c.channel !== 'trigger'
        : c.phase !== 'run-started' || c.timing !== 'interactive' || c.author?.channel !== 'trigger'
    )
      continue
    if (seen.has(c.runId)) continue
    seen.add(c.runId)
    const id = game ? `e${c.actor}` : c.author.entity
    if (game && c.actor === null && c.ip === 6941 && c.scene === 's023' && c.command.op === 'end')
      continue
    const owner = scenes[c.scene]?.eventObjects.find((a) => `e${a.id}` === id)
    assert(owner, `unknown city trigger ${id}`)
    const auto = owner.triggerMode >= 4
    assert.notEqual(id, 'e460', 'unexpected street-dog contact')
    if (auto && !['e467', 'e492'].includes(id)) continue
    const phase = report.phases[visits.length]
    assert(
      phase && phase.scene === c.scene && `e${phase.owner}` === id && phase.auto === auto,
      `unexpected meeting ${id}`,
    )
    const start = game
      ? events.findLast((e) => e.order < c.order && e.scene === c.scene && !e.state)
      : c
    const stop = events.find((e) => e.order > c.order && e.scene === c.scene && e.state)
    const end = game
      ? stop
      : story.causes.find((v) => v.phase === 'run-ended' && v.runId === c.runId)
    assert(
      start &&
        end &&
        stop &&
        end.order <= stop.order &&
        start.atMs >= phase.startedAt &&
        start.atMs <= phase.endedAt,
      `unbound interaction ${id}`,
    )
    const views = frames.filter((v) => v.pass.order > start.order && v.pass.order < end.order)
    assert(views.length, `missing city visit ${id}`)
    const first = views[0].row,
      hero = leader(first)
    const at = pixel(phase.position, false)
    assert.deepEqual([hero.position, hero.facing], [at, phase.facing], `meeting ${id}`)
    const actor = first.cast.find((a) => a.id === id)
    if (owner.spriteNum) assert(actor, `missing speaker ${id}`)
    const point = actor?.position ?? [owner.x, owner.y]
    const dx = at[0] - point[0],
      dy = at[1] - point[1]
    const dir = auto
      ? dx > 0
        ? dy > 0
          ? 3
          : 2
        : dy > 0
          ? 0
          : 1
      : (directions.indexOf(hero.facing) + 2) % 4
    const crew = first.cast
      .filter((a) => member(a.id))
      .map((a) => [a.id, a.position, a.facing])
      .sort()
    const faces = owner.nSpriteFrames > 0
    const turn = id === 'e467' ? dogContact(frames, views, at, id, game, story, start) : start.order
    if (id === 'e398') bladeTaken(frames, views, id)
    for (const { row, pass } of views) {
      const key = `${id} in frame ${row.id}`
      if (id === 'e492' && !equal(leader(row).position, at)) continue
      assert.deepEqual(
        row.cast
          .filter((a) => member(a.id))
          .map((a) => [a.id, a.position, a.facing])
          .sort(),
        crew,
        `unstable party ${key}`,
      )
      const a = row.cast.find((o) => o.id === id)
      if (!owner.spriteNum) continue
      if (id === 'e398' && !a && !row.slots.length) continue
      assert(a && equal(a.position, point), `speaker moved ${key}`)
      if (faces && pass.order >= turn) {
        assert.deepEqual(
          [a.facing, a.frame],
          [directions[dir], dir * owner.nSpriteFrames],
          `wrong greeting ${key}`,
        )
        if (!auto)
          assert(
            row.cast
              .filter((a) => member(a.id))
              .every((p) => p.facing === phase.facing && p.frame % 3 === 0),
            `party search stance ${key}`,
          )
      }
    }
    visits.push({
      id,
      point,
      dir,
      party: crew,
      start: start.order,
      turn,
      end: end.order,
      at: start.atMs,
      tick: start.tick,
      frame: first.id,
      stopTick: stop.tick,
    })
  }
  assert.equal(visits.length, report.phases.length, 'missing city visit')
  const meetings = cityRoutes[report.fragment].filter((turn) => turn.meet)
  assert.equal(report.actorMeetings?.length ?? 0, meetings.length, 'missing patrol arrival')
  for (const [i, turn] of meetings.entries()) {
    const m = report.actorMeetings[i]
    const index = report.phases.findIndex((p) => p.id === m.phase)
    const v = visits[index],
      p = report.phases[index]
    const key = `wrong arrival e${turn.owner}`
    assert(v && v.id === `e${turn.owner}` && v.point && m.atMs === p.startedAt, key)
    assert.deepEqual(
      [m.id, m.position, m.scene, v.point],
      [turn.owner, turn.meet, p.scene, pixel(turn.meet, false)],
      key,
    )
    const before = frames.findLast((x) => x.pass.order < v.start && x.pass.scene === m.scene)
    const actor = before?.row.cast.find((a) => a.id === v.id)
    assert.deepEqual([actor?.position, actor?.facing], [v.point, m.facing], key)
  }
  return visits
}
