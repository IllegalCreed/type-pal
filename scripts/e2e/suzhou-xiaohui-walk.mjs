import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { XIAOHUI_END, XIAOHUI_ROUTE, XIAOHUI_STEP } from './suzhou-xiaohui-route.mjs'

// Each active conversation returns control on the same tile. Only the
// first one is automatic. Keep two distinct visits to the exterior.
const entries = [
  ['s039', 632, 9131],
  ['s042', null, 9412],
  ['s042', 688, 9193],
  ['s043', null, 36201],
  ['s043', 696, 9277],
  ['s043', 696, 9293],
  ['s043', 696, 9313],
  ['s043', 697, 9197],
  ['s042', null, 9412],
  ['s042', 687, 9139],
  ['s044', null, 9671],
]
const party = (e) => e.kind === 'actor' && e.id === 'party'
export function verifyXiaohuiWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    XIAOHUI_ROUTE,
    XIAOHUI_STEP,
    fieldBoundary(XIAOHUI_STEP, 'left'),
  )
  const key = game ? 'Space' : 'Enter'
  const presses = [...delivered.keys()]
  assert.deepEqual(
    presses.map((k) => [k.phase, k.key]),
    [
      ...Array(4).fill(['first-meeting', key]),
      ...Array(5).fill(['ask-about-xiaohui', key]),
      ['cave-warning', key],
      ...Array(8).fill(['cave-mouth', key]),
      ...(game && r.mode !== 'continuous' ? [['terminal-save', 'F5']] : []),
    ],
  )
  const starts = interactiveRuns(story, game)
  assert.deepEqual(
    starts.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook],
    ),
    game ? entries : entries.map(([scene, id]) => [scene, id ? `e${id}` : null, 'default']),
  )
  if (r.mode !== 'continuous') assert.deepEqual(interactiveRuns(fresh, game), [])
  const edge = (i) => delivered.get(presses[i]).order
  const [hill, outside, door, home, meet, ask, warn, leave, back, mouth, cave] = starts
  for (const [i, run] of [hill, door, meet, leave, mouth].entries()) {
    const last = walks[i].at(-1)
    const landing = story.events.findLast((e) => party(e) && e.order < run.order)
    assert(last.order < run.order)
    assert.deepEqual([landing.sceneVisit, landing.state.position], [run.sceneVisit, last.to])
  }
  const sequence = [
    hill.order,
    outside.order,
    walks[1][0].order,
    door.order,
    home.order,
    walks[2][0].order,
    meet.order,
    edge(0),
    edge(2),
    edge(3),
    ask.order,
    edge(4),
    edge(7),
    edge(8),
    warn.order,
    edge(9),
    walks[3][0].order,
    leave.order,
    back.order,
    walks[4][0].order,
    mouth.order,
    edge(10),
    edge(17),
    cave.order,
  ]
  assert(
    sequence.every((n, i) => !i || n > sequence[i - 1]),
    'trigger order against actual input',
  )
  const afterPage = (i, next) => {
    const control = story.events.findLast((e) => e.kind === 'control' && e.order < next)
    assert(
      control.order > edge(i) && control.state && control.sceneVisit === meet.sceneVisit,
      'elder must return control',
    )
    const actor = story.events.findLast((e) => party(e) && e.order < next)
    assert.deepEqual(
      [actor.sceneVisit, actor.state.position, actor.state.facing],
      [meet.sceneVisit, walks[2].at(-1).to, 'up'],
    )
  }
  assert.deepEqual(
    [presses[3].reason, presses[8].reason],
    ['ask the elder about his granddaughter', 'hear the final warning'],
  )
  afterPage(2, edge(3))
  afterPage(7, edge(8))
  const exit = story.inputs.find((e) => e.type === 'keydown' && e.order > edge(9))
  assert.equal(exit.key, 'ArrowDown')
  assert(exit.order < walks[3][0].order)
  afterPage(9, exit.order)
  const { scene, actors, control, routeReady, routeDialogue } = story.final
  assert.deepEqual(
    [
      scene,
      continuousGrid(actors.party.position, r.engine),
      actors.party.facing,
      actors.party.walking,
      control,
      routeReady,
      routeDialogue,
    ],
    [XIAOHUI_END.scene, XIAOHUI_END.position, XIAOHUI_END.facing, false, true, true, false],
  )
  return { steps: walks.map((w) => w.length), delivered, starts }
}

export function verifyXiaohuiContacts({ r, recording, rows }) {
  const hits = recording.events.filter((e) => ['scene-route-trigger', 'trigger'].includes(e.kind))
  const cells = [
    [22, 10],
    [147, 35],
    [62, 14],
    [62, 14],
    [62, 14],
    [62, 22],
    [57, 31],
    [57, 31],
  ]
  const contacts = hits.map((e) => [e.kind, e.scene, e.owner, ...e.position])
  const triggers = entries.filter(([, id]) => id)
  triggers.push(triggers.at(-1))
  assert.deepEqual(
    contacts,
    triggers.map(([scene, id], i) => [
      i === 7 ? 'trigger' : 'scene-route-trigger',
      scene,
      `e${id}`,
      ...cells[i],
      0,
    ]),
  )
  if (r.engine === 'game')
    assert.deepEqual(
      hits.map((h) => h.ip),
      triggers.map((t) => t[2]),
    )
  assert.deepEqual(r.battlePages, [])
  assert(
    !recording.events.some((e) =>
      ['prepared', 'command-menu-drawn', 'fighter-drawn'].includes(e.kind),
    ),
  )
  assert(!rows.some((row) => row.effects.battle))
  return contacts
}
