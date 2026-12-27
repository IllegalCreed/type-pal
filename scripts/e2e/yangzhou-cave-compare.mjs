import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { readGoldenToadSources } from './boss-entrances/golden-toad-presentation.mjs'
import { scenarios } from './boss-entrances/scenarios.mjs'
import { hikeRetirements } from './guiyin-hike-admission.mjs'
import { fieldSounds } from './mountain-audio.mjs'
import { confirm, objectState, runOrder, travel } from './mountain-dialogue.mjs'
import { fieldContacts } from './mountain-meetings.mjs'
import { sprite } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { revisit, warningAgain, warningVisit } from './yangzhou-cave.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'

export function originalRevisit({ scenes, definitions, commands }) {
  return readGoldenToadSources(
    {
      gameScene: scenes.s103,
      diskRevisitScene: scenes.s101,
      rfScene: definitions.s103,
      revisitScene: definitions.s101,
    },
    commands,
    scenarios['golden-toad'],
  )
}

const defeated = fieldContacts('086')
  .flat()
  .map(([id]) => id)
const valley = {
  encounters: Array.from({ length: 19 }, (_, i) => [101, 1849 + i]),
  alreadyDefeated: defeated,
}

function pendingRevisit(save) {
  if (save.gs) assert.equal(save.gs.sceneOnEnterOverride[102], 21484)
  else
    assert.deepEqual(save.world.script.behaviors.scenes.s101.onEnter.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
  assert.equal(objectState(save, 's101', 1846, 2), 0)
  assert.equal(objectState(save, 's103', 1909, 0), 0)
}

export function readyForToad(save) {
  assert.equal(objectState(save, 's103', 1908, 1), 1)
  assert.equal(objectState(save, 's103', 1909, 0), 2)
  assert.equal(objectState(save, 's103', 1910, 0), 0)
  if (save.gs) {
    const npc = save.gs.allEventObjects[1908]
    assert.deepEqual(
      [npc.x, npc.y, npc.facing, npc.scriptedFrame, npc.triggerLabel],
      [880, 856, 'down', 0, 'L_21515'],
    )
  } else {
    const { behaviors, entityPos } = save.world.script
    assert.deepEqual(behaviors.entities.s103.e1908.trigger.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
    assert.deepEqual([entityPos.s103.e1908.col, entityPos.s103.e1908.row], [81, 26])
  }
}

// L21418 / L21475: turning the woman, clearing the last page and
// pushing the party out are three separately observable changes.
function expulsion(room, woman, again) {
  const facing = [848, 856, 'right', 9]
  assert.deepEqual(woman, again ? [facing] : [[848, 856, 'left', 3], facing])
  const speaking = room.filter(({ row }) => row.slots.length)
  assert(speaking.length)
  for (const { row } of speaking) {
    assert.equal(sprite(row, 'e1908')?.frame, 9)
    assert.deepEqual(sprite(row).position, [896, 896])
  }
  const last = speaking.at(-1).row
  const retreat = room.filter(({ row }) => row.id > last.id)
  for (const { row } of retreat) assert(!row.slots.length && !row.marks.length)
  const steps = compact(retreat, ({ row }) => partyAt(row))
  assert.deepEqual(steps, [
    [
      [912, 904, 'right'],
      [928, 912, 'left'],
    ],
    [
      [928, 912, 'right'],
      [880, 888, 'left'],
    ],
  ])
  const from = retreat[0].row
  const to = retreat.find(({ row }) => sprite(row).position[0] === 928)?.row
  assert(to && to.atMs > from.atMs)
  return steps
}

// L21399 places the party without a step. L21490 and L21492
// continue each engine's own incoming cycle, even across the blackout.
function bridgeGait(cave, bridge, points) {
  const foot = ({ row }) => [...sprite(row).position, sprite(row).frame]
  const last = compact(cave, foot).slice(-4)
  const phase = cycle.findIndex((_, end) =>
    last.every(
      ([x, y, frame], i) =>
        x === 544 - 16 * i && y === 1808 + 8 * i && frame === cycle[(end + 1 + i) % 4],
    ),
  )
  assert(phase >= 0, `incomplete stride entering bridge ${JSON.stringify(last)}`)
  const [first, second] = points.slice(1)
  const throughTurn = bridge.slice(
    0,
    bridge.findIndex(({ row }) => sprite(row).facing === 'right'),
  )
  assert.deepEqual(compact(throughTurn, foot), [
    [...points[0], 0],
    [...first, cycle[(phase + 1) % 4]],
    [...second, cycle[(phase + 2) % 4]],
  ])
  return phase
}

function returnToBridge(room, expected) {
  const walk = compact(room, ({ row }) => partyAt(row))
  // L21493 only turns Yueru. She must follow the second displacement,
  // then hold that position through both of Xiaoyao's turns.
  const companion = [896, 896, 'down']
  assert.deepEqual(walk.slice(0, 5), [
    [
      [...expected[0], 'down'],
      [912, 888, 'down'],
    ],
    [
      [...expected[1], 'down'],
      [912, 888, 'down'],
    ],
    [[...expected[2], 'down'], companion],
    [[...expected[2], 'right'], companion],
    [[...expected[2], 'up'], companion],
  ])
  for (const { row } of room) {
    if (row.slots.length) {
      assert.deepEqual(sprite(row).position, expected[2])
      assert.equal(sprite(row, 'party-member-1').frame, 0)
    }
    if (sprite(row).facing === 'right') assert(!row.slots.length && !row.marks.length)
  }
}

function phase(ctx, source, views) {
  const { spec } = source
  const { save, original } = ctx
  const start = JSON.parse(original),
    again = spec === warningAgain
  const pin = travel(ctx)
  const party = views.flatMap((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))),
  )
  const rooms = views[0].rooms,
    first = rooms[0]
  const woman = actorDraws(first, 'e1908')
  assert(woman.length && woman.every(([x, y]) => x === 848 && y === 856))
  assert.deepEqual(actorDraws(first, 'e1909'), [])
  if (spec !== revisit) {
    runOrder(ctx, [
      ['s103', 1908, again ? 21475 : 21418, 'default', again ? 'legacy-002' : 'initial'],
    ])
    if (again) pendingRevisit(start)
    pendingRevisit(save)
    const back = compact(first, ({ row }) => partyAt(row)[0].slice(0, 2))
    assert.deepEqual(back.slice(-3), [
      [896, 896],
      [912, 904],
      [928, 912],
    ])
    const steps = expulsion(first, woman, again)
    return { ambient: fieldSounds(ctx, source), shared: { party, woman, back, pin, steps } }
  }
  pendingRevisit(start)
  // inspectScene already proved that no new battle was prepared.
  const clocks = hikeRetirements(ctx, start, valley, [])
  const facts = originalRevisit(source)
  runOrder(ctx, [
    ['s103', 1904, 21398],
    ['s101', null, 21484, 'legacy-001'],
    ['s101', 1843, 21394],
    ['s103', null, 21561, 'after-revisit'],
  ])
  readyForToad(save)
  const back = compact(rooms[1], ({ row }) => partyAt(row)[0].slice(0, 2))
  assert.deepEqual(back.slice(0, 3), facts.back)
  returnToBridge(rooms[1], facts.back)
  const approachPhase = bridgeGait(first, rooms[1], facts.back)
  const second = actorDraws(rooms[2], 'e1908')
  assert.deepEqual(second, [[...facts.relocated, 'down', 0]])
  const toad = actorDraws(rooms[2], 'e1909')
  assert.deepEqual(toad, [[...facts.toad.position, 'down', 0]])
  return {
    ambient: fieldSounds(ctx, source),
    clocks,
    approachPhase,
    shared: { party, back, woman, second, toad, pin },
  }
}
async function compare(spec, g, r) {
  const replay = spec === revisit
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  if (replay) {
    const facts = originalRevisit(source)
    assert.deepEqual(spec.walks[2].holds, scenarios['golden-toad'].revisit.cave)
    assert.deepEqual(
      [facts.steps.into.length, facts.steps.out.length, facts.steps.approach.length],
      [3, 4, 126],
    )
  }
  const checks = (ctx) => ({
    inputs: spec.visits.flatMap((v) => Array(v.pages).fill([v.id, confirm])),
    lengths: [
      ...(replay ? [129, 4, 126] : [spec === warningAgain ? 2 : 128]),
      ...(ctx.fresh ? [1] : []),
    ],
    transitions(config, rows, scenes, ports) {
      const firstFullStep = replay ? new Map([[21399, 21490]]) : undefined
      return caveTransfers({ ...config, firstFullStep }, rows, scenes, ports)
    },
    contacts: replay
      ? [
          ['s103', 'e1904', [130, 99, 0]],
          ['s101', 'e1843', [84, 26, 0]],
        ]
      : [['s103', 'e1908', [84, 28, 0]]],
    scenes: replay ? ['s103', 's101', 's103'] : ['s103'],
    ports: replay ? [21398, 21394] : [],
    track: 36,
    trackAt: (q) => (q.world.scene === 's101' ? 35 : 36),
    musicChanges: replay
      ? [
          ['music-start', 35],
          ['music-start', 36],
        ]
      : [],
    active(id, row, pass, i) {
      if (id === 'e1846' || id === 'e1847') return false
      if (id === 'e1909')
        return replay && (i > 0 || pass.sceneVisit > ctx.story.worldRenders[0].sceneVisit)
      if (row.world.scene === 's101' && Number(id.slice(1)) >= 1849 && Number(id.slice(1)) <= 1867)
        return !defeated.includes(Number(id.slice(1)))
    },
    special: phase,
  })
  return compareSide(g, r, source, (ctx, src) => inspectScene(ctx, src, checks(ctx)))
}
export const compareWarning = (g, r) => compare(warningVisit, g, r)
export const compareWarningAgain = (g, r) => compare(warningAgain, g, r)
export const compareRevisit = (g, r) => compare(revisit, g, r)
