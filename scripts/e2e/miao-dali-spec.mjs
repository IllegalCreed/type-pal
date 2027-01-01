import assert from 'node:assert/strict'
import { encounterFiles } from './capital-encounter.mjs'
import { forestFights } from './miao-fights.mjs'
import { march } from './miao-march.mjs'
import { jewel } from './miao-peach-jewel.mjs'
import { enemyImage } from './tower-fights.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const sites = {
  179: [2949, 2958, 149],
  186: [3130, 3149, 150],
  201: [3352, 3381, 187],
  202: [3382, 3401, 162],
  205: [3439, 3457, 170],
  206: [3458, 3494, 163],
  207: [3495, 3545, 166],
  208: [3546, 3563, 167],
  209: [3564, 3578, 169],
  210: [3579, 3579, 172],
  211: [3580, 3584, 173],
  212: [3585, 3605, 186],
  214: [3645, 3652, 212],
}
const range = (n) => [n, ...sites[n]]
const entry = 'miao-dali'
const dir = { R: ['right', 1, 0], D: ['down', 0, 1], L: ['left', -1, 0], U: ['up', 0, -1] }
function probe({ position: [x, y] }, key) {
  const [face, h, v] = dir[key]
  return [`${key}1`, [x + h, y + v], face]
}
const outlet = {
  weapon: [16, 161, 2000],
  stock: [18, 148, 100],
  equipment: [17, 160, 900],
  herbal: [19, 101, 280],
  ineligible: [18, 144, 800],
  list: [0, null, 0],
  resell: [0, 148, -50],
}
function service(label) {
  const [shop, item, price] = outlet[label]
  return {
    label,
    ...(label === 'resell' ? { noQuote: '144' } : {}),
    shop,
    price,
    mode: shop ? 'buy' : 'sell',
    select: item ? String(item) : undefined,
    farewellPages: Number(shop === 0 || shop === 19),
  }
}
const names = ['anu', 'li-xiaoyao']
export const fieldEncounters = {
  3353: {
    scene: 's201',
    owner: 'e3353',
    position: [140, 42],
    ip: 29953,
    start: 29972,
    field: 35,
    music: 42,
    team: 224,
    id: 463,
    hp: 4400,
    exp: 7000,
    cash: 1600,
    hook: 'ready',
    entry: 42930,
    party: names,
  },
  3486: {
    scene: 's206',
    owner: 'e3486',
    position: [74, 50],
    ip: 29362,
    start: 29404,
    field: 23,
    music: 37,
    team: 240,
    id: 457,
    hp: 2760,
    exp: 450,
    cash: 220,
    hook: null,
    entry: 0,
    party: names,
  },
}
const faceOf = (input) => dir[input.split(' ').at(-1)[0]][0]
function address(first) {
  if (first === 29091) return ['default', 'welcomed']
  if (first === 29126 || first === 30216) return ['legacy-001', 'initial']
  if (first === 30552) return ['legacy-002', 'initial']
  if ([31146, 29309, 29283, 29441, 29698, 29751].includes(first)) return ['default', 'legacy-002']
  return ['default', 'initial']
}
function event(owner, ip, parameters, last) {
  if (owner?.yieldTo) return { ...owner, pages: 0 }
  if (owner === 0) return { negative: ip, pages: 0 }
  if (!owner) return { pages: 0 }
  const [scheme, stage] = address(ip)
  const base = { owner, first: ip, scheme, stage }
  if (owner === 3353) return { ...base, pages: parameters, after: point('s201', 141, 41, 'left') }
  if (typeof parameters === 'string') return { ...base, pages: 1, service: service(parameters) }
  if (typeof parameters === 'number') return { ...base, pages: parameters, awaitActor: last }
  if (parameters.length === 3) {
    const [item, count, text] = parameters
    return { ...base, pages: 0, reward: { item, count, text } }
  }
  const [n, x, y, heading] = parameters
  return {
    ...base,
    touch: true,
    pages: last ?? 0,
    after: point(`s${n}`, x, y, heading),
    arrival: ip === 29703 ? 2 : 0,
  }
}
function field(parent, fragment, title, track, key, rows) {
  let end = parent.end
  const scenes = new Set([end.scene]),
    legs = [],
    visits = [],
    events = []
  for (const [moves, foot, owner, ip, body, last] of rows) {
    const at = point(end.scene, ...foot, moves ? faceOf(moves) : end.facing)
    const id = `dali-${fragment}-${events.length + 1}`
    const e = { ...event(owner, ip, body, last), at, scene: at.scene, face: at.facing, id }
    end = e.after ?? at
    scenes.add(end.scene)
    // A floor script can take over at the landing before committing its
    // release. L29703 descends the stairs before painting the first page.
    if (moves) {
      const dialogue = e.touch && e.pages
      const destination =
        e.owner === 3353
          ? at
          : dialogue
            ? e.first === 29703
              ? point('s205', 107, 55, 'right')
              : at
            : end
      legs.push([
        id,
        moves,
        destination.position,
        e.owner,
        destination.scene,
        dialogue ? 'dialogue' : 'ready',
        end,
      ])
    }
    e.leg = legs.length - 1
    assert(e.leg >= 0)
    events.push(e)
    if ((e.owner && !e.touch) || e.pages) visits.push(e)
  }
  const ranges = [...scenes].map((s) => range(Number(s.slice(1))))
  const name = `miao-dali-${title}`
  const spec = {
    ...branch(parent, {
      fragment,
      name,
      endEvent: `after-${name}`,
      ranges,
      legs,
      visits,
      end,
      step: probe(end, key),
      track,
    }),
    entry,
    dali: events,
    pages: visits.reduce(
      (n, v) => n + v.pages + (v.arrival ?? 0) + (v.service?.farewellPages ?? 0),
      0,
    ),
  }
  const encounter = fieldEncounters[events[0].owner]
  if (encounter) {
    assert.equal(events.length, 1)
    return {
      ...spec,
      actor: encounter.owner,
      battleScene: encounter.scene,
      encounter,
      battlePages: 0,
      worldPages: spec.pages + (encounter.team === 224 ? 2 : 0),
      extraSources: [...encounterFiles, enemyImage(encounter.id)],
    }
  }
  if (visits.some((v) => v.service))
    spec.extraSources = [
      'data/extracted/data/items.json',
      'data/extracted/data/stores.json',
      'projects/pal/content/shops.json',
    ]
  return spec
}
function route(parent, fragment, title, track, key, kind, entries) {
  if (Array.isArray(kind)) return field(parent, fragment, title, track, key, kind)
  assert.equal(entries.length, 1)
  const n = Number(parent.end.scene.slice(1)),
    s = range(n)
  if (kind === 'jewel') {
    const [[word, ip, [area, x, y], heading]] = entries
    assert.deepEqual([word, ip, area], ['earth', 39805, 206])
    const end = point('s206', x, y, heading)
    return jewel(
      parent,
      entry,
      fragment,
      `dali-${title}`,
      track,
      [s, range(206)],
      end,
      probe(end, key),
      '267',
      0,
    )
  }
  assert.equal(kind, 'march')
  const [[moves, foot]] = entries
  const end = point(parent.end.scene, ...foot, faceOf(moves))
  const afterBattle = fragment.startsWith('240-walk-out-')
  const fights = forestFights(n, [4, 0], afterBattle)
  return march(
    parent,
    entry,
    fragment,
    `dali-${title}`,
    s,
    track,
    fights,
    [[null, moves, foot]],
    end.facing,
    probe(end, key),
  )
}

// Record the row transfers on both sides of a cave crossing, including
// the arrival fade and the native reload. Other towns keep their own taps.
export function daliSpec(...args) {
  const spec = route(...args)
  return Object.keys(spec.maps).some((id) => id === 's201' || id === 's212')
    ? { ...spec, traceConfig: 'scripts/e2e/miao-lava.config.mts' }
    : spec
}
