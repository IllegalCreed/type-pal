import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { compareSide } from './baihe-side-evidence.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset } from './story-world-frames.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { changeRows, compact, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { inn } from './yangzhou-inn.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { verifyThiefBattle } from './yangzhou-thief-compare.mjs'

export async function innSource() {
  return {
    ...(await passageSource(Object.keys(inn.maps), [{ scene: 's093', first: 13777, last: 13829 }])),
    spec: inn,
  }
}
const partyAtNight = (id) => {
  const n = Number(id.slice(1))
  if (n >= 1732 && n <= 1748) return n === 1741
  if (n === 1783 || n === 1784 || n === 1785) return false
}

function hall(ctx, source, field) {
  const { r, story, recording, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const { fades, masked } = caveTransfers(
    { game, commands: source.commands },
    field,
    ['s097', 's093'],
    [[13104, [384, 528]]],
  )
  for (const row of [...field, ...reloaded]) {
    const fx = row.effects
    assert(!row.cinematic && !fx.battle && !fx.dither && !fx.wave && !fx.shake)
    assert.equal(asset(fx.music), 36)
    assert.equal(dialogueCursorIssue(row, row.marks), null)
    assert(masked.has(row) || (row.lit && !row.fading && !row.backdropBlack))
    if (!row.black) {
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, true])
      else assert.deepEqual(fx.tint, [117, 229, 255])
    }
  }
  const [room, hall] = windows(field, [
    ['s097', 'night'],
    ['s093', 'night'],
  ])
  const [raise, ...extra] = recording.events.filter(
    (e) => e.kind === 'script-op' && (game ? e.ip === 13791 : e.op === 'setEntityLayer'),
  )
  assert(raise && !extra.length)
  const lift = hall.findIndex((q) => q.atMs >= raise.atMs)
  assert(lift > 0)
  const active = changesFor(ctx, { e1758: [true, false], e1759: [true, false] }, partyAtNight)
  const view = (trace, parts, scenes, submissions, visible) =>
    caveStage(
      { ...source, scenes, game, report: r, story: trace, submissions },
      trace,
      parts,
      sceneActors(scenes),
      visible,
    )
  const lower = view(story, [room, hall.slice(0, lift)], source.scenes, ctx.rows, active)
  const scenes = { ...source.scenes, s093: structuredClone(source.scenes.s093) }
  const flying = scenes.s093.eventObjects.find((a) => a.id === 1759)
  assert.equal(flying.sLayer, 0)
  assert.deepEqual(source.commands[13791].operands, [1760, 13, 0])
  flying.sLayer = 13
  const upper = view(story, [hall.slice(lift)], scenes, ctx.rows, active)
  const corridor = [...lower.rooms[1], ...upper.rooms[0]]
  const door = [1749, 1750, 1751, 1752, 1753, 1754, 1755, 1756].map((n) =>
    actorDraws(corridor, `e${n}`),
  )
  for (const [i, pose] of door.entries())
    assert(pose.length === 1 && pose[0][3] === Number(i < 2 || i === 4 || i === 5), `door ${i}`)
  const yue = actorDraws(corridor, 'e1758')
  assert.deepEqual(yue, [[736, 512, 'down', 0]])
  const thief = actorDraws(corridor, 'e1759')
  assert.deepEqual(thief, [
    [768, 528, 'left', 3],
    [768, 528, 'right', 9],
    [736, 512, 'right', 9],
    ...Array.from({ length: 10 }, (_, i) => [736 - i * 6, 512 - i * 12, 'down', 12]),
  ])
  const flight = changeRows(
    upper.rooms[0].flatMap(({ row }) =>
      row.cast.filter((a) => a.id === 'e1759' && a.frame === 12).map((a) => [row.atMs, a.position]),
    ),
    (q) => q[1],
  )
  const cries = recording.events.filter((q) => q.kind === 'sfx-request' && q.asset === 201)
  assert.equal(cries.length, 1)
  for (const [i, [time]] of flight.entries())
    assert(Math.abs(time - cries[0].atMs - 100 * i) < 110, 'thief flight cadence')
  const end = recording.events.find(
    (q) =>
      q.kind === 'script-op' &&
      (game ? q.ip === 13795 : q.op === 'setEntityState') &&
      q.atMs > raise.atMs,
  )
  assert(end && Math.abs(end.atMs - cries[0].atMs - 1200) < 110)
  if (fresh) {
    assert.deepEqual(interactiveRuns(fresh, game), [])
    const check = view(
      fresh,
      windows(reloaded, [['s093', 'night']]),
      source.scenes,
      reloaded,
      (id, row, pass) => active(id, row, pass, true),
    )
    for (const { row } of check.rooms[0]) assert(!row.slots.length && !row.marks.length)
  }
  const exit = compact(room, (row) => partyAt(row, [2]))
  const encounter = compact(
    hall.filter((q) => q.atMs < raise.atMs - 200),
    (row) => partyAt(row, [2]),
  )
  const joined = compact(
    hall.filter((q) => q.atMs >= raise.atMs - 200 && q.cast.some((a) => a.id === 'party-member-1')),
    (row) => partyAt(row, [7, 2]),
  )
  const following = [800, 528, 'left']
  const crossing = [[[768, 512, 'left'], following]]
  assert.deepEqual(joined, [
    [[784, 520, 'left'], following],
    ...crossing,
    [[752, 504, 'left'], following],
    [[752, 504, 'right'], following],
  ])
  return {
    fades,
    visible: [lower.visible, upper.visible],
    overlays: lower.overlays + upper.overlays,
    joined,
    shared: { exit, encounter, joined, door, yue, thief },
  }
}

