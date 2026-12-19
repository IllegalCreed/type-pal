import { isDeepStrictEqual as equal } from 'node:util'
import { BAG, SCROLL, SCROLL_SKILLS } from '../suzhou-arrival-route.mjs'
import { sourceLeaf } from './script-source.mjs'
import {
  assetId,
  bindNativeDraws,
  compositeRows,
  difference,
  occlusion,
  orderedCast,
  visibleWorld,
  worldIsPainted,
} from './world-paint.mjs'

const staticFirstViews = [
  ['s002', 'map-012', [1232, 616], 8],
  ['s003', 'map-010', [1136, 1352], 8],
  ['s004', 'map-001', [1080, 788], 8],
  ['s005', 'map-002', [96, 1536], 8],
  ['s021', 'map-018', [944, 1272], 71],
]

function nextChapterView(row, engine, issue) {
  return {
    scene: row.world.scene,
    camera: row.world.camera,
    map: row.world.map,
    ambience: row.world.ambience,
    cast: orderedCast(row, engine, issue),
    pixels: row.imageSample,
    cover: row.world.cover,
    music: row.effects.music,
  }
}

export function readStartingHandoff({ report, presentation, trace }, engine, locale, issue) {
  const marker = report.markers.end
  const previous = compositeRows(presentation, engine)[marker.frameId]
  if (
    !previous ||
    previous.atMs !== marker.atMs ||
    !visibleWorld(previous) ||
    previous.ink.length ||
    previous.slots.length ||
    !bindNativeDraws([previous], trace, engine, locale, issue).has(previous.id)
  )
    return null
  return previous
}

export function inspectVisits(
  rows,
  trace,
  nativeDraws,
  keys,
  engine,
  resources,
  issue,
  startingHandoff,
) {
  const visits = []
  const maps = new Map(staticFirstViews.map(([scene, map]) => [scene, map]))
  const firstLit = new Map()
  for (const row of rows) {
    if (row.effects.battle || row.effects.victoryReturn || row.cinematic)
      issue('unexpected-presentation-host', { frame: row.id })
    if (worldIsPainted(row) && row.imageSample.some(Boolean) && !firstLit.has(row.world.scene))
      firstLit.set(row.world.scene, row)
    if (!visibleWorld(row)) continue
    const { scene, ambience, camera, map } = row.world
    const cast = orderedCast(row, engine, issue)
    const music = assetId(row.effects.music)
    const leader = cast.find(({ id }) => id === 'party')
    if (
      !leader ||
      !equal(difference(leader.position, camera), [160, 112]) ||
      map !== maps.get(scene)
    )
      issue(
        'wrong-world-map-or-leader-offset-in-visible-frame',
        { scene, frame: row.id, map, camera, leader },
        scene,
      )
    if (ambience !== 'day' || (engine === 'reforge' && !equal(row.effects.tint, [255, 255, 255])))
      issue(
        'wrong-daylight-under-visible-scene',
        { scene, frame: row.id, ambience, tint: row.effects.tint },
        scene,
      )
    if (music !== (scene === 's021' ? 71 : 8))
      issue('wrong-music-under-visible-scene', { scene, frame: row.id, music }, scene)
    if (visits.at(-1)?.scene !== scene) {
      const entry = trace.events.findLast(
        (event) =>
          event.kind === 'scene-lifecycle' &&
          event.phase === 'ready' &&
          event.scene === scene &&
          event.atMs <= row.atMs,
      )
      const draw = nativeDraws.get(row.id)
      const earliest = firstLit.get(scene)
      const rawDraw = nativeDraws.get(earliest?.id)
      const initial = earliest && {
        frame: earliest.id,
        atMs: earliest.atMs,
        camera: earliest.world.camera,
        map: earliest.world.map,
        cast: orderedCast(earliest, engine, issue),
        occlusion: occlusion(earliest, resources),
        maxLuma: Math.max(...earliest.imageSample),
        renderId: rawDraw?.renderId,
      }
      const first = {
        frame: row.id,
        atMs: row.atMs,
        camera,
        map,
        ambience,
        music,
        cast,
        occlusion: occlusion(row, resources),
        renderId: draw?.renderId,
        initial,
      }
      const continuingRoom = startingHandoff !== undefined && visits.length === 0
      const entered = (candidate) =>
        candidate &&
        entry &&
        candidate.sceneVisit === entry.sceneVisit &&
        candidate.atMs >= entry.atMs
      const continued =
        startingHandoff &&
        draw &&
        rawDraw &&
        draw.sceneVisit === rawDraw.sceneVisit &&
        earliest.atMs > startingHandoff.atMs &&
        !earliest.ink.length &&
        !earliest.slots.length &&
        equal(
          nextChapterView(startingHandoff, engine, issue),
          nextChapterView(earliest, engine, issue),
        )
      if (continuingRoom && !continued)
        issue(
          'native-starting-room-handoff-differs',
          {
            scene,
            first,
            previousFrame: startingHandoff?.id,
            previousAtMs: startingHandoff?.atMs,
          },
          scene,
        )
      if (!continuingRoom && !entered(draw))
        issue('first-visible-frame-without-scene-entry-commit', { scene, first, entry }, scene)
      if (
        !initial ||
        !(continuingRoom ? continued : entered(rawDraw)) ||
        rows.some(
          (candidate) =>
            candidate.id >= initial.frame &&
            candidate.id < first.frame &&
            (!worldIsPainted(candidate) ||
              !candidate.imageSample.some(Boolean) ||
              candidate.world.scene !== scene ||
              candidate.world.map !== map ||
              !equal(candidate.world.camera, camera) ||
              !equal(orderedCast(candidate, engine, issue), cast) ||
              candidate.ink.length ||
              candidate.slots.length),
        )
      )
        issue(
          'incorrect-first-world-pixels-before-full-visibility',
          { scene, first, initial },
          scene,
        )
      if (row.ink.length || row.slots.length)
        issue('old-dialogue-on-scene-first-visible-frame', { scene, first, ink: row.ink }, scene)
      visits.push({ scene, first, tracks: new Map() })
    }
    const tracks = visits.at(-1).tracks
    const actors = new Map(cast.map((pose) => [pose.id, pose]))
    for (const id of new Set([...actors.keys(), ...tracks.keys()])) {
      if (!tracks.has(id)) tracks.set(id, [{ pose: null, frame: visits.at(-1).first.frame }])
      const track = tracks.get(id)
      const pose = actors.get(id) ?? null
      const first = track.length === 1 && track[0].frame === row.id
      if (!first && equal(track.at(-1).pose, pose)) continue
      const drawOrder = nativeDraws.get(row.id)?.order
      const previousInput = keys.findLast(({ order }) => order < drawOrder)
      const input = previousInput && {
        type: previousInput.type,
        key: previousInput.key,
        phase: previousInput.phase,
        order: previousInput.order,
      }
      const point = { frame: row.id, atMs: row.atMs, pose, drawOrder, input }
      if (first) track[0] = point
      else track.push(point)
    }
  }
  const actual = visits.map(({ scene, first: { map, camera, music } }) => [
    scene,
    map,
    camera,
    music,
  ])
  if (!equal(actual, staticFirstViews))
    issue('wrong-first-visible-scene-camera-or-music', { expected: staticFirstViews, actual })
  return visits.map(({ scene, first, tracks }) => ({
    scene,
    first,
    tracks: Object.fromEntries(tracks),
  }))
}

