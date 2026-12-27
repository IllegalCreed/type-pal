import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { compareSide } from './baihe-side-evidence.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, foot, hasInk, sprite } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows, compact, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { eavesAudio } from './yangzhou-eaves.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { roof } from './yangzhou-roof.mjs'
import { verifyThiefBattle } from './yangzhou-thief-compare.mjs'

const visits = ['s098', 's085', 's098', 's086']
const night = [117, 229, 255]
const day = [255, 255, 255]
const lane = ['lin-yueru', 'li-xiaoyao']
const questions = 'confirm the fully drawn story page'

function pathway(ctx, source) {
  const { r, rows, story, fresh, steps, reloaded, recording } = ctx,
    game = r.engine === 'game'
  if (!game) for (const trace of [story, fresh].filter(Boolean)) verifyWorldCadence(trace)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  assert.deepEqual(
    steps.walks.map((q) => q.length),
    [9, 51, 9, 56, ...(fresh ? [1] : [])],
  )
  const calls = interactiveRuns(story, game)
  assert.deepEqual(
    calls.map((q) => (game ? [q.actor, q.ip] : [q.author?.entity, q.stage])),
    game
      ? [
          [1791, 13163],
          [null, 13868],
          [1621, 13155],
          [1793, 13171],
          [null, 13868],
          [1629, 13834],
          [1629, 13839],
        ]
      : [
          ['e1791', 'initial'],
          [undefined, 'entered'],
          ['e1621', 'initial'],
          ['e1793', 'initial'],
          [undefined, 'initial'],
          ['e1629', 'initial'],
        ],
  )
  const contacts = recording.events.filter((q) => q.kind === 'scene-route-trigger')
  assert.deepEqual(
    contacts.map((q) => [q.scene, q.owner, q.position]),
    [
      ['s098', 'e1791', [74, -5, 0]],
      ['s085', 'e1621', [76, -38, 0]],
      ['s098', 'e1793', [82, 46, 0]],
      ['s086', 'e1629', [55, -23, 0]],
    ],
  )
  const field = rows.filter((q) => !q.effects.battle)
  const { fades, masked } = caveTransfers({ game, commands: source.commands }, field, visits, [
    [13164, foot([74, -5])],
    [13156, foot([76, -38])],
    [13172, foot([82, 46])],
  ])
  for (const row of [...field, ...reloaded]) {
    assert.equal(dialogueCursorIssue(row, row.marks), null)
    if (!masked.has(row))
      assert(row.lit && !row.backdropBlack && !row.fading, `unexpected dark field ${row.id}`)
    const fx = row.effects
    assert(!row.cinematic && !fx.dither && !fx.wave && !fx.shake && !fx.battle)
    if (!row.lit) continue
    const dark = row.world.ambience === 'night'
    if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, dark])
    else if (dark) assert.deepEqual(fx.tint, night)
  }
  const pieces = windows(field, [...visits.map((scene) => [scene, 'night']), ['s086', 'day']])
  const sources = sceneActors(source.scenes),
    config = { ...source, game, story, report: r, submissions: rows }
  const active = changesFor(ctx, { e1629: [true, false] }, (id) =>
    id === 'e1630' ? true : undefined,
  )
  const stage = caveStage(config, story, pieces, sources, active)
  if (fresh)
    caveStage(
      { ...config, story: fresh, submissions: reloaded },
      fresh,
      windows(reloaded, [['s086', 'day']]),
      sources,
      (id, row, pass) => active(id, row, pass, true),
    )
  for (const q of reloaded) {
    assert(!hasInk(q) && !q.dialogueWait && asset(q.effects.music) === 54)
    if (!game) assert.deepEqual(q.effects.tint, day)
  }
  const eaves = stage.rooms[1]
  const parked = compact(eaves, ({ pass }) => {
    const p = pass.actors.get('e1622')
    return [...pixel(p.position, game), p.facing]
  })
  assert.deepEqual(parked, [[1136, 360, 'down']])
  assert.deepEqual(actorDraws(eaves, 'e1622'), [[1136, 360, 'down', 16]])
  const input = [...steps.delivered.keys()].filter(
    (a) => !['story-battle', 'terminal-save'].includes(a.phase),
  )
  assert.deepEqual(
    input.map((a) => [a.phase, a.key, a.reason]),
    ['cornered-at-night', 'daybreak', 'daybreak'].map((p) => [
      p,
      game ? 'Space' : 'Enter',
      questions,
    ]),
  )
  const keys = presses(r, steps.delivered, questions)
  assert.deepEqual([keys.length, r.pages.length, source.groups.length], [3, 3, 3])
  const pages = inspectStoryDialogue(
    field,
    r.pages,
    source.groups,
    source.commands,
    keys,
    r.engine,
    source.locale,
    ctx.issue,
  )
  const ink = checkTyping(field, source.groups, keys, source.commands, game, [])
  assert.equal(ink.length, 3)
  const release = rows[1 + rows.findLastIndex((q) => q.effects.battle)]
  const approach = pieces[3].filter((q) => q.id < release.id)
  const party = [...pieces.slice(0, 3), approach].map((room) =>
    compact(room, (q) => partyAt(q, [7, 2])),
  )
  if (fresh) party.push(compact(reloaded, (q) => partyAt(q)))
  return { field, stage, pages, ink, keys, fades, party, release, approach }
}

