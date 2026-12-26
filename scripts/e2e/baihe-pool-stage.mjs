import assert from 'node:assert/strict'
import { BRIDGES_ROUTE } from './baihe-bridges-route.mjs'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { bridgeActions, skullTiles, tiles } from './baihe-pool-bridges.mjs'
import { poolClocks, waveCycle } from './baihe-pool-clocks.mjs'
import { passage, skull } from './baihe-pool-march.mjs'
import { POOL_BATTLES } from './baihe-pool-route.mjs'
import { skullRevival } from './baihe-skull-revival.mjs'
import { SKULL_ROUTE } from './baihe-skull-route.mjs'
import { batches, tombSidestep } from './baihe-tomb-chase.mjs'
import { asset, cameraAt, foot, hasInk } from './story-world-frames.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, exposure } from './suzhou-cave-stage.mjs'
import { coverBeforeArrival } from './suzhou-city-cover.mjs'
import { member, memberDepth, sceneActors, windows } from './suzhou-world-draws.mjs'

const scene = 's059'
const visits = [[scene, 'day']]

function skullText(rows, { commands, game }, isBranch) {
  const lines = rows.filter((q, i) => hasInk(q) && (!i || !hasInk(rows[i - 1])))
  assert.equal(lines.length, isBranch ? 2 : 0)
  return lines.map((first, i) => {
    const { messageIndex, text } = commands[i === 0 ? 12350 : 12354]
    assert.equal(messageIndex, 4359 + i)
    const id = `dlg.${messageIndex}`
    const slot = {
      slot: 'narration',
      speaker: null,
      portrait: null,
      portraitLayout: false,
      lines: [text],
      ...(!game && { ids: [id] }),
    }
    const start = rows.indexOf(first)
    const end = rows.findIndex((r, j) => j > start && !hasInk(r))
    assert(end > start, 'skull notice never cleared')
    const ms = rows[end].atMs - first.atMs
    assert(Math.abs(ms - 1400) < 100, `skull notice duration ${ms}`)
    const camera = cameraAt(foot(skull.end.position))
    for (const q of rows.slice(start, end)) {
      assert.deepEqual(
        [q.world.camera, q.slots, q.dialogueWait, q.marks],
        [camera, [slot], null, [['text', text, 168 - 8 * Array.from(text).length, 50]]],
        `${id} ${q.id}`,
      )
    }
    return { id, text, ms, frame: first.id }
  })
}

// The non-hostile animations get their own clock proof. Keep their solid
// bodies in the path oracle along with the invisible barriers released by
// individual switches. A pressed switch is not itself a bridge.
function currents(config, views, active, switches) {
  const { game, trace, scenes, commands, fights } = config
  const passOrders = new Map(views.map(({ row, pass }) => [row, pass.order]))
  const open = new Map()
  for (const [button, , , blocks] of [...tiles, ...skullTiles]) {
    const signal = switches.find((s) => s.button === button)
    if (signal) for (const n of blocks) open.set(`e${n}`, signal.down)
  }
  const obstacles = scenes[scene].eventObjects.map((a) => {
    const hunter = a.autoLabel && commands[Number(a.autoLabel.slice(2))].opcode === 76
    return [`e${a.id}`, hunter ? a : { ...a, autoLabel: null }]
  })
  const check = {
    ...config,
    scriptedObjects: true,
    scriptTicks: game ? batches(trace, game) : caveBeats(trace, game, fights),
    detour: game ? undefined : tombSidestep,
    passable: (id, row) => open.has(id) && passOrders.get(row) > open.get(id),
  }
  return checkPassageChase(check, [views], new Map([[scene, new Map(obstacles)]]), active)
}

export function poolBackdrop(
  config,
  actors,
  trace,
  views,
  live,
  contacts,
  begin = false,
  branch = false,
) {
  const route = branch ? [...BRIDGES_ROUTE, ...SKULL_ROUTE] : BRIDGES_ROUTE
  const flags = { ...config, trace, fights: contacts }
  const { switches, witnesses } = bridgeActions(flags, views, route, actors, begin, branch)
  const clocks = poolClocks(flags, views, actors, live)
  assert.equal(
    Object.keys(clocks).length,
    [...actors].filter(
      ([id, a]) => ['L_35624', 'L_35627'].includes(a.autoLabel) && live(id, views[0].row),
    ).length,
  )
  const chase = currents(flags, views, live, switches)
  return { switches, witnesses, clocks, chase }
}

const absentAtEntry = new Set(['e983', 'e984', 'e1049'])

