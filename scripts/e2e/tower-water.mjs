import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { actorRenderPasses, admitsEventSprite } from './native-actor-passes.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { inspectPresence, pixel } from './suzhou-world-draws.mjs'
import { authoredWater } from './tower-water-clock.mjs'

const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

// The native interpreter executes exactly one of these instructions per
// world update. L36569 advances for rolls 1 and 2, the reset costs one beat.
function sequence(commands) {
  const poses = new Map()
  for (let i = 36568; i <= 36597; i++) {
    const { label, ...op } = commands[i]
    if (label) assert.equal(label, `L_${i}`)
    if (i === 36569) assert.deepEqual(op, { op: 'raw', opcode: 6, operands: [3, 0, 0] })
    else if (i === 36597)
      assert.deepEqual(op, { op: 'end', reset: true, resetTo: 36568, idleFrames: 0 })
    else if (i % 2 === 1 || i === 36584) assert.deepEqual(op, { op: 'end', advance: true })
    else {
      assert.deepEqual(op, { op: 'raw', opcode: 20, operands: [poses.size, 0, 0] })
      poses.set(i, poses.size)
    }
  }
  assert.equal(poses.size, 14)
  return poses
}
function nativeWater({ trace, entry, records, actor, commands, poses, opportunity, mark, points }) {
  const id = actor.id,
    initial = entry.payload.gs.allEventObjects[id]
  let ip = initial.autoCursor.ip,
    frame = initial.scriptedFrame
  const saved = (state) => {
    assert.deepEqual(
      [
        state.id,
        state.x,
        state.y,
        state.spriteNum,
        state.facing,
        state.sState,
        state.sVanishTime,
        state.sLayer,
        state.autoLabel,
        state.autoCursor.ip,
        state.scriptedFrame,
      ],
      [id, actor.x, actor.y, 490, 'down', 1, 0, actor.sLayer, 'L_36568', ip, frame],
      `water save e${id}`,
    )
  }
  saved(initial)
  assert(ip >= 36568 && ip <= 36597 && Number.isSafeInteger(ip))
  const baseline = ip === 36568 ? [0, 13] : [Array.from(poses).findLast(([i]) => i < ip)[1]]
  assert(baseline.includes(frame), `inconsistent water entry e${id}`)
  mark(0, frame)
  const snapshot = () => ({
    ip,
    idle: 0,
    frame,
    facing: 'down',
    position: [actor.x, actor.y],
    layout: 0,
    autoFrames: 14,
  })
  const rows = records.filter((q) => q.actor === id)
  const batches = records.filter((q) => q.phase === 'auto-batch-start')
  const ends = records.filter((q) => q.phase === 'auto-batch-end')
  assert.equal(ends.length, batches.length)
  const captures = trace.saveCaptures.filter((q) => q.order > entry.order)
  let j = 0,
    k = 0,
    prev = 0
  function capture(order) {
    while (captures[k]?.order < order) saved(captures[k++].payload.gs.allEventObjects[id])
  }
  for (const [i, b] of batches.entries()) {
    capture(b.order)
    const end = ends[i]
    assert(
      prev < b.order &&
        b.order < end.order &&
        b.commandsReady &&
        b.npcIds.filter((n) => n === id).length === 1,
      `water batch e${id}`,
    )
    assert.deepEqual([end.batchId, end.tick], [b.batchId, b.tick])
    prev = end.order
    const chunk = rows.slice(j, j + (ip === 36569 ? 5 : 4))
    assert.deepEqual(
      chunk.map((e) => e.phase),
      [
        'auto-visit',
        'auto-before',
        'command',
        ...(ip === 36569 ? ['water-draw'] : []),
        'auto-step',
      ],
      `water opportunity e${id} tick ${b.tick}`,
    )
    j += chunk.length
    const [visit, before, cmd] = chunk,
      after = chunk.at(-1)
    assert.deepEqual(
      [visit.label, visit.ip, visit.state, visit.vanish, visit.idle, visit.waiting],
      ['L_36568', ip, 1, 0, 0, null],
    )
    assert(
      Number.isSafeInteger(cmd.autoCallId) &&
        Number.isSafeInteger(cmd.runId) &&
        Number.isSafeInteger(cmd.occurrence.id),
    )
    let last = b.order
    for (const q of chunk) {
      assert(last < q.order && q.order < end.order)
      last = q.order
      assert.deepEqual(
        [q.tick, q.batchId, q.clock, q.runId],
        [b.tick, b.batchId, b.clock, cmd.runId],
      )
      if (q !== visit) assert.equal(q.autoCallId, cmd.autoCallId)
      if (q.order >= cmd.order) assert.deepEqual(q.occurrence, cmd.occurrence)
    }
    assert.deepEqual(
      [cmd.ip, cmd.channel, cmd.command, cmd.occurrence.ip, cmd.occurrence.command],
      [ip, 'auto', commands[ip], ip, commands[ip]],
    )
    assert.deepEqual(before.before, snapshot())
    assert.deepEqual(after.before, snapshot())
    if (poses.has(ip)) frame = poses.get(ip)
    if (ip === 36569) {
      const draw = chunk[3]
      assert.deepEqual([draw.rate, draw.target, draw.channel], [3, 0, 'auto'])
      if (opportunity(draw)) ip++
    } else ip = ip === 36597 ? 36568 : ip + 1
    assert.deepEqual(after.after, snapshot(), `water transition e${id} tick ${b.tick}`)
    mark(after.order, frame)
    points.push([b.tick, cmd.ip, ip, frame])
  }
  assert.equal(j, rows.length, `orphan Game water update e${id}`)
  capture(Infinity)
  return {
    batches: batches.length,
    captures: k,
    entry: [initial.autoCursor.ip, initial.scriptedFrame],
    exit: [ip, frame],
  }
}

