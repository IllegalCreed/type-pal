import assert from 'node:assert/strict'
import { trailCast } from './guiyin-hike-cast.mjs'
import {
  escorts,
  formation,
  notice,
  objectState,
  plainPages,
  result,
} from './mountain-dialogue.mjs'
import { auditField, fieldRecording, readMountainField } from './mountain-field-ledger.mjs'
import { sprite } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { checkInteractiveWaits } from './suzhou-dialogue-ink.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { compact, directions, renderPasses, sceneActors } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'
import { bridge, merchant, plank } from './yangzhou-merchant.mjs'
import { scouts, sword, unescorted } from './yangzhou-sword.mjs'

// Do not treat the temporary follower as a regular NPC. The party tap
// alone owns its asset and trail. The field clock owns the moving monsters.
function clocks(ctx, source, duels) {
  const { story, r, fresh, rows, reloaded } = ctx
  const sources = sceneActors(source.scenes)
  const views = (trace, frames) => {
    const pass = renderPasses(trace)
    const views = frames.filter((q) => q.lit).map((row) => ({ row, pass: pass(row) }))
    return [...Map.groupBy(views, (v) => v.pass.sceneVisit).values()]
  }
  const config = { ...source, story, game: r.engine === 'game', report: r }
  const restored = new Set(reloaded)
  const actors = new Set(['e1882', 'e1884', 'e1885', 'e1886', 'e1844', 'e1846', 'e1847'])
  const alive = (id, row) => {
    if (actors.has(id) || source.plan.fights.alreadyDefeated.includes(Number(id.slice(1))))
      return false
    if (duels.some((d) => d.id === id && (restored.has(row) || row.id > d.before))) return false
    return sources.get(row.world.scene).get(id).sState > 0
  }
  return trailCast(ctx, source, {
    config,
    sources,
    alive,
    fights: duels,
    rooms: views(story, rows),
    restored: fresh ? views(fresh, reloaded) : [],
  })
}

const draws = (rows, id) =>
  compact(
    rows.flatMap((q) => (q.lit ? q.cast.filter((x) => x.id === id) : [])),
    (p) => [...p.position, p.frame, p.asset],
  )
