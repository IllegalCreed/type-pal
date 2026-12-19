import { validateAuthorScenes } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  body,
  entity,
  intent,
  open,
  outcomeKinds,
  party,
  partyIntent,
  pos,
} from './__tests__/motion-plan-fixture.js'
import {
  MotionFairnessClock,
  type MotionPlan,
  motionActorKey,
  planEntityMotion,
  type SideStick,
} from './entity-motion.js'
import { WorldMotionRuntime } from './world-motion-runtime.js'

function winnerOfAB(plan: MotionPlan): string {
  const winners = plan.outcomes
    .filter((outcome) => outcome.kind === 'moved')
    .map((outcome) => motionActorKey(outcome.actor))
    .filter((key) => key === '1:a' || key === '1:b')
  expect(winners).toHaveLength(1)
  return winners[0]!
}

describe('entity motion deterministic arbitration', () => {
  test('same destination has one stable winner and ignores input order', () => {
    const actors = [body('a', pos(0)), body('b', pos(2))]
    const intents = [intent('a', pos(0), pos(1)), intent('b', pos(2), pos(1))]
    const forward = planEntityMotion({ tick: 0, actors, intents, terrainBlocked: open })
    const reversed = planEntityMotion({
      tick: 0,
      actors: [...actors].reverse(),
      intents: [...intents].reverse(),
      terrainBlocked: open,
    })
    expect(outcomeKinds(forward)).toEqual({ '1:a': 'moved', '1:b': 'blocked' })
    expect(reversed).toEqual(forward)
  })

  test('two-way swap and a three-actor cycle never exchange occupied positions', () => {
    const swap = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0)), body('b', pos(1))],
      intents: [intent('a', pos(0), pos(1)), intent('b', pos(1), pos(0))],
      terrainBlocked: open,
    })
    expect(outcomeKinds(swap)).toEqual({ '1:a': 'blocked', '1:b': 'blocked' })

    const cycle = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0, 0)), body('b', pos(1, 0)), body('c', pos(1, 1))],
      intents: [
        intent('a', pos(0, 0), pos(1, 0)),
        intent('b', pos(1, 0), pos(1, 1)),
        intent('c', pos(1, 1), pos(0, 0)),
      ],
      terrainBlocked: open,
    })
    expect(Object.values(outcomeKinds(cycle))).toEqual(['blocked', 'blocked', 'blocked'])
  })

  test('independent long paths that cross synchronously cannot both move', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(-1, 0)), body('b', pos(0, -1))],
      intents: [intent('a', pos(-1, 0), pos(1, 0)), intent('b', pos(0, -1), pos(0, 1))],
      terrainBlocked: open,
    })
    expect(Object.values(outcomeKinds(plan)).sort()).toEqual(['blocked', 'moved'])
    expect(plan.logicalSubphases).toHaveLength(1)
  })

  test('vacate dependencies are rebuilt globally and cannot admit two actors to one endpoint', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(-2, 1)), body('b', pos(-2, -2)), body('c', pos(-2, 0))],
      intents: [
        intent('a', pos(-2, 1), pos(-2, -1)),
        intent('b', pos(-2, -2), pos(-2, -1)),
        intent('c', pos(-2, 0), pos(-2, -2), { allowSidestep: true }),
      ],
      terrainBlocked: open,
    })
    const acceptedEndpoints = plan.outcomes
      .filter((outcome) => outcome.kind !== 'blocked')
      .map((outcome) => `${outcome.to.col},${outcome.to.row}`)
    expect(new Set(acceptedEndpoints).size).toBe(acceptedEndpoints.length)
    expect(
      plan.outcomes.filter(
        (outcome) =>
          (motionActorKey(outcome.actor) === '1:a' || motionActorKey(outcome.actor) === '1:b') &&
          outcome.kind === 'moved',
      ),
    ).toHaveLength(1)
  })

  test('三人纵队先腾出前格再逐个跟进，顺序由占位关系决定', () => {
    for (const { columns, delta, phases } of [
      { columns: [1, 0, 2], delta: -1, phases: [['1:b'], ['1:a'], ['1:c']] },
      { columns: [0, 1, 2], delta: 1, phases: [['1:c'], ['1:b'], ['1:a']] },
    ]) {
      const ids = ['a', 'b', 'c']
      const plan = planEntityMotion({
        tick: 0,
        actors: columns.map((col, i) => body(ids[i]!, pos(col))),
        intents: columns.map((col, i) => intent(ids[i]!, pos(col), pos(col + delta))),
        terrainBlocked: open,
      })
      expect(outcomeKinds(plan)).toEqual({ '1:a': 'moved', '1:b': 'moved', '1:c': 'moved' })
      expect(plan.logicalSubphases.map((phase) => phase.map(motionActorKey))).toEqual(phases)
    }
  })

  test('a follower cannot enter a dependency position when the leader is terrain-blocked', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0)), body('b', pos(1))],
      intents: [intent('a', pos(0), pos(1)), intent('b', pos(1), pos(2))],
      terrainBlocked: (point) => point.col === 2,
    })
    expect(outcomeKinds(plan)).toEqual({ '1:a': 'blocked', '1:b': 'blocked' })
  })

  test('四方争同一格时用当拍轮次决定胜者，独立更换快照和请求顺序不改变结果', () => {
    const actors = [
      body('d', pos(1, 2)),
      body('b', pos(2, 1)),
      body('a', pos(0, 1)),
      body('c', pos(1, 0)),
    ]
    const intents = [
      intent('d', pos(1, 2), pos(1, 1)),
      intent('b', pos(2, 1), pos(1, 1)),
      intent('a', pos(0, 1), pos(1, 1)),
      intent('c', pos(1, 0), pos(1, 1)),
    ]
    const input = { tick: 3, actors, intents, terrainBlocked: open }
    const before = structuredClone({ actors, intents })
    const plan = planEntityMotion(input)
    expect(outcomeKinds(plan)).toEqual({
      '1:a': 'blocked',
      '1:b': 'blocked',
      '1:c': 'blocked',
      '1:d': 'moved',
    })
    expect(plan.logicalSubphases).toEqual([[entity('d')]])
    for (const order of [
      [0, 1, 2, 3],
      [3, 2, 1, 0],
      [1, 3, 0, 2],
      [2, 0, 3, 1],
    ]) {
      for (const intentOrder of [
        [0, 1, 2, 3],
        [2, 3, 1, 0],
        [3, 2, 1, 0],
      ]) {
        const shuffled = planEntityMotion({
          ...input,
          actors: order.map((i) => actors[i]!),
          intents: intentOrder.map((i) => intents[i]!),
        })
        expect(JSON.stringify(shuffled)).toBe(JSON.stringify(plan))
      }
    }
    expect({ actors, intents }).toEqual(before)
  })

  test('rotated world priority prevents a fixed-id reservation winner', () => {
    const actors = [body('a', pos(0)), body('b', pos(2))]
    const intents = [intent('a', pos(0), pos(1)), intent('b', pos(2), pos(1))]
    const winners: string[] = []
    for (let tick = 0; tick < 8; tick++) {
      const plan = planEntityMotion({ tick, actors, intents, terrainBlocked: open })
      winners.push(winnerOfAB(plan))
    }
    expect(winners).toEqual(['1:a', '1:b', '1:a', '1:b', '1:a', '1:b', '1:a', '1:b'])
  })

  test('component-local eligible clock survives skipped cadence and changing leaf epochs', () => {
    const actors = [body('a', pos(0)), body('b', pos(2))]
    const fairnessClock = new MotionFairnessClock()
    const winners: string[] = []
    for (let attempt = 0; attempt < 8; attempt++) {
      fairnessClock.beginBatch()
      const plan = planEntityMotion({
        // Simulate slow/pacing gaps: these are the only ticks on which this component is eligible.
        tick: 1 + attempt * 2,
        actors,
        intents: [
          intent('a', pos(0), pos(1), { epoch: attempt + 1 }),
          intent('b', pos(2), pos(1), { epoch: attempt + 101 }),
        ],
        fairnessTickForGroup: (members) => fairnessClock.tickForGroup(members),
        terrainBlocked: open,
      })
      fairnessClock.commitBatch(new Set(['1:a', '1:b']))
      winners.push(winnerOfAB(plan))
    }
    expect(winners).toEqual(['1:a', '1:b', '1:a', '1:b', '1:a', '1:b', '1:a', '1:b'])
  })

  test('unrelated movers cannot perturb one contention component for eight ticks', () => {
    const contestedActors = [body('a', pos(0)), body('b', pos(2))]
    const contestedIntents = [intent('a', pos(0), pos(1)), intent('b', pos(2), pos(1))]
    const unrelatedActors = Array.from({ length: 10 }, (_, index) =>
      body(`u${index}`, pos(20 + index * 3)),
    )
    const unrelatedIntents = unrelatedActors.map((actor, index) =>
      intent(`u${index}`, actor.pos, pos(actor.pos.col + 0.25)),
    )
    const winners: string[] = []
    for (let tick = 0; tick < 8; tick++) {
      const plan = planEntityMotion({
        tick,
        actors: [...contestedActors, ...unrelatedActors],
        intents: [...contestedIntents, ...unrelatedIntents],
        terrainBlocked: open,
      })
      winners.push(winnerOfAB(plan))
    }
    expect(winners).toEqual(['1:a', '1:b', '1:a', '1:b', '1:a', '1:b', '1:a', '1:b'])
  })

  test('side-candidate reservation contention rotates even when primaries are unrelated', () => {
    const actors = [
      body('a', pos(0, -2)),
      body('b', pos(0, 0)),
      body('a-wall', pos(1, -2), { yieldable: false }),
      body('b-wall', pos(1, 0), { yieldable: false }),
      body('b-other-side', pos(0, 1), { yieldable: false }),
    ]
    const intents = [
      intent('a', pos(0, -2), pos(1, -2), { allowSidestep: true }),
      intent('b', pos(0, 0), pos(1, 0), { allowSidestep: true }),
    ]
    const progressed: string[][] = []
    for (let tick = 0; tick < 8; tick++) {
      const plan = planEntityMotion({ tick, actors, intents, terrainBlocked: open })
      progressed.push(
        plan.outcomes
          .filter((o) => o.kind === 'sidestepped' && o.to.row === -1)
          .map((o) => motionActorKey(o.actor)),
      )
    }
    expect(progressed).toEqual([
      ['1:a'],
      ['1:b'],
      ['1:a'],
      ['1:b'],
      ['1:a'],
      ['1:b'],
      ['1:a'],
      ['1:b'],
    ])
  })

  test('compound escape aggregation ignores a holding actor whose own intent is terrain-blocked', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('m', pos(0, 0)), body('a', pos(0, 0.5)), body('z', pos(0.5, 0))],
      intents: [intent('m', pos(0, 0), pos(-0.25, 0)), intent('a', pos(0, 0.5), pos(0, 1.5))],
      terrainBlocked: (point) => point.col === 0 && point.row > 0.5,
    })
    expect(outcomeKinds(plan)).toEqual({ '1:a': 'blocked', '1:m': 'moved' })
  })

  test('actor blockage permits a lateral step; primary terrain blockage does not', () => {
    const actorBlocked = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0)), body('wall', pos(1), { yieldable: false })],
      intents: [intent('a', pos(0), pos(1), { allowSidestep: true })],
      terrainBlocked: open,
    })
    expect(actorBlocked.outcomes[0]?.kind).toBe('sidestepped')

    const terrainBlocked = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0))],
      intents: [intent('a', pos(0), pos(1), { allowSidestep: true })],
      terrainBlocked: (point) => point.col > 0,
    })
    expect(terrainBlocked.outcomes[0]).toMatchObject({
      kind: 'blocked',
      reason: { kind: 'terrain' },
    })
  })

  test('floating pursuit bypasses both terrain and solid event-object bodies like original PAL', () => {
    const actor = body('a', pos(0))
    const terrainOnly = planEntityMotion({
      tick: 0,
      actors: [actor],
      intents: [intent('a', pos(0), pos(1), { source: 'hostile', floating: true })],
      terrainBlocked: () => true,
    })
    expect(terrainOnly.outcomes[0]).toMatchObject({ kind: 'moved', to: pos(1) })

    const terrainAndSolid = planEntityMotion({
      tick: 0,
      actors: [actor, body('b', pos(1))],
      intents: [intent('a', pos(0), pos(1), { source: 'hostile', floating: true })],
      terrainBlocked: () => true,
    })
    expect(terrainAndSolid.outcomes[0]).toMatchObject({ kind: 'moved', to: pos(1) })
  })

  test('非实体足迹穿过实体但仍检查沿途地形', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('ghost', pos(0), { hasBody: false }), body('solid', pos(1))],
      intents: [intent('ghost', pos(0), pos(1))],
      terrainBlocked: open,
    })
    expect(plan.outcomes[0]).toMatchObject({ kind: 'moved', to: pos(1) })
    const wall = planEntityMotion({
      tick: 0,
      actors: [body('ghost', pos(0), { hasBody: false })],
      intents: [intent('ghost', pos(0), pos(1))],
      terrainBlocked: (p) => p.col === 0.5,
    })
    expect(wall.outcomes[0]).toMatchObject({ kind: 'blocked', reason: { kind: 'terrain' } })
  })

  test.each([
    'script',
    'auto',
  ] as const)('authored %s movement bypasses terrain and bodies but remains explicit in the plan', (source) => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('scripted', pos(0)), body('solid', pos(1))],
      intents: [
        intent('scripted', pos(0), pos(1), {
          source,
          collision: 'scriptedBypass',
        }),
      ],
      terrainBlocked: () => true,
    })
    expect(plan.outcomes[0]).toMatchObject({ kind: 'moved', to: pos(1) })
    expect(plan.logicalSubphases).toEqual([[entity('scripted')]])
  })

  test.each([
    ['authored', { source: 'script', collision: 'scriptedBypass', floating: false } as const],
    ['floating', { source: 'hostile', collision: 'dynamic', floating: true } as const],
  ])('%s bypass endpoint becomes a same-batch solid blocker for ground pursuit', (_, bypass) => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('bypass', pos(0)), body('ground', pos(2))],
      intents: [
        intent('bypass', pos(0), pos(1), bypass),
        intent('ground', pos(2), pos(1), { source: 'hostile' }),
      ],
      terrainBlocked: open,
    })
    expect(plan.outcomes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'moved', actor: entity('bypass'), to: pos(1) }),
        expect.objectContaining({
          kind: 'blocked',
          actor: entity('ground'),
          reason: expect.objectContaining({ kind: 'actor', actor: entity('bypass') }),
        }),
      ]),
    )
  })
})

