import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { hallLoops } from './capital-hall-loops.mjs'
import { motionSteps, point, stride } from './capital-patrol.mjs'
import { checkAmbientAction, hasAmbientAction } from './suzhou-city-ambient.mjs'
import { destination, originalClock, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouPrevious } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

const residents = [
  ...Array.from({ length: 5 }, (_, i) => ['s100', `e${1800 + i}`, 36140, 36145]),
  ['s100', 'e1832', 35624, 35625],
  ['s100', 'e1831', 20275, 20287],
  ['s137', 'e2333', 16352, 16359],
  ['s118', 'e2164', 15699, 15735],
  ['s127', 'e2223', 16202, 16216],
]
const speedOf = new Map([
  [16, 3],
  [17, 2],
])

function nativeSteps(ctx, id, route, calls, saved) {
  originalClock(ctx, id, calls, saved)
  const steps = []
  let pos = [saved.x, saved.y]
  for (const c of calls) {
    const op = route.find((q) => q.ip === c.ip)
    if (!op || same(op.to, pos) || (op.speed === 2 && c.tick % 2 !== saved.id % 2)) continue
    const next = stride(pos, op, true)
    steps.push({ ...next, tick: c.tick, order: c.order })
    pos = next.pos
  }
  return steps
}

export function resident(ctx, id, actor, route, views) {
  const { story, game, start, scene } = ctx
  const saved = start.gs?.npcs.find((v) => v.id === actor.id) ?? start.gs?.allEventObjects[actor.id]
  const at = start.world?.script.entityPos[scene]?.[id],
    s = start.sceneRuntime?.[scene]?.entities?.[id]
  let pos = saved ? [saved.x, saved.y] : at ? point(at) : [actor.x, actor.y]
  let dir = directions.indexOf(saved?.facing ?? s?.facing ?? directions[actor.direction])
  let phase =
    saved?.scriptedFrame ??
    s?.motion?.gait?.phase ??
    s?.motion?.explicitAnimation ??
    s?.fixedFrame ??
    actor.currentFrameNum
  const calls = story.causes
    .filter(
      (c) =>
        c.phase === 'command' &&
        (game
          ? c.channel === 'auto' && c.actor === actor.id
          : c.occurrence?.self?.entity === id && c.occurrence.timing === 'auto'),
    )
    .map((c) => ({
      ...c,
      command: game ? c.command : (c.occurrence.command.command ?? c.occurrence.command),
    }))
  if (!game && hasAmbientAction(id))
    return { id, ...checkAmbientAction(story, scene, id, actor, views, ctx.advances.get(id)) }
  const steps = game
    ? nativeSteps(ctx, id, route, calls, saved)
    : route.length
      ? motionSteps(ctx, id, route, pos)
      : []
  const moves = walkEvents(story, id)
  assert.deepEqual(
    moves.map((m) => [m.tick, pixel(m.state.position, game)]),
    steps.map((q) => [q.tick, q.pos]),
    `${id} stride clock`,
  )
  const changes = steps.map((x, i) => ({ ...x, order: moves[i].order }))
  for (const { command: c, order, ip, tick } of calls) {
    if (game && c.opcode === 135) changes.push({ order, advance: true })
    if (game && c.opcode === 20) changes.push({ order, frame: c.operands[0] })
    if (game && ip === 20286 && tick % 2 === 1) changes.push({ order, dir: 3, frame: 0 })
    if (game && c.opcode === 15) changes.push({ order, dir: c.operands[0], frame: c.operands[1] })
    if (!game && c.kind === 'setEntityFacing')
      changes.push({ order, dir: directions.indexOf(c.facing), preserve: !route.length })
    if (!game && c.kind === 'setEntityFrame') changes.push({ order, frame: c.frame })
  }
  changes.sort((a, b) => a.order - b.order)
  let i = 0,
    draws = 0
  for (const v of views) {
    while (changes[i]?.order < v.pass.order) {
      const c = changes[i++]
      pos = c.pos ?? pos
      dir = c.dir ?? dir
      phase = c.advance
        ? (phase + 1) % (saved?.nSpriteFramesAuto ?? 4)
        : c.preserve
          ? phase
          : (c.frame ?? 0)
    }
    if (
      checkPose(
        v,
        game,
        id,
        pos,
        dir,
        actor.nSpriteFrames === 3 ? 3 * dir + cycle[phase % 4] : phase,
      )
    )
      draws++
  }
  return { id, steps: steps.length, draws, calls: calls.length }
}

