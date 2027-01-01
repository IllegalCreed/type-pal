import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  dialogueStride,
  pendingClear,
  readbackRelease,
  searchPoses,
} from './miao-dialogue-stride.mjs'
import { checkHolds } from './miao-holds.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { inspectApproach } from './miao-village-approach.mjs'
import { confirm, objectState, runOrder } from './mountain-dialogue.mjs'
import { actorStage, checkProgram } from './shushan-pillar-script.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact, directions, member, pixel } from './suzhou-world-draws.mjs'

const lengths = {
  207: [4],
  208: [54],
  215: [1],
  '207-refusals': [20, 12, 23, 21],
  '207-family': [15],
  '208-talk': [1, 4, 9, 1, 2, 1],
  '215-reminder': [1],
}

function expand(body) {
  return body.flatMap((c) =>
    c.kind === 'repeat' ? Array.from({ length: c.count }, () => expand(c.body)).flat() : [c],
  )
}
// The original redraw and world-beat instructions both retire visible
// dialogue. L26861 additionally stops the party on a standing frame.
export function talkPlan(src) {
  const { spec, commands, groups } = src
  let cursor = 0
  const program = [],
    waits = []
  for (const v of spec.visits) {
    const { scene, owner, first, last, stage } = v
    const entry = [scene, owner, first, 'default', stage]
    program.push(entry)
    const body = expand(actorStage(src, entry).body)
    const turn = { kind: 'faceEntityToParty', target: { scene, entity: `e${owner}` } }
    assert.deepEqual(body[0], turn, `L${first} turn toward party before dialogue`)
    assert.deepEqual(
      body.filter((c) => c.kind === 'faceEntityToParty'),
      [turn],
    )
    const ids = groups.slice(cursor, cursor + v.pages).map((g) => g.rows.map((q) => q.id))
    assert.deepEqual(
      body
        .filter((c) => c.kind === 'dialog')
        .flatMap(({ cue }) =>
          Array.from({ length: Math.ceil(cue.rows.length / 4) }, (_, i) =>
            cue.rows.slice(4 * i, 4 * i + 4).map((q) => q.text),
          ),
        ),
      ids,
    )
    cursor += v.pages
    const times = []
    for (let ip = first; ip <= last; ip++) {
      const { opcode, operands } = commands[ip]
      if (opcode !== 5 && opcode !== 9) continue
      const redraw = opcode === 5
      times.push({ ip, redraw, ms: (operands[redraw ? 1 : 0] || 1) * (redraw ? 60 : 100) })
    }
    assert.deepEqual(
      body.filter((c) => c.kind === 'wait').map((c) => c.ms),
      times.map((t) => t.ms),
    )
    let n = 0,
      ink = false
    for (const [i, c] of body.entries()) {
      if (c.kind === 'dialog') ink = true
      if (c.kind === 'clearDialog') ink = false
      if (c.kind !== 'wait') continue
      const { ip, redraw } = times[n++]
      assert(!ink, `retained dialogue at L${ip}`)
      if (redraw || ip === 26861)
        assert.deepEqual(body[i - 1], {
          kind: 'clearDialog',
          ...(ip === 26861 ? { settleParty: true } : {}),
        })
    }
    waits.push(times)
  }
  assert.equal(cursor, groups.length)
  return { program, waits }
}
export function sceneChanges(ctx, src) {
  const game = ctx.r.engine === 'game'
  const prior = JSON.parse(ctx.original)
  const changes = new Map()
  for (const [index, c] of ctx.story.causes.entries()) {
    if (c.phase !== 'command') continue
    let id, state
    if (game) {
      if (c.command?.opcode !== 73 || pendingClear(ctx.story.causes, index)) continue
      const [n, value] = c.command.operands
      id = `e${!n || n === 65535 ? c.actor : n - 1}`
      state = value
    } else {
      const leaf = c.occurrence?.command?.command
      if (leaf?.kind !== 'setEntityState') continue
      id = leaf.target.entity
      state = leaf.state
    }
    if (!changes.has(id)) changes.set(id, [])
    changes.get(id).push({ state, order: c.order })
  }
  return (id, row, pass, i) => {
    if (i) return existing(ctx.save, src, id, row)
    const last = changes.get(id)?.findLast((c) => c.order < pass.order)
    return last ? last.state > 0 : existing(prior, src, id, row)
  }
}
// The scholar backs up two half-tiles without turning away. Game logs
// L27127 once before the key and again on execution. Bind each real write
// to the last command before it and verify the following submitted paint.
function scholarSteps(ctx, room, game) {
  const id = 'e3197',
    start = [1824, 816]
  const moves = ctx.story.events.filter(
    (t) =>
      t.kind === 'actor' &&
      t.id === id &&
      t.before?.position &&
      t.state.position &&
      (game ? t.source === 'commit:applyRawOpcode' : t.source === 'commit:e.pos') &&
      t.state.position.some((x, i) => x !== t.before.position[i]),
  )
  assert.equal(moves.length, 2)
  const path = [start]
  for (const [i, t] of moves.entries()) {
    const prior = path[i]
    const command = ctx.story.causes.findLast(
      (c) =>
        c.phase === 'command' &&
        c.order < t.order &&
        c.tick === t.tick &&
        (game ? c.command.opcode === 125 : c.occurrence?.command?.command?.kind === 'nudgeEntity'),
    )
    assert(command)
    if (game)
      assert.deepEqual(
        [command.actor, command.ip, command.command.operands],
        [3197, 27127 + 2 * i, [65535, 8, 65532]],
      )
    else
      assert.deepEqual(command.occurrence.command.command, {
        kind: 'nudgeEntity',
        target: { scene: 's190', entity: id },
        dx: 8,
        dy: -4,
      })
    const position = [prior[0] + 8, prior[1] - 4]
    assert.deepEqual(
      [pixel(t.before.position, game), pixel(t.state.position, game)],
      [prior, position],
    )
    path.push(position)
    const painted = room.find((q) => q.pass.order > t.order)
    assert.equal(painted.pass.tick, t.tick)
  }
  // L27128 is a 60 ms redraw. Game resumes on the next 100 ms
  // update. Reforge resumes on the first eligible render clock, which
  // can precede the next world update. Bind both commands to that clock.
  if (game) assert.equal(moves[1].tick, moves[0].tick + 1)
  else {
    const between = ctx.story.causes.filter(
      (c) => c.order > moves[0].order && c.order < moves[1].order,
    )
    const commands = between.filter((c) => c.phase === 'command')
    assert.deepEqual(
      commands.map((t) => t.occurrence.command.command.kind),
      ['clearDialog', 'wait', 'nudgeEntity'],
    )
    const [wait, end] = between.filter((c) => c.phase === 'wait-start' || c.phase === 'wait-end')
    const due = between.find(
      (c) => c.phase === 'clock' && c.order > wait.order && c.now >= wait.deadline,
    )
    assert(due && end && end.order > due.order && end.order < commands[2].order)
    assert.equal(wait.occurrence.command.command.ms, 60)
    assert.equal(wait.waitId, end.waitId)
    assert.equal(wait.tick, moves[0].tick)
    assert.deepEqual(end.clock, due.clock)
    assert.deepEqual(commands[2].clock, due.clock)
    const held = room.filter((t) => t.pass.order > moves[0].order && t.pass.order < moves[1].order)
    assert.equal(held.length, due.clock.frameId - wait.clock.frameId)
    assert(held[0].pass.order > wait.order && held.at(-1).pass.order < due.order)
  }
  for (const { pass } of room) {
    const actor = pass.actors.get(id)
    const index = moves.filter((t) => t.order < pass.order).length
    assert.deepEqual(pixel(actor.position, game), path[index])
    if (index) assert.deepEqual([actor.facing, actor.frame], ['down', 0])
  }
}

