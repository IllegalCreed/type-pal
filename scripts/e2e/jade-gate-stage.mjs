import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { checkGateBackground } from './jade-gate-background.mjs'
import { JADE_BEATS, JADE_ROUTE, TEMPLE_PATH } from './jade-gate-route.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, cameraAt, sprite } from './story-world-frames.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { compact, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'

function dialogue({ r, rows, issue, steps }, { commands, groups, locale }) {
  const reason = 'confirm the fully drawn story page'
  const keys = presses(r, steps.delivered, reason)
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, JADE_BEATS.length, r.battlePages],
    [26, 26, 26, 26, []],
  )
  assert.deepEqual(
    r.pages.map((p) => p.id),
    r.actions.filter((a) => a.reason === reason).map((a) => a.phase),
  )
  const pages = inspectStoryDialogue(rows, r.pages, groups, commands, keys, r.engine, locale, issue)
  const first = checkTyping(rows, groups, keys, commands, r.engine === 'game', [])
  assert.equal(first.length, 26)
  // A zero means an in-place page turn. null separates two interactions.
  const pauses = [
    null,
    1,
    0,
    null,
    1,
    1,
    1,
    1,
    1,
    null,
    0,
    2,
    2,
    12,
    1,
    0,
    11,
    0,
    1,
    1,
    2,
    10,
    1,
    1,
    1,
    1,
  ]
  for (const [i, f] of first.entries()) {
    const key = groups[i].rows[0].id
    const at = i < 3 ? [928, 624] : i < 9 ? [1248, 1792] : [1040, 1128]
    const visible = rows.filter((q) => q.id >= f.id && q.atMs < keys[i].atMs)
    assert(
      visible.some((q) => q.id === pages[i].frame),
      key,
    )
    if (r.profile === 'capture') assert(keys[i].atMs - r.markers.start.atMs >= JADE_BEATS[i] * 100)
    for (const q of visible) {
      assert(q.lit && !q.fading && !q.backdropBlack, key)
      assert.deepEqual([q.world.scene, q.world.camera], [groups[i].scene, cameraAt(at)], key)
      if (i >= 3 && i < 9) {
        const monk = sprite(q, 'e939')
        assert.deepEqual([monk?.position, monk?.frame], [[1216, 1808], 6], key)
      }
    }
    if (pauses[i] === null) continue
    const gap = rows.filter((q) => q.atMs >= keys[i - 1].atMs && q.id < f.id)
    if (!pauses[i]) {
      assert(
        gap.every((q) => q.slots.length && !q.fading),
        key,
      )
      continue
    }
    assert(
      gap.length &&
        gap.every(
          (q) => !q.slots.length && !q.marks.length && !q.dialogueWait && q.lit && !q.fading,
        ),
      key,
    )
    assert(
      Math.abs(f.atMs - gap[0].atMs - pauses[i] * 100) < 50,
      `${key} gap ${f.atMs - gap[0].atMs}`,
    )
  }
  return { pages, first }
}

