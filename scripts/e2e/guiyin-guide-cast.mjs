import assert from 'node:assert/strict'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions } from './suzhou-world-draws.mjs'

const id = 'e1572'
const point = [1344, 720]
const target = { scene: 's083', entity: id }

// A successful search turns Gai toward the party before Game enters L15033.
// Its idle command alternates with one reset beat. Do not treat every field
// tick as a turn, or derive the initial phase from the submitted picture.
function gameTurns(trace, commands, calls, entry) {
  const script = trace.causes.filter((q) => q.phase === 'auto-step' && q.actor === 1572)
  assert.deepEqual(
    script.map((q) => q.tick),
    trace.causes
      .filter((q) => q.phase === 'auto-batch-start' && q.scene === 's083')
      .map((q) => q.tick),
  )
  const searches = calls.map((call) => {
    const event = trace.events.find(
      (e) =>
        e.kind === 'actor' &&
        e.id === id &&
        e.source === 'commit:tickSceneInput' &&
        e.order > call.ask &&
        e.order < call.order,
    )
    assert(event, 'missing approach turn')
    assert.deepEqual(
      [event.state.position, event.state.facing, event.state.visible],
      [point, 'right', true],
    )
    return { order: event.order, turn: true }
  })
  let facing = entry.facing,
    ip = entry.autoCursor.ip
  assert([35630, 35631].includes(ip))
  const turns = []
  for (const event of [...searches, ...script].sort((a, b) => a.order - b.order)) {
    if (event.turn) facing = 'right'
    else {
      const { before, after, occurrence } = event
      assert.deepEqual(
        [
          before.ip,
          before.frame,
          before.position,
          before.facing,
          occurrence.ip,
          occurrence.command,
        ],
        [ip, 0, point, facing, ip, commands[ip]],
      )
      if (ip === 35630) facing = 'up'
      ip = ip === 35630 ? 35631 : 35630
      assert.deepEqual(
        [after.ip, after.frame, after.position, after.facing],
        [ip, 0, point, facing],
      )
    }
    turns.push({ order: event.order, facing })
  }
  return turns
}
function reforgeTurns(trace, calls) {
  const turns = []
  for (const event of trace.causes) {
    if (event.phase !== 'leaf-completed' || event.occurrence?.self?.entity !== id) continue
    const {
      timing,
      command: { command },
    } = event.occurrence
    if (timing === 'interactive') {
      if (command.kind !== 'faceEntityToParty') continue
      assert.deepEqual(command.target, target)
      turns.push({ order: event.order, facing: 'right' })
    } else if (command.kind === 'setEntityFacing') {
      assert.deepEqual(command, { kind: 'setEntityFacing', target, facing: 'up' })
      turns.push({ order: event.order, facing: 'up' })
    } else if (command.kind === 'setEntityFrame')
      assert.deepEqual(command, { kind: 'setEntityFrame', target, frame: 0 })
  }
  assert.equal(turns.filter((q) => q.facing === 'right').length, calls.length)
  return turns
}

// PAL culls at foot +11 but blits at foot +7. A native draw may
// contribute no pixels at the top or left edge of the final picture.
export function verifyGuideClip(status, painted, rect, camera) {
  const queued = admitsEventSprite(rect, camera)
  assert.equal(status, queued ? 'drawn' : 'not-drawn', 'guide native queue')
  const [x, y, w, h] = rect
  const overlaps = x + w > camera.x && y + h > camera.y
  assert.equal(painted, queued && overlaps, 'guide visible pixels')
}

