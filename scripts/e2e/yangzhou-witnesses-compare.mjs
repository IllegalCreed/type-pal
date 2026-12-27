import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { visitCommands } from './yangzhou-command-path.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'

const confirm = 'confirm the fully drawn story page'
const plans = {
  '075-ji': {
    inputs: [
      ['back-to-ji', 'ask e1650'],
      ['ji-teases', confirm],
    ],
    lengths: [1],
    contacts: [['s089', 'e1650', [102, 37, 0]]],
    calls: [[89, 1650, [14020, 14021, 14022, 14023], 'ask', 1, 'default', 'legacy-002']],
    poses: { e1650: [[1056, 1104, 'down', 0]] },
    speaking: [[1040, 1112, 'up']],
  },
  '080-friends': {
    inputs: [
      ['ask-cleared', 'ask e1544'],
      ['cleared', confirm],
      ['ask-thanks', 'ask e1543'],
      ['thanks', confirm],
    ],
    lengths: [3, 6],
    contacts: [
      ['s081', 'e1544', [109, 16, 0]],
      ['s081', 'e1543', [110, 19, 0]],
    ],
    calls: [
      [81, 1544, [14984, 14985, 14986], 'ask', 1],
      [81, 1543, [14980, 14981, 14982, 14983], 'ask', 1],
    ],
    poses: {
      e1544: [
        [1472, 1008, 'right', 3],
        [1472, 1008, 'up', 2],
      ],
      e1543: [[1440, 1024, 'right', 3]],
    },
    speaking: [
      [1488, 1000, 'down'],
      [1456, 1032, 'left'],
    ],
  },
  '073-keeper': {
    inputs: [
      ['ask-keeper', 'ask e1740'],
      ['did-you-catch-her', confirm],
      ['did-you-catch-her', 'ask e1740'],
      ['thief-too-cunning', confirm],
    ],
    lengths: [2],
    contacts: Array(2).fill(['s093', 'e1740', [81, 30, 0]]),
    calls: [
      [93, 1740, [14331, 14332, 14333], 'ask', 1, 'legacy-001'],
      [93, 1740, [14334, 14335, 14336, 14337, 14338], 'ask', 1, 'legacy-001', 'elusive-thief'],
    ],
    poses: { e1740: [[784, 856, 'right', 3]] },
    speaking: [
      [816, 888, 'left'],
      [816, 888, 'left'],
    ],
  },
  '078-clues': {
    inputs: [
      ['ask-sixth-aunt', 'ask e1607'],
      ...Array(2).fill(['hidden-chamber', confirm]),
      ['ask-third-aunt', 'ask e1608'],
      ...Array(3).fill(['night-visitors', confirm]),
      ['ask-well-guard', 'ask e1593'],
      ['no-entry', confirm],
    ],
    lengths: [105, 6, 32],
    contacts: [
      ['s084', 'e1607', [52, 7, 0]],
      ['s084', 'e1608', [49, 8, 0]],
      ['s084', 'e1593', [36, 1, 0]],
    ],
    calls: [
      [84, 1607, Array.from({ length: 11 }, (_, i) => 14180 + i), 'ask', 2],
      [84, 1608, Array.from({ length: 17 }, (_, i) => 14191 + i), 'ask', 3],
      [84, 1593, [15031, 15032], 'ask', 1],
    ],
    poses: {
      e1607: [
        [704, 464, 'left', 1],
        [704, 464, 'right', 3],
        [704, 464, 'left', 1],
      ],
      e1608: [
        [672, 448, 'right', 9],
        [672, 448, 'down', 0],
        [672, 448, 'right', 9],
      ],
      e1593: [[544, 288, 'right', 9]],
      e1598: [[512, 288, 'down', 0]],
    },
    speaking: [
      [720, 472, 'left'],
      [656, 456, 'up'],
      [560, 296, 'left'],
    ],
  },
}

