import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { exposedWorld } from './presented-world.mjs'

export function inspectPalaceMovement(events, bindings, contact, launch, game, issues) {
  const stage = []
  for (const render of events) {
    if (
      render.kind !== 'world-render' ||
      render.scene !== 's278' ||
      render.order <= contact.order ||
      render.order >= launch.order
    )
      continue
    const view = exposedWorld(bindings, render)
    if (!view) {
      issues.push({ issue: 'palace-unbound-movement-frame', order: render.order })
      break
    }
    if (view !== stage.at(-1)) stage.push(view)
  }
  // The walks start in scene 278 at 35423, 35434, 35426, 35428 and 35431.
  // At x=1240 both incoming sprites already overlap the camera's left edge (1248).
  const plans = [
    {
      id: 'e4741',
      asset: 564,
      from: [1488, 1048],
      step: [-4, 2],
      count: 4,
      facing: 'down',
      pauseMs: 400,
      intervalMs: 200,
    },
    {
      id: 'e4748',
      asset: 38,
      from: [1408, 1104],
      step: [8, -8],
      count: 4,
      facing: 'up',
      pauseMs: 100,
      intervalMs: 300,
    },
    {
      id: 'e4743',
      asset: 562,
      from: [1232, 1192],
      step: [8, -4],
      count: 10,
      facing: 'up',
      firstVisibleStep: 1,
      intervalMs: 200,
    },
    {
      id: 'e4744',
      asset: 544,
      from: [1200, 1176],
      step: [8, -4],
      count: 10,
      facing: 'up',
      firstVisibleStep: 5,
      intervalMs: 200,
    },
    {
      id: 'e4745',
      asset: 544,
      from: [1264, 1208],
      step: [8, -4],
      count: 10,
      facing: 'up',
      pauseMs: 400,
      intervalMs: 200,
    },
  ]
  return plans.map((plan) => inspectWalk(plan, stage, game, issues))
}

function inspectWalk(plan, stage, game, issues) {
  const {
    id,
    asset,
    from: [x, y],
    step: [dx, dy],
    count,
    facing,
    pauseMs,
    intervalMs,
    firstVisibleStep = 0,
  } = plan
  const offset = facing === 'up' ? 6 : 0
  const expected = Array.from({ length: count + 1 }, (_, i) => ({
    asset,
    position: [x + i * dx, y + i * dy],
    facing,
    frame: offset + [0, 1, 0, 2][i % 4],
  })).slice(firstVisibleStep)
  expected.at(-1).frame = offset
  // 35289 turns e4748 in place after the last step. The dialogue wait
  // before this turn is not part of the movement cadence.
  const walkingPoses = expected.length
  if (id === 'e4748') expected.push({ ...expected.at(-1), facing: 'down', frame: 0 })
  const poses = []
  for (const view of stage) {
    const actor = view.actors[id]
    if (!actor) continue
    const { asset, position, facing, frame } = actor
    const pose = { asset, position, facing, frame }
    if (isDeepStrictEqual(poses.at(-1)?.pose, pose)) continue
    poses.push({ atMs: view.atMs, order: view.order, pose })
  }
  const actual = poses.map(({ pose }) => pose)
  if (!isDeepStrictEqual(actual, expected))
    issues.push({ issue: 'palace-foreground-movement', actor: id, actual, expected })
  const timings = poses
    .slice(1, walkingPoses)
    .map(({ atMs }, i) => Math.round(atMs - poses[i].atMs))
  for (const [i, actual] of timings.entries()) {
    const start = firstVisibleStep === 0 && i === 0
    const expected = start ? pauseMs : intervalMs
    // The original waits for the matching frame parity before starting these slow walks.
    const candidates =
      game && start && (id === 'e4741' || id === 'e4745') ? [expected, expected + 100] : [expected]
    if (candidates.every((value) => Math.abs(actual - value) > 75))
      issues.push({
        issue: 'palace-foreground-cadence',
        actor: id,
        step: firstVisibleStep + i + 1,
        actual,
        expected: candidates,
      })
  }
  return { id, poses, timings }
}

// 35392–35418 holds Li carrying Ling'er through the first speech. Only
// after the second page does he change sprite, turn left and face down.
export function inspectPalaceReturn({
  events,
  bindings,
  commands,
  scene,
  from,
  cues,
  control,
  visibleSprite,
  issues,
}) {
  const [col, row, half] = commands[35396].operands
  const [x, y] = [col * 32 + half * 16, row * 16 + half * 8]
  const [eventId, state] = commands[35392].operands
  assert.deepEqual([commands[35392].opcode, eventId, state], [0x49, 4750, 2])
  const expected = [
    [35397, 35399],
    [35410, 35411],
    [35410, 35413],
  ].map(([look, turn]) => {
    assert.deepEqual([commands[look].opcode, commands[turn].opcode], [0x65, 0x15])
    const [direction, gesture] = commands[turn].operands
    return {
      leader: [x, y],
      camera: [x - 160, y - 112],
      // The only other actor on the first return is the stationary event in scene 278.
      actors: [[`e${eventId - 1}`, 629, [1392, 1128], 'down', 0]],
      party: [['li-xiaoyao', commands[look].operands[1], [x, y], direction * 3 + gesture]],
    }
  })
  // A correct sequence can still switch costumes too early. Bind each
  // full page to its submitted render, even when the NPC cast stays still.
  const through = cues[0]?.firstComplete?.atMs
  const dialoguePoses = new Map()
  for (const [index, pose] of [
    [1, expected[0]],
    [2, expected[2]],
  ]) {
    const cue = cues[index]
    const renderId = cue?.views[0]?.renderId
    if (renderId !== undefined) dialoguePoses.set(renderId, { cue: cue.cue, pose })
  }
  const changes = []
  let firstFrames = 0
  let wrong = false
  for (const render of events) {
    if (
      render.kind !== 'world-render' ||
      render.scene !== scene ||
      render.order <= from.order ||
      render.order >= control.order
    )
      continue
    const draw = exposedWorld(bindings, render)
    const actual = draw && {
      leader: draw.leader,
      camera: draw.camera,
      actors: Object.entries(draw.actors).map(([id, actor]) => [
        id,
        actor.asset,
        actor.position,
        actor.facing,
        actor.frame,
      ]),
      party: draw.party?.map(({ id, spriteId, world, frame }) => [
        id,
        visibleSprite(spriteId),
        world,
        frame,
      ]),
    }
    if (render.atMs <= through) {
      firstFrames++
      if (!wrong && !isDeepStrictEqual(actual, expected[0])) {
        issues.push({
          issue: 'palace-wrong-first-return-composition',
          order: render.order,
          actual,
          expected: expected[0],
        })
        wrong = true
      }
    }
    const page = dialoguePoses.get(render.renderId)
    if (page && !isDeepStrictEqual(actual, page.pose))
      issues.push({
        issue: 'palace-wrong-dialogue-pose',
        cue: page.cue,
        order: render.order,
        actual,
        expected: page.pose,
      })
    if (!changes.length || !isDeepStrictEqual(actual, changes.at(-1))) changes.push(actual)
  }
  assert(firstFrames, 'palace return submitted by the first complete page')
  if (!isDeepStrictEqual(changes, expected))
    issues.push({ issue: 'palace-wrong-return-sequence', actual: changes, expected })
  return firstFrames
}