function arrival(ctx, src, room, v) {
  const game = ctx.r.engine === 'game'
  const { first, scene } = v
  const expected = new Map()
  const set = (n, state) => expected.set(n, state)
  if (first === 26812) for (const n of [2894, 2895, 2896]) set(n, n === 2896 ? 0 : 2)
  if (first === 26826) for (const n of [2897, 2898, 2900, 2901]) set(n, n < 2900 ? 0 : 2)
  if (first === 26848) for (const n of [2899, 2902, 2903]) set(n, n === 2899 ? 0 : 2)
  if (first === 26860) for (let n = 2894; n <= 2913; n++) if (n !== 2908) set(n, n < 2908 ? 0 : 2)
  const agents =
    {
      26793: [[2896, 130, 46]],
      26826: [
        [2897, 129, 63],
        [2898, 129, 64],
      ],
      26848: [[2899, 111, 75]],
      26860: [
        [2909, 124, 92],
        [2910, 120, 87],
        [2911, 119, 87],
        [2912, 121, 87],
        [2913, 125, 90],
      ],
      27111: [[3197, 108, -7]],
    }[first] ?? []
  for (const [n, x, y] of agents) {
    const id = `e${n}`
    const actor = src.scenes[scene].eventObjects.find((a) => a.id === n)
    const path = compact(room, ({ pass }) => pixel(pass.actors.get(id).position, game))
    assert.deepEqual(
      [path[0], path.at(-1)],
      [[actor.x, actor.y], foot([x, y])],
      `${id} dispatch and arrival`,
    )
    if (n === 3197) scholarSteps(ctx, room, game)
    assert(path.length > 1, `${id} did not move`)
    if (n === 2896) assert.equal(room.at(-1).pass.actors.get(id).facing, 'right')
  }
  for (const [n, state] of expected) {
    const actor = src.scenes[scene].eventObjects.find((a) => a.id === n)
    const q = room.at(-1).pass.actors.get(`e${n}`)
    assert.equal(q.visible, state > 0, `end visibility e${n}`)
    if (first === 26860 || !src.spec.visits.some((a) => a.first === 26860))
      assert.equal(objectState(ctx.save, scene, n, actor.sState), state)
  }
}
function snapshot(row, feet, cast = row.cast) {
  const sprites = cast
    .map((a) => {
      const face = member(a.id) ? directions[Math.floor(a.frame / 3)] : a.facing
      const lift = feet.get(row)
      assert(Number.isInteger(lift))
      return [a.id, a.asset, ...a.position, face, member(a.id) && lift ? 'raised' : a.frame]
    })
    .sort(([a], [b]) => a.localeCompare(b))
  assert.equal(sprite(row).asset, 2)
  assert.equal(sprite(row, 'party-member-1').asset, 5)
  return sprites
}
function review(ctx, src, views, _actors, pages) {
  const { spec } = src
  const { program, waits } = talkPlan(src)
  const runs = runOrder(ctx, program)
  checkProgram(ctx, src, runs, program)
  const holds = runs.flatMap((run, i) => checkHolds(ctx, run, waits[i]))
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([requests, sounds], [[], []])
  const prior = JSON.parse(ctx.original)
  const roles = [0, 4],
    kit = travelKit(prior, roles)
  assert.deepEqual([ctx.r.before, ctx.r.after, travelKit(ctx.save, roles)], [kit, kit, kit])
  assert.deepEqual(heroes(ctx.save, kit.party, roles), heroes(prior, kit.party, roles))
  assert.deepEqual(
    ctx.r.pages.map((q) => [q.id, q.scene]),
    spec.visits.flatMap((v) => Array.from({ length: v.pages }, () => [v.id, v.scene])),
  )
  const room = views[0].rooms[0]
  const approaches = [],
    aligned = new Map()
  for (const [i, v] of spec.visits.entries()) {
    const part = room.filter(
      (q) => q.pass.order >= runs[i].order && q.pass.order < (runs[i + 1]?.order ?? Infinity),
    )
    assert(part.length)
    arrival(ctx, src, part, v)
    if (v.first === 26860)
      approaches.push(...inspectApproach(part, ctx.r.engine === 'game', aligned))
  }
  const stride = views.map((view, i) =>
    dialogueStride(
      i ? ctx.fresh : ctx.story,
      ctx.r.engine === 'game',
      view.rooms[0],
      i ? [] : runs,
      i ? [] : spec.visits,
    ),
  )
  const poses = pages.map((p) =>
    snapshot(
      ctx.rows.find((r) => r.id === p.frame),
      stride[0].mapped,
    ),
  )
  const release = ctx.fresh
    ? readbackRelease(ctx.fresh, ctx.r.engine === 'game', views[1].rooms[0], stride[1], snapshot)
    : null
  const search = searchPoses(
    ctx.story,
    ctx.r.engine === 'game',
    room,
    runs,
    spec.visits,
    stride[0],
    snapshot,
  )
  const rests = new Set()
  const { resting, mapped } = stride[0]
  if (resting) {
    const anchor = room.find((q) => q.row.id === resting.paint)
    const stand = snapshot(anchor.row, mapped).map(([id, asset, x, y, face, frame]) => {
      if (member(id)) assert.equal(frame, 'raised')
      return [id, asset, x, y, face, member(id) ? directions.indexOf(face) * 3 : frame]
    })
    for (const { pass, row } of room) {
      if (resting.next === undefined || pass.order < resting.next) continue
      assert.equal(row.slots.length + row.marks.length, 0)
      assert.deepEqual(snapshot(row, mapped), stand, `idle after dialogue release at ${row.id}`)
      rests.add(row)
    }
  }
  const paths = views.map((view, i) =>
    compact(
      view.rooms[0].filter(({ row }) =>
        i ? !release || row.id < release.first : !search.idle.has(row) && !rests.has(row),
      ),
      ({ row }) => snapshot(row, stride[i].mapped, aligned.get(row)),
    ),
  )
  return {
    shared: { kit, paths, poses, approaches },
    holds,
    manualSearch: search.records,
    ...(resting ? { returnToIdle: { ...resting, frames: [...rests].map((t) => t.id) } } : {}),
    strides: stride.map((q) => q.landings),
    release,
  }
}
export async function compareTalk(spec, game, reforge) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  return compareSide(game, reforge, source, (ctx, src) =>
    inspectScene(ctx, src, {
      lengths: [...lengths[spec.fragment], ...(ctx.fresh ? [1] : [])],
      inputs: spec.visits.flatMap((v) => [
        ...(v.touch ? [] : [[v.id, `ask e${v.owner}`]]),
        ...Array.from({ length: v.pages }, () => [v.id, confirm]),
      ]),
      contacts: spec.visits.map((v) => [
        v.scene,
        `e${v.owner}`,
        fixedRoutePlan('reforge', spec.walks[v.leg]).steps.at(-1).to,
      ]),
      track: 56,
      ports: [],
      active: sceneChanges(ctx, src),
      special: review,
    }),
  )
}