describe('entity motion player/NPC yielding', () => {
  test('active party escape aggregates old overlap improvement across all external bodies', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [
        party(pos(0, 0), 'left'),
        body('held', pos(0, 0.5), { yieldable: false }),
        body('improved', pos(0.5, 0), { yieldable: false }),
      ],
      intents: [partyIntent(pos(0, 0), pos(-0.25, 0), { desiredFacing: 'left' })],
      terrainBlocked: open,
    })
    expect(outcomeKinds(plan)).toEqual({ '0:party': 'moved' })
  })

  test('static or hostile hard blockers do not get pushed and do not make the player slide', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [party(pos(0), 'right'), body('hard', pos(1), { yieldable: false })],
      intents: [partyIntent(pos(0), pos(1))],
      terrainBlocked: open,
    })
    expect(plan.outcomes).toEqual([
      expect.objectContaining({ kind: 'blocked', actor: { kind: 'party' } }),
    ])
  })

  test('an active ordinary NPC sidesteps first while the player waits', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [party(pos(0), 'right'), body('npc', pos(1), { yieldable: true })],
      intents: [
        partyIntent(pos(0), pos(1)),
        intent('npc', pos(1), pos(2), { allowSidestep: true }),
      ],
      terrainBlocked: open,
    })
    expect(outcomeKinds(plan)).toEqual({ '0:party': 'blocked', '1:npc': 'sidestepped' })
  })

  test('when the NPC cannot yield, player sidestep keeps visual input facing', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [party(pos(0), 'right'), body('npc', pos(1), { yieldable: true })],
      intents: [
        partyIntent(pos(0), pos(1)),
        intent('npc', pos(1), pos(2), { allowSidestep: true }),
      ],
      terrainBlocked: (point) => point.col === 1 && point.row !== 0,
    })
    expect(plan.outcomes[1]).toMatchObject({ kind: 'moved', actor: entity('npc'), to: pos(2) })
    const player = plan.outcomes[0]
    expect(player).toMatchObject({ kind: 'sidestepped', facing: 'right' })
    if (player?.kind !== 'sidestepped') throw new Error('expected player sidestep')
    expect(player.actualDirection).not.toBe(player.facing)
  })

  test('blocked autonomous mover can atomically request one passive party yield', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [
        party(pos(1), 'left'),
        body('mover', pos(0), { yieldable: true }),
        body('upper', pos(0, -1), { yieldable: false }),
        body('lower', pos(0, 1), { yieldable: false }),
      ],
      intents: [intent('mover', pos(0), pos(1), { allowSidestep: true })],
      partyCanYield: true,
      terrainBlocked: open,
    })
    expect(outcomeKinds(plan)).toEqual({ '0:party': 'passive-yield', '1:mover': 'moved' })
    const player = plan.outcomes.find((outcome) => outcome.actor.kind === 'party')
    expect(player).toMatchObject({ kind: 'passive-yield', facing: 'left' })
    expect(plan.logicalSubphases.map((phase) => phase.map(motionActorKey))).toEqual([
      ['0:party'],
      ['1:mover'],
    ])
  })

  test('passive party yield replans every mover and cannot share its endpoint with a third actor', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [
        party(pos(0, 0), 'left'),
        body('requester', pos(-1, 0)),
        body('upper', pos(-1, -1), { yieldable: false }),
        body('lower', pos(-1, 1), { yieldable: false }),
        body('third', pos(0, 2)),
      ],
      intents: [
        intent('requester', pos(-1, 0), pos(0, 0), { allowSidestep: true }),
        intent('third', pos(0, 2), pos(0, 1)),
      ],
      partyCanYield: true,
      terrainBlocked: open,
    })
    expect(outcomeKinds(plan)).toEqual({
      '0:party': 'passive-yield',
      '1:requester': 'moved',
      '1:third': 'blocked',
    })
    const endpoints = plan.outcomes
      .filter((outcome) => outcome.kind !== 'blocked')
      .map((outcome) => `${outcome.to.col},${outcome.to.row}`)
    expect(new Set(endpoints).size).toBe(endpoints.length)
    expect(plan.logicalSubphases[0]?.map(motionActorKey)).toEqual(['0:party'])
  })

  test('party authority denial prevents passive yield and all player outcomes', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [party(pos(1), 'left'), body('mover', pos(0), { yieldable: true })],
      intents: [intent('mover', pos(0), pos(1), { allowSidestep: false })],
      partyCanYield: false,
      terrainBlocked: open,
    })
    expect(plan.outcomes).toEqual([
      expect.objectContaining({ kind: 'blocked', actor: { kind: 'entity', id: 'mover' } }),
    ])
  })
})