// L16416 etc. set the shared direction on Game even when targeting
// Yueru alone. Validate that register separately from both drawn poses.
function warningParty({ r, rows }, { spec, commands }, pages) {
  const game = r.engine === 'game'
  const solo = spec === unescorted
  const expected = [[6, 6, 6]]
  const commandsAt = [16416, 16418, 16434, 16449, 16454, ...(solo ? [] : [16480])]
  for (const ip of commandsAt) {
    const { opcode, operands } = commands[ip]
    const [dir, offset, member] = operands
    assert(opcode === 21 && offset === 0 && [0, 1].includes(member))
    const next = [...expected.at(-1)]
    next[member + 1] = dir * 3
    next[0] = game ? dir * 3 : next[1]
    expected.push(next)
  }
  const moment = rows.filter((q) => q.lit && sprite(q, 'party')?.position.join() === '1792,1200')
  // The scouts arrive on the other foot. Read the last three displacements,
  // then require the fourth stride up to the first answer, never beyond it.
  const previous = compact(
    rows.filter((q) => q.lit && q.id < moment[0].id),
    (q) => [...sprite(q, 'party').position, sprite(q, 'party').frame],
  ).slice(-3)
  const offset = cycle.findIndex((_, i) =>
    previous.every(
      ([x, y, f], j) => x === 1744 + j * 16 && y === 1224 - j * 8 && f === 6 + cycle[(i + j) % 4],
    ),
  )
  assert(offset >= 0, 'incomplete approach to sword warning')
  assert.deepEqual([commands[16396].opcode, commands[16396].operands], [5, [0, 0, 65535]])
  const arrival = 6 + cycle[(offset + 3) % 4]
  const first = pages.at(solo ? -16 : -24)
  const poses = new Map()
  const seen = compact(moment, (q) => {
    const captain = sprite(q, 'party')
    const other = sprite(q, 'party-member-1')
    assert.deepEqual(
      [captain.asset, other.asset, other.position, other.facing],
      [2, 7, [1744, 1224], directions[Math.floor(other.frame / 3)]],
    )
    if (q.atMs <= first.confirmedAtMs) {
      assert.deepEqual(
        [captain.facing, captain.frame, other.frame],
        ['up', arrival, arrival],
        'last stride before L16396',
      )
      return [6, 6, 6]
    }
    const leaderFace = directions[Math.floor(captain.frame / 3)]
    poses.set(q, leaderFace)
    return [directions.indexOf(captain.facing) * 3, captain.frame, other.frame]
  })
  const cleared = moment.find((q) => q.atMs > first.confirmedAtMs)
  assert.deepEqual(
    ['party', 'party-member-1'].map((id) => sprite(cleared, id).frame),
    [6, 6],
    'settle both actors on L16396',
  )
  assert.deepEqual(seen, expected, 'sword warning: direction register and drawn frames')
  return (q) =>
    poses.has(q)
      ? partyAt({
          ...q,
          cast: q.cast.map((a) => (a.id === 'party' ? { ...a, facing: poses.get(q) } : a)),
        })
      : partyAt(q)
}
// Compare the original trigger's own waits with completed world ticks
// and the Reforge registrations with the first clock that can release them.
function fieldWaits({ r, story }, { commands }, actor, waits) {
  const beats = waits.map((ip) => {
    const { opcode, operands } = commands[ip]
    assert.equal(opcode, 9)
    return operands[0]
  })
  if (r.engine === 'game') {
    const samples = story.causes.filter(
      (q) => waits.includes(q.ip) && ['wait-start', 'wait-end'].includes(q.phase),
    )
    assert.equal(new Set(samples.map((q) => q.runId)).size, 1)
    assert.deepEqual(
      samples.map((q) => [q.ip, q.phase]),
      waits.flatMap((ip) => [
        [ip, 'wait-start'],
        [ip, 'wait-end'],
      ]),
    )
    assert.deepEqual(
      beats.map((_, i) => samples[2 * i + 1].tick - samples[2 * i].tick),
      beats,
    )
  } else {
    const [run, extra] = story.causes.filter(
      (q) => q.phase === 'run-started' && q.self?.entity === actor && q.timing === 'interactive',
    )
    assert(run && !extra)
    checkInteractiveWaits(story, [[run, beats]])
  }
  return beats
}
function inspectWarning(ctx, source, pages) {
  const { spec } = source
  const { original, save, rows } = ctx
  const before = JSON.parse(original),
    solo = spec === unescorted
  const flag = (s, n, d) => objectState(s, 's102', n, d)
  // L16474 skips the fare negotiation, but L43505 retires the waiting
  // scholar even if he never joined.
  assert.deepEqual(
    [source.commands[43505].opcode, source.commands[43505].operands],
    [73, [1883, 0, 0]],
  )
  assert.deepEqual(
    [escorts(before), escorts(save), flag(before, 1882, 2), flag(save, 1882, 2)],
    [solo ? [] : [82], [], solo ? 2 : 0, 0],
  )
  assert.deepEqual(
    [flag(before, 1883, 1), flag(save, 1883, 1), flag(before, 1884, 0), flag(save, 1884, 0)],
    [1, 0, 0, 1],
  )
  const flight = draws(rows, 'e1884')
  // L16512–16522: twelve drops, switch poses, accelerate horizontally
  // and keep moving at 16 pixels per beat until the last visible draw.
  assert.deepEqual(flight, [
    ...Array.from({ length: 12 }, (_, i) => [1840, 1088 + 8 * i, 0, 444]),
    ...[0, 1, 5, 11, 19, 31, 47, 63, 79, 95, 111, 127].map((dx) => [1840 + dx, 1176, 1, 444]),
  ])
  const beats = fieldWaits(ctx, source, 'e1883', [16392, 16415, 16417, 16419])
  const landed = rows.find((q) => sprite(q, 'e1884')?.position[1] === 1176)
  const opening = rows.find((q) => sprite(q, 'e1884') && q.slots.length)
  assert(
    landed && opening && landed.id <= opening.id && opening.id <= pages.at(solo ? -16 : -24).frame,
    'speech before landing',
  )
  assert(!sprite(rows.at(-1), 'e1884'))
  const hire = rows.filter((q) => q.lit && sprite(q, 'follower-0'))
  if (solo) assert.equal(hire.length, 0)
  else {
    assert(hire.length && hire.every((q) => sprite(q, 'follower-0').asset === 82))
    assert(hire.at(-1).atMs >= pages.at(-3).atMs && hire.at(-1).atMs < pages.at(-2).atMs)
    assert(rows.some((q) => q.black && q.atMs >= pages.at(-3).atMs && q.atMs <= pages.at(-2).atMs))
  }
  if (spec === scouts)
    for (const [id, asset] of [
      ['e1886', 343],
      ['e1885', 402],
    ])
      assert(draws(rows, id).some((x) => x[3] === asset))
  return { flight, beats, follower: solo ? null : 82 }
}