// The first patrol can animate before the control marker. Use the same
// bridge and pursuit simulation as the route, starting at the actual dock.
export function poolEntryFrames(head, report, trace, source, frames) {
  const sources = sceneActors(source.scenes)
  const active = (id) => !absentAtEntry.has(id)
  const config = {
    ...source,
    report,
    trace,
    game: report.engine === 'game',
    fights: [],
    partyLayer: () => 6,
    onChasePose(index, id, frame) {
      const poses = frames.get(index)
      assert(!poses.has(id))
      poses.set(id, frame)
    },
  }
  const {
    rooms: [views],
  } = caveStage(config, trace, [head], sources, active)
  const { switches } = bridgeActions(config, views, BRIDGES_ROUTE, sources.get(scene), false)
  const { tracks } = currents(config, views, active, switches)[scene]
  // The viewport check, pose oracle and tile coverage above run on every
  // composition. Also reconstruct absolute slots in the merged draw queue.
  const patrols = new Set(Object.keys(tracks))
  function slot(row, cover, actor, index) {
    const { id, position } = actor
    const depth =
      position[1] +
      (member(id)
        ? memberDepth(id, config.game, report.hashes, config.partyLayer(row))
        : 9 + 8 * sources.get(scene).get(id).sLayer)
    return index + cover.filter((t) => t.depth < depth).length
  }
  const entries = new Map()
  for (const row of head) {
    const { cover } = row.world
    for (let i = 1; i < cover.length; i++) assert(cover[i - 1].depth <= cover[i].depth)
    for (const [i, actor] of row.cast.entries()) {
      assert.equal(
        actor.drawOrder,
        slot(row, cover, actor, i),
        `blood pool draw slot ${row.id} ${actor.id}`,
      )
      if (patrols.has(actor.id)) assert.equal(actor.frame, frames.get(row.id).get(actor.id))
    }
    entries.set(row.id, {
      frames: frames.get(row.id),
      beforeArrival(previous) {
        const arrived = new Set(
          row.cast.filter((p) => patrols.has(p.id) && !previous.has(p.id)).map((p) => p.id),
        )
        if (!arrived.size) return
        const earlier = coverBeforeArrival(
          row,
          source.scenes[scene],
          report.hashes,
          arrived,
          config.partyLayer(row),
        )
        const cast = row.cast
          .filter((p) => !arrived.has(p.id))
          .map((p, i) => ({
            ...p,
            drawOrder: slot(row, earlier, p, i),
          }))
        return { ...row, world: { ...row.world, cover: earlier }, cast }
      },
    })
  }
  return entries
}

export function poolStage(ctx, source, spec) {
  const { story, recording, r, rows, reloaded, fresh } = ctx
  const game = r.engine === 'game',
    branch = spec === skull
  const config = { ...source, story, game, report: r, partyLayer: () => 6 }
  const sources = sceneActors(source.scenes)
  const actors = sources.get(scene)
  const { hidden, fights } =
    spec === passage
      ? caveBattles(config, rows, recording.events, sources)
      : { hidden: new Set(), fights: [] }
  if (spec !== passage) {
    assert(
      !recording.events.some((e) =>
        ['cave-victory-request', 'battle-finished', 'cave-contact'].includes(e.kind),
      ),
    )
    assert(!r.encounters?.length)
  }
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  windows(field, visits)
  for (const q of [...field, ...reloaded]) {
    exposure(q, game)
    if (!hidden.has(q))
      assert(q.lit && !q.fading && !q.backdropBlack, `blood pool blackout ${q.id}`)
    if (q.lit && !q.fading) assert.equal(asset(q.effects.music), 83)
  }
  assert(!reloaded.some(hasInk))
  const notes = skullText(field, config, branch)
  const prior = new Set(absentAtEntry)
  if (branch) for (const [, id] of POOL_BATTLES.encounters) prior.add(`e${id}`)
  const last = new Map(fights.map((f) => [f.id, f.before]))
  const revived = branch ? skullRevival(ctx, game) : undefined
  const active = (id, row, pass) =>
    revived?.births.has(id)
      ? revived.visible(id, row, pass)
      : !prior.has(id) && row.id <= (last.get(id) ?? Infinity)
  const reset = (id) => revived?.births.has(id) || (!prior.has(id) && !last.has(id))
  const parts = [rows.filter((q) => q.painted && !q.effects.battle && q.world?.scene === scene)]
  const stage = caveStage(config, story, parts, sources, active)
  const rooms = stage.rooms.map((room) => room.filter((v) => v.row.lit))
  const restored = fresh
    ? caveStage(config, fresh, windows(reloaded, visits), sources, reset).rooms
    : []
  const waves = waveCycle(rows),
    reloadWaves = waveCycle(reloaded)
  assert(waves > 0, 'no active field motion')
  const play = poolBackdrop(
    { ...config, births: revived?.births },
    actors,
    story,
    rooms[0],
    active,
    fights,
    spec !== passage,
    branch,
  )
  const reload = fresh
    ? poolBackdrop(config, actors, fresh, restored[0], reset, [], false, branch)
    : null
  return {
    fights,
    rooms,
    restored,
    proof: {
      play,
      reload,
      waves,
      reloadWaves,
      visible: stage.visible,
      overlays: stage.overlays,
      notes,
    },
  }
}
