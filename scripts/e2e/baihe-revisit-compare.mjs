import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { residents, revisit } from './baihe-revisit.mjs'
import { serviceAmbience } from './baihe-services-cast.mjs'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

export const absentAfterKing = new Set(
  [
    814,
    815,
    819,
    830,
    877,
    ...Array.from({ length: 8 }, (_, i) => 832 + i),
    ...Array.from({ length: 15 }, (_, i) => 845 + i),
  ].map((n) => `e${n}`),
)
const confirm = 'confirm the fully drawn story page'
export async function revisitSource(fragment) {
  assert([residents.fragment, revisit.fragment].includes(fragment))
  return visitSource(fragment === residents.fragment ? residents : revisit)
}
export async function visitSource(spec) {
  const source = await sideSource(
    spec,
    spec.visits
      .filter((q) => q.pages)
      .map(({ first, last, leg }) => [first, last, spec.walks[leg].scene]),
  )
  let n = 0
  for (const [i, visit] of spec.visits.entries())
    for (let j = 0; j < visit.pages; j++) {
      source.groups[n++].visit = i
    }
  assert.equal(n, source.groups.length)
  return source
}

// Enter interrupts a stride before the next world tick, including at an
// empty counter. Only a successful search can also turn the companions.
function searchStride(clock, room, story, searches) {
  const gait = stride(clock, room)
  if (!searches.length) return gait
  for (const key of searches) {
    const paint = room.find(({ pass }) => pass.order > key.order)
    const actor = story.events.findLast(
      (e) => e.kind === 'actor' && e.id === 'party' && e.order < paint.pass.order,
    )
    assert.equal(key.key, 'Enter')
    assert.equal(actor.sceneVisit, paint.pass.sceneVisit)
    assert.equal(actor.state.walking, false, 'search did not stop the party')
    assert.deepEqual(
      pixel(actor.state.position, false),
      paint.row.cast.find((a) => a.id === 'party').position,
    )
  }
  let index = 0,
    stopped = false
  return {
    ...gait,
    advance(order, movement) {
      const foot = gait.advance(order, movement)
      while (searches[index]?.order <= order) {
        assert(!movement || searches[index].order < movement.order)
        stopped = true
        index++
      }
      if (movement) stopped = false
      return stopped ? 0 : foot
    },
  }
}

export function followParty(ctx, source, views, legs, placement = villagePlacement(source.spec)) {
  const { origins, restoredPositions, rear, opening } = placement
  const { story, fresh, steps, r } = ctx,
    game = r.engine === 'game'
  const { rooms } = views[0],
    restored = views[1]?.rooms ?? []
  const clock = clocks(story, game, caveBeats(story, game, []))
  const searches = Array.from(steps.delivered)
    .filter(([a]) => a.reason.startsWith('ask e'))
    .map(([, e]) => e)
  // Reforge startScript settles a manual contact outside world cadence.
  // Empty searches stop the visible stride but never start that script.
  if (!game) {
    const runs = interactiveRuns(story, false)
    const contacts = searches.flatMap((key, i) => {
      const { owner, pages } = source.spec.visits[i]
      if (!pages) return []
      const run = runs.find((c) => c.order > key.order)
      assert.equal(run.author.entity, `e${owner}`)
      assert(!searches[i + 1] || run.order < searches[i + 1].order)
      return [run]
    })
    const field = clock.actions
    clock.actions = (pass) => [
      ...field(pass),
      ...contacts.filter((c) => c.sceneVisit === pass.sceneVisit),
    ]
  }
  const moves = steps.walks.map((w) =>
    w.map((step) => ({
      order: step.order,
      pos: pixel(step.to, game),
      dir: directions.indexOf(step.key.slice(5).toLowerCase()),
    })),
  )
  const { all, strides } = trackFormation(
    ctx,
    { config: { ...source, game }, rooms, restored },
    (i) => {
      const again = i === rooms.length
      const [x, y, dir] = origins[again ? i - 1 : i]
      const trail = again
        ? legs
            .at(-1)
            .flatMap((k) => moves[k])
            .slice(-3)
        : i === 0
          ? opening?.trail.slice()
          : undefined
      const initial = again
        ? restoredPositions
        : i === 0
          ? (opening?.positions ?? [
              [x, y],
              [x, y - 1],
              [x, y - 1],
            ])
          : dir === 1 || dir === 3
            ? [0, 1, 2].map((n) => [x + (dir === 1 ? 16 : -16) * n, y + (dir === 1 ? 8 : -8) * n])
            : undefined
      const room = again ? restored[0] : rooms[i]
      return {
        origin: [x, y],
        dir: again ? directions.indexOf(source.spec.end.facing) : dir,
        rear: again ? rear : i === 0 ? (opening?.rear ?? dir) : dir,
        partySprites: placement.partySprites,
        trail,
        initial,
        path: again ? moves.at(-1) : legs[i].flatMap((k) => moves[k]),
        searches: again
          ? []
          : searches.filter((_, k) => {
              const visit = source.spec.visits[k]
              return (
                visit.pages &&
                legs[i].includes(visit.leg) &&
                source.scenes[room[0].pass.scene].eventObjects.find((e) => e.id === visit.owner)
                  .nSpriteFrames > 0
              )
            }),
        gait: searchStride(
          again ? clocks(fresh, game, caveBeats(fresh, game, [])) : clock,
          room,
          story,
          again || game
            ? []
            : searches.filter((_, k) => legs[i].includes(source.spec.visits[k].leg)),
        ),
      }
    },
  )
  return { formation: all, strides }
}