export function inspectInn(ctx, source) {
  const { r, side, story, fresh, steps, rows, issue, recording } = ctx
  const game = r.engine === 'game'
  const lengths = steps.walks.map((q) => q.length)
  assert.deepEqual(lengths, [9, 24, ...(fresh ? [1] : [])])
  if (!game) for (const trace of [story, fresh].filter(Boolean)) verifyWorldCadence(trace)
  const calls = interactiveRuns(story, game)
  assert.deepEqual(
    calls.map((q) => (game ? [q.actor, q.ip] : [q.author?.entity, q.stage])),
    game
      ? [
          [1779, 13103],
          [1759, 13777],
          [1759, 13783],
        ]
      : [
          ['e1779', 'initial'],
          ['e1759', 'initial'],
        ],
  )
  const events = recording.events
  assert.deepEqual(
    events.filter((e) => e.kind === 'scene-route-trigger').map((q) => [q.owner, q.position]),
    [
      ['e1779', [45, 21, 0]],
      ['e1759', [59, 8, 0]],
    ],
  )
  assert.deepEqual(
    events.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    [
      ...restoreMusicEvents(r, 36),
      ['music-stop', 36],
      ['music-start', 38],
      ['music-start', 36],
    ].map((x) => [...x, 'running']),
  )
  const confirm = 'confirm the fully drawn story page'
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual(
    [...steps.delivered.keys()]
      .filter((e) => e.phase !== 'terminal-save' && e.phase !== 'story-battle')
      .map((q) => [q.phase, q.key, q.reason]),
    ['stop-her', ...Array(6).fill('after-escape')].map((p) => [
      p,
      game ? 'Space' : 'Enter',
      confirm,
    ]),
  )
  const battle = verifyThiefBattle(ctx, source, 'inn')
  const field = rows.filter((q) => !q.effects.battle)
  const pages = inspectStoryDialogue(
    field,
    r.pages,
    source.groups,
    source.commands,
    keys,
    r.engine,
    source.locale,
    issue,
  )
  assert.equal(checkTyping(field, source.groups, keys, source.commands, game, []).length, 7)
  const cast = hall(ctx, source, field)
  const witnesses = [
    witness(rows[0], r.markers.start, inn.startEvent),
    ...battle.witnesses,
    ...pages.map((p, i) => ({ id: `world-${i}`, frame: p.frame })),
    witness(rows.at(-1), r.markers.end, inn.endEvent),
  ].sort((a, b) => a.frame - b.frame)
  return {
    shared: {
      steps: lengths,
      pages: pages.map((p) => p.ids),
      cast: cast.shared,
      battle: battle.shared,
    },
    side: {
      ...side,
      steps: lengths,
      pages,
      cast,
      witnesses,
      battle: { ...battle.shared, ...battle.receipts },
    },
  }
}
export async function compareInn(game, reforge) {
  return compareSide(game, reforge, await innSource(), inspectInn)
}