describe('entity motion side-stick', () => {
  test('the fifth eligible attempt may abandon a blocked held side', () => {
    const actor = body('a', pos(0))
    const blocker = body('wall', pos(1), { yieldable: false })
    const move = intent('a', pos(0), pos(1), { allowSidestep: true, epoch: 9 })
    const first = planEntityMotion({
      tick: 0,
      actors: [actor, blocker],
      intents: [move],
      terrainBlocked: open,
    })
    expect(first.outcomes[0]?.kind).toBe('sidestepped')
    const initial = first.nextSideSticks[0]!
    expect(initial.remainingEligibleTicks).toBe(3)
    const heldRow = initial.side === 'negative' ? -1 : 1
    let sticks: readonly SideStick[] = [initial]
    for (let attempt = 2; attempt <= 4; attempt++) {
      const held = planEntityMotion({
        tick: attempt,
        actors: [actor, blocker],
        intents: [move],
        sideSticks: sticks,
        terrainBlocked: (point) => point.row === heldRow,
      })
      expect(held.outcomes[0]?.kind).toBe('blocked')
      sticks = held.nextSideSticks
      if (attempt < 4) expect(sticks).toEqual([{ ...initial, remainingEligibleTicks: 4 - attempt }])
    }
    expect(sticks).toEqual([])
    const fifth = planEntityMotion({
      tick: 5,
      actors: [actor, blocker],
      intents: [move],
      sideSticks: sticks,
      terrainBlocked: (point) => point.row === heldRow,
    })
    expect(fifth.outcomes[0]?.kind).toBe('sidestepped')
    expect(fifth.nextSideSticks).toEqual([
      {
        ...initial,
        side: initial.side === 'negative' ? 'positive' : 'negative',
        remainingEligibleTicks: 3,
      },
    ])
  })

  test('primary terrain hard-stop does not consume a held-side eligible tick', () => {
    const held: SideStick = {
      actor: entity('a'),
      epoch: 3,
      side: 'negative',
      remainingEligibleTicks: 2,
    }
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0))],
      intents: [intent('a', pos(0), pos(1), { allowSidestep: true, epoch: 3 })],
      sideSticks: [held],
      terrainBlocked: (point) => point.col > 0,
    })
    expect(plan.nextSideSticks).toEqual([held])
  })

  test('a new command epoch clears the held side immediately', () => {
    const oldStick: SideStick = {
      actor: entity('a'),
      epoch: 1,
      side: 'negative',
      remainingEligibleTicks: 3,
    }
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0)), body('wall', pos(1), { yieldable: false })],
      intents: [intent('a', pos(0), pos(1), { allowSidestep: true, epoch: 2 })],
      sideSticks: [oldStick],
      terrainBlocked: (point) => point.row < 0,
    })
    expect(plan.outcomes[0]?.kind).toBe('sidestepped')
    expect(plan.nextSideSticks[0]?.epoch).toBe(2)
    expect(plan.nextSideSticks[0]?.side).toBe('positive')
  })

  test('primary progress clears side-stick', () => {
    const plan = planEntityMotion({
      tick: 0,
      actors: [body('a', pos(0))],
      intents: [intent('a', pos(0), pos(1), { allowSidestep: true, epoch: 3 })],
      sideSticks: [{ actor: entity('a'), epoch: 3, side: 'negative', remainingEligibleTicks: 3 }],
      terrainBlocked: open,
    })
    expect(plan.outcomes[0]?.kind).toBe('moved')
    expect(plan.nextSideSticks).toEqual([])
  })
})

