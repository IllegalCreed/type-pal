import assert from 'node:assert/strict'
import { stride, trackFormation } from './baihe-bead-party.mjs'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { poolBackdrop } from './baihe-pool-stage.mjs'
import { afterKing } from './baihe-red-king-stage.mjs'
import { EARTH_ORB, ORB_USES, RETURN_SCENES } from './baihe-return-route.mjs'
import { asset, foot, hasInk } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'

// The orb runs each map's own teleport hook. The third crossing is the
// village's ordinary south exit, reached by walking through Blackwater.
const ports = [
  [11873, [832, 128]],
  [11853, [608, 240]],
  [11844, [1280, 1376]],
  [9685, [1376, 320]],
]
const songs = [30, 60, 60, 78, 55]

function soundtrack(ctx, fades) {
  const { r, recording, rows } = ctx
  const music = recording.events.filter((q) => q.kind.startsWith('music-'))
  const intro = r.mode === 'continuous' ? [] : r.engine === 'game' ? [4, -4, 30] : [30]
  assert.deepEqual(
    music.map((q) => [q.kind, q.track, q.context]),
    [...intro, 60, 78, 55].map((n) => [
      n < 0 ? 'music-stop' : 'music-start',
      Math.abs(n),
      'running',
    ]),
  )
  const { requests, sounds } = bindBattleSounds(recording.events)
  assert.deepEqual(
    requests.map((q) => q.asset),
    [45, 45, 45],
  )
  assert.deepEqual(
    sounds.map((q) => [q.cue, q.asset, q.frames]),
    [
      [1, 45, 41153],
      [2, 45, 41153],
      [3, 45, 41153],
    ],
  )
  const at = (id) => rows.find((q) => q.id === id).atMs
  for (const [i, u] of r.orbUses.entries()) {
    const f = fades[[0, 1, 3][i]]
    assert(u.confirmedAtMs <= at(f.from) && at(f.firstLight) <= u.returnedAtMs)
    assert(requests[i].atMs >= u.confirmedAtMs && sounds[i].atMs <= at(f.firstLight))
  }
  for (const [i, index] of [0, 2, 3].entries()) {
    const f = fades[index],
      t = music[i + intro.length].atMs
    assert(at(f.from) <= t && t <= at(f.firstLight))
  }
  return songs
}

function orbArrivals(config) {
  const use = config.items.find((item) => item.id === EARTH_ORB).use
  const branch = use.effects[0].script.body[0]
  assert.equal(branch.kind, 'branch')
  assert.deepEqual(branch.cond, {
    kind: 'not',
    cond: { kind: 'facingEntity', target: { scene: 's241', entity: 'e4285' } },
  })
  const teleport = branch.then[1]
  assert.deepEqual(
    [teleport.kind, teleport.gatherParty, teleport.arrivalSound],
    ['teleportOut', true, 'sound.pal.045'],
  )
  const loads = config.story.causes.filter(
    (q) => q.phase === 'command' && q.occurrence?.command?.command?.kind === 'loadScene',
  )
  return new Map(
    ORB_USES.map(({ origin, destination }) => {
      const arrivals = loads.filter(
        (q) => q.scene === origin.scene && q.occurrence.command.command.scene === destination.scene,
      )
      assert.equal(arrivals.length, 1)
      return [destination.scene, { order: arrivals[0].order, pos: foot(destination.position) }]
    }),
  )
}