function entryState(ctx, source) {
  const { r, original, save } = ctx
  const game = r.engine === 'game',
    keeper = source.spec.fragment === '073-keeper',
    ji = source.spec.fragment === '075-ji',
    friends = source.spec.fragment === '080-friends'
  const before = JSON.parse(original),
    initial = {}
  const kit = r.before
  assert.deepEqual(kit, r.after)
  assert.deepEqual(kit.party, keeper || friends ? ['li-xiaoyao', 'lin-yueru'] : ['li-xiaoyao'])
  if (keeper) assert.equal(kit.inventory['271'], 1)
  for (const [j, w] of [before, save].entries()) {
    const state = game ? w.gs : w.world
    assert.deepEqual(
      game ? state.partyMembers : state.party.map((q) => q.id),
      game ? (keeper || friends ? [0, 2] : [0]) : kit.party,
    )
    assert.equal(kit.money, game ? state.dwCash : state.money)
    assert.deepEqual(
      kit.inventory,
      Object.fromEntries(
        state.inventory.filter((t) => t.count > 0).map((t) => [t.itemId, t.count]),
      ),
    )
    assert.deepEqual(
      kit.skills,
      (game
        ? state.PlayerRolesRuntime.rgwMagic
            .map((a) => a[0])
            .filter(Boolean)
            .map(String)
        : state.learnedSkills['li-xiaoyao']
      ).toSorted(),
    )
    assert.equal(
      kit.weapon,
      game ? String(state.PlayerRolesRuntime.rgwEquipment[3][0]) : state.party[0].equipment.weapon,
    )
    if (friends) {
      if (game) {
        const q = state.allEventObjects[1518]
        assert.deepEqual([q.triggerMode, q.triggerResume, q.autoTriggerOnce], [6, undefined, true])
      } else {
        const q = state.script.behaviors.entities.s081?.e1518
        assert.equal(q?.trigger?.cursor, undefined)
        assert.notEqual(q?.triggerActivation?.kind, 'disabled')
      }
    }
    const s = source.spec.end.scene
    for (const { id, spriteNum, sState } of source.scenes[s].eventObjects) {
      if (!spriteNum) continue
      const key = `e${id}`,
        value = game
          ? state.allEventObjects[id].sState
          : (state.script.entityState[s]?.[key] ?? sState)
      if (!j) initial[key] = value
      else assert.equal(value, initial[key], `${key} changed`)
    }
    for (const { owner, first } of source.spec.visits) {
      const key = `e${owner}`
      assert(initial[key] > 0, `${key} hidden`)
      if (game) {
        const npc = state.allEventObjects[owner]
        assert.deepEqual(
          [npc.triggerMode, npc.triggerLabel, npc.triggerResume],
          ji
            ? [2, 'L_13887', { ip: 14020 }]
            : keeper
              ? [3, 'L_14331', j ? { ip: 14334 } : undefined]
              : [2, `L_${first}`, undefined],
        )
      } else {
        const trigger = state.script.behaviors.entities[s]?.[key]?.trigger
        assert.deepEqual(
          trigger?.selection,
          keeper ? { kind: 'use', value: 'legacy-001' } : undefined,
        )
        assert.deepEqual(
          trigger?.cursor,
          ji
            ? { behavior: 'default', at: { kind: 'stage', stage: 'legacy-002' } }
            : keeper && j
              ? { behavior: 'legacy-001', at: { kind: 'stage', stage: 'elusive-thief' } }
              : j
                ? { behavior: 'default', at: { kind: 'stage', stage: 'initial' } }
                : undefined,
        )
      }
    }
  }
  if (keeper) {
    for (let n = 1732; n <= 1748; n++)
      assert.equal(initial[`e${n}`] > 0, [1740, 1745, 1746].includes(n))
    for (const n of [1758, 1759]) assert.equal(initial[`e${n}`], 0)
  } else if (ji) {
    assert.deepEqual([initial.e1649, initial.e1650, initial.e1659], [0, 2, 0])
  } else if (friends) {
    for (const n of [1538, 1539, 1540, 1541, 1542]) assert.equal(initial[`e${n}`], 0)
    for (const n of [1543, 1544]) assert.equal(initial[`e${n}`], 2)
  } else {
    for (const n of [1593, 1598, 1607, 1608]) assert(initial[`e${n}`] > 0, `e${n}`)
    for (const n of [1594, 1595, 1596, 1597, 1615, 1616, 1617]) assert.equal(initial[`e${n}`], 0)
  }
  return initial
}

