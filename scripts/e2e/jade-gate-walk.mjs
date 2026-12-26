import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { JADE_ROUTE, JADE_STEP, ROAD } from './jade-gate-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

const gates = [
  [0, 903, 9772],
  [1, 884, 9708],
  [2, 813, 10843],
  [3, 801, 9712],
  [4, 929, 41148, 40],
  [4, 927, 42065, 185],
  [4, 926, 9696],
  [5, 939, 11781],
  [6, 938, 11122],
]
export function gateWalk(r, story, fresh) {
  const { engine } = r,
    game = engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    JADE_ROUTE,
    JADE_STEP,
    fieldBoundary(JADE_STEP, 'up'),
  )
  const steps = walks.map((a) => a.length)
  assert.deepEqual(steps, [35, 55, 42, 9, 189, 14, 113, ...(fresh ? [1] : [])])
  const calls = gates.map(([i, id, ip, n]) => {
    const step = walks[i][(n ?? steps[i]) - 1]
    return [JADE_ROUTE[i].scene, `e${id}`, ip, ...continuousGrid(step.to, engine)]
  })
  const expected = [
    ['s053', 903, 9772],
    ['s052', 884, 9708],
    ['s049', null, 11110, 'c8-9d186873b205'],
    ['s049', 813, 10843, 'c8-d175236a94ed'],
    ['s049', 801, 9712],
    ['s054', null, 11107],
    ...(game
      ? [
          ['s054', 929, 41148],
          ['s054', 929, 41149],
          ['s054', 927, 42065],
          ['s054', 927, 42066],
        ]
      : []),
    ['s054', 926, 9696],
    ['s056', null, 11758],
    ['s056', 939, 11781],
    ['s056', 938, 11122],
  ]
  assert.deepEqual(
    interactiveRuns(story, game).map((c) =>
      game
        ? [c.scene, c.actor, c.ip]
        : [c.scene, c.author.entity ?? null, c.author.behavior ?? c.author.hook],
    ),
    expected.map(([scene, id, ip, variant]) =>
      game ? [scene, id, ip] : [scene, id ? `e${id}` : null, variant ?? 'default'],
    ),
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const talk = game ? 'Space' : 'Enter'
  const keys = [...delivered.entries()]
  const prompts = (id, n) => Array.from({ length: n }, () => [id, talk])
  const fork = JADE_ROUTE[4].id
  assert.deepEqual(
    keys.map(([a]) => [a.phase, a.key]),
    [
      ['face-guard', talk],
      ...prompts('guard-directions', 3),
      [fork, 'Enter'],
      [fork, 'Enter'],
      ['meet-monk', talk],
      ...prompts('amitabha', 6),
      ...prompts('zhize', 17),
      ...(game && fresh ? [['terminal-save', 'F5']] : []),
    ],
  )
  const presses = [],
    settledSteps = new Set(),
    settlementEdges = new Set()
  const battles = [40, 185].map((n, i) => {
    const [scene, id, , x, y] = calls[4 + i]
    const [, , ip, team, roster] = ROAD.encounters.find(([, who]) => `e${who}` === id)
    assert.equal(ip, calls[4 + i][2])
    const fight = r.encounters[i]
    const down = keys[4 + i][1],
      up = story.inputs[story.inputs.indexOf(down) + 1]
    const before = walks[4][n - 1].order,
      after = walks[4][n].order
    assert(down.order > before && up.order < after && up.type === 'keyup' && up.key === 'Enter')
    assert.equal(fight.screens.length, 1)
    assert(down.atMs >= fight.screens[0].atMs)
    assert.deepEqual([fight.screens[0].id, fight.screens[0].index], [id, 0])
    presses.push(down)
    settlementEdges.add(down)
    settlementEdges.add(up)
    if (id === 'e929') settledSteps.add(after)
    return { scene, id, position: [x, y], team, roster, leg: fork, field: ROAD.field }
  })
  assert.deepEqual(
    r.encounters.map(({ scene, id, position, team, roster, leg, field }) => ({
      scene,
      id,
      position,
      team,
      roster,
      leg,
      field,
    })),
    battles,
  )
  return {
    calls,
    delivered,
    walks,
    battles,
    steps,
    presses,
    stride: { settledSteps, settlementEdges },
  }
}