function daylight(ctx, view) {
  const { recording, r } = ctx,
    game = r.engine === 'game'
  const { release, approach, stage, ink } = view
  const at = approach.find((q) => sprite(q, 'e1629')?.frame === 3)
  for (const [q, prior] of [
    [at, true],
    [release, false],
  ]) {
    assert.deepEqual(q.world.camera, [1088, 144])
    assert.equal(q.world.ambience, 'night')
    assert.deepEqual(partyAt(q, prior ? [7, 2] : [2, 7]), [
      [1248, 256, 'right'],
      prior ? [1200, 232, 'right'] : [1232, 248, 'right'],
    ])
    assert.deepEqual([sprite(q).frame, sprite(q, 'party-member-1').frame], [9, 9])
    for (const [id, pose] of [
      ['e1629', [1296, 280, 'left', 3]],
      ['e1630', [1312, 272, 'down', 0]],
    ]) {
      const a = sprite(q, id)
      assert.deepEqual([...a.position, a.facing, a.frame], pose)
    }
  }
  const toggle = recording.events.filter(
    (q) => q.kind === 'script-op' && (game ? q.ip === 13843 : q.op === 'toggleDayNight'),
  )
  assert.equal(toggle.length, 1)
  const start = toggle[0]
  assert(release.atMs < start.atMs && Math.abs(start.atMs - release.atMs - 100) < 70)
  const light = stage.rooms[4].map((v) => v.row)
  const dawn = light.filter((q) => q.id < ink[1].id)
  assert(dawn.length > 1 && dawn.every((q) => !hasInk(q) && !q.dialogueWait))
  const ms = ink[1].atMs - start.atMs
  assert(ms >= 775 && ms <= 1050, `L13843 daylight duration ${ms}`)
  const total = (q) => q.image.luma.reduce((x, y) => x + y)
  assert(total(dawn.at(-1)) > total(release))
  if (game) assert(dawn.every((q) => q.effects.caller === 13843))
  else
    for (const q of light) {
      if (q.id >= ink[1].id) assert.deepEqual(q.effects.tint, day)
      else {
        const f = Math.min(1, Math.max(0, (q.atMs - start.atMs) / 800))
        for (const [i, value] of q.effects.tint.entries())
          assert(Math.abs(value - (night[i] + (255 - night[i]) * f)) < 12)
      }
    }
  assert(
    at && !hasInk(at) && asset(at.effects.music) === 36,
    'missing visible turn before stopMusic',
  )
  assert(Math.abs(ink[0].atMs - at.atMs - 100) < 75)
  return { contact: at.id, night: release.id, dawn: dawn[0].id, day: ink[1].id, ms }
}