export function inspectWitnesses(ctx, source) {
  const { spec } = source
  const config = plans[spec.fragment],
    initial = entryState(ctx, source)
  const keeper = spec.fragment === '073-keeper',
    lengths = [...config.lengths, ...(ctx.fresh ? [1] : [])]
  return inspectScene(ctx, source, {
    inputs: config.inputs,
    lengths,
    contacts: config.contacts,
    ports: [],
    track: spec.fragment === '080-friends' ? 31 : 54,
    active: (id) => (initial[id] === undefined ? undefined : initial[id] > 0),
    special({ r, story, rows }, src, views) {
      const runs = visitCommands(
        ctx,
        src,
        interactiveRuns(story, r.engine === 'game'),
        config.calls,
      )
      const readParty = (row) =>
        partyAt(row, keeper || spec.fragment === '080-friends' ? [2, 7] : [2])
      const party = views.flatMap((v) =>
        v.rooms.map((room) => compact(room, ({ row }) => readParty(row))),
      )
      if (keeper) {
        // U1 L1 leaves the follower behind the counter corner. On release
        // she faces the keeper without changing cells. Preserve both draws.
        const trail = [800, 912, 'up']
        const counter = [816, 888, 'left']
        assert.deepEqual(party[0], [
          [[816, 904, 'up'], trail],
          [[832, 896, 'up'], trail],
          [counter, trail],
          [counter, [800, 912, 'left']],
        ])
        if (ctx.fresh) assert.equal(party[1].length, 2)
      } else if (spec.fragment === '080-friends') {
        // Searching turns the follower twice without moving her feet.
        // Match both approaches and the exact turns, not only the leader.
        assert.deepEqual(party[0], [
          [
            [1536, 1008, 'down'],
            [1552, 1016, 'left'],
          ],
          [
            [1520, 1000, 'left'],
            [1552, 1016, 'left'],
          ],
          [
            [1504, 992, 'left'],
            [1552, 1016, 'left'],
          ],
          [
            [1488, 1000, 'down'],
            [1536, 1008, 'left'],
          ],
          [
            [1488, 1000, 'down'],
            [1536, 1008, 'down'],
          ],
          [
            [1504, 1008, 'right'],
            [1504, 992, 'left'],
          ],
          [
            [1520, 1016, 'right'],
            [1472, 992, 'down'],
          ],
          [
            [1504, 1024, 'down'],
            [1488, 1000, 'right'],
          ],
          [
            [1488, 1032, 'down'],
            [1536, 1008, 'right'],
          ],
          [
            [1472, 1040, 'down'],
            [1520, 1016, 'down'],
          ],
          [
            [1456, 1032, 'left'],
            [1504, 1024, 'down'],
          ],
          [
            [1456, 1032, 'left'],
            [1504, 1024, 'left'],
          ],
        ])
        if (ctx.fresh) assert.equal(party[1].length, 2)
      } else {
        assert.deepEqual(
          party.map((p) => p.length),
          [config.lengths.reduce((a, b) => a + b, 1), ...(ctx.fresh ? [2] : [])],
        )
      }
      for (const [id, poses] of Object.entries(config.poses))
        assert.deepEqual(actorDraws(views[0].rooms[0], id), poses, id)
      if (ctx.fresh)
        for (const id of spec.fragment === '075-ji'
          ? ['e1650']
          : keeper
            ? ['e1740']
            : spec.fragment === '080-friends'
              ? ['e1543', 'e1544']
              : ['e1593', 'e1598'])
          assert.deepEqual(
            actorDraws(views[1].rooms[0], id),
            [config.poses[id].at(-1)],
            `${id} after restore`,
          )
      let cursor = 0
      const samples = []
      for (const [i, v] of spec.visits.entries()) {
        const actor = `e${v.owner}`
        for (let k = 0; k < v.pages; k++) {
          const page = r.pages[cursor++]
          const row = rows.find((q) => q.id === page.sampledFrame)
          const face = row.cast.find((t) => t.id === actor)
          assert(face, `${actor} off camera`)
          const pose = [...face.position, face.facing, face.frame]
          const stances = config.poses[actor]
          assert.deepEqual(pose, stances[1] ?? stances[0], `${actor} pose`)
          assert.deepEqual(readParty(row)[0], config.speaking[i], `${actor} listener`)
          assert(runs[i].start <= row.atMs && row.atMs <= runs[i].pages[k])
          samples.push({ actor, frame: row.id, pose })
        }
      }
      assert.equal(cursor, r.pages.length)
      return { shared: { kit: r.before, party, initial }, samples, runs }
    },
  })
}
export const witnessesSource = (spec) =>
  sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
export const compareWitnesses = async (spec, g, r) =>
  compareSide(g, r, await witnessesSource(spec), inspectWitnesses)