test('non-ASCII ids use locale-independent UTF-16 priority', () => {
  const plan = planEntityMotion({
    tick: 0,
    actors: [body('ä', pos(0)), body('z', pos(2))],
    intents: [intent('ä', pos(0), pos(1)), intent('z', pos(2), pos(1))],
    terrainBlocked: open,
  })
  expect(outcomeKinds(plan)).toEqual({ '1:z': 'moved', '1:ä': 'blocked' })
})

test('连续两拍按右键，行人侧路受阻时队伍沿同一侧绕行并扣减侧避锁', () => {
  const move = (row: number, sideSticks: readonly SideStick[]) =>
    planEntityMotion({
      tick: row - 2,
      actors: [party(pos(1, row), 'right'), body('first', pos(2, 2)), body('next', pos(2, 3))],
      intents: [
        partyIntent(pos(1, row), pos(2, row)),
        intent(row === 2 ? 'first' : 'next', pos(2, row), pos(3, row), { allowSidestep: true }),
      ],
      sideSticks,
      terrainBlocked: (p) => p.col === 3 || (p.col === 2 && (p.row === 1 || p.row === 4)),
    })
  const first = move(2, [])
  expect(first.outcomes).toMatchObject([
    { kind: 'sidestepped', facing: 'right', actualDirection: 'down', to: pos(1, 3) },
    { kind: 'blocked', actor: entity('first'), reason: { kind: 'terrain' } },
  ])
  const stick = { actor: { kind: 'party' }, epoch: 1, side: 'positive', remainingEligibleTicks: 3 }
  expect(first.nextSideSticks).toEqual([stick])
  const second = move(3, first.nextSideSticks)
  expect(second.outcomes).toMatchObject([
    {
      kind: 'sidestepped',
      from: pos(1, 3),
      to: pos(1, 4),
      facing: 'right',
      actualDirection: 'down',
    },
    { kind: 'blocked', actor: entity('next'), reason: { kind: 'terrain' } },
  ])
  expect(second.nextSideSticks).toEqual([{ ...stick, remainingEligibleTicks: 2 }])
})

