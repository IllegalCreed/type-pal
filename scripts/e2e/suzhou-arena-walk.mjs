import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'
import { ARENA_END, ARENA_ROUTE, ARENA_STEP } from './suzhou-arena-route.mjs'
import { verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

const party = (e) => e.kind === 'actor' && e.id === 'party'
const encounters = [
  ['s026', 507, 6969, 41, 1],
  ['s026', 502, 6660, 49, 12],
  ['s025', 479, 35682, 59, 9],
  ['s025', 492, 6519, 83, 21],
  ['s023', 423, 6199, 52, 6],
]

function boundary(trace, leg, spec) {
  const actor = trace.events.findLast((e) => party(e) && e.order <= leg.endOrder)
  const {
    scene,
    sceneVisit,
    state: { position },
  } = actor
  const dialogue = spec.completion.mode === 'dialogue'
  assert.equal(scene, spec.completion.scene)
  const last = leg.replay.steps.at(-1)
  if (spec === ARENA_STEP) {
    // The fresh context ends before a single dialogue confirmation is sent.
    assert(!trace.final.control && !trace.final.routeReady && trace.final.routeDialogue)
    assert.deepEqual(trace.final.actors.party.position, position)
  } else {
    const edge = trace.inputs.find((e) => e.type === 'keydown' && e.order > last.order)
    if (dialogue) {
      const prompt = trace.pages.find((p) => p.page && p.sceneVisit === sceneVisit)
      assert(prompt && !prompt.control && prompt.order > last.order && prompt.order < edge.order)
      assert.deepEqual(prompt.actors.party.position, position)
    } else {
      const before = edge?.order ?? Infinity
      const control = trace.events.findLast((e) => e.kind === 'control' && e.order < before)
      assert(control?.state && control.sceneVisit === sceneVisit, 'next action before release')
      const next = trace.events.findLast((e) => party(e) && e.order < before)
      assert.deepEqual(next.state.position, position)
    }
  }
  return { scene, position, ready: !dialogue, dialogue }
}

function runs(trace, game) {
  const interactive = trace.causes.filter((c) =>
    game
      ? c.phase === 'command' && ['trigger', 'onEnter'].includes(c.channel)
      : c.phase === 'run-started' && c.timing === 'interactive' && c.scope === 'flow',
  )
  return interactive.filter((c, i) => !i || interactive[i - 1].runId !== c.runId)
}

function checkInputs(trace, engine, walks, delivered) {
  const game = engine === 'game'
  const key = game ? 'Space' : 'Enter'
  const presses = Array.from(delivered.keys())
  assert.deepEqual(
    presses.map((k) => [k.phase, k.key]),
    [
      ['approach-bed', key],
      ...Array(4).fill(['wake-linger', key]),
      ...Array(15).fill(['fortune-teller', key]),
      ...(game ? [['terminal-save', 'F5']] : []),
    ],
  )
  const starts = runs(trace, game)
  const expected = [
    ...encounters.slice(0, 4),
    ['s023', null, 6866],
    encounters[4],
    ['s032', null, 9038],
  ]
  assert.deepEqual(
    starts.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook],
    ),
    expected.map(([s, id, ip]) =>
      game
        ? [s, id, ip]
        : [s, id ? `e${id}` : null, [492, 6866].includes(id ?? ip) ? 'legacy-001' : 'default'],
    ),
  )
  const [bed, room, stairs, door, forecast, gate, entry] = starts
  const edge = delivered.get(presses[0])
  assert(walks[0].at(-1).order < edge.order && edge.order < bed.order)
  assert(delivered.get(presses[4]).order < walks[1][0].order)
  assert(delivered.get(presses[19]).order < walks[4][0].order)
  for (const [i, trigger] of [bed, room, stairs, door, gate].entries()) {
    const step = walks[i].at(-1)
    const last = trace.events.findLast((e) => party(e) && e.order < trigger.order)
    assert(step.order < trigger.order && trigger.order < walks[i + 1][0].order)
    assert.deepEqual(
      [last.scene, last.sceneVisit, last.state.position],
      [trigger.scene, trigger.sceneVisit, step.to],
    )
  }
  assert(door.order < forecast.order && forecast.order < delivered.get(presses[5]).order)
  assert(gate.order < entry.order && entry.order < walks[5][0].order)
  return starts
}

export function verifyArenaWalk(r, story, fresh) {
  const { engine } = r
  const game = engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(r, story, fresh, ARENA_ROUTE, ARENA_STEP, boundary)
  const starts = checkInputs(story, engine, walks, delivered)
  const threshold = runs(fresh, game)
  assert.equal(threshold.length, 1)
  const [first] = threshold
  assert(first.order > walks.at(-1)[0].order)
  assert.deepEqual(
    game
      ? [first.scene, first.actor, first.ip]
      : [first.scene, first.author.entity, first.author.behavior],
    game ? ['s032', 550, 7703] : ['s032', 'e550', 'default'],
  )
  const changed = story.events.filter(
    (e) =>
      party(e) &&
      e.order > walks[0][0].order &&
      e.before &&
      e.source !== walks[0][0].source &&
      !equal(e.before.position, e.state.position),
  )
  // The stair script moves +10 then +6 along each pixel axis six times.
  const stairs = Array.from({ length: 12 }, (_, i) => {
    const delta = 16 * Math.floor(i / 2) + (i % 2 ? 16 : 10)
    return ['s025', 59 + (delta * 3) / 32, 9 + delta / 32]
  })
  assert.deepEqual(
    changed.map((e) => [e.scene, ...continuousGrid(e.state.position, engine)]),
    [
      ['s025', 75, 4],
      ...stairs,
      ['s023', 88, 16],
      ['s023', 88.5, 16],
      ['s023', 89, 16],
      ['s032', 97, 11],
    ],
  )
  const { scene, actors, control, routeReady, routeDialogue } = story.final
  assert.deepEqual(
    [
      scene,
      continuousGrid(actors.party.position, engine),
      actors.party.facing,
      actors.party.walking,
      control,
      routeReady,
      routeDialogue,
    ],
    [ARENA_END.scene, ARENA_END.position, ARENA_END.facing, false, true, true, false],
  )
  return { steps: walks.map((s) => s.length), delivered, starts, stairs: changed.slice(1, 13) }
}

export function verifyArenaAudio(events, engine, frames) {
  const contacts = events.filter((e) => e.kind === 'scene-route-trigger')
  assert.deepEqual(
    contacts.map((c) => [c.scene, c.owner, ...c.position]),
    encounters.map(([scene, id, , x, y]) => [scene, `e${id}`, x, y, 0]),
  )
  if (engine === 'game')
    assert.deepEqual(
      contacts.map((c) => c.ip),
      encounters.map((e) => e[2]),
    )
  const tracks = events.filter((e) => e.kind === 'music-start')
  const first = tracks.findIndex((t) => t.track === 71)
  assert(first >= 0 && tracks.slice(first).every((t) => t.context === 'running'))
  const music = tracks.slice(first).map((t) => t.track)
  assert.deepEqual(music, [71, 50, 14])
  const played = frames.map((f) => Number(String(f.effects.music).split('.').at(-1)))
  assert.deepEqual(
    played.filter((n, i) => !i || n !== played[i - 1]),
    music,
  )
  return { music, contacts: contacts.map((c) => [c.scene, c.owner, ...c.position]) }
}
