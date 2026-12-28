import type { AuthorStagesFlow } from '@type-pal/content'
import { expect } from 'vitest'
import { sha256Bytes } from '../hash.js'

// Only new entry preparation and foreground tracks need a second digest.
// The original wait receipt still signs the dialogue, the untouched commands
// and the exact instructions replaced by the foreground tracks below.
const choreography = new Map([
  [
    's108/e2005/trigger/default/initial',
    'd4d61142e9c83565120e7c1e27756461863e7e0505e12084b9ed0a9f5eb359ce',
  ],
  [
    's124/e2208/trigger/default/initial',
    'fb7d78a4f70d99adb1d7df308da1c6686b936926c7b532739a43b783ba6a5306',
  ],
  [
    's100/onEnter/default/initial',
    '53604062d476f4b744c2ba417e9559ea8ca65647e4a049edc3509edfb96c2c8f',
  ],
  [
    's125/onEnter/default/initial',
    '06e52b238facc68eaf194450c2790e7fc85cc6734a35f3b8fbfb89d045319fa3',
  ],
  [
    's133/onEnter/default/initial',
    '02430761abd900e44b1a98a7545f311fadbbae3fb1e9deea86369002d49038db',
  ],
  [
    's140/onEnter/default/initial',
    'fdfadf05cef9d1f83d596f11db18e18a3cb175ad368f1b948c8a26ac6211a073',
  ],
  [
    's141/onEnter/default/initial',
    '0a3ed6cd4875eb8aa1df54440f2958ebc28d349d7e899c83a3e2ecec629f82f3',
  ],
  [
    's142/onEnter/default/initial',
    '208685c7d70360e4337efb87615b621e47c06f788bb0ee5365125083376a5381',
  ],
  [
    's143/onEnter/default/initial',
    '23fc63512afcee714fff3b6c229e58378c959be101c1de6dce0f711a346a7391',
  ],
  [
    's155/onEnter/default/initial',
    '56c3510a11424d3e738824e06572541acc213f2777f90b5ce70fe6d104dd57a4',
  ],
])