test('队伍正前方地形有阻挡时不尝试侧避', () => {
  const plan = planEntityMotion({
    tick: 0,
    actors: [party(pos(1, 2)), body('npc', pos(2, 2))],
    intents: [partyIntent(pos(1, 2), pos(2, 2))],
    terrainBlocked: (p) => p.col > 1,
  })
  expect(plan.outcomes).toEqual([
    {
      actor: { kind: 'party' },
      from: pos(1, 2),
      facing: 'right',
      kind: 'blocked',
      reason: { kind: 'terrain' },
    },
  ])
  expect(plan.nextSideSticks).toEqual([])
})

test('原地请求采用所给朝向，不产生侧移', () => {
  const at = pos(3, 3)
  const plan = planEntityMotion({
    tick: 0,
    actors: [body('npc', at)],
    intents: [intent('npc', at, at, { desiredFacing: 'up', quantum: 1, allowSidestep: true })],
    terrainBlocked: open,
  })
  expect(plan.outcomes[0]).toMatchObject({
    kind: 'moved',
    from: at,
    to: at,
    facing: 'up',
    actualDirection: 'up',
  })
  expect(plan.nextSideSticks).toEqual([])
})

test('同批重复求解只推进一次公平时钟，离场只清相关组，切场清全组', () => {
  const clock = new MotionFairnessClock()
  const a = { actor: entity('a'), epoch: 1 },
    b = { actor: entity('b'), epoch: 2 },
    c = { actor: entity('c'), epoch: 3 }
  clock.beginBatch()
  expect(clock.tickForGroup([a, b])).toBe(0)
  expect(clock.tickForGroup([b, a])).toBe(0)
  expect(clock.tickForGroup([a, c])).toBe(0)
  clock.commitBatch(new Set(['1:a', '1:b']))
  clock.beginBatch()
  expect(clock.tickForGroup([b, a])).toBe(1)
  expect(clock.tickForGroup([a, c])).toBe(0)
  clock.commitBatch(new Set(['1:a', '1:b', '1:c']))
  clock.beginBatch()
  expect(clock.tickForGroup([a, b])).toBe(2)
  clock.clear()
  clock.beginBatch()
  expect(clock.tickForGroup([a, b])).toBe(0)
  expect(clock.tickForGroup([a, c])).toBe(0)
})

