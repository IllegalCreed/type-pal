import { expect, test } from 'vitest'
import { palScene } from './pal-scene-fixture.js'
import ledger from './pal-unified-steps-acceptance-ledger.json' with { type: 'json' }

test('祭坛入场准备圣灵珠、五灵珠和队伍，地魔兽战排在疏散之后', () => {
  const flow = palScene('s231').hooks?.onEnter?.variants.default?.flow
  const step = flow?.stages[0]
  if (!step) throw new Error('missing altar entry')
  expect(flow?.initial).toBe('initial')
  expect(step.entry).toEqual({
    prepare: [
      ...['260', '263', '264', '265', '266', '267'].map((itemId) => ({
        kind: 'giveItem',
        itemId,
      })),
      { kind: 'playMusic', asset: 'music.pal.084' },
      { actor: 'li-xiaoyao', kind: 'setActorSprite', sprite: 'li-xiaoyao' },
      { kind: 'setParty', members: ['zhao-linger', 'li-xiaoyao', 'anu'] },
      { kind: 'setPartyFacing', facing: 'down' },
      { kind: 'teleportParty', pos: { col: 104, row: 44, height: 0 } },
      { kind: 'cameraSnap' },
    ],
    reveal: { kind: 'fade', outMs: 0, inMs: 0 },
  })
  const battles = step.body.filter(({ kind }) => kind === 'startBattle')
  expect(battles).toHaveLength(1)
  expect(battles[0]).toMatchObject({
    enemyTeamId: 'team-287',
    boss: true,
    fieldId: 54,
    music: 'music.pal.038',
  })
  const lastRetreat = step.body
    .filter(
      (command) => command.kind === 'sceneTimeline' && command.label === '地魔兽出土与祭坛疏散',
    )
    .at(-1)
  if (!lastRetreat) throw new Error('missing altar retreat choreography')
  expect(step.body.findIndex(({ kind }) => kind === 'startBattle')).toBeGreaterThan(
    step.body.indexOf(lastRetreat),
  )
})

test.each(
  ledger.primarySource.s231.firstMovement,
)('altar departure $entity observes the source wait before its first foreground step', (row) => {
  const body = palScene('s231').hooks?.onEnter?.variants.default?.flow.stages[0]?.body
  const start = body?.findIndex(
    (command) => command.kind === 'sceneTimeline' && command.label === '地魔兽出土与祭坛疏散',
  )
  if (body === undefined || start === undefined || start < 0)
    throw new Error('missing altar retreat')
  const timeline = body[start]
  if (timeline?.kind !== 'sceneTimeline') throw new Error('missing first retreat timeline')
  const actor = timeline.tracks.find(
    (track) => track.target?.scene === 's231' && track.target.entity === row.entity,
  )
  const firstStep = actor?.cues.find((cue) =>
    cue.body.some((command) => command.kind === 'nudgeEntity'),
  )
  // Original activation and the first advancing world beat are consecutive 100 ms ticks.
  expect(row.firstMovementMilliseconds).toBe(row.ticksBeforeMove * 100)
  expect(firstStep?.atMs).toBe(row.firstMovementMilliseconds + 100)
  expect(firstStep?.body.map((command) => command.kind)).toEqual([
    'setEntityFacing',
    'nudgeEntity',
    'animEntity',
  ])
  expect(
    body
      .slice(0, start)
      .some(
        (command) =>
          command.kind === 'selectEntityBehavior' &&
          command.target.scene === 's231' &&
          command.target.entity === row.entity &&
          command.channel === 'auto' &&
          command.selection.kind === 'disabled',
      ),
  ).toBe(true)
})