// Native renders may be repeated, held, blacked out, or never submitted.
// The actor tap encodes equal draws as a span. Expand it before checking
// each render against the state established before that render's order.
function nativeViews(trace, scene, source) {
  const renders = trace.worldRenders.filter((q) => q.scene === scene)
  const states = new Map(renders.map((r) => [r.renderId, new Map()]))
  for (const [i, e] of actorRenderPasses(trace)) {
    if (e.scene !== scene || !source.has(e.id)) continue
    const map = states.get(i)
    assert(map && !map.has(e.id), `duplicate water actor draw ${e.id}`)
    map.set(e.id, e)
  }
  return renders.map((pass) => {
    const view = states.get(pass.renderId)
    assert.equal(view.size, source.size, `water actors missing from native render ${pass.renderId}`)
    return { pass, view }
  })
}

export function bridgeWater(config, trace, room) {
  const scene = room[0].pass.scene,
    game = config.game
  assert(['s156', 's168'].includes(scene))
  const ids = scene === 's156' ? [2541, 12] : [2824, 25]
  const actors = config.scenes[scene].eventObjects.filter((a) => a.spriteNum === 490)
  assert.deepEqual(
    actors.map((a) => a.id),
    Array.from({ length: ids[1] }, (_, i) => ids[0] + i),
  )
  const source = new Map(actors.map((a) => [`e${a.id}`, a]))
  const poses = sequence(config.commands)
  const entry = suzhouEntry(trace, game)
  const records = trace.causes.filter((q) => q.scene === scene)
  const renders = nativeViews(trace, scene, source)
  const phases = new Map(),
    proof = []
  let draws = 0
  for (const { row, pass } of room) {
    assert.equal(pass.scene, scene)
    inspectPresence(row, pass, source, game, () => true)
  }
  const samples = records.filter((q) => q.phase === 'water-draw')
  for (const q of samples)
    assert(source.has(game ? `e${q.actor}` : q.entity), 'unknown tower water random draw')
  for (const [id, actor] of source) {
    assert.deepEqual(
      [actor.autoLabel, actor.currentFrameNum, actor.direction, actor.sState, actor.nSpriteFrames],
      ['L_36568', 0, 0, 1, 0],
    )
    const samplesUsed = [],
      changes = [],
      points = []
    function opportunity(q) {
      assert(
        Number.isFinite(q.sample) && q.sample >= 0 && q.sample < 1,
        `invalid water random draw ${id}`,
      )
      const hit = game ? Math.floor(q.sample * 100) + 1 < 3 : q.sample * 100 < 2
      samplesUsed.push([q.order, q.tick, q.sample, hit])
      return hit
    }
    function mark(order, frame) {
      assert(!changes.length || changes.at(-1)[0] < order)
      assert(Number.isInteger(frame) && frame >= 0 && frame <= 13)
      changes.push([order, frame])
    }
    const check = {
      trace,
      entry,
      records,
      actor,
      commands: config.commands,
      poses,
      scene,
      id,
      opportunity,
      mark,
      points,
    }
    const action = game ? nativeWater(check) : authoredWater(check, config.definitions[scene])
    const [x, y] = [actor.x, actor.y],
      rect = [x - 8, y - 29, 17, 36]
    const predicted = new Map()
    let cursor = 0
    for (const { pass, view } of renders) {
      const receipt = view.get(id)
      assert.equal(receipt.sceneVisit, pass.sceneVisit)
      const state = receipt.state
      while (changes[cursor + 1]?.[0] < pass.order) cursor++
      const expected = changes[cursor][1]
      predicted.set(pass.renderId, expected)
      const key = `water ${id} render ${pass.renderId}`
      assert.deepEqual(
        [state.visible, pixel(state.position, game), state.facing, state.geometry.worldRect],
        [true, [x, y], 'down', rect],
        key,
      )
      assert.equal(state.drawStatus === 'drawn', admitsEventSprite(rect, pass.view.camera), key)
      if (!game || state.frame != null || state.drawStatus === 'drawn')
        assert.equal(state.frame ?? state.viewportCull?.frame, expected, key)
      if (state.viewportCull) assert.equal(state.viewportCull.assetId, 'sprite-490')
    }
    const submissions = [],
      visible = []
    for (const view of room) {
      const frame = predicted.get(view.pass.renderId)
      assert(Number.isInteger(frame))
      const painted = checkPose(view, game, id, [x, y], 0, frame)
      const paints = view.row.cast.filter((a) => a.id === id)
      assert.equal(paints.length, Number(painted))
      const tuple = [view.row.id, view.pass.renderId, frame]
      submissions.push([...tuple, painted])
      if (painted) {
        assert.deepEqual([paints[0].asset, paints[0].rect], [490, rect], `water paint ${id}`)
        visible.push(tuple)
        draws++
      }
    }
    proof.push({
      id,
      ...action,
      opportunities: samplesUsed.length,
      hits: samplesUsed.filter((q) => q[3]).map((q) => q.slice(0, 2)),
      sampleDigest: digest(samplesUsed),
      actionDigest: digest(points),
      renders: predicted.size,
      submissions: submissions.length,
      draws: visible.length,
      first: submissions[0],
      last: submissions.at(-1),
      appears: visible[0] ?? null,
      leaves: visible.at(-1) ?? null,
      frames: [...new Set(visible.map((a) => a[2]))],
      renderDigest: digest([...predicted]),
      presentationDigest: digest(submissions),
    })
    phases.set(id, actor.currentFrameNum)
  }
  assert.equal(
    samples.length,
    proof.reduce((sum, p) => sum + p.opportunities, 0),
    'unconsumed water draw',
  )
  return { phases, draws, proof }
}