test('独立争用组的轮次不因成员 ID 含分隔符而串用', () => {
  const first: [string, string] = ['a', 'b|1:c']
  const second: [string, string] = ['a|1:b', 'c']
  const actors = [
    body(first[0], pos(0)),
    body(first[1], pos(2)),
    body(second[0], pos(10)),
    body(second[1], pos(12)),
  ]
  validateAuthorScenes([
    {
      id: 'hall',
      mapId: 'hall-map',
      entry: { pos: pos(5), facing: 'down' },
      entities: actors.map(({ actor, pos }) => {
        if (actor.kind !== 'entity') throw new Error('expected entity')
        return { id: actor.id, sprite: 'guard', pos, collide: true }
      }),
    },
  ])
  const runtime = new WorldMotionRuntime(100)
  const liveActors = new Set(actors.map(({ actor }) => motionActorKey(actor)))
  function round(ids: readonly [string, string], dest: number) {
    return outcomeKinds(
      runtime.plan({
        actors,
        liveActors,
        terrainBlocked: open,
        intents: [
          intent(ids[0], pos(dest - 1), pos(dest)),
          intent(ids[1], pos(dest + 1), pos(dest)),
        ],
      }).plan,
    )
  }
  expect(round(first, 1)).toEqual({ '1:a': 'moved', '1:b|1:c': 'blocked' })
  expect(round(second, 11)).toEqual({ '1:a|1:b': 'moved', '1:c': 'blocked' })
  expect(round(first, 1)).toEqual({ '1:a': 'blocked', '1:b|1:c': 'moved' })
})

test('重叠未缓解时，阻挡记录指向实际接触者而非远处的队伍', () => {
  const plan = planEntityMotion({
    tick: 0,
    terrainBlocked: open,
    actors: [party(pos(20)), body('walker', pos(0)), body('wall', pos(0.5))],
    intents: [intent('walker', pos(0), pos(0, 0.25))],
  })
  expect(plan.outcomes[0]).toMatchObject({
    kind: 'blocked',
    reason: { kind: 'actor', actor: entity('wall') },
  })
})
