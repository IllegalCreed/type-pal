import assert from 'node:assert/strict'
import { HALL_FRESH, HALL_LEGS } from './jade-courtyard-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { pixel } from './suzhou-world-draws.mjs'

export function courtyardWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const field = fieldBoundary(HALL_FRESH, 'down')
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    HALL_LEGS,
    HALL_FRESH,
    (trace, leg, spec) => {
      if (spec !== HALL_LEGS[0]) return field(trace, leg, spec)
      // The approach ends with a timed shout. The first actual confirmation
      // comes only after the leader has been moved by the cutscene.
      const last = leg.replay.steps.at(-1)
      const key = trace.inputs.find((e) => e.order > last.order && e.type === 'keydown')
      const anchor = trace.events.findLast(
        (e) => e.id === 'party' && e.kind === 'actor' && e.order <= leg.endOrder,
      )
      const prompt = trace.pages.find((p) => p.page && p.order > last.order && p.order < key.order)
      assert(!prompt.control && prompt.sceneVisit === anchor.sceneVisit)
      assert.deepEqual(pixel(anchor.state.position, game), [1376, 896])
      assert.deepEqual(
        pixel(
          trace.events.findLast(
            (e) => e.id === 'party' && e.kind === 'actor' && e.order < key.order,
          ).state.position,
          game,
        ),
        [1440, 832],
      )
      return { scene: anchor.scene, position: anchor.state.position, dialogue: true, ready: false }
    },
  )
  const steps = walks.map((w) => w.length)
  assert.deepEqual(steps, [29, 1, 11, 37, 38, 35, 4, ...(fresh ? [1] : [])])
  const calls = [
    [56, 941, 11248],
    [56, 943, 11358],
    [56, 940, 11778],
    [56, 937, 11229],
    [58, 954, 11237],
    [58, 954, 11240],
    [58, 959, 11387],
    [58, 959, 11390],
  ]
  assert.deepEqual(
    interactiveRuns(story, game).map((c) =>
      game ? [c.scene, c.actor, c.ip] : [c.scene, c.author.entity, c.author.behavior],
    ),
    (game ? calls : calls.slice(0, -1)).map(([scene, id, ip]) =>
      game ? [`s0${scene}`, id, ip] : [`s0${scene}`, `e${id}`, 'default'],
    ),
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const talk = game ? 'Space' : 'Enter'
  const pages = (phase, n) => Array.from({ length: n }, () => [phase, talk])
  assert.deepEqual(
    [...delivered.keys()].map((a) => [a.phase, a.key]),
    [
      ...pages('quarrel', 19),
      ...[
        ['ask-zhizhang', 'zhizhang'],
        ['ask-guard', 'gate-monk'],
        ['ask-disciple', 'disciple'],
        ['disciple', 'disciple-again'],
      ].flatMap(([phase, id]) => [[phase, talk], ...pages(id, id === 'disciple-again' ? 2 : 1)]),
      ...pages('introduction', 1),
      ...(game && fresh ? [['terminal-save', 'F5']] : []),
    ],
  )
  return { walks, steps, delivered, calls }
}