function villagers(ctx, config, rooms, restored) {
  const { story, fresh, steps } = ctx
  const { game } = config
  const clock = clocks(story, game, caveBeats(story, game, []))
  const path = steps.walks.map((w) =>
    w.map((step) => ({
      pos: pixel(step.to, game),
      dir: directions.indexOf(step.key.slice(5).toLowerCase()),
      order: step.order,
    })),
  )
  const origins = [
    [832, 128],
    [608, 240],
    [192, 464],
    [1376, 320],
    [960, 624],
    [960, 624],
  ]
  const gathers = game ? new Map() : orbArrivals(config)
  return trackFormation(ctx, { config, rooms, restored }, (i, scene) => {
    const again = i === rooms.length
    // Reforge gatherPartyFormation resets the field clock. Game's 0x00a1
    // gathers the followers but keeps the current phase. Neither rule is
    // a free step, a walking exit or a fresh restore.
    const gather = !again && gathers.get(scene)
    if (gather) {
      assert(gather.order < rooms[i][0].pass.order)
      assert.deepEqual(origins[i], gather.pos)
      clock.phase = 0
    }
    const gait = stride(
      again ? clocks(fresh, game, caveBeats(fresh, game, [])) : clock,
      again ? restored[0] : rooms[i],
    )
    const origin = origins[i]
    const stacked = [origin[0], origin[1] - 1]
    const initial =
      i === 0 ? [origin, [880, 152], [864, 144]] : i === 3 ? undefined : [origin, stacked, stacked]
    return {
      origin,
      dir: i === 3 ? 0 : 3,
      initial,
      rear: i === 0 ? 1 : undefined,
      gait,
      path: i === 2 ? path[0] : again ? path[1] : [],
    }
  })
}

export function villageStage(ctx, source) {
  const { r, story, fresh, rows, reloaded } = ctx
  const game = r.engine === 'game'
  const config = {
    ...source,
    game,
    story,
    report: r,
    partyLayer: (q) => (q.world.scene === 's059' ? 6 : 0),
  }
  const sources = sceneActors(source.scenes)
  windows(
    rows,
    RETURN_SCENES.map((scene) => [scene, 'day']),
  )
  const { masked, fades } = caveTransfers(config, rows, RETURN_SCENES, ports)
  for (const q of [...rows, ...reloaded]) {
    assert(
      !hasInk(q) && !q.dialogueWait && !q.cinematic && !q.effects.battle,
      `unexpected overlay ${q.id}`,
    )
    if (!masked.has(q))
      assert(q.lit && !q.fading && !q.backdropBlack, `unexpected blackout ${q.id}`)
    if (q.effects.held) assert(!q.painted && !q.effects.fieldMotion?.wave)
    else exposure(q, game)
    if (q.painted) assert.equal(asset(q.effects.music), songs[RETURN_SCENES.indexOf(q.world.scene)])
  }
  // Carry forward the village story, defeated cemetery guards and the king's
  // regional despawns. The raw map defaults predate all three transitions.
  const dormant = new Set([814, 815, 819, 830, 927, 929])
  const live = (id, row) => {
    if (row.world.scene === 's059') return afterKing(id)
    const n = Number(id.slice(1))
    if (
      dormant.has(n) ||
      (n >= 832 && n <= 839) ||
      (n >= 1179 && n <= 1188) ||
      (n >= 1220 && n <= 1227)
    )
      return false
    return undefined
  }
  const parts = RETURN_SCENES.map((scene) =>
    rows.filter((q) => q.painted && q.world.scene === scene),
  )
  const { rooms, visible, overlays } = caveStage(config, story, parts, sources, live)
  const restored = fresh ? caveStage(config, fresh, [reloaded], sources, live).rooms : []
  const pool = poolBackdrop(config, sources.get('s059'), story, rooms[0], afterKing, [])
  const waves = waveCycle(parts[0])
  for (const view of [...rooms.at(-1), ...restored.flat()])
    assert(checkPose(view, game, 'e813', [912, 632], 0, 0))
  assert.deepEqual(Object.keys(visible).sort(), ['e1079', 'e813'])
  const { all: formation, strides } = villagers(ctx, config, rooms, restored)
  const witnesses = [
    witness(rows[0], r.markers.start, 'earth-orb-control'),
    ...fades.map((f, i) => ({ id: `return-${RETURN_SCENES[i + 1]}`, frame: f.end })),
    witness(rows.at(-1), r.markers.end, 'back-in-baihe-control'),
  ]
  return {
    music: soundtrack(ctx, fades),
    formation,
    cast: { visible, overlays, pool, waves, strides, fades },
    witnesses,
  }
}
