import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { passageSource, verifyAdmission } from './baihe-passage-compare.mjs'
import { hikeRetirements } from './guiyin-hike-admission.mjs'
import { trailCast } from './guiyin-hike-cast.mjs'
import { readHikeRecording } from './guiyin-hike-walk.mjs'
import { asset, foot, hasInk } from './story-world-frames.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveGains, heroes } from './suzhou-cave-gains.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { compareSuzhouPair, restoreMusicEvents } from './suzhou-recording.mjs'
import { directions, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { eavesAudio } from './yangzhou-eaves.mjs'
import { patrol } from './yangzhou-patrol.mjs'

export async function patrolSource() {
  const scenes = Object.keys(patrol.maps)
  const source = await passageSource(scenes)
  const { commands, definitions, raw } = source
  const { fights } = patrol
  verifyAdmission(source, fights.encounters)
  const native = raw.enemies.find((e) => e.id === 128)
  assert.deepEqual([native.health, native.idleFrames, native.deathSound], [290, 1, 26])
  assert.deepEqual([commands[12938].opcode, commands[12938].operands], [69, [38, 0, 0]])
  assert.deepEqual([commands[13868].opcode, commands[13868].operands], [74, [31, 0, 0]])
  assert.deepEqual([definitions.s087.battleFieldId, asset(definitions.s087.battleMusic)], [31, 38])
  for (const [, n, ip] of fights.encounters) {
    const h = definitions.s087.entities.find((q) => q.id === `e${n}`).hostile
    assert.deepEqual(
      [h.onVictory, h.onPlayerFlee],
      [
        { kind: 'hide', ticks: 800 },
        { kind: 'suspend', ticks: 15 },
      ],
    )
    assert.deepEqual(commands[ip + 1], { op: 'goto', to: 'L_41127', frameDelay: 0 })
  }
  for (const [ip, op] of [
    [41127, 82],
    [41128, 80],
  ])
    assert.deepEqual([commands[ip].opcode, commands[ip].operands], [op, [0, 0, 0]])
  assert.equal(commands[41129].op, 'end')
  const plan = {
    scenes,
    fights,
    gates: [[1636, 13143]],
    entries: [null],
    lengths: [414],
    tracks: [36, 36],
    contacts: [
      [
        [1638, 121],
        [1642, 238],
      ],
    ],
  }
  return { ...source, plan, spec: patrol }
}

// The two portal landings create a new following trail. The post-encounter
// steps must continue the old one. Both contacts are with directional sprites.
function teamStride(ctx, stage) {
  const {
    rooms,
    fights,
    config: { game },
  } = stage
  const live = clocks(ctx.story, game, caveBeats(ctx.story, game, fights))
  const reset = ctx.fresh && clocks(ctx.fresh, game, caveBeats(ctx.fresh, game, []))
  const paths = ctx.steps.walks.map((path) =>
    path.map((s) => ({
      order: s.order,
      pos: pixel(s.to, game),
      dir: directions.indexOf(s.key.slice(5).toLowerCase()),
    })),
  )
  const all = [...rooms, ...stage.restored]
  return trackFormation(ctx, stage, (i) => {
    const origin = foot(i === 0 ? patrol.start.position : patrol.end.position)
    const [x, y] = origin
    return {
      origin,
      dir: i === 0 ? 1 : 0,
      initial: [origin, [x + 16, y + (i === 0 ? 8 : -8)]],
      partySprites: [7, 2],
      path: i === 0 ? paths[0] : i === 1 ? [] : paths[1],
      gait: i === 2 ? stride(reset, all[i]) : stride(live, all[i], fights),
    }
  })
}

function view(ctx, source) {
  const { r, story, fresh, rows, recording, reloaded } = ctx
  const game = r.engine === 'game',
    sources = sceneActors(source.scenes),
    config = { ...source, game, report: r, story }
  const { fights, hidden, active } = caveBattles(config, rows, recording.events, sources)
  assert.deepEqual(
    fights.map((f) => f.id),
    ['e1638', 'e1642'],
  )
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  const parts = windows(field, [
    ['s087', 'night'],
    ['s098', 'night'],
  ])
  const { fades, masked } = caveTransfers(config, field, source.plan.scenes, [
    [13144, foot([153, 68])],
  ])
  const stage = caveStage({ ...config, submissions: rows }, story, parts, sources, active)
  const restored = fresh
    ? caveStage(config, fresh, windows(reloaded, [['s098', 'night']]), sources, active).rooms
    : []
  for (const q of [...field, ...reloaded]) {
    exposure(q, game)
    assert(!hasInk(q) && !q.dialogueWait && !q.slots.length)
    if (!masked.has(q) && !hidden.has(q)) assert(q.lit && !q.fading && !q.backdropBlack)
    if (q.lit) assert.equal(asset(q.effects.music), 36)
  }
  const full = { ...stage, restored, config, fights, sources, alive: active }
  const cast = trailCast(ctx, source, full)
  const { all: formation, strides } = teamStride(ctx, full)
  const witnesses = [
    witness(rows[0], r.markers.start, patrol.startEvent),
    ...fights.flatMap((f) => [
      { id: `contact-${f.id}`, frame: f.before },
      { id: `return-${f.id}`, frame: f.firstLight },
    ]),
    { id: 'reach-upper-stairs', frame: fades[0].firstLight },
    witness(rows.at(-1), r.markers.end, patrol.endEvent),
  ]
  return {
    formation,
    witnesses,
    cast: { patrol: cast, fades, strides, visible: stage.visible, overlays: stage.overlays },
  }
}

function score(ctx, source, start) {
  const { r, recording } = ctx,
    game = r.engine === 'game'
  const { roles, gameParty } = source.plan.fights
  const { events } = recording,
    of = (kind) => events.filter((q) => q.kind === kind)
  const prefix = restoreMusicEvents(r, 36)
  const tracks = events.filter((q) => q.kind.startsWith('music-'))
  const cycle = [
    ['music-stop', 36],
    ['music-start', 38],
    ['music-start', 3],
    ['music-start', 36],
  ]
  assert.deepEqual(
    tracks.map((q) => [q.kind, q.track, q.context]),
    [...prefix, ...cycle, ...cycle].map((t) => [...t, 'running']),
  )
  assert.deepEqual(
    of('cave-audio-gesture').map((q) => q.trusted),
    game || !ctx.fresh ? [] : [true],
  )
  let team = heroes(start, roles, gameParty)
  for (const [i, encounter] of r.encounters.entries()) {
    const trigger = of('trigger')[i],
      prepared = of('prepared')[i],
      finished = of('battle-finished')[i]
    const applied = of('cave-victory-applied')[i]
    const [off, on, win, back] = tracks.slice(prefix.length + 4 * i)
    assert(trigger.order < off.order && on.order < of('cave-command-menu')[i].order)
    assert(applied.order < win.order && win.order < finished.order && finished.order < back.order)
    assert.deepEqual(
      prepared.players.map((p) => [p.id ?? p.roleId, p.hp, p.mp]),
      team.map((p) => [p.id, p.hp, p.mp]),
    )
    team = finished.party.map((p) =>
      game
        ? p
        : {
            ...p,
            hp: p.hp + Math.floor((p.maxHP - p.hp) / 2),
            mp: p.mp + Math.floor((p.maxMP - p.mp) / 2),
          },
    )
    if (game) {
      const [, , ip] = source.plan.fights.encounters[i]
      assert.deepEqual(
        [prepared.resume, finished.continuation, finished.gameOver],
        [{ lost: 41075, won: ip + 1 }, ip + 1, false],
      )
      const returnOps = of('script-op')
        .filter((q) => q.order > finished.order)
        .slice(0, 4)
      assert.deepEqual(
        returnOps.map((q) => [q.scene, q.ip, q.opcode]),
        [ip + 1, 41127, 41128, 41129].map((n) => [encounter.scene, n, source.commands[n].opcode]),
      )
      assert(returnOps[2].order < back.order && back.order < returnOps[3].order)
    }
  }
  return [36, 38, 3, 36, 38, 3, 36]
}

function verifyPatrol(ctx, source) {
  const { r, side, steps, story, fresh, save } = ctx
  assert.deepEqual([r.pages, r.battlePages, r.settlement, r.battlePlan], [[], [], [], []])
  assert.equal(r.encounters.length, 2)
  assert.equal(ctx.recording.seed, 4)
  if (r.engine === 'reforge')
    for (const trace of [story, fresh].filter(Boolean)) verifyWorldCadence(trace)
  const start = JSON.parse(ctx.original)
  const stage = view(ctx, source)
  const { ambient, emitted } = eavesAudio(ctx, source)
  assert(emitted.some((q) => q.id === 'e1645'))
  const { fights } = source.plan
  const { encounters, receipts, witnesses } = verifyCaveBattles(ctx, source, {
    ...fights,
    ambient,
    music: fights.fightTrack,
    allies: [
      [6, 200, 176, 61, 61],
      [0, 256, 152, 57, 66],
    ],
  })
  const gains = caveGains(start, ctx, source, fights)
  const music = score(ctx, source, start)
  const retirements = hikeRetirements(ctx, start, fights)
  assert.deepEqual(gains.notes, [])
  assert.equal((save.gs?.dwCash ?? save.world.money) - (start.gs?.dwCash ?? start.world.money), 495)
  if (save.gs)
    assert.deepEqual(
      [save.gs.wNumMusic, save.gs.wNumBattleMusic, save.gs.wNumBattleField, save.gs.nightPalette],
      [36, 38, 31, true],
    )
  else assert.deepEqual([asset(save.world.audio.currentMusic), save.world.ambience], [36, 'night'])
  return {
    shared: { steps: steps.steps, formation: stage.formation, encounters, music, gains },
    side: {
      ...side,
      steps: steps.steps,
      pages: [],
      cast: stage.cast,
      music,
      emitted,
      state: gains,
      battle: { pages: [], receipts, retirements },
      witnesses: [...stage.witnesses, ...witnesses].toSorted((a, b) => a.frame - b.frame),
    },
  }
}
export async function comparePatrol(game, reforge) {
  const src = await patrolSource()
  return compareSuzhouPair(
    patrol.fragment,
    game,
    reforge,
    src,
    async (path, engine, source, findings) =>
      verifyPatrol(await readHikeRecording(path, engine, source, findings), source),
  )
}