// A Ping can be seen during the second conversation with the beggar.
// L17785 never takes her over. The rescue message at L20245 belongs to
// the later street crossing and cannot fire on this detour.
export function messengerPatrol(ctx, source, views, actors) {
  const { story } = ctx,
    game = ctx.r.engine === 'game'
  assert.equal(ctx.r.fragment, '105-lian')
  const scene = 's100',
    id = 'e1808',
    actor = actors.get(scene).get(id)
  assert.equal(actor.autoLabel, 'L_20223')
  const frames = views[0].rooms.filter((r) => r[0].pass.scene === scene).flat()
  assert(frames.length)
  const illegal = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 1808 && c.channel !== 'auto'
        : c.occurrence?.timing !== 'auto' && c.occurrence?.command?.command?.target?.entity === id),
  )
  assert.deepEqual(illegal, [])
  const route = [20223, 20225, 20229, 20231].map((ip) => {
    const q = source.commands[ip]
    assert.equal(q.opcode, ip === 20223 ? 16 : 17)
    return { ip, speed: speedOf.get(q.opcode), to: destination(q.operands) }
  })
  const report = resident(
    {
      story,
      game,
      start: JSON.parse(ctx.original),
      scene,
      commands: source.commands,
      scenes: source.scenes,
    },
    id,
    actor,
    route,
    frames,
  )
  assert(report.steps > 0)
  return report
}

export function capitalResidents(ctx, source, views, actors) {
  const game = ctx.r.engine === 'game'
  return views.flatMap((view, i) => {
    const story = i ? ctx.fresh : ctx.story,
      start = i ? ctx.save : JSON.parse(ctx.original)
    const { commands } = source
    const advances =
      !game && view.rooms.some((room) => room[0].pass.scene === 's100')
        ? verifyStreetReceipts(
            story,
            view.rooms.some((room) => room[0].pass.scene === 's130')
              ? hallLoops(story, start, source)
              : undefined,
          )
        : null
    return residents.flatMap(([scene, id, first, last]) => {
      const frames = view.rooms.filter((room) => room[0].pass.scene === scene).flat()
      if (!frames.length) return []
      // L19763, L19769 and L19778..79 disable these residents before
      // leaving the estate. Their saved motion must not resume on entry.
      if (
        ['114', '113-witnesses', '115', '116'].includes(ctx.r.fragment) &&
        ['e2164', 'e1831', 'e1800', 'e1801'].includes(id)
      ) {
        for (const { pass, row } of frames) {
          assert.equal(pass.actors.get(id)?.visible, false, id)
          assert(!row.cast.some((a) => a.id === id), id)
        }
        const continued =
          !game &&
          !i &&
          ctx.r.mode === 'continuous' &&
          ctx.r.route.legs[0].replay.steps[0].scene === scene
        sleepingResident(story, id, game, start.sceneRuntime?.[scene]?.automatic?.[id], continued)
        return [{ id, steps: 0, draws: 0, calls: 0 }]
      }
      const actor = actors.get(scene).get(id)
      assert.equal(actor.autoLabel, `L_${first}`)
      const route = []
      for (let ip = first; ip < last; ip++) {
        const c = commands[ip],
          speed = speedOf.get(c.opcode)
        if (speed) route.push({ ip, to: destination(c.operands), speed })
      }
      return [
        resident(
          {
            story,
            game,
            start,
            scene,
            commands,
            advances,
            scenes: source.scenes,
            patrol:
              !game && id === 'e2164'
                ? source.definitions[scene].entities.find((e) => e.id === id).behaviors.auto.default
                    .flow.stages[0].body[0].body
                : null,
            greeting: !i && ctx.r.fragment === '100',
          },
          id,
          actor,
          route,
          frames,
        ),
      ]
    })
  })
}