export function inspectNativeCauses(trace, engine, source, keys, issue) {
  const uses = keys.filter(
    ({ type, reason }) => type === 'keydown' && /^use item /u.test(reason ?? ''),
  )
  const game = engine === 'game'
  const specifications = [
    ['bag', 's002', [39613, null], { kind: 'item-private', item: BAG, script: 'use' }],
    ['scroll', 's002', [39835, null], { kind: 'item-private', item: SCROLL, script: 'use' }],
    [
      'linger',
      's002',
      [3196, 37],
      { kind: 'entity-behavior', entity: 'e37', channel: 'trigger', behavior: 'default' },
    ],
    [
      'hall',
      's002',
      [52, 32],
      { kind: 'entity-behavior', entity: 'e32', channel: 'trigger', behavior: 'default' },
    ],
    [
      'village',
      's003',
      [1650, 44],
      { kind: 'entity-behavior', entity: 'e44', channel: 'trigger', behavior: 'default' },
    ],
    ['farewell', 's004', [3531, null], { kind: 'scene-hook', slot: 'onEnter', hook: 'legacy-002' }],
    [
      'market',
      's004',
      [1389, 95],
      { kind: 'entity-behavior', entity: 'e95', channel: 'trigger', behavior: 'legacy-001' },
    ],
    [
      'dealer',
      's005',
      [3485, 125],
      { kind: 'entity-behavior', entity: 'e125', channel: 'trigger', behavior: 'legacy-001' },
    ],
    [
      'landing',
      's021',
      [6998, null],
      { kind: 'scene-hook', slot: 'onEnter', hook: 'from-yuhang-ferry' },
    ],
  ]
  const calls = {}
  let previousOrder = -1
  for (const [id, scene, [ip, actor], author] of specifications) {
    const call = trace.causes.find(
      (event) =>
        event.order > previousOrder &&
        event.scene === scene &&
        (game
          ? event.phase === 'command' &&
            event.channel === 'trigger' &&
            event.ip === ip &&
            event.actor === actor &&
            equal(event.command, source[ip])
          : event.phase === 'run-started' &&
            Object.entries(author).every(([key, value]) => event.author?.[key] === value)),
    )
    if (!call) {
      issue('missing-native-story-caller', { id, scene, ip, author }, id)
      continue
    }
    calls[id] = call
    previousOrder = call.order
  }
  const join = keys.find(({ type, phase }) => type === 'keydown' && phase === 'talk-to-linger')
  if (
    uses.length !== 2 ||
    !(uses[0]?.order < calls.bag?.order && uses[1]?.order < calls.scroll?.order) ||
    !(join?.order < calls.linger?.order)
  )
    issue('item-or-linger-execution-detached-from-confirm-key', {
      useOrders: uses.map(({ order }) => order),
      joinOrder: join?.order,
    })
  if (calls.scroll) {
    const grants = trace.causes
      .filter(
        (event) =>
          event.runId === calls.scroll.runId &&
          event.phase === 'command' &&
          (game ? [39847, 39848].includes(event.ip) : sourceLeaf(event)?.kind === 'learnSkill'),
      )
      .map((event) => String(game ? event.command.operands[0] : sourceLeaf(event).skill))
    if (!equal([...new Set(grants)], SCROLL_SKILLS))
      issue('missing-original-scroll-skill-grants', { grants, expected: SCROLL_SKILLS })
  }
  return calls
}
