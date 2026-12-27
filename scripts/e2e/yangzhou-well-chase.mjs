import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { batches, tombRank, tombSidestep } from './baihe-tomb-chase.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { hikeRetirements } from './guiyin-hike-admission.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouLegs } from './suzhou-fixed-walk.mjs'
import { renderPasses, sceneActors } from './suzhou-world-draws.mjs'
import { verdict } from './yangzhou-verdict.mjs'
import { wellFights } from './yangzhou-verdict-battle.mjs'

// Game skips same-map loads (0x59) and executes 0x46 in place. Reforge
// activates the named entrance. Bind both legs to that exact transfer,
// independent of how many visits preceded them in the continuous run.
function visitOrder(trace, walks, game) {
  const moves = trace.events.filter(
    (q) =>
      q.kind === 'actor' &&
      q.id === 'party' &&
      q.source === walks[0][0].source &&
      q.before &&
      !equal(q.before.position, q.state.position),
  )
  assert.deepEqual(
    moves.map((q) => q.order),
    walks.flat().map((s) => s.order),
  )
  if (walks.length === 2) {
    const first = moves[walks[0].length]
    const last = moves[walks[0].length - 1]
    const between = (q) => q.order > last.order && q.order < first.order
    assert.deepEqual(first.before.position, game ? [1488, 1192] : [121, 28, 0])
    if (game) {
      const commands = trace.causes.filter(
        (q) => between(q) && q.phase === 'command' && q.channel === 'trigger',
      )
      assert.deepEqual(
        commands.map((q) => [q.actor, q.ip]),
        [13050, ...Array.from({ length: 19 }, (_, i) => 36402 + i), 13051, 13052, 13053, 13054].map(
          (ip) => [1689, ip],
        ),
      )
    } else {
      const [trigger, enter] = interactiveRuns(trace, false)
      assert(between(trigger) && between(enter) && trigger.order < enter.order)
      assert.deepEqual([trigger.sceneVisit, enter.sceneVisit], [last.sceneVisit, first.sceneVisit])
    }
  }
  let offset = 0
  for (const walk of walks) {
    const visit = moves[offset].sceneVisit
    assert(Number.isSafeInteger(visit) && visit >= 0)
    assert.equal(visit, moves[0].sceneVisit + (offset && !game ? 1 : 0))
    for (const s of walk) {
      const q = moves[offset++]
      assert.deepEqual([q.sceneVisit, q.scene], [visit, s.scene])
    }
  }
}

export function wellWalk(report, story, fresh) {
  const { markers, engine, encounters } = report
  const { walks: routeSpecs, freshStep: restore, freshFacing } = verdict
  const { walks, delivered } = verifySuzhouLegs({
    report,
    story,
    fresh,
    routeSpecs,
    restore,
    readBoundary: fieldBoundary(restore, freshFacing),
    inputs: story.inputs.filter((e) => e.atMs >= markers.start.atMs),
    restoredInputs: fresh?.inputs.filter((e) => e.atMs >= markers.freshStart.atMs) ?? [],
  })
  const steps = walks.map((w) => w.length)
  assert.deepEqual(steps, [24, 141, ...(fresh ? [1] : [])])
  visitOrder(story, walks.slice(0, 2), engine === 'game')
  const game = engine === 'game'
  if (fresh) {
    visitOrder(fresh, walks.slice(-1), game)
    assert.deepEqual(interactiveRuns(fresh, game), [])
  }
  const actions = [...delivered],
    presses = [],
    battles = [],
    contacts = [],
    calls = [['s092', 'e1689', 13050, 123, 90]]
  const settlementEdges = new Set(),
    settledSteps = new Set()
  const route = walks[1],
    leg = routeSpecs[1].id
  assert.equal(encounters.length, 4)
  for (const [i, [, id, ip, team, roster]] of wellFights.encounters.entries()) {
    const fight = encounters[i]
    const matches = route.flatMap((step, j) =>
      equal(continuousGrid(step.to, engine), fight.position) ? [j] : [],
    )
    assert.equal(matches.length, 1, 'ambiguous well contact')
    const [at] = matches
    const before = route[at].order,
      after = route[at + 1].order
    settledSteps.add(after)
    contacts.push([fight.id, at + 1])
    const b = {
      id: `e${id}`,
      scene: 's092',
      position: fight.position,
      team,
      roster,
      leg,
      field: wellFights.field,
    }
    for (const [k, v] of Object.entries(b)) assert.deepEqual(fight[k], v)
    calls.push([b.scene, b.id, ip, ...b.position])
    battles.push(b)
    for (const [index, screen] of fight.screens.entries()) {
      const [action, down] = actions[presses.length],
        up = story.inputs[story.inputs.indexOf(down) + 1]
      assert.deepEqual(
        [action.phase, action.scene, action.key, screen.id, screen.index],
        [leg, b.scene, 'Enter', b.id, index],
      )
      assert(
        down.order > before &&
          up.order < after &&
          down.atMs >= screen.atMs &&
          up.type === 'keyup' &&
          up.key === 'Enter',
      )
      settlementEdges.add(down)
      settlementEdges.add(up)
      presses.push(down)
    }
  }
  const confirm = game ? 'Space' : 'Enter'
  const talk = Array(51).fill([confirm, 'confirm the fully drawn story page'])
  assert.deepEqual(
    actions
      .slice(presses.length)
      .map(([a]) => [a.key, a.reason])
      .filter((_, i) => actions[presses.length + i][0].phase !== 'terminal-save'),
    [
      ...talk.slice(0, 3),
      ...report.settlement.map(() => [confirm, 'confirm drawn team-30 settlement']),
      ...talk.slice(3),
    ],
  )
  assert.deepEqual(
    actions.filter(([a]) => a.phase === 'terminal-save').map(([a]) => a.key),
    game && fresh ? ['F5'] : [],
  )
  const runs = interactiveRuns(story, game).map((c) =>
    game
      ? [c.scene, c.actor, c.ip]
      : c.author.slot === 'onEnter'
        ? [c.scene, null, c.author.hook]
        : [c.scene, Number(c.author.entity.slice(1)), c.author.behavior],
  )
  assert.deepEqual(
    runs,
    game
      ? [
          ['s092', 1689, 13050],
          ...wellFights.encounters.flatMap(([, n, ip]) => [
            ['s092', n, ip],
            ['s092', n, ip + 1],
          ]),
          ['s092', 1692, 14669],
          ['s092', 1692, 14692],
          ['s081', null, 14707],
        ]
      : [
          ['s092', 1689, 'default'],
          ['s092', null, 'default'],
          ['s092', 1692, 'default'],
          ['s081', null, 'legacy-001'],
        ],
  )
  return {
    walks,
    delivered,
    steps,
    presses,
    battles,
    contacts,
    calls,
    stride: { settlementEdges, settledSteps },
  }
}

