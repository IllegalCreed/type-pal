import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { SERPENT_END, SERPENT_ROUTE, SERPENT_STEP } from './suzhou-serpent-route.mjs'

const party = (e) => e.kind === 'actor' && e.id === 'party'
const entries = [
  ['s034', 571, 7637],
  ['s035', null, 36203],
  ['s035', 596, 8766],
  ['s035', 589, 7673],
  ['s036', null, 36203],
  ['s036', 602, 8840],
  ['s036', 602, 8853],
  ['s037', null, 8857],
  ['s039', null, 9410],
  ['s039', 633, 9201],
]
export function verifySerpentWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    SERPENT_ROUTE,
    SERPENT_STEP,
    fieldBoundary(
      SERPENT_STEP,
      'left',
      SERPENT_ROUTE.find((leg) => leg.id === 'to-serpent'),
    ),
  )
  const key = game ? 'Space' : 'Enter'
  const presses = [...delivered.keys()]
  assert.deepEqual(
    presses.map((k) => [k.phase, k.key]),
    [
      ...Array(7).fill(['yueru-warning', key]),
      ...Array(3).fill(['serpent-flight', key]),
      ...Array(20).fill(['broken-room', key]),
      ...Array(15).fill(['partners', key]),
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
    game
      ? entries
      : entries
          .filter(([, , ip]) => ip !== 8853)
          .map(([scene, id, ip]) => [
            scene,
            id ? `e${id}` : null,
            ip === 8857 ? 'legacy-002' : scene === 's036' && !id ? 'legacy-001' : 'default',
          ]),
  )
  if (r.mode !== 'continuous') assert.deepEqual(interactiveRuns(fresh, game), [])
  const edge = (i) => delivered.get(presses[i]).order
  const [gate, garden, talk, west, room, battle, ...after] = starts
  const [broken, hill, partners] = after.slice(-3)
  for (const [i, run] of [gate, talk, battle, partners].entries()) {
    const last = walks[i].at(-1)
    const landing = story.events.findLast((e) => party(e) && e.order < run.order)
    assert(last.order < run.order)
    assert.deepEqual([landing.sceneVisit, landing.state.position], [run.sceneVisit, last.to])
  }
  const sequence = [
    gate.order,
    garden.order,
    walks[1][0].order,
    talk.order,
    edge(0),
    edge(6),
    west.order,
    room.order,
    walks[2][0].order,
    battle.order,
    edge(7),
    edge(9),
    ...(game ? [after[0].order] : []),
    broken.order,
    edge(10),
    edge(29),
    hill.order,
    walks[3][0].order,
    partners.order,
    edge(30),
    edge(44),
  ]
  assert(
    sequence.every((n, i) => !i || n > sequence[i - 1]),
    'trigger order against actual input',
  )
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
    [SERPENT_END.scene, SERPENT_END.position, SERPENT_END.facing, false, true, true, false],
  )
  return { steps: walks.map((w) => w.length), delivered, starts }
}

export function verifySerpentContacts({ r, recording }) {
  const hits = recording.events.filter((e) => ['scene-route-trigger', 'trigger'].includes(e.kind))
  const cells = [
    [93, 49],
    [69, 23],
    [69, 39],
    [77, 6],
    [77, 6],
    [81, 33],
  ]
  const contacts = hits.map((e) => [e.kind, e.scene, e.owner, ...e.position])
  const triggers = [0, 2, 3, 5, 5, 9].map((i) => entries[i])
  assert.deepEqual(
    contacts,
    triggers.map(([scene, id], i) => [
      i === 4 ? 'trigger' : 'scene-route-trigger',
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
  return contacts
}