export function guidePose(ctx, source, trace, rooms, calls = []) {
  const npc = source.scenes.s083.eventObjects.find((e) => e.id === 1572)
  assert.deepEqual(
    [npc.spriteNum, npc.direction, npc.autoLabel, npc.nSpriteFrames, npc.x, npc.y],
    [26, 2, 'L_35630', 3, ...point],
  )
  const entity = source.definitions.s083.entities.find((q) => q.id === id)
  assert.deepEqual(
    [entity.pos, entity.facing, entity.sprite],
    [{ col: 87, row: 3, height: 0 }, 'up', 'gai-luojiao'],
  )
  assert.deepEqual(source.commands[35630], {
    op: 'raw',
    opcode: 15,
    operands: [2, 0, 0],
    label: 'L_35630',
  })
  assert.deepEqual(source.commands[35631], {
    op: 'end',
    reset: true,
    resetTo: 35630,
    idleFrames: 0,
  })
  assert(rooms.length && rooms.every((room) => room[0].pass.scene === 's083'))
  assert.deepEqual(entity.behaviors.auto.default.flow.stages[0].body, [
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        { kind: 'setEntityFacing', target, facing: 'up' },
        { kind: 'setEntityFrame', target, frame: 0 },
        { kind: 'wait', ms: 200 },
      ],
    },
  ])
  const game = ctx.r.engine === 'game'
  const { payload } = suzhouEntry(trace, game)
  const initial = game ? payload.gs.allEventObjects[1572] : payload.sceneRuntime.s083?.entities[id]
  let facing = initial?.facing ?? 'up'
  if (trace === ctx.story) assert.equal(facing, 'up')
  const turns = game
    ? gameTurns(trace, source.commands, calls, initial)
    : reforgeTurns(trace, calls)
  let j = 0,
    visible = 0
  const shown = [],
    poses = []
  for (const room of rooms)
    for (const item of room) {
      while (turns[j]?.order < item.pass.order) facing = turns[j++].facing
      const direction = directions.indexOf(facing)
      assert([2, 3].includes(direction))
      const painted = checkPose(item, game, id, point, direction, direction * 3)
      const actor = item.pass.actors.get(id)
      const rect = actor.geometry.worldRect
      verifyGuideClip(actor.drawStatus, painted, rect, item.pass.view.camera)
      if (painted) visible++
      poses.push({
        frame: item.row.id,
        atMs: item.row.atMs,
        order: item.pass.order,
        facing: actor.facing,
        painted,
        ink: item.row.slots.length > 0,
      })
      if (item.row.slots.length) {
        assert(
          calls.length && painted && facing === 'right',
          'guide must face the party during dialogue',
        )
        if (ctx.r.pages.some((p) => p.readyFrame === item.row.id)) shown.push(item.row.id)
      }
    }
  if (ctx.r.fragment === '065-guide' && !calls.length)
    assert(visible > 0, 'guide missing on restore')
  const sequence = guideSequence(poses, calls, ctx.r.pages, ctx.r.markers.end.frameId)
  assert.deepEqual(shown, calls.length ? ctx.r.pages.map((p) => p.readyFrame) : [])
  return {
    visible,
    submissions: poses.length,
    sequence,
    shown,
    changes: turns.filter((t, k) => !k || turns[k - 1].facing !== t.facing),
  }
}

// Check the two releases on screen, including the interval without
// dialogue. Matching both spoken pages alone cannot detect a missed turn.
export function guideSequence(submissions, calls, pages, endFrame) {
  // The hillside exit is in the same scene, well outside Gai's viewport.
  // Her idle pose is still committed. Spoken turns must actually be drawn.
  const poses = calls.length ? submissions.filter((p) => p.painted) : submissions
  const sequence = poses.filter((pose, i) => !i || poses[i - 1].facing !== pose.facing)
  if (calls.length) {
    assert.deepEqual(
      sequence.map((p) => p.facing),
      ['up', 'right', 'up', 'right', 'up'],
      'both interactions must return the guide to her idle pose on screen',
    )
    for (const [i, page] of [pages[3], pages[4]].entries()) {
      const first = poses.find((q) => q.frame > page.readyFrame && !q.ink)
      const restored = sequence[i * 2 + 2]
      assert(first && !restored.ink && restored.frame >= first.frame)
      assert(restored.atMs - first.atMs <= 250, 'missed the two-beat idle reset')
      if (i === 0)
        assert(
          restored.order < calls[1].ask,
          'guide was still facing the party before the repeat input',
        )
      else assert(restored.frame <= endFrame, 'terminal marker before idle reset')
    }
  } else
    assert.deepEqual(
      sequence.map((p) => p.facing),
      ['up'],
      'restored guide must be idle',
    )
  return sequence
}