// L13860 completes the third rightward step on the same tick that
// L13861 takes the first southward step.
// The follower is three footprints behind and still crosses the corner.
function rooftopEscape(ctx, source, view) {
  const { commands } = source,
    op = script(commands)
  const { keys, ink, stage } = view
  const second = keys[1],
    last = ink[2]
  assert.deepEqual(destination(op(13840, 70)), [1248, 256])
  assert.deepEqual(
    [destination(op(13860, 123)), destination(op(13861, 123))],
    [
      [1296, 280],
      [1120, 368],
    ],
  )
  assert.deepEqual(destination(op(13870, 130)), [1104, 376])
  assert.deepEqual([op(13871, 20)[0], op(13872, 71)[0], op(13880, 73)], [13, 45, [-1, 0, 0]])
  const rows = stage.rooms[4]
    .map((p) => p.row)
    .filter((q) => q.atMs >= second.atMs && q.id < last.id)
  assert(rows.length && rows.every((q) => !hasInk(q) && !q.dialogueWait))
  const pose = (q) => {
    const a = sprite(q, 'e1629')
    return [a && [...a.position, a.facing, a.frame], ...partyAt(q)]
  }
  const beats = changeRows(rows, pose)
  const route = beats.map(pose)
  const footstep = (n) =>
    n <= 3 ? [1248 + n * 16, 256 + n * 8, 'right'] : [1296 - (n - 3) * 16, 256 + n * 8, 'down']
  const expected = []
  let [x, y] = [1296, 280]
  for (let step = 0; step <= 22; step++) {
    if (step > 0 && step <= 12) {
      x -= 16
      y += 8
    }
    if (step > 14 && step <= 21) {
      const [id, dx, dy] = op(13873 + step - 15, 125)
      assert.equal(id, -1)
      x += dx
      y += dy
    }
    const movement =
      step === 0
        ? [x, y, 'left', 3]
        : step === 22
          ? undefined
          : [x, y, 'down', step <= 12 ? [0, 1, 0, 2][step % 4] : 13]
    const n = Math.min(14, Math.max(0, step - 2 + Number(step >= 5)))
    expected.push([movement, footstep(n), footstep(Math.max(-1, n - 3))])
  }
  assert.deepEqual(route, expected)
  const phase = sprite(beats[3]).frame % 3
  assert([1, 2].includes(phase))
  for (const [i, q] of beats.entries()) {
    if (i) assert(Math.abs(q.atMs - beats[i - 1].atMs - 100) < 75, `escape cadence ${i}`)
    const moving = i >= 3 && i <= 13 && i % 2 === 1
    const local = moving ? (i === 3 || i % 4 === 1 ? phase : 3 - phase) : 0
    assert.deepEqual([sprite(q).frame % 3, sprite(q, 'party-member-1').frame % 3], [local, local])
  }
  assert(Math.abs(last.atMs - beats.at(-1).atMs - 100) < 75)
  const jump = ctx.recording.events.filter((q) => q.kind === 'sfx-start' && q.asset === 45)
  assert.equal(jump.length, 1)
  assert(beats[13].atMs < jump[0].atMs && jump[0].atMs < beats[15].atMs)
  return { route, phase, frames: beats.map((q) => q.id), jump: jump[0].cue }
}

