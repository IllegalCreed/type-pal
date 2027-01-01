import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { entryTracks } from './miao-audio.mjs'
import { climbs, performance } from './miao-dali-cast.mjs'
import { comparePursuit } from './miao-dali-pursuit.mjs'
import { daliRuns, daliSource, verifyCaveMusic } from './miao-dali-source.mjs'
import { checkVisits, councilSolo, fieldKit } from './miao-dali-visits.mjs'
import { checkLavaWaves, lavaBoundary, transferWave } from './miao-dali-wave.mjs'
import { sceneChanges } from './miao-peach-talk.mjs'
import { foot } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, escort, leader, member, pixel, renderPasses } from './suzhou-world-draws.mjs'

// Before the first composite, the renderer may already have armed D27.
// Use the bound entry for this exact visit, including the parked step
// when a continuous page paints before the first free update.
export function restoredFormation(ctx, spec) {
  if (ctx.r.engine === 'game') return
  return (trace, pass) => {
    const fresh = trace === ctx.fresh
    const row = (fresh ? ctx.reloaded : ctx.rows)[0]
    if (row.black || pass.atMs > row.atMs) return
    const prior = trace.worldRenders.findLast((p) => p.renderId < pass.renderId)
    if (!prior || prior.sceneVisit !== pass.sceneVisit) return
    const entry = suzhouEntry(trace, false)
    const { scene, position, facing } = fresh ? spec.end : spec.start
    assert(entry.order < prior.order && prior.order < pass.order)
    assert.deepEqual([prior.scene, pass.scene, prior.view.camera], [scene, scene, pass.view.camera])
    const previous = entry.previousTrace?.final
    if (previous) {
      assert(!fresh && prior.tick >= entry.startTick && prior.tick <= pass.tick)
      assert.deepEqual(
        [
          previous.scene,
          previous.tick,
          previous.actors.party.position,
          previous.actors.party.facing,
        ],
        [scene, entry.startTick, [...position, 0], facing],
      )
    }
    const footAt = (draw) =>
      previous?.actors.party.walking && draw.tick === entry.startTick ? cycle[entry.stepFrame] : 0
    const foot = footAt(pass)
    // Other walkers can change the sorted draw index between these two
    // passes. The reveal needs identical drawn poses, including geometry
    // and sprite resources. Check the current stack in inspectLayers.
    const poses = trace.events.filter(
      (e) =>
        e.kind === 'actor-render' &&
        e.id === 'party' &&
        e.scene === scene &&
        e.sceneVisit === prior.sceneVisit &&
        e.renderId <= prior.renderId &&
        (e.throughRenderId ?? e.renderId) >= prior.renderId,
    )
    assert.equal(poses.length, 1, 'missing or ambiguous preceding leader draw')
    const { drawOrder, ...before } = poses[0].state
    const { drawOrder: index, ...pose } = pass.actors.get('party')
    assert([drawOrder, index].every((v) => Number.isInteger(v) && v >= 0))
    assert.equal(before.drawStatus, 'drawn')
    assert.deepEqual(before, { ...pose, frame: directions.indexOf(facing) * 3 + footAt(prior) })
    assert.deepEqual(
      [pose.position, pose.visible, pose.facing, pose.frame],
      [[...position, 0], true, facing, directions.indexOf(facing) * 3 + foot],
    )
    if (councilSolo(spec.fragment, fresh)) {
      const { world, formation } = entry.payload
      assert.deepEqual(
        world.party.map((role) => role.id),
        ['anu'],
      )
      assert.equal(world.reserve.filter((role) => role.id === 'li-xiaoyao').length, 1)
      assert.equal(formation, undefined)
      assert.deepEqual(
        row.world.cast.filter((a) => member(a.id)).map((a) => a.id),
        ['party'],
      )
      return prior
    }
    const { trail, frozen } = entry.payload.formation
    const [x, y] = position
    const { pos, dir } = trail[1]
    const rear = frozen[1]
    const place = rear ? [x + rear.dcol, y + rear.drow, 0] : [pos.col, pos.row, pos.height]
    const look = rear?.dir ?? dir
    const companion = row.world.cast.find((p) => p.id === escort)
    assert.deepEqual(
      [companion.position, companion.facing, companion.frame],
      [pixel(place, false), look, directions.indexOf(look) * 3 + foot],
    )
    return prior
  }
}

