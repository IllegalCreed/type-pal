import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { child, stop } from './baihe-child-route.mjs'
import { serviceAmbience, servicePair } from './baihe-services-cast.mjs'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { sprite } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { compact, pixel } from './suzhou-world-draws.mjs'

export const childSource = () => sideSource(child, [[9812, 9815]])
// Decode the original waypoints. Opcode 0x10 moves six by three pixels,
// joining the short tail to the final full stride when it would overshoot.
function exitSteps({ commands, scenes }) {
  const actor = scenes.s049.eventObjects.find((a) => a.id === 810)
  assert.deepEqual(
    [actor.x, actor.y, actor.triggerLabel, actor.nSpriteFrames],
    [816, 1464, 'L_9812', 3],
  )
  assert.deepEqual(commands[9814].operands, [65535, 9817, 0])
  assert.equal(commands[9815].advance, true)
  assert.deepEqual([commands[9821].opcode, commands[9821].operands], [73, [65535, 0, 0]])
  const steps = []
  let x = actor.x,
    y = actor.y
  for (const ip of [9817, 9818, 9819, 9820]) {
    const {
      opcode,
      operands: [a, b, h],
    } = commands[ip]
    assert.equal(opcode, 16)
    const tx = a * 32 + h * 16,
      ty = b * 16 + h * 8
    assert.equal(Math.abs(tx - x), 2 * (y - ty))
    const facing = tx < x ? 'left' : 'up'
    for (let n = 1; y > ty; n++) {
      const dy = y - ty < 6 ? y - ty : 3
      x += Math.sign(tx - x) * 2 * dy
      y -= dy
      const frame = (facing === 'left' ? 3 : 6) + (y === ty ? 0 : cycle[n % 4])
      steps.push({ ip, position: [x, y], facing, frame })
    }
  }
  assert.deepEqual([steps.length, x, y], [26, 784, 1384])
  return steps
}
function childSignature(ctx, source, views, _sources, pages) {
  const { r, story, fresh, steps, issue } = ctx
  const game = r.engine === 'game'
  const calls = interactiveRuns(story, game)
  assert.equal(calls.length, 1)
  const [first] = calls
  if (game) assert.deepEqual([first.actor, first.ip], [810, 9812])
  else assert.deepEqual([first.author.entity, first.stage], ['e810', 'initial'])
  const expected = exitSteps(source)
  const movement = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'e810' &&
      e.source === (game ? 'commit:npcWalkTo' : 'commit:meta.entity.pos'),
  )
  assert.deepEqual(
    movement.map((e) => pixel(e.state.position, game)),
    expected.map((e) => e.position),
    'child committed path',
  )
  const ticks = movement.map((e) => e.tick - movement[0].tick)
  if (
    !equal(
      ticks,
      expected.map((_, i) => i),
    )
  )
    issue('child-extra-idle-ticks', null, { ticks })
  if (game)
    assert.deepEqual(
      story.causes
        .filter((c) => c.actor === 810 && c.phase === 'command' && c.channel === 'auto')
        .map((c) => c.ip),
      [...expected.map((s) => s.ip), 9821],
    )
  const gone = story.events.find(
    (e) => e.kind === 'actor' && e.id === 'e810' && e.state.visible === false,
  )
  assert.equal(gone.tick, movement.at(-1).tick + 1, 'child departure tick')
  const keys = [...steps.delivered.values()]
  assert(
    keys[1].order < movement[0].order && keys[2].order > gone.order,
    'empty tile queried after departure',
  )
  const frames = views[0].rooms[0].map((x) => x.row)
  const expectedPoses = [
    [[816, 1464], 'left', 3],
    [[816, 1464], 'right', 9],
    ...expected.map((q) => [q.position, q.facing, q.frame]),
  ]
  const painted = frames.filter((q) => sprite(q, 'e810'))
  const poses = compact(painted, (q) => {
    const p = sprite(q, 'e810')
    return [p.position, p.facing, p.frame]
  })
  if (!equal(poses, expectedPoses))
    issue(
      'child-painted-route',
      painted.find((q) => q.slots.length),
      { poses, expected: expectedPoses },
    )
  for (const row of frames.filter((q) => q.slots.length)) {
    const p = sprite(row, 'e810')
    if (!equal([p?.position, p?.facing, p?.frame], expectedPoses[1])) {
      issue('child-dialogue-facing', row, {
        expected: expectedPoses[1],
        actual: [p?.position, p?.facing, p?.frame],
      })
      break
    }
  }
  for (const t of [story, fresh]) {
    const a = t.final.actors.e810
    assert.deepEqual(
      [a.state, a.visible, pixel(a.position, game)],
      [0, false, [784, 1384]],
      'child must remain absent',
    )
    if (game) assert.deepEqual([a.resume.ip, a.autoIp], [9816, 9822])
    else
      assert.deepEqual(
        [a.behavior.trigger.cursor.at.kind, a.behavior.auto.cursor.at.kind],
        ['completed', 'completed'],
      )
  }
  assert.equal(pages[0].ids[0], 'dlg.3448')
  const background = serviceAmbience(ctx, source, views, new Set(['e810']))
  const formation = servicePair(ctx, source, views)
  return {
    shared: { formation, poses, ticks },
    background,
    child: { poses, ticks, hiddenAfter: painted.at(-1).id },
  }
}
export function inspectChild(ctx, source) {
  const vanish = ctx.story.events.find(
    (e) => e.kind === 'actor' && e.id === 'e810' && !e.state.visible,
  )
  assert(vanish, 'missing child disappearance')
  return inspectScene(ctx, source, {
    inputs: [
      ['find-child', 'ask e810'],
      ['child-warning', 'confirm the fully drawn story page'],
      ['after-child-exit', 'ask empty tile after e810 leaves'],
    ],
    lengths: [20, 1],
    ports: [],
    track: 12,
    contacts: [['s049', 'e810', [...stop.position, 0]]],
    active: (id, _row, pass, i) =>
      id === 'e810' ? i === 0 && pass.order < vanish.order : undefined,
    special: childSignature,
  })
}
export async function compareChild(game, reforge) {
  return compareSide(game, reforge, await childSource(), inspectChild)
}