export async function capitalReceiptBody(
  key: string,
  stage: AuthorStagesFlow['stages'][number],
): Promise<readonly unknown[] | undefined> {
  const { body, entry } = stage
  const prepare = entry?.prepare ?? []
  const scene = key.split('/')[0]
  const restored: unknown[] = []
  let cursor = 0
  function replace(at: number, now: unknown[], ...old: unknown[]) {
    expect(at).toBeGreaterThanOrEqual(cursor)
    expect(body.slice(at, at + now.length), `${key} #${at}`).toStrictEqual(now)
    restored.push(...body.slice(cursor, at), ...old)
    cursor = at + now.length
  }

  // Count the actual last cue, including repetitions. A parallel walk is not
  // the sum of all actors' walking times. Zero identifies the party track.
  function timeline(at: number, ...ends: [number, number][]) {
    const command = body[at]
    if (command?.kind !== 'sceneTimeline') throw new Error(`missing timeline ${key} #${at}`)
    const actual = command.tracks.map((track) => [
      track.id,
      Math.max(
        ...track.cues.map(
          (cue) => cue.atMs + (cue.repeat ? (cue.repeat.count - 1) * cue.repeat.intervalMs : 0),
        ),
      ),
    ])
    expect(actual, command.label).toEqual(
      ends.map(([actor, ticks]) => [actor ? `actor-${actor}` : 'party', ticks * 100]),
    )
    return command
  }
  function top(at: number) {
    const q = body[at]
    if (q?.kind !== 'dialog') throw new Error(`missing dialogue ${key} #${at}`)
    const { slot, ...cue } = q.cue
    expect(slot).toBe('top')
    replace(at, [q], { ...q, cue })
  }
  function load(at: number) {
    const q = body[at]
    if (q?.kind !== 'loadScene') throw new Error(`missing transfer ${key} #${at}`)
    const { pos, ...old } = q
    expect(pos).toBe('current')
    replace(at, [q], old)
  }
  const clear = { kind: 'clearDialog' }
  const wait = (ticks: number) => ({ kind: 'wait', ms: ticks * 100 })
  const target = (id: number) => ({ scene, entity: `e${id}` })
  const party = (facing: string) => ({ facing, kind: 'setPartyFacing' })
  const pose = (id: number, facing: string) => [
    { facing, kind: 'setEntityFacing', target: target(id) },
    { frame: 0, kind: 'setEntityFrame', target: target(id) },
  ]
  const auto = (id: number, step = 1) => ({
    kind: 'selectEntityBehavior',
    target: target(id),
    channel: 'auto',
    selection: step ? { kind: 'use', value: `legacy-00${step}` } : { kind: 'disabled' },
  })
  const move = (speed: string, col: number, row: number) => ({
    kind: 'moveParty',
    speed,
    to: { col, height: 0, row },
  })
  const state = (id: number, value: number) => ({
    kind: 'setEntityState',
    state: value,
    target: target(id),
  })
  switch (key) {
    case 's100/e1830/trigger/default/initial':
      replace(0, [
        { kind: 'takeEntity', target: target(1830) },
        { kind: 'faceEntityToParty', target: target(1830) },
        { kind: 'setEntityFrame', target: target(1830), frame: 0 },
      ])
      top(4)
      top(6)
      replace(7, [clear, { kind: 'releaseEntity', target: target(1830) }])
      break
    case 's108/e2000/trigger/default/initial':
      replace(0, [{ kind: 'faceEntityToParty', target: target(2000) }])
      replace(10, [clear])
      break
    case 's108/e2005/trigger/default/initial':
      replace(0, [{ kind: 'faceEntityToParty', target: target(2005) }])
      replace(2, [wait(1)], auto(2005))
      replace(
        4,
        [timeline(4, [0, 15], [2005, 10], [2002, 17], [2003, 17], [2004, 17])],
        wait(4),
        move('run', 107, 70),
        wait(2),
        state(2002, 2),
        state(2003, 2),
        state(2004, 2),
        wait(2),
        move('run', 112, 70),
        wait(2),
      )
      for (const at of [12, 23]) {
        const repeat = body[at + 1]
        if (repeat?.kind !== 'repeat') throw new Error(`missing Liu's gesture ${key} #${at}`)
        expect(repeat.body).toHaveLength(3)
        expect(repeat.body[2]).toEqual(wait(1))
        replace(at, [clear, repeat], { ...repeat, body: [...repeat.body.slice(0, 2), clear] })
      }
      replace(39, [wait(1)])
      replace(
        49,
        [clear, timeline(50, [2002, 4], [2003, 14], [2004, 14]), wait(4)],
        auto(2003),
        auto(2004),
        wait(2),
        ...pose(2002, 'right'),
        wait(2),
        ...pose(2002, 'up'),
        wait(14),
      )
      replace(
        53,
        [clear, timeline(54, [2004, 40], [2005, 47], [2003, 53], [2002, 51]), wait(5)],
        auto(2005, 2),
        auto(2003, 2),
        auto(2004, 2),
        wait(30),
        ...pose(2002, 'right'),
        wait(10),
        auto(2002),
        wait(16),
      )
      break
    case 's124/e2208/trigger/default/initial':
      top(0)
      replace(3, [clear])
      replace(5, [timeline(5, [2206, 31])], wait(31))
      replace(7, [clear])
      replace(9, [{ dir: 'out', kind: 'fade', ms: 600 }])
      replace(13, [{ kind: 'setEntityFrame', target: target(2209), frame: 2 }])
      replace(19, [], body[9])
      replace(59, [clear])
      break
    case 's100/onEnter/default/initial':
      replace(
        0,
        [
          timeline(0, [1805, 12], [1806, 11], [1807, 12], [0, 12]),
          party('up'),
          body[2],
          clear,
          timeline(4, [1805, 25], [1806, 24], [1807, 25], [0, 21]),
        ],
        ...prepare.slice(0, 6),
        wait(9),
        move('slow', 34, 7),
        body[2],
        wait(8),
        party('right'),
        wait(1),
        party('down'),
        wait(8),
        party('left'),
        wait(4),
        party('down'),
        wait(4),
      )
      replace(15, [clear])
      replace(
        18,
        [1805, 1806, 1807].map((id) => ({ kind: 'releaseEntity', target: target(id) })),
      )
      break
    case 's125/onEnter/default/initial':
      replace(0, [], ...prepare.slice(0, 3))
      replace(14, [clear])
      replace(
        22,
        [clear, timeline(23, [2214, 14], [0, 8])],
        auto(2214),
        wait(8),
        party('right'),
        wait(6),
      )
      replace(25, [timeline(25, [2214, 6], [0, 2])], wait(2), party('down'), wait(4))
      replace(27, [timeline(27, [2214, 12])], wait(12))
      replace(29, [clear, timeline(30, [2214, 20])], wait(20))
      replace(32, [wait(1), state(2214, 0), wait(3)], wait(4))
      break
    case 's133/onEnter/default/initial': {
      replace(
        0,
        [timeline(0, [2316, 37], [2315, 32], [0, 34]), wait(1)],
        prepare[0],
        wait(8),
        move('fast', 103, 35),
        party('up'),
        wait(4),
        move('fast', 103, 28),
        move('fast', 100, 28),
        wait(4),
      )
      replace(3, [clear])
      for (const i of [6, 12, 17]) replace(i, [wait(1), body[i + 1], clear], clear, body[i + 1])
      for (const i of [22, 25]) replace(i, [wait(1)], clear)
      replace(
        29,
        [clear, timeline(30, [2316, 18], [0, 8]), wait(1)],
        auto(2316),
        wait(8),
        party('down'),
        wait(10),
        ...pose(2316, 'up'),
        clear,
      )
      replace(
        33,
        [clear, timeline(34, [2316, 15], [0, 14], [2315, 20])],
        wait(14),
        party('left'),
        wait(6),
        ...pose(2315, 'right'),
      )
      replace(38, [wait(1)])
      replace(42, [wait(1)], clear)
      replace(60, [clear])
      const rows = [{ text: 'dlg.5557' }, { text: 'dlg.5558' }]
      replace(
        65,
        [{ cue: { rows, slot: 'top', identity: { kind: 'narration' } }, kind: 'dialog' }],
        {
          cue: { rows, slot: 'top', identity: { kind: 'unbound', speaker: 'spk.小雪' } },
          kind: 'dialog',
        },
      )
      replace(68, [clear])
      replace(71, [wait(1)], clear)
      break
    }
    case 's140/onEnter/default/initial':
      replace(12, [clear, timeline(13, [2372, 41]), wait(1)], auto(2372), wait(42))
      replace(16, [clear, timeline(17, [2372, 5]), wait(7)], wait(12))
      replace(24, [clear])
      replace(36, [clear])
      replace(42, [timeline(42, [2371, 48])], auto(2371), wait(48))
      replace(46, [timeline(46, [2376, 59]), wait(1)], wait(60))
      load(49)
      break
    case 's141/onEnter/default/initial':
      replace(0, [timeline(0, [2379, 36], [2380, 35])], ...prepare, wait(36), ...pose(2379, 'left'))
      replace(3, [clear, timeline(4, [2379, 9], [2380, 12])], wait(4), auto(2379), wait(8))
      replace(8, [clear])
      replace(26, [clear])
      replace(36, [timeline(36, [2380, 35]), wait(1)], auto(2380), wait(36))
      load(38)
      break
    case 's142/onEnter/default/initial':
      replace(0, [timeline(0, [2382, 30])], ...prepare, wait(30), auto(2382, 0))
      replace(
        14,
        [timeline(14, [2383, 4], [2384, 8]), wait(6)],
        auto(2383),
        wait(4),
        state(2383, 0),
        state(2384, 1),
        wait(10),
      )
      load(16)
      break
    case 's143/onEnter/default/initial':
      replace(0, [], prepare[0])
      replace(2, [clear])
      replace(26, [clear])
      load(33)
      break
    case 's155/onEnter/default/initial':
      replace(0, [timeline(0, [2517, 6]), wait(1)], ...prepare.slice(0, 3), wait(8))
      replace(3, [clear])
      replace(
        30,
        [clear, timeline(31, [2517, 20], [2519, 16]), wait(2)],
        auto(2517),
        wait(8),
        ...pose(2519, 'up'),
        wait(8),
        ...pose(2519, 'right'),
        wait(6),
      )
      replace(37, [clear])
      replace(54, [clear])
      break
    default:
      return undefined
  }
  const tracks = body.filter((command) => command.kind === 'sceneTimeline')
  if (entry || tracks.length || choreography.has(key)) {
    const proof = new TextEncoder().encode(JSON.stringify([entry, tracks]))
    expect(await sha256Bytes(proof), key).toBe(choreography.get(key))
  }
  return [...restored, ...body.slice(cursor)]
}