// At the river the page stays in the same street session across 114–115.
// The dormant loop was checked on entry. It may only abort on scene exit.
export function checkSleepingExit(story, id) {
  const previous = suzhouPrevious(story)
  assert(previous, id)
  const before = previous.causes.at(-1)
  const first = story.causes[0]
  const { scene, sceneVisit, lifecycle } = first
  const session = lifecycle.sceneSession
  const activation = (c) => c.lifecycle.activations.filter((a) => a.entity === id)
  const [owner] = activation(before)
  assert(owner && !owner.aborted && owner.sceneSession === session, id)
  assert.deepEqual(activation(before), [owner], id)
  assert.deepEqual(activation(first), [owner], id)
  assert.deepEqual([before.scene, before.tick], [scene, first.tick], id)
  const history = previous.causes.filter((c) => c.activityId === owner.activityId)
  const wait = history.at(-1)
  assert.equal(wait.phase, 'gate-wait', id)
  assert.deepEqual(wait.occurrence.self, { scene, entity: id }, id)
  assert.equal(wait.occurrence.timing, 'auto', id)
  assert.equal(wait.sceneVisit, before.sceneVisit, id)
  assert.equal(wait.signalActivityId, owner.activityId, id)
  assert(Number.isSafeInteger(wait.gateId), id)
  const events = story.causes.filter(
    (c) => c.runId === wait.runId || c.activityId === owner.activityId || c.gateId === wait.gateId,
  )
  assert.deepEqual(
    events.map((c) => c.phase),
    ['gate-rejected', 'run-ended'],
    id,
  )
  const [reject, end] = events
  const change = story.causes.find((c) => c.sceneVisit !== sceneVisit)
  assert(
    change && change.scene !== scene && reject.order < change.order && change.order < end.order,
    id,
  )
  for (const c of events) {
    assert.deepEqual(
      [c.runId, c.runnerId, c.activityId, c.occurrence, c.aborted, c.tick],
      [wait.runId, wait.runnerId, wait.activityId, wait.occurrence, true, change.tick],
      id,
    )
  }
  assert.deepEqual(
    [reject.scene, reject.sceneVisit, reject.gateId, reject.signalActivityId, activation(reject)],
    [scene, sceneVisit, wait.gateId, wait.signalActivityId, [{ ...owner, aborted: true }]],
    id,
  )
  assert.deepEqual(
    [end.scene, end.sceneVisit, end.resolved, activation(end)],
    [change.scene, change.sceneVisit, false, []],
    id,
  )
}

// A restored runner descends its saved loop and branch stack before
// asking the visibility gate to execute the next leaf. Those control
// frames are not new decisions. The gate must block on the last frame.
function sleepingResident(story, id, game, saved, continued) {
  const { causes } = story
  const calls = causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.channel === 'auto' && c.actor === Number(id.slice(1))
        : c.occurrence?.timing === 'auto' && c.occurrence?.self?.entity === id),
  )
  if (game) return assert.equal(calls.length, 0, id)
  const launches = causes.filter(
    (c) => c.phase === 'run-started' && c.timing === 'auto' && c.self?.entity === id,
  )
  const visits = Map.groupBy(calls, (c) => c.sceneVisit)
  if (continued) {
    checkSleepingExit(story, id)
    const first = causes[0]
    const later = new Set(causes.filter((c) => c.scene === first.scene).map((c) => c.sceneVisit))
    later.delete(first.sceneVisit)
    assert.deepEqual(
      launches.map((c) => c.sceneVisit),
      [...later],
      id,
    )
  } else assert(launches.length, id)
  assert.deepEqual(
    launches.map((c) => [c.sceneVisit, c.runId]),
    [...visits].map(([visit, [first]]) => [visit, first.runId]),
    id,
  )
  for (const chain of visits.values()) {
    const root = chain[0],
      last = chain.at(-1)
    const run = causes.filter((c) => c.runId === root.runId)
    const begin = run[0]
    assert.deepEqual(
      [begin.phase, begin.self, begin.timing, begin.stage, begin.resume],
      ['run-started', root.occurrence.self, 'auto', 'initial', saved?.cursor.resume ?? null],
      id,
    )
    const body = root.occurrence.command
    assert.deepEqual(
      [body.kind, body.mode, root.occurrence.path],
      ['loop', 'forever', ['initial', 0]],
      id,
    )
    if (saved) {
      const frames = saved.cursor.resume.frames
      assert.equal(chain.length, frames.length - 1, id)
      let list = [body]
      const path = ['initial']
      for (const [i, call] of chain.entries()) {
        const { index, control } = frames[i]
        path.push(index)
        const cmd = list[index]
        assert.deepEqual(
          [call.runId, call.activityId, call.occurrence.path, call.occurrence.command],
          [begin.runId, begin.activityId, path, cmd],
          id,
        )
        if (control.kind === 'loop') {
          assert(cmd.kind === 'loop' && control.phase === 'body')
          list = cmd.body
          path.push('body')
        } else {
          assert(
            cmd.kind === 'branch' &&
              control.kind === 'branch' &&
              ['then', 'else'].includes(control.arm),
          )
          list = cmd[control.arm]
          path.push('branch')
        }
      }
      assert(!frames.at(-1).control && list[frames.at(-1).index], id)
    } else assert.equal(chain.length, 1, id)
    const gates = run.filter((e) => e.phase === 'gate-wait')
    assert.equal(gates.length, 1, id)
    const [wait] = gates
    assert(wait.order > last.order && Number.isSafeInteger(wait.gateId), id)
    assert.deepEqual(
      [wait.signalActivityId, wait.occurrence],
      [last.activityId, last.occurrence],
      id,
    )
    assert(!causes.some((e) => e.phase === 'gate-ready' && e.gateId === wait.gateId), id)
  }
}
