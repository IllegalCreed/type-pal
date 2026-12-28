import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import {
  contacts,
  door,
  marketCalls,
  marketState,
  streetReturn,
} from './capital-market-evidence.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { sleepActors, sleepEffects } from './capital-sleep-effects.mjs'
import { streetCast, streetExtras, streetVisible } from './capital-street-cast.mjs'
import { witnesses } from './capital-witnesses.mjs'
import { confirm, objectState } from './mountain-dialogue.mjs'
import { compact, directions, pixel } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'
import { askKey } from './yangzhou-visits.mjs'

const visitors = witnesses.visits.map((v) => ({ ...v, at: witnesses.walks[v.leg].completion }))
const wave = (scene, behavior) => ({ scene, owner: null, first: 19792, last: 19794, behavior })
const events = [
  visitors[0],
  door('s108', 1997, 15619, 138, 96),
  wave('s116', 'legacy-001'),
  door('s116', 2149, 15627, 168, 57),
  wave('s115', 'legacy-001'),
  door('s115', 2135, 15635, 92, 27),
  wave('s118', 'legacy-002'),
  door('s118', 2162, 15653, 77, 7),
  wave('s114', 'legacy-002'),
  door('s114', 2123, 15661, 128, 26),
  streetReturn,
  ...visitors.slice(1, -2),
  door('s100', 1821, 15895, 96, 7),
  ...visitors.slice(-2),
]

const left = ['e1800', 'e1801', 'e1814', 'e1815', 'e1831']
const arrived = ['e1834', 'e1835', 'e1836', 'e1837', 'e2326']
const actorIds = ['e1811', 'e1812', ...arrived]
function checkInputs(c, runs) {
  const actions = [...c.steps.delivered].filter(([q]) => q.phase !== 'terminal-save')
  let k = 0,
    page = 0
  for (const v of visitors) {
    const call = runs[events.indexOf(v)]
    const take = (reason) => {
      const [a, d] = actions[k++]
      assert.deepEqual(
        [a.reason, a.scene, a.key, d.key],
        [reason, v.scene, askKey(c.r.engine), askKey(c.r.engine)],
      )
      return d.atMs
    }
    assert(take(`ask e${v.owner}`) <= call.at)
    for (let j = 0; j < v.pages; j++) {
      const at = take(confirm)
      assert(at > call.at && at <= call.ended)
      assert.equal(c.r.pages[page++].id, v.id)
    }
  }
  assert.deepEqual([k, page, c.r.after], [actions.length, c.r.pages.length, c.r.before])
}

// L35633 faces down and L35634 resets. The first Search can suspend
// either half of the cycle. Require a real idle submission before the
// next Search and account for every frame between the two answers.
function guardTurn({ r, story, rows, steps }, source) {
  const game = r.engine === 'game'
  const first = r.pages.find((p) => p.id === 'smells-of-wine')
  const last = r.pages.find((p) => p.id === 'stay-away')
  const keys = [...steps.delivered].filter(([a]) => a.reason === 'ask e1836')
  assert.equal(keys.length, 2)
  const ask = keys[1][1].atMs
  const strip = rows.filter((q) => q.id >= first.readyFrame && q.id <= last.readyFrame)
  const poses = compact(strip, (q) => {
    const a = q.cast.find((v) => v.id === 'e1836')
    assert(a && q.painted && !q.black)
    if (a.frame === 0) assert(!q.slots.length)
    return [a.facing, a.frame]
  })
  assert.deepEqual(
    poses,
    [
      ['left', 1],
      ['down', 0],
      ['left', 1],
    ],
    'witness idle recovery',
  )
  const idle = strip.find((q) => q.cast.some((a) => a.id === 'e1836' && a.frame === 0))
  assert(idle.atMs <= ask)
  const auto = story.causes.filter(
    (q) =>
      q.phase === 'command' &&
      q.atMs >= strip[0].atMs &&
      q.atMs <= idle.atMs &&
      (game
        ? q.channel === 'auto' && q.actor === 1836
        : q.occurrence.timing === 'auto' && q.occurrence.self?.entity === 'e1836'),
  )
  const turn = source.commands[35633]
  assert.deepEqual(
    [turn.opcode, turn.operands, source.commands[35634].resetTo],
    [15, [0, 0, 0], 35633],
  )
  if (game) {
    assert.deepEqual(
      auto.map((q) => q.ip),
      auto.length === 1 ? [35633] : [35634, 35633],
    )
    assert.deepEqual(auto.at(-1).command, turn)
  } else {
    const actor = { scene: 's100', entity: 'e1836' }
    const calls = auto.map((q) => q.occurrence.command.command).filter(Boolean)
    const face = { kind: 'setEntityFacing', target: actor, facing: 'down' }
    const frame = { kind: 'setEntityFrame', target: actor, frame: 0 }
    assert.deepEqual(
      calls.filter((q) => q.kind !== 'wait'),
      calls.some((q) => q.kind === 'setEntityFrame') ? [frame, face] : [face],
    )
    const release = story.causes.find(
      (q) =>
        q.phase === 'command' &&
        q.occurrence.command.command?.kind === 'releaseEntity' &&
        q.occurrence.command.command.target.entity === 'e1836',
    )
    assert(release && release.order < auto[0].order)
  }
  return poses
}