// Both blocked moves are 0x7c. The source's parity gate may change the
// first eligible tick. Once in motion every other tick must hold its pose.
function retreat(ctx, source, woman) {
  const { story, r, rows } = ctx
  const game = r.engine === 'game'
  const beats = fieldWaits(ctx, source, 'e1846', [21315, 21317, 21340])
  const expected = [
    [848, 904, 0, 19],
    [848, 904, 9, 19],
    [848, 904, 6, 19],
  ]
  let offset = 0
  for (const [ip, steps] of [
    [21373, 12],
    [21376, 4],
  ]) {
    assert.equal(source.commands[ip].opcode, 124)
    if (offset) expected.push([944, 856, 9, 19], [944, 856, 6, 19])
    for (let i = 1; i <= steps; i++) {
      offset++
      expected.push([848 + 8 * offset, 904 - 4 * offset, [7, 6, 8, 6][(i - 1) % 4], 19])
    }
  }
  assert.deepEqual(woman, expected, 'e1847 poses')
  const moves = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.scene === 's101' &&
      e.id === 'e1847' &&
      e.before?.visible &&
      e.state.visible &&
      (e.before.position[0] !== e.state.position[0] ||
        e.before.position[1] !== e.state.position[1]),
  )
  assert.equal(moves.length, 16)
  const stride = moves.map((e, i) => {
    const a = e.state.position
    const xy = game ? a.slice(0, 2) : [16 * (a[0] - a[1]), 8 * (a[0] + a[1])]
    assert.deepEqual(xy, [856 + 8 * i, 900 - 4 * i])
    if (!i || i === 12) return 0
    assert.equal(e.tick - moves[i - 1].tick, 2, `e1847 move ${i + 1}`)
    return 2
  })
  const present = rows.filter((q) => q.cast.some((a) => a.id === 'e1847'))
  assert.equal(present.at(-1).id - present[0].id + 1, present.length, 'interrupted retreat')
  assert(!present.some((q) => q.cast.some((a) => a.id === 'e1846')), 'duplicate woman')
  for (const first of [0, 12]) {
    const exit = first ? 15 : 11
    const walking = present.filter((q) => q.atMs >= moves[first].atMs && q.atMs <= moves[exit].atMs)
    assert(
      walking.length && walking.every((q) => !q.slots.length && !q.marks.length),
      'stale page during walk',
    )
  }
  return { beats, stride }
}