const lane = (x) => [x, 1104 - (x - 1088) / 2]
const crew = ['party', 'party-member-1', 'party-member-2']
function staging(ctx, first, exit) {
  const { story, r, rows } = ctx
  const game = r.engine === 'game'
  const walk = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
  const out = walk(20, (i) => [1094 + i * 6, [7, 6, 8, 6][i % 4]])
  const back = walk(8, (i) => [1200 - i * 16, [1, 0, 2, 0][i % 4]])
  const positions = compact(
    story.events.filter((e) => e.kind === 'actor' && e.id === 'e938' && e.state),
    (e) => pixel(e.state.position, game),
  )
  const journey = [...[...out, [1216]].map(([x]) => lane(x))]
  assert.deepEqual(
    positions,
    [lane(1088), ...journey, ...back.map(([x]) => lane(x)), ...journey],
    'both trips including the last clipped step',
  )
  const scene = rows.filter((f) => f.lit && f.world.scene === 's056')
  const monk = compact(scene, (row) => {
    const a = sprite(row, 'e938')
    if (!a) return null
    assert.deepEqual(a.position, lane(a.position[0]))
    return [a.position[0], a.frame]
  })
  assert.deepEqual(
    monk,
    [
      null,
      [1088, 0],
      [1088, 9],
      [1088, 6],
      [1088, 9],
      [1088, 0],
      ...out,
      null,
      ...back,
      [1088, 3],
      ...out,
      null,
    ],
    'Zhize visible changes',
  )
  const stationary = scene.filter((q) => q.id >= first[9].id)
  const turns = compact(stationary, (row) => {
    const trio = crew.map((id) => sprite(row, id))
    assert.deepEqual(
      trio.map((a) => [a.position, a.asset]),
      [
        [[1040, 1128], 2],
        [[992, 1152], 3],
        [[1024, 1152], 7],
      ],
    )
    return trio.map((a) => a.frame).join('')
  })
  assert.deepEqual(turns, [
    '666',
    '336',
    '036',
    '066',
    '096',
    '006',
    '096',
    '093',
    '063',
    '663',
    '666',
  ])
  const points = [
    '666',
    '666',
    '666',
    '666',
    '336',
    '036',
    '036',
    '006',
    '006',
    '096',
    '093',
    '063',
    '663',
    '663',
    '663',
    '666',
    '666',
  ]
  for (const [i, pose] of points.entries()) {
    const page = i + 9
    const expected =
      i === 4
        ? [1160, 6]
        : i === 5 || i === 6
          ? [1166, 7]
          : i >= 7 && i <= 11
            ? null
            : [1088, i === 2 ? 6 : 0]
    for (const q of stationary) {
      if (q.id < first[page].id || q.id > r.pages[page].sampledFrame) continue
      const actor = sprite(q, 'e938')
      assert.deepEqual(
        [
          actor ? [actor.position[0], actor.frame] : null,
          crew.map((id) => sprite(q, id).frame).join(''),
        ],
        [expected, pose],
        `gate at ${q.id}`,
      )
    }
  }
  const { control, end } = r.markers
  assert(control.atMs < exit.atMs && exit.atMs <= end.atMs, 'save before retirement')
  assert(!sprite(rows.at(-1), 'e938'))
  return { monk, turns }
}
function audio({ r, recording, rows }, fights) {
  const game = r.engine === 'game',
    live = r.mode === 'continuous'
  const events = recording.events
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  const music = [55, 78, 40, 3, 78, 40, 3, 78, 10]
  const sequence = [
    ...(game && !live ? [4, -4] : []),
    ...(live ? [] : [55]),
    78,
    -78,
    40,
    3,
    78,
    -78,
    40,
    3,
    78,
    10,
  ]
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    sequence.map((t) => [t < 0 ? 'music-stop' : 'music-start', Math.abs(t), 'running']),
  )
  const touches = events.filter((e) => e.kind === 'cave-audio-gesture')
  assert.deepEqual(
    touches.map((e) => e.trusted),
    game || live ? [] : [true],
  )
  if (!live) {
    const move = rows.find((q) => q.lit && sprite(q).position[0] !== 1424)
    assert(tracks[game ? 2 : 0].atMs < move.atMs)
    if (!game) assert(touches[0].atMs < move.atMs)
  }
  const at = (id) => rows[id - rows[0].id].atMs
  for (const [i, f] of fights.entries()) {
    const [off, start, win, back] = tracks.slice(-9 + i * 4)
    assert(
      at(f.before - 1) < off.atMs &&
        off.atMs <= at(f.entry) &&
        off.atMs < start.atMs &&
        start.atMs <= r.encounters[i].menu &&
        r.encounters[i].menu < win.atMs &&
        win.atMs < back.atMs &&
        back.atMs < at(f.firstLight),
      f.id,
    )
  }
  for (const e of events.filter((e) => e.kind === 'sfx-request' || e.kind === 'sfx-start'))
    assert(fights.some((f) => at(f.entry) <= e.atMs && e.atMs < at(f.closing)))
  const visible = rows.filter((q) => q.lit && !q.fading)
  for (const q of visible)
    assert.equal(
      asset(q.effects.music),
      q.world.scene === 's056' ? 10 : q.world.scene === 's054' ? 78 : 55,
      `music at ${q.id}`,
    )
  return music
}
export function gateStage(ctx, source) {
  const { story, fresh, rows, reloaded, r, recording } = ctx
  const game = r.engine === 'game',
    config = { ...source, game, report: r, story },
    sources = sceneActors(source.scenes)
  const { fights, hidden } = caveBattles(config, rows, recording.events, sources)
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  const scenes = TEMPLE_PATH.map((id) => [id, 'day'])
  windows(field, scenes)
  const ports = [9773, 9709, 9713, 9697].map((ip, i) => [
    ip,
    fixedRoutePlan('game', JADE_ROUTE[[0, 1, 3, 4][i]]).steps.at(-1).to,
  ])
  const { fades, masked } = caveTransfers(config, field, TEMPLE_PATH, ports)
  for (const q of field) {
    exposure(q, game)
    if (!masked.has(q) && !hidden.has(q))
      assert(q.lit && !q.fading && !q.backdropBlack, `darkness at ${q.id}`)
  }
  const exit = story.events.find(
    (e) => e.kind === 'actor' && e.id === 'e938' && e.state?.state === 0 && !e.state.visible,
  )
  assert(exit)
  const active = (id, row, pass) => {
    if (['e904', 'e909', 'e819', 'e830', 'e887', 'e814', 'e815'].includes(id)) return false
    if (id === 'e938') return pass.order < exit.order
    const battle = fights.find((f) => f.id === id)
    if (battle) return row.id <= battle.before
  }
  // A fully black first map submission already arms the foreground reveal.
  // Include its actual layer owners in the history before checking first light.
  const submitted = TEMPLE_PATH.map((id) =>
    rows.filter((q) => q.painted && !q.effects.battle && q.world?.scene === id),
  )
  const stage = caveStage(config, story, submitted, sources, active)
  const rooms = stage.rooms.map((rr) => rr.filter(({ row }) => row.lit))
  const restoredRooms = fresh
    ? caveStage(config, fresh, windows(reloaded, [['s056', 'day']]), sources, (id) =>
        id === 'e938' ? false : undefined,
      ).rooms
    : []
  for (const row of reloaded) {
    assert(
      row.lit &&
        !row.fading &&
        !row.backdropBlack &&
        !row.slots.length &&
        !row.marks.length &&
        !sprite(row, 'e938'),
    )
    exposure(row, game)
    assert.equal(asset(row.effects.music), 10)
  }
  const background = checkGateBackground({ ctx, source, rooms, restoredRooms, fights })
  const { pages, first } = dialogue(ctx, source)
  const acted = staging(ctx, first, exit)
  const music = audio(ctx, fights)
  const witnesses = [
    witness(rows[0], r.markers.start, 'han-family-trio-control'),
    ...fades.map((f, i) => ({ id: `reveal-${i + 1}`, frame: f.firstLight })),
    ...fights.flatMap((f) => [
      { id: `contact-${f.id}`, frame: f.before },
      { id: `return-${f.id}`, frame: f.firstLight },
    ]),
    ...pages.map((p) => ({ id: `page-${p.ids[0]}`, frame: p.frame })),
    witness(rows.at(-1), r.markers.end, 'jade-gate-control'),
  ]
  return {
    pages,
    music,
    witnesses,
    shared: acted,
    cast: { background, visible: stage.visible, overlays: stage.overlays, fades },
    rooms,
    restoredRooms,
    fights,
    ports,
  }
}
