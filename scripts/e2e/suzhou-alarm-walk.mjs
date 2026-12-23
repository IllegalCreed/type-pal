import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'
import { ALARM_END, ALARM_ROUTE, ALARM_STEP } from './suzhou-alarm-route.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

const party = (e) => e.kind === 'actor' && e.id === 'party'
// Keep the two visits to the garden distinct, including their onEnter calls.
const entries = [
  ['s038', 621, 7665],
  ['s035', null, 36203],
  ['s035', 589, 7673],
  ['s036', null, 36201],
  ['s036', 601, 8489],
  ['s036', 600, 7657],
  ['s035', null, 36203],
  ['s035', 590, 8543],
  ['s035', 594, 8648],
  ['s035', 582, 7641],
  ['s034', null, 8452],
  ['s034', 573, 8656],
]
const triggers = entries.filter(([, id]) => id)
export function verifyAlarmWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    ALARM_ROUTE,
    ALARM_STEP,
    fieldBoundary(ALARM_STEP, 'left'),
  )
  const key = game ? 'Space' : 'Enter'
  const presses = [...delivered.keys()]
  assert.deepEqual(
    presses.map((k) => [k.phase, k.key]),
    [
      ...Array(10).fill(['visit-linger', key]),
      ...Array(18).fill(['visit-yueru', key]),
      ['qiujus-message', key],
      ...Array(15).fill(['match-and-alarm', key]),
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
      : entries.map(([scene, id]) => [
          scene,
          id ? `e${id}` : null,
          id === 573 ? 'legacy-001' : 'default',
        ]),
  )
  if (r.mode !== 'continuous') assert.deepEqual(interactiveRuns(fresh, game), [])
  let index = 0
  const edge = (i) => delivered.get(presses[i]).order
  for (const [i, leg] of walks.slice(0, ALARM_ROUTE.length).entries()) {
    const last = leg.at(-1),
      run = starts[index++]
    const landing = story.events.findLast((e) => party(e) && e.order < run.order)
    assert(last.order < run.order)
    assert.deepEqual([landing.sceneVisit, landing.state.position], [run.sceneVisit, last.to])
    if (ALARM_ROUTE[i].scene !== ALARM_ROUTE[i].completion.scene) {
      const enter = starts[index++]
      assert(enter.order > run.order && enter.order < walks[i + 1][0].order)
    }
    if (i === 2 || i === 4) {
      const talk = i === 2 ? 0 : 10
      assert(last.order < edge(talk) && edge(talk) < run.order && run.order < edge(talk + 1))
    }
    if (i === 5 || i === 7) assert(run.order < edge(i === 5 ? 28 : 29))
  }
  for (const [p, l] of [
    [9, 3],
    [27, 5],
    [28, 6],
  ])
    assert(edge(p) < walks[l][0].order)
  const changed = story.events.filter(
    (e) =>
      party(e) &&
      e.order > walks[0][0].order &&
      e.before &&
      e.source !== walks[0][0].source &&
      !equal(e.before.position, e.state.position),
  )
  assert.deepEqual(
    changed.map((e) => [e.scene, continuousGrid(e.state.position, r.engine)]),
    ALARM_ROUTE.filter((l) => l.scene !== l.completion.scene).map((l) => [
      l.completion.scene,
      l.completion.position,
    ]),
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
    [ALARM_END.scene, ALARM_END.position, ALARM_END.facing, false, true, true, false],
  )
  return { steps: walks.map((w) => w.length), delivered, starts }
}

export function verifyAlarmEvents({ r, recording, rows }) {
  const { events } = recording
  const hits = events.filter((e) => ['scene-route-trigger', 'trigger'].includes(e.kind))
  const contacts = hits.map((e) => [e.scene, e.owner, ...e.position])
  const cells = [
    [117, 29],
    [68, 38],
    [73, 7],
    [66, -5],
    [72, -16],
    [93, 0],
    [99, 0],
    [114, 44],
  ]
  assert.deepEqual(
    contacts,
    triggers.map(([s, id], i) => [s, `e${id}`, ...cells[i], 0]),
  )
  if (r.engine === 'game')
    assert.deepEqual(
      hits.map((h) => h.ip),
      triggers.map((t) => t[2]),
    )
  const tracks = events.filter((e) => e.kind === 'music-start')
  const continuous = r.mode === 'continuous'
  const music = continuous ? tracks : tracks.slice(tracks.findIndex((t) => t.track === 51))
  assert.deepEqual(
    music.map((t) => [t.track, t.context]),
    [...(continuous ? [] : [[51, 'running']]), [34, 'running']],
  )
  const at = (f) => (f.effects.music ? Number(String(f.effects.music).split('.').at(-1)) : 0)
  const changes = rows.filter((f, i) => !i || at(f) !== at(rows[i - 1]))
  assert.deepEqual(changes.map(at), [51, 0, 34])
  assert(changes[1].atMs > r.pages[36].atMs && changes[1].atMs <= r.pages[37].atMs)
  assert(changes[2].atMs > r.pages[41].atMs && changes[2].atMs <= r.markers.end.atMs)
  return { contacts, music: changes.map(at) }
}