function visits(ctx, source, pages) {
  const { spec } = source
  const { rows, r, save, original } = ctx
  if (spec.start.scene === 's102') return inspectWarning(ctx, source, pages)
  if (spec === merchant) {
    assert(!r.beforeSearch.inventory['271'])
    assert.deepEqual(r.after, {
      ...r.beforeSearch,
      inventory: { ...r.beforeSearch.inventory, 271: 1 },
    })
    assert.deepEqual([source.commands[15793].op, source.commands[15793].itemId], ['giveItem', 271])
    assert.equal(pages[3].ids[0], 'dlg.5423')
    assert.deepEqual(draws(rows, 'e1844'), [[928, 1552, 0, 387]])
    return { item: '271', issued: 1 }
  }
  if (spec === plank) {
    assert.deepEqual(
      [objectState(JSON.parse(original), 's101', 1845, 1), objectState(save, 's101', 1845, 1)],
      [1, 0],
    )
    return { plank: 0 }
  }
  assert.equal(spec, bridge)
  const approach = pages[0].cast.find((a) => a.id === 'party')
  assert.deepEqual(approach.position, [816, 888])
  const initial = draws(rows, 'e1846'),
    woman = draws(rows, 'e1847')
  assert.deepEqual(initial, [[848, 904, 0, 145]])
  assert.deepEqual([objectState(save, 's101', 1846, 2), objectState(save, 's101', 1847, 0)], [0, 0])
  return { initial, woman, ...retreat(ctx, source, woman) }
}

function inspect(ctx, source) {
  const { spec, groups } = source
  const { rows, r } = ctx
  const { encounters, duels, music, gains, battle, hidden, witnesses } = auditField(ctx, source)
  const fg = rows.filter((q) => !q.effects.battle && !hidden.has(q))
  const text = groups.filter((g) => g.slot !== 'narration')
  const bare = fg.filter((q) => !q.slots.some((s) => s.slot === 'narration'))
  const escort = spec === sword || spec === scouts
  const pages = plainPages(ctx, source, bare, text, {
    heldAfter: escort ? [text.length - 2] : [],
    nextNotice:
      spec === merchant && groups.at(-1).slot === 'narration'
        ? fg.find((q) => q.slots.some((s) => s.slot === 'narration'))
        : undefined,
  })
  if (spec === merchant) pages.splice(3, 0, notice(ctx, groups[3]))
  assert.equal(pages.length, groups.length)
  const actor = visits(ctx, source, pages)
  const cast = clocks(ctx, source, duels)
  let fades = []
  if (spec === bridge) {
    fades = caveTransfers(
      { game: r.engine === 'game', commands: source.commands },
      rows.filter((q) => q.lit || !hidden.has(q)),
      ['s101', 's103'],
      [[21395, [912, 872]]],
    ).fades
    witnesses.push({ id: 'first-cave-reveal', frame: fades[0].firstLight })
  }
  const party = spec.start.scene === 's102' ? warningParty(ctx, source, pages) : partyAt
  const paths = formation(ctx, spec, { party, track: (q) => (q.world.scene === 's103' ? 36 : 35) })
  return result(
    ctx,
    spec,
    pages,
    { actor, formation: paths, gains, encounters, music },
    { state: gains, battle, cast, fades, music },
    witnesses,
  )
}

async function compare(spec, game, reforge) {
  const source = await readMountainField(spec)
  return compareSuzhouPair(
    spec.fragment,
    game,
    reforge,
    source,
    async (file, engine, src, findings) =>
      inspect(await fieldRecording(file, engine, src, findings), src),
  )
}
export const compareSword = (g, r) => compare(sword, g, r)
export const compareScouts = (g, r) => compare(scouts, g, r)
export const compareUnescorted = (g, r) => compare(unescorted, g, r)
export const compareMerchant = (g, r) => compare(merchant, g, r)
export const comparePlank = (g, r) => compare(plank, g, r)
export const compareBridge = (g, r) => compare(bridge, g, r)
