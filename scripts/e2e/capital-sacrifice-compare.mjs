import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { readPoisonLadySources } from './boss-entrances/poison-lady-presentation.mjs'
import { den, denCamera, denPresence } from './capital-den.mjs'
import { checkContact, lines, noRewards } from './capital-field-battle.mjs'
import { flightCuts } from './capital-flight-cuts.mjs'
import { memories, memoryPresence } from './capital-memories.mjs'
import { memoryDissolves } from './capital-memory-dissolves.mjs'
import { sacrifice } from './capital-sacrifice.mjs'
import { sacrificeBattle } from './capital-sacrifice-battle.mjs'
import { summit, summitPresence } from './capital-summit.mjs'
import { summitFilm } from './capital-summit-film.mjs'
import { result, runOrder } from './mountain-dialogue.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { compact, sceneActors } from './suzhou-world-draws.mjs'

export async function sacrificeSource() {
  const source = await sideSource({ ...sacrifice, cameraOk: denCamera, verifyFilm: summitFilm }, [
    [21898, 21981, 's140'],
    [22223, 22274, 's141'],
    [21982, 21989, 's140'],
    [22275, 22297, 's142'],
    [22298, 22366, 's143'],
    [21990, 22117, 's140'],
    [22445, 22535, 's155'],
  ])
  const { commands, scenes, groups } = source
  const poisonLady = readPoisonLadySources(commands, scenes.s138, scenes.s140)
  const head = poisonLady.pages
  const ordered = [
    ...head.slice(0, 19),
    ...head.slice(23),
    ...groups.filter((g) => !['s141', 's143'].includes(g.scene)),
  ]
  // L21772 pans back to the rescuers. The first shout starts on
  // the redrawn scene even though there is no explicit 0x05.
  assert.deepEqual(commands[21772].operands, [0, 14, 8])
  for (const g of ordered) {
    g.visit = Number(g.rows[0].ip > 21772)
    if (g.speaker === '酒剑仙') g.speakerKey = 'name.jiu-jianxian'
  }
  return { ...source, poisonLady, groups: ordered }
}
const phases = ['tangled', 'master-arrives', 'the-bargain', 'farewell', 'flight'].flatMap((x, i) =>
  Array([19, 9, 14, 20, 12][i]).fill(x),
)
export function chapters(ctx, source) {
  const game = ctx.r.engine === 'game'
  runOrder(ctx, [
    ['s139', 2345, 21655],
    ['s138', 2341, 21692],
    ...(game ? [['s138', 2341, 21806]] : []),
    ['s140', null, 21898],
    ['s141', null, 22223],
    ['s140', null, 21982, 'default', 'legacy-002'],
    ['s142', null, 22275],
    ['s143', null, 22298],
    ['s140', null, 21990, 'default', 'legacy-003'],
    ['s155', null, 22445],
  ])
  checkContact(
    ctx,
    [
      ['s139', 'e2345', [64, 30, 0]],
      ['s138', 'e2341', [130, 41, 0]],
    ],
    [34, -34, 38, -38, 21, -21, 7, -7, 13, -13, 15, 72, -72, 69].map((n) => [
      n > 0 ? 'music-start' : 'music-stop',
      Math.abs(n),
    ]),
  )
  for (const q of [...ctx.rows, ...(ctx.reloaded ?? [])])
    assert.equal(dialogueCursorIssue(q, q.marks), null)
  const field = ctx.rows.filter(
    (q) =>
      !q.effects.battle &&
      ['s139', 's138', 's140', 's142', 's155'].includes(q.world?.scene) &&
      !q.effects.film &&
      !q.cinematic,
  )
  const pages = lines(ctx, source, field, phases, [28, 62])
  const effects = ctx.recording.events.filter(
    (e) =>
      e.kind === 'sfx-start' &&
      e.order < ctx.recording.events.find((t) => t.kind === 'prepared').order,
  )
  assert.deepEqual(
    effects.map((q) => q.asset),
    [260],
  )
  return pages
}
export function scenes(ctx, source, film) {
  const { r, rows, story, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const parts = []
  for (const q of rows) {
    if (!q.lit || q.cinematic) continue
    assert(!q.backdropBlack || q.fading)
    if (parts.at(-1)?.[0].world.scene !== q.world.scene) parts.push([])
    parts.at(-1).push(q)
  }
  assert.deepEqual(
    parts.map((p) => p[0].world.scene),
    ['s139', 's138', 's140', 's141', 's140', 's142', 's143', 's140', 's155'],
  )
  const layers = memoryDissolves(ctx, source)
  const { active, layerChanges } = memoryPresence(parts, game)
  const gate = summitPresence(parts.at(-1))
  const cave = denPresence(parts[1], layers[0], layers[1])
  const conf = { ...source, game, report: r, story, cameraOk: denCamera }
  const actors = sceneActors(source.scenes)
  const { rooms, overlays } = caveStage(
    { ...conf, submissions: rows, layerChanges },
    story,
    parts,
    actors,
    (id, q, pass) => {
      switch (q.world.scene) {
        case 's139':
          return ['e2347', 'e2352'].includes(id) ? false : undefined
        case 's138':
          return cave(id, q)
        case 's155':
          return gate(id, q)
        default:
          return active(id, q, pass)
      }
    },
  )
  const resumed = fresh
    ? caveStage(
        { ...conf, submissions: reloaded, story: fresh },
        fresh,
        [reloaded.filter((q) => q.lit)],
        actors,
        (id) => (['e2517', 'e2519'].includes(id) ? false : undefined),
      ).rooms[0]
    : null
  const forest = den(ctx, source, rooms[1])
  const flashbacks = memories(ctx, source, rooms.slice(2, -1), forest.frames.exitPhase)
  const mountain = summit(ctx, rooms.at(-1), resumed)
  // L21999 stops track 13 as L22000 starts fading. Game holds the last
  // field render through the fade. The movie owns its own audio boundary.
  const field = rows.filter(
    (q) => q.world && !q.cinematic && (q.id < film.first || q.world.scene === 's155'),
  )
  const score = compact(field, (q) => [q.world.scene, asset(q.effects.music) ?? 0])
  assert.deepEqual(score, [
    ['s139', 36],
    ['s138', 36],
    ['s138', 34],
    ['s138', 0],
    ['s138', 21],
    ['s138', 0],
    ['s140', 7],
    ['s140', 0],
    ['s140', 13],
    ['s141', 13],
    ['s140', 13],
    ['s142', 13],
    ['s143', 13],
    ['s140', 13],
    ['s140', 0],
    ['s140', 15],
    ['s155', 69],
  ])
  return {
    shared: { ...forest.shared, flashbacks, score, frameHashes: film.frameHashes },
    detail: { overlays, forest: forest.frames, mountain },
  }
}
export function inspectSacrifice(ctx, source) {
  const { r, rows, fresh, steps } = ctx
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    [8, 8, ...(fresh ? [1] : [])],
  )
  const film = ctx.film ?? summitFilm(r, ctx.rendered, rows)
  const pages = chapters(ctx, source)
  const battle = sacrificeBattle(
    ctx,
    source,
    rows.filter((q) => q.effects.battle),
  )
  const cuts = flightCuts(ctx, source, film)
  const stage = scenes(ctx, source, film)
  const save = noRewards(ctx, false)
  return result(
    ctx,
    source.spec,
    pages,
    { ...stage.shared, save, battle: battle.shared },
    {
      ...stage.detail,
      cuts,
      film: { first: film.first, last: film.last, dark: film.dark, frames: film.anchors.length },
      battle: { pages: battle.pages, menu: battle.menu },
    },
    [
      ...battle.pages.map((p, i) => ({ id: `poison-${i}-${p.ids[0]}`, frame: p.frame })),
      ...film.anchors.map((frame, i) => ({ id: `rng-${i}`, frame })),
    ],
  )
}
export const compareSacrifice = async (g, r) =>
  compareSide(g, r, await sacrificeSource(), inspectSacrifice)