// Owner order is fixed. First contact depends on each native patrol's
// committed position, gait, and eligible clocks before the initial press.
const patrols = {
  231: [3593, 3589, 3590],
  232: [3604],
  233: [3596, 3594, 3599, 3600],
  235: [3363, 3366, 3365, 3370, 3369],
  236: [3372, 3378],
  237: [3380, 3381, 3379],
  238: [],
  239: [3376, 3377],
  '240-walk-out-1': [],
  '240-walk-out-2': [],
  '240-walk-out-3': [3372],
  '240-walk-out-4': [3371, 3370, 3365, 3366, 3364, 3363],
  '240-walk-back-1': [],
  '240-walk-back-2': [],
  '240-walk-back-3': [],
  '241-second-visit-1': [],
  '241-second-visit-2': [],
  '241-second-visit-3': [],
  '241-second-visit-5': [3364],
}
function transfer(config, rows, scenes, ports) {
  // The last run and the scene request share a tick. Only the preceding
  // stride has been presented when the source curtain starts.
  const actual = ports.map(([ip, p]) => {
    if (ip !== 29749) return [ip, p]
    const [start, end] = [ip - 4, ip - 3].map((line) => {
      const c = config.commands[line]
      assert.equal(c.opcode, 0x7b)
      return destination(c.operands)
    })
    assert.deepEqual([start, end], [foot([114, 52]), foot([122, 52])])
    return [ip, [end[0] - 16, end[1] - 8]]
  })
  return caveTransfers(
    {
      ...config,
      entryLanding: new Map([[29749, 29937]]),
      faceAfterLanding: new Map([
        [25956, 3],
        [25961, 0],
      ]),
    },
    rows,
    scenes,
    actual,
  )
}
// An input can be delivered at the right tile while the street is
// still occupied. Bind the actual last waiting frame to the next step.
export function crossingWitness(rows, { at, yieldTo, until, clear }, exit, ctx) {
  const on = (a, [x, y]) => a?.position[0] === x && a.position[1] === y
  const tile = foot(at.position)
  const i = rows.findIndex((q) => q.world?.scene === at.scene && !q.black && on(leader(q), tile))
  assert(i >= 0, 'missed waiting tile')
  let j = i
  while (rows[j + 1] && on(leader(rows[j + 1]), tile)) j++
  const release = rows[j]
  assert(!release.black && release.world.scene === at.scene)
  const actor = `e${yieldTo}`
  let gap
  if (clear) {
    const pass = renderPasses(ctx.story)
    let current
    for (const frame of rows.slice(0, j + 1)) current = pass(frame)
    const npc = current.actors.get(actor)
    assert(npc?.visible)
    const [x, y] = pixel(npc.position, ctx.r.engine === 'game')
    gap = Math.min(
      ...clear.map((tile) => {
        const [u, v] = foot(tile)
        return Math.abs(x - u) + 2 * Math.abs(y - v)
      }),
    )
    assert(gap >= 64, 'pedestrian still in the crossing')
  } else {
    assert(
      on(
        release.cast.find((a) => a.id === actor),
        foot(until),
      ),
      'left before the crossing cleared',
    )
  }
  const next = rows[j + 1]
  assert(next && !next.black && next.world.scene === at.scene)
  assert(on(leader(next), foot(exit)), 'wrong step after yielding')
  return { from: rows[i].id, through: release.id, left: next.id, actor, gap }
}
function field(ctx, src) {
  checkLavaWaves(ctx, src.spec)
  const { spec, routeScenes: scenes, transfers, tracks } = src
  if (spec.end.scene === 's201') verifyCaveMusic(ctx.save, src, false)
  const crossings = spec.dali
    .filter((v) => v.yieldTo)
    .map((v) =>
      crossingWitness(
        ctx.rows,
        v,
        fixedRoutePlan('reforge', spec.walks[v.leg + 1]).steps[0].to,
        ctx,
      ),
    )
  const pan = src.climbs
  const holds = daliRuns(ctx, src)
  const { emitted, blocks, notices, sales } = checkVisits(ctx, src)
  const manual = ctx.rows.filter(
    (q) => !blocks.some(([first, next]) => q.id >= first && q.id < next),
  )
  const hooks = src.program.flatMap(({ entry: [, owner, ip] }) => (owner === null ? [ip] : []))
  const musicChanges = entryTracks(src, hooks, tracks)
  const trackAt = (q, read) => {
    if (read) return tracks.at(-1)
    const n = scenes.indexOf(q.world.scene)
    assert(n >= 0)
    return tracks[n]
  }
  const info = inspectScene(
    ctx,
    { ...src, restoredReveal: restoredFormation(ctx, spec) },
    {
      lengths: [
        ...spec.walks.map((w) => fixedRoutePlan('reforge', w).steps.length),
        ...(ctx.fresh ? [1] : []),
      ],
      interactions: () => ({ sales, notices }),
      contacts: src.contacts,
      manualPages: manual,
      ports: transfers.map((v) => v.ip),
      transferLegs: transfers.map((v) => v.leg),
      transitions: transfer,
      scenes,
      track: spec.track,
      musicChanges,
      trackAt,
      waveAt: transferWave(ctx, spec),
      active: sceneChanges(ctx, src),
      special: (c, s, views, actors) => {
        const { panels, tracks: movement, motions } = performance(c, s, views, actors, pan)
        return {
          shared: {
            kit: fieldKit(c, s),
            panels,
            // Each engine's own native sell grid and every key are verified by inspectShop.
            // Game keeps empty slots from imported saves. Extra moves stay in side evidence.
            sales: sales.map(({ id, mode, select, cancelled, money }) => ({
              id,
              mode,
              select,
              cancelled,
              money,
            })),
            notices: notices.map((p) => [p.owner, p.ids]),
          },
          holds,
          emitted,
          notices,
          sales,
          movement,
          motions,
          ...(crossings.length ? { crossings } : {}),
        }
      },
    },
  )
  info.side.witnesses.push(...notices.map((q) => ({ id: `notice-${q.owner}`, frame: q.frame })))
  info.side.witnesses.sort((a, b) => a.frame - b.frame)
  return info
}
export async function compareDali(route, game, reforge) {
  const spec = { ...route, projectEntryFrames: lavaBoundary }
  if (spec.fights) return comparePursuit(spec, game, reforge, patrols[spec.fragment])
  if (spec.jewel)
    return (await import('./miao-dali-earth.mjs')).compareCaveJewel(spec, game, reforge)
  const src = await daliSource(spec)
  if (spec.encounter)
    return (await import('./miao-dali-boss.mjs')).compareDaliBoss(src, game, reforge)
  src.climbs = climbs(src)
  return compareSide(game, reforge, src, field)
}