// Only the four repeatable contacts use L41127's hide and fade. e1692 has
// its own scene script, victory report and direct transition into court.
export function wellChase(ctx, source, start) {
  const { story, r, recording, steps } = ctx
  const game = r.engine === 'game'
  const calls = recording.events.filter((q) => q.kind === 'scene-route-trigger')
  assert.deepEqual(
    calls.map((q) => [q.scene, q.owner, ...(game ? [q.ip] : []), ...q.position]),
    [...steps.calls, ['s092', 'e1692', 14669, 39, 1]].map(([scene, id, ip, x, y]) => [
      scene,
      id,
      ...(game ? [ip] : []),
      x,
      y,
      0,
    ]),
  )
  const last = calls.at(-1)
  const events = recording.events.filter((q) => q.order < last.order)
  const rows = ctx.rows.filter((q) => q.atMs < last.atMs)
  const ordinary = verifyCaveBattles(
    { ...ctx, recording: { ...recording, events }, rows },
    source,
    {
      ...wellFights,
      music: wellFights.fightTrack,
      allies: [[0, 240, 170, 57, 66]],
    },
  )
  const areas = sceneActors(source.scenes)
  const { fights, active } = caveBattles({ ...source, story, game, report: r }, rows, events, areas)
  const next = renderPasses(story)
  const rooms = [
    ...Map.groupBy(
      rows.filter((q) => q.lit).map((row) => ({ row, pass: next(row) })),
      (v) => v.pass.sceneVisit,
    ).values(),
  ]
  assert.deepEqual(
    rooms.map((q) => q[0].pass.scene),
    game ? ['s092'] : ['s092', 's092'],
  )
  const hunters = new Map(
    wellFights.encounters
      .map(([, n]) => {
        const id = `e${n}`
        return [id, { ...areas.get('s092').get(id), sState: 2 }]
      })
      .sort(([a], [b]) => a.localeCompare(b)),
  )
  const { s092: chase } = checkPassageChase(
    {
      ...source,
      game,
      trace: story,
      fights,
      scriptTicks: game ? batches(story, true) : caveBeats(story, false, fights),
      scriptedObjects: true,
      detour: game ? undefined : tombSidestep,
      rank: game ? undefined : tombRank,
    },
    rooms,
    new Map([['s092', hunters]]),
    active,
  )
  for (const [id] of hunters) assert(chase.tracks[id].length, id)
  const retirements = hikeRetirements(ctx, start, wellFights)
  const witnesses = [
    ...ordinary.witnesses,
    ...fights.flatMap((q) => [
      { id: `contact-${q.id}`, frame: q.before },
      { id: `return-${q.id}`, frame: q.firstLight },
    ]),
  ]
  return { ...ordinary, witnesses, chase, retirements, contacts: steps.contacts, last }
}
