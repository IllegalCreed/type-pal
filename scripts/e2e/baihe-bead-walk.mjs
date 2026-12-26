import assert from 'node:assert/strict'
import { BEAD_BATTLES, BEAD_END, BEAD_LEGS, BEAD_STEP } from './baihe-bead-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

const target = (id, scene = 's064') => [scene, id]
const departure = (rows, game) =>
  rows.map((c) =>
    game
      ? [c.scene, c.actor, c.ip]
      : [
          c.scene,
          c.author.slot === 'onEnter' ? null : c.author.entity,
          c.author.slot === 'onEnter' ? c.author.hook : c.author.behavior,
        ],
  )
const gates = [
  [0, 1219, 11986],
  [1, 1219, 11986],
  [1, 1219, 11864],
  [2, 1117, 11869],
  [3, 1219, 11864],
]
function validateRoute(story, steps, engine) {
  const game = engine === 'game'
  const runs = interactiveRuns(story, game)
  const expect = [
    ...(game ? [41611, 41612].map((ip) => [...target(1222), ip]) : []),
    ...gates.flatMap(([leg, id, ip]) => {
      const entry = BEAD_LEGS[leg]
      const zone = ip === 11864 ? 'tomb-stairs' : `e${id}`
      const out = [[entry.scene, game ? id : zone, game ? ip : 'default']]
      if ([11864, 11869].includes(ip))
        out.push([entry.completion.scene, null, game ? (id === 1219 ? 12500 : 12512) : 'default'])
      return out
    }),
  ]
  assert.deepEqual(departure(runs, game), expect)
  const calls = [['s064', 'e1222', 41611, 30, 6]]
  let index = game ? 2 : 0
  for (const [i, id, ip] of gates) {
    const step = steps[i].at(-1)
    const next = steps[i + 1]?.[0]?.order ?? Infinity
    const order = runs[index++].order
    assert(step.order < order && order < next, `gate entered outside leg ${i}`)
    if ([11864, 11869].includes(ip)) assert(runs[index++].order < next)
    calls.push([
      BEAD_LEGS[i].scene,
      !game && ip === 11864 ? 'tomb-stairs' : `e${id}`,
      ip,
      ...continuousGrid(step.to, engine),
    ])
  }
  return calls
}
export function beadWalk(r, story, fresh, source) {
  const { engine } = r,
    game = engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    BEAD_LEGS,
    BEAD_STEP,
    fieldBoundary(BEAD_STEP, 'down'),
  )
  const steps = walks.map((w) => w.length)
  assert.deepEqual(steps, [388, 2, 1, 2, ...(fresh ? [1] : [])])
  assert.deepEqual(
    walks.slice(0, 4).map((w) => continuousGrid(w.at(-1).to, engine)),
    [
      [34, -2],
      [34, -2],
      [138, 52],
      [34, -2],
    ],
  )
  const {
    scene,
    control,
    routeReady,
    routeDialogue,
    actors: { party },
  } = story.final
  assert.deepEqual(
    [
      scene,
      continuousGrid(party.position, engine),
      party.facing,
      party.walking,
      control,
      routeReady,
      routeDialogue,
    ],
    [BEAD_END.scene, BEAD_END.position, BEAD_END.facing, false, true, true, false],
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const calls = validateRoute(story, walks.slice(0, 4), engine)
  const [, , , team, roster] = BEAD_BATTLES.encounters[0]
  const [a, b] = walks[0].slice(351, 353)
  const position = continuousGrid(a.to, engine)
  assert.deepEqual(position, [30, 6])
  const fight = {
    scene: 's064',
    id: 'e1222',
    team,
    roster,
    position,
    field: 43,
    leg: BEAD_LEGS[0].id,
  }
  assert.deepEqual(
    r.encounters.map(({ scene, id, team, roster, position, field, leg }) => ({
      scene,
      id,
      team,
      roster,
      position,
      field,
      leg,
    })),
    [fight],
  )
  const actions = [...delivered.entries()]
  const [[victory, down], [confirm, key]] = actions
  const up = story.inputs[story.inputs.indexOf(down) + 1]
  const screens = r.encounters[0].screens
  assert.deepEqual(
    [
      victory.phase,
      victory.key,
      victory.scene,
      screens.map((s) => [s.id, s.index]),
      up.type,
      up.key,
    ],
    [fight.leg, 'Enter', 's064', [[fight.id, 0]], 'keyup', 'Enter'],
  )
  assert(a.order < down.order && up.order < b.order && screens[0].atMs <= down.atMs)
  assert.deepEqual(
    [confirm.phase, confirm.key, confirm.reason],
    ['blocked-by-the-mist', game ? 'Space' : 'Enter', 'confirm the fully drawn story page'],
  )
  assert(key.order > walks[0].at(-1).order && key.atMs >= r.pages[0].atMs)
  const menu = actions.slice(2)
  if (game && fresh) {
    const [save, press] = menu.pop()
    assert.deepEqual([save.phase, save.key], ['terminal-save', 'F5'])
    assert(press.order > walks[3].at(-1).order)
  }
  assert(
    menu.every(
      ([a, v]) =>
        a.phase === 'blocked-by-the-mist' && v.order > key.order && v.order < walks[1][0].order,
    ),
  )
  const settledSteps = new Set()
  if (source.scenes.s064.eventObjects.find((e) => e.id === 1222).nSpriteFrames > 0)
    settledSteps.add(b.order)
  return {
    steps,
    delivered,
    calls,
    walks,
    battles: [fight],
    presses: [down],
    stride: { settledSteps, settlementEdges: new Set([down, up]) },
    menu,
    key,
  }
}