// The restored village party is frozen around a corner. Unlike the straight
// trail at the tomb, these offsets are persisted by the save. Only a prior
// native paint of this exact formation can prime the reveal on the first draw.
export function restoredCorner(trace, pass, point, positions, rear) {
  const prior = trace.worldRenders.findLast((p) => p.renderId < pass.renderId)
  if (!prior || prior.sceneVisit !== pass.sceneVisit) return
  const [restore] = trace.restoreCommits
  assert(restore.order < prior.order && prior.order < pass.order)
  assert.deepEqual(prior.view.camera, pass.view.camera)
  const {
    position: [col, row],
    facing,
    scene,
  } = point
  assert.equal(pass.scene, scene)
  const pose = trace.events.find(
    (e) =>
      e.kind === 'actor-render' &&
      e.id === 'party' &&
      e.renderId <= prior.renderId &&
      (e.throughRenderId ?? e.renderId) >= pass.renderId,
  )
  assert.deepEqual(
    [pose.state.position, pose.state.visible, pose.state.facing, pose.state.frame],
    [[col, row, 0], true, facing, 3 * directions.indexOf(facing)],
  )
  const { frozen } = restore.payload.formation
  assert.equal(frozen[0], null)
  const members = frozen.slice(1).map(({ dcol, drow, dir }) => {
    assert.equal(dir, directions[rear])
    return pixel([col + dcol, row + drow, 0], false)
  })
  assert.deepEqual(members, positions.slice(1))
  return prior
}
function villagePlacement(spec) {
  const origins =
    spec === revisit
      ? [
          [960, 624, 3],
          [816, 920, 2],
        ]
      : [
          [960, 624, 3],
          [1648, 456, 1],
          [1312, 1424, 3],
          [832, 1664, 1],
          [1104, 1272, 3],
          [656, 1080, 1],
        ]
  const restoredPositions =
    spec === residents
      ? [
          [672, 864],
          [656, 888],
          [688, 888],
        ]
      : [
          [1008, 840],
          [992, 816],
          [992, 832],
        ]
  return { origins, restoredPositions, rear: spec === residents ? 1 : 3 }
}

// Checking just the direction at the first paint misses an idle runner
// taking back the villager in the middle of a line.
function heldReply(steps, commands, game, first, turn, resume) {
  const [, key] = [...steps.delivered].find(
    ([a]) => a.reason === confirm && a.phase === `reply-${first}`,
  )
  assert(turn.order < key.order, 'late response')
  assert(resume?.order > key.order, 'idle facing must resume after confirmation')
  if (game) return
  const run = commands.filter((q) => q.runId === turn.runId)
  assert.deepEqual(
    run.map((q) => q.occurrence.command.command.kind),
    [
      'takeEntity',
      'faceEntityToParty',
      'setEntityFrame',
      'wait',
      'dialog',
      'clearDialog',
      'releaseEntity',
    ],
  )
  assert(run[4].order < key.order && key.order < run[5].order && run[6].order < resume.order)
}