function verifyWitnesses(c, views, sources, pages) {
  const game = c.r.engine === 'game'
  const changes = {
    e1811: ['down'],
    e1812: ['up'],
    e1834: ['left', 'up'],
    e1835: ['right', 'up'],
    e1836: ['down', 'left'],
    e1837: ['down'],
    e2326: ['left', 'right'],
  }
  for (const w of [JSON.parse(c.original), c.save]) {
    for (const id of [...left, ...arrived]) {
      const n = Number(id.slice(1))
      const scene = n === 2326 ? 's135' : 's100'
      const expected = left.includes(id) ? 0 : n === 1837 ? 1 : 2
      assert.equal(objectState(w, scene, n, sources.get(scene).get(id).sState), expected, id)
    }
  }
  for (const v of views)
    for (const room of v.rooms) {
      const scene = room[0].pass.scene
      for (const id of actorIds) {
        const raw = sources.get(scene).get(id)
        if (!raw) continue
        for (const { row, pass } of room) {
          const a = pass.actors.get(id)
          assert.deepEqual(pixel(a.position, game), [raw.x, raw.y])
          assert(changes[id].includes(a.facing), id)
          const seen = row.cast.find((q) => q.id === id)
          if (seen)
            assert.deepEqual(
              [seen.facing, seen.frame],
              [a.facing, directions.indexOf(a.facing) * raw.nSpriteFrames],
              id,
            )
        }
      }
    }
  const expected = visitors.flatMap((v) => Array(v.pages).fill(v))
  return pages.map(({ frame }, i) => {
    const v = expected[i]
    const p = c.rows.find((q) => q.id === frame).cast.find((a) => a.id === `e${v.owner}`)
    const a = sources.get(v.scene).get(p.id)
    const d = v.owner === 2007 ? a.direction : (directions.indexOf(v.face) + 2) % 4
    assert.deepEqual(
      [p.position, p.facing, p.frame],
      [[a.x, a.y], directions[d], a.nSpriteFrames * d + a.currentFrameNum],
      v.id,
    )
    return [p.id, p.frame]
  })
}
export function inspectCapitalWitnesses(ctx, source) {
  const sleep = sleepEffects(ctx, source)
  const runs = marketCalls(ctx, source, events)
  checkInputs(ctx, runs)
  return inspectScene(ctx, source, {
    track: 32,
    trackAt: (q) => (['s100', 's135'].includes(q.world.scene) ? 53 : 32),
    musicChanges: [['music-start', 53]],
    waveAt: sleep.waveAt,
    lengths: [16, 77, 80, 49, 25, 21, 3, 1, 10, 2, 8, 64, 5, 1],
    scenes: ['s108', 's116', 's115', 's118', 's114', 's100', 's135'],
    ports: [15619, 15627, 15635, 15653, 15661, 15895],
    transferLegs: [1, 2, 3, 4, 5, 11],
    contacts: contacts(events),
    interactions: () => runs,
    active(id, ...args) {
      if (left.includes(id)) return false
      if (arrived.includes(id)) return true
      return sleep.active(id, ...args) ?? streetVisible(id)
    },
    special(c, src, views, actors, pages) {
      const except = new Set([
        ...butterflies,
        ...streetExtras,
        ...sleepActors,
        ...left,
        ...actorIds,
      ])
      fieldCast(views, actors, src, c.r.engine === 'game', except)
      const path = views.map((v) =>
        v.rooms.map((room) => compact(room, ({ row }) => partyAt(row, [7, 2]))),
      )
      const poses = verifyWitnesses(c, views, actors, pages)
      const residents = capitalResidents(c, src, views, actors)
      const garden = gardenCast(c, src, views, actors)
      const street = streetCast(c, src, views, actors)
      return {
        shared: { poses, turn: guardTurn(c, src), path, state: marketState(c) },
        garden,
        street,
        residents,
        runs,
        ...sleep.audit(views, actors),
      }
    },
  })
}
export async function compareCapitalWitnesses(g, r) {
  return compareSide(
    g,
    r,
    await sideSource(
      witnesses,
      visitors.map((v) => [v.first, v.last, v.scene]),
    ),
    inspectCapitalWitnesses,
  )
}