function soundtrack(ctx, view, battle, { ambient, emitted }) {
  const { r, recording } = ctx
  const of = (kind) => recording.events.filter((q) => q.kind === kind)
  const prefix = restoreMusicEvents(r, 36)
  const music = recording.events.filter((e) => e.kind.startsWith('music-'))
  const played = [
    ['music-stop', 36],
    ['music-start', 48],
    ['music-start', 2],
    ['music-stop', 2],
    ['music-start', 54],
  ]
  assert.deepEqual(
    music.map((q) => [q.kind, q.track, q.context]),
    [...prefix, ...played].map((q) => [...q, 'running']),
  )
  const [stop, enter, win, quiet, returning] = music.slice(prefix.length)
  assert(battle.trigger.order < stop.order && stop.order < battle.call.order)
  assert(battle.entry.order < enter.order && enter.order < battle.menu.order)
  assert(of('story-victory-applied')[0].order < win.order && win.order < battle.finished.order)
  assert(battle.finished.order < quiet.order && quiet.atMs <= view.release.atMs + 50)
  assert(
    view.keys.at(-1).atMs < returning.atMs && Math.abs(returning.atMs - battle.control.atMs) < 75,
  )
  assert.deepEqual(
    of('cave-audio-gesture').map((q) => q.trusted),
    r.engine === 'game' || !ctx.fresh ? [] : [true],
  )
  assert.deepEqual(
    of('sfx-request')
      .filter((q) => !ambient.has(q.cue))
      .map((q) => q.asset),
    [...battle.shared.sounds, 45],
  )
  assert.deepEqual(
    compact(
      view.field.filter((q) => q.lit),
      (q) => asset(q.effects.music) ?? 0,
    ),
    [36, 0, 54],
  )
  return { played, emitted }
}
function state(ctx, source, battle) {
  const { save, r } = ctx,
    gs = save.gs,
    world = save.world
  const start = JSON.parse(ctx.original)
  assert.deepEqual(stock(save), stock(start))
  assert.deepEqual([r.before.party, r.after.party], [lane, lane.toReversed()])
  assert.deepEqual(r.before.inventory, r.after.inventory)
  assert.equal(r.after.money, battle.shared.money)
  assert.equal(gs?.dwCash ?? world.money, battle.shared.money)
  const op = script(source.commands)
  assert.deepEqual(
    [op(13848, 154), op(13855, 37)],
    [
      [1638, 1645, 0],
      [1741, 14331, 0],
    ],
  )
  const flag = (scene, i) =>
    gs ? gs.allEventObjects[i].sState : world.script.entityState[scene][`e${i}`]
  for (const [s, n, val] of [
    ['s086', 1629, 0],
    ['s086', 1630, 2],
    ['s093', 1741, 0],
    ['s093', 1740, 2],
    ['s095', 1764, 2],
    ['s093', 1745, 2],
    ['s093', 1746, 2],
    ...Array.from({ length: 8 }, (_, i) => ['s087', 1637 + i, 0]),
  ])
    assert.equal(flag(s, n), val, `exit e${n}`)
  for (const [s, n] of [
    ['s093', 1723],
    ['s094', 1760],
    ['s095', 1762],
  ]) {
    if (gs) assert.equal(gs.allEventObjects[n].triggerMode, 5)
    else
      assert.deepEqual(world.script.behaviors.entities[s][`e${n}`].triggerActivation, {
        kind: 'use',
        value: { on: 'touch', range: 1 },
      })
  }
  if (gs) {
    const thief = gs.allEventObjects[1629]
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.partyMembers,
        gs.nightPalette,
        gs.wNumMusic,
        gs.wNumBattleMusic,
        gs.wNumBattleField,
        gs.allEventObjects[1740].triggerLabel,
      ],
      [87, [0, 2], false, 54, 48, 31, 'L_14331'],
    )
    assert.deepEqual(
      [thief.x, thief.y, thief.scriptedFrame, thief.autoCursor.ip, thief.triggerMode],
      [1044, 452, 13, 13881, 0],
    )
  } else {
    const s = world.script,
      b = s.behaviors.entities
    assert.deepEqual([world.ambience, asset(world.audio.currentMusic)], ['day', 54])
    assert.deepEqual(b.s093.e1740.trigger.selection, { kind: 'use', value: 'legacy-001' })
    assert.deepEqual(b.s086.e1629.triggerActivation, { kind: 'disabled' })
    const { col, row, height } = s.entityPos.s086.e1629
    assert.deepEqual([...foot([col, row]), height], [1044, 452, 0])
  }
}
function comparison(ctx, source) {
  const { r, side, steps, rows } = ctx
  const view = pathway(ctx, source)
  const dawn = daylight(ctx, view)
  const flight = rooftopEscape(ctx, source, view)
  const eaves = eavesAudio(ctx, source)
  const battle = verifyThiefBattle(ctx, source, 'roof', eaves.ambient)
  const { played, emitted } = soundtrack(ctx, view, battle, eaves)
  state(ctx, source, battle)
  const { party, pages, fades, stage } = view
  const witnesses = [
    witness(rows[0], r.markers.start, roof.startEvent),
    ...pages.map((p) => ({ id: p.ids[0], frame: p.frame })),
    ...battle.witnesses,
    { id: 'roof-turn', frame: dawn.contact },
    { id: 'roof-return', frame: dawn.night },
    { id: 'thief-leaps', frame: flight.frames[15] },
    { id: 'thief-hidden', frame: flight.frames.at(-1) },
    witness(rows.at(-1), r.markers.end, roof.endEvent),
  ].toSorted((a, b) => a.frame - b.frame)
  const lengths = steps.walks.map((v) => v.length)
  return {
    shared: {
      steps: lengths,
      pages: pages.map((p) => p.ids),
      party,
      route: flight.route,
      music: played,
      battle: battle.shared,
    },
    side: {
      ...side,
      steps: lengths,
      pages,
      fades,
      witnesses,
      battle: battle.receipts,
      cast: { visible: stage.visible, overlays: stage.overlays },
      dawn,
      flight,
      emitted,
      music: played,
    },
  }
}
export async function compareRoof(game, reforge) {
  const src = await passageSource(Object.keys(roof.maps), [
    { scene: 's086', first: 13834, last: 13867, initialSlot: 'top' },
  ])
  return compareSide(game, reforge, { ...src, spec: roof }, comparison)
}