// e813 has already stepped aside at the bridge. The three turnable villagers
// face the searcher. Only e811 resumes a fixed facing via its idle loop.
function checkResidents(ctx, source, views) {
  const { story, r, steps } = ctx
  const game = r.engine === 'game'
  const commands = story.causes.filter((q) => q.phase === 'command')
  const directed = source.spec === residents
  const queries = [...steps.delivered].filter(([a]) => a.reason.startsWith('ask e'))
  const responses = queries.flatMap(([a, edge], i) => {
    const { owner, first } = source.spec.visits[i]
    assert.equal(a.reason, `ask e${owner}`)
    if (![811, 882, 883].includes(owner)) return []
    const id = `e${owner}`
    const turn = commands.find(
      (q) =>
        q.order > edge.order &&
        (game
          ? q.actor === owner && q.channel === 'trigger' && q.ip === first
          : q.occurrence.timing === 'interactive' &&
            q.occurrence.self?.entity === id &&
            q.occurrence.command.command?.kind === 'faceEntityToParty'),
    )
    assert(turn, `missing turn for ${id} L${first}`)
    assert(queries[i + 1] === undefined || turn.order < queries[i + 1][1].order)
    const resume =
      owner === 811 &&
      commands.find(
        (q) =>
          q.order > turn.order &&
          (game
            ? q.actor === 811 && q.channel === 'auto' && q.ip === 35633
            : q.occurrence.timing === 'auto' &&
              q.occurrence.self?.entity === id &&
              q.occurrence.command.command?.kind === 'setEntityFacing'),
      )
    if (owner === 811) heldReply(steps, commands, game, first, turn, resume)
    return [{ id, start: game ? edge.order : turn.order, end: resume?.order }]
  })
  assert.equal(responses.length, directed ? 5 : 0)
  // This route asks again immediately. The same idle turn must follow
  // both answers, including the cleared frames between their text.
  if (directed) assert.equal(responses[0].end, responses[1].end, 'idle turn between replies')
  const seen = new Set()
  for (const [i, view] of views.entries()) {
    for (const room of view.rooms)
      for (const entry of room) {
        const { pass } = entry
        if (pass.scene === 's049') checkPose(entry, game, 'e813', [912, 632], 0, 0)
        for (const actor of source.scenes[pass.scene].eventObjects) {
          if (![811, 882, 883].includes(actor.id)) continue
          const id = `e${actor.id}`
          const facing = responses.some(
            (q) =>
              q.id === id && (i ? !q.end : q.start <= pass.order && (!q.end || q.end > pass.order)),
          )
            ? 3
            : actor.direction
          if (checkPose(entry, game, id, [actor.x, actor.y], facing, facing)) seen.add(id)
        }
      }
  }
  assert.deepEqual([...seen].sort(), directed ? ['e811', 'e882', 'e883'] : [])
  return responses
}
// L36311 alternates two-frame walking cycles and absolute poses 8..13 on
// sprite 47. Bind each pose to its command even when followed by a wait.
export function absolutePose(track, entry, id, game, commands, trace) {
  const { actor, point, last } = track
  const frame = last?.state.frame
  if (actor.autoLabel !== 'L_36311' || actor.spriteNum !== 47 || !(frame >= 8 && frame <= 13))
    return false
  const { row, pass } = entry
  if (!row.cast.some((x) => x.id === id)) return false
  assert.equal(last.sceneVisit, pass.sceneVisit)
  assert.equal(last.state.visible, true)
  assert.equal(track.stride?.tick === pass.tick, false)
  const op = trace.causes.findLast(
    (c) =>
      c.order <= last.order &&
      c.phase === 'command' &&
      (game
        ? c.actor === actor.id && c.channel === 'auto' && commands[c.ip]?.opcode === 20
        : c.occurrence.timing === 'auto' &&
          c.occurrence.self?.entity === id &&
          c.occurrence.command?.command?.kind === 'setEntityFrame'),
  )
  if (game) {
    // The cursor may have advanced past a wait or a conditional jump.
    // The command which actually committed the frame owns the pose.
    assert(op?.ip >= 36311 && op.ip <= 36363)
    assert.deepEqual(commands[op.ip].operands, [frame, 0, 0])
  } else {
    assert.equal(op?.occurrence.command.command.frame, frame)
    assert.equal(last.state.frameDebug.explicit, frame)
    assert(commands.slice(36311, 36364).some((c) => c.opcode === 20 && c.operands[0] === frame))
  }
  assert(checkPose(entry, game, id, point, 0, frame))
  return true
}

function review(ctx, source, views, legs, order) {
  const { r, story, save, original } = ctx
  const runs = interactiveRuns(story, r.engine === 'game')
  if (r.engine === 'game')
    assert.deepEqual(
      runs.map((x) => x.ip),
      order,
    )
  else {
    const stages = new Map([
      [11076, 'holiday-relief'],
      [11057, 'unsold-rice'],
      [11083, 'village-at-peace'],
      [11093, 'boast-of-restraint'],
    ])
    const triggers = order.map((ip) => {
      if (ip === 11110) return [undefined, 'main']
      const actor =
        source.spec.visits.find((q) => q.first === ip)?.owner ??
        new Map([
          [9675, 829],
          [9736, 807],
          [9760, 874],
          [9728, 805],
          [9752, 872],
          [9724, 804],
        ]).get(ip)
      assert(actor)
      return [`e${actor}`, stages.get(ip) ?? 'initial']
    })
    assert.deepEqual(
      runs.map((x) => [x.author.entity, x.stage]),
      triggers,
    )
  }
  assert.equal(r.before.money, 12825)
  assert.deepEqual(r.before, r.after)
  const start = JSON.parse(original)
  assert.deepEqual(stock(save), stock(start))
  for (const p of [start, save]) assert.equal(p.gs?.dwCash ?? p.world.money, 12825)
  const { formation, strides } = followParty(ctx, source, views, legs)
  const scripted = new Set([...absentAfterKing, 'e813', 'e811', 'e882', 'e883'])
  const ambience = serviceAmbience(ctx, source, views, scripted, absolutePose)
  const replies = checkResidents(ctx, source, views)
  return {
    shared: { formation },
    strides,
    ambience,
    replies,
    balances: [r.before.money, r.after.money],
  }
}
export function inspectRevisit(ctx, source) {
  const shop = source.spec === revisit
  const legs = shop
    ? [
        [0, 1],
        [2, 3, 4, 5, 6],
      ]
    : [[0, 1], [2, 3], [4], [5, 6], [7], [8]]
  const owners = shop
    ? [813, 813, 829, 844, 844]
    : [811, 811, 807, 878, 874, 805, 883, 883, 872, 804, 882]
  const points = shop
    ? [
        [69, 11],
        [69, 11],
        [81, 24],
        [76, 26],
        [76, 26],
      ]
    : [
        [116, 47],
        [116, 47],
        [129, 48],
        [65, -26],
        [81, -23],
        [113, 45],
        [109, 85],
        [109, 85],
        [131, 78],
        [102, 62],
        [75, 33],
      ]
  const order = shop
    ? [11061, 11076, 9675, 11053, 11057]
    : [11079, 11083, 9736, 11101, 9760, 11110, 9728, 11087, 11093, 9752, 11110, 9724, 11097]
  const scenes = legs.map(([i]) => source.spec.walks[i].scene)
  const inputs = source.spec.visits.flatMap((q, i) => {
    const previous = source.spec.visits[i - 1]
    const phase = previous?.leg === q.leg ? `reply-${previous.first}` : source.spec.walks[q.leg].id
    return [
      [phase, `ask e${q.owner}`],
      ...Array.from({ length: q.pages }, () => [`reply-${q.first}`, confirm]),
    ]
  })
  const { restoredPositions, rear } = villagePlacement(source.spec)
  const restoredReveal = (trace, pass) =>
    trace === ctx.fresh && ctx.r.engine === 'reforge'
      ? restoredCorner(trace, pass, source.spec.end, restoredPositions, rear)
      : undefined
  return inspectScene(
    ctx,
    { ...source, restoredReveal },
    {
      inputs,
      lengths: shop ? [4, 27, 13, 6, 2, 6, 17, 1] : [87, 26, 20, 19, 30, 28, 29, 29, 27, 1],
      ports: shop ? [9675] : [9736, 9760, 9728, 9752, 9724],
      scenes,
      transferLegs: legs.slice(0, -1).map((a) => a.at(-1)),
      contacts: owners.map((n, i) => [
        n < 843 ? 's049' : n < 870 ? 's050' : 's051',
        `e${n}`,
        [...points[i], 0],
      ]),
      active: (id) => (absentAfterKing.has(id) ? false : undefined),
      track: 55,
      special: (entry, src, views) => review(entry, src, views, legs, order),
    },
  )
}
export async function compareRevisit(fragment, game, reforge) {
  return compareSide(game, reforge, await revisitSource(fragment), inspectRevisit)
}
