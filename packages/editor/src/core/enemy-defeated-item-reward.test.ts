import { checkEnemyOnDefeatedCommands } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  type AuthorEnemyDefeatedCommand,
  findEditableEnemyDefeatedItemReward,
  replaceEditableEnemyDefeatedItemReward,
} from './enemy-defeated-item-reward.js'

function checked(commands: AuthorEnemyDefeatedCommand[]): AuthorEnemyDefeatedCommand[] {
  checkEnemyOnDefeatedCommands(commands, 'onDefeated')
  return commands
}

const rewardDialog = {
  kind: 'dialog',
  cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.herb' }] },
} satisfies AuthorEnemyDefeatedCommand

describe('击败后物品奖励的作者编辑', () => {
  test('无保护的给物默认一件，替换只覆盖奖励本身', () => {
    const input = checked([
      { kind: 'giveMoney', delta: 9 },
      { kind: 'giveItem', itemId: 'herb' },
    ])
    const span = findEditableEnemyDefeatedItemReward(input)
    expect(span).toEqual({
      startIndex: 1,
      endIndex: 2,
      itemId: 'herb',
      count: 1,
      probability: 100,
    })
    expect(
      replaceEditableEnemyDefeatedItemReward(input, span, {
        itemId: 'antidote',
        count: 4,
        probability: 100,
      }),
    ).toEqual([
      { kind: 'giveMoney', delta: 9 },
      { kind: 'giveItem', itemId: 'antidote', count: 4 },
    ])
  })

  test.each([
    { probability: 40 },
    { probability: 100 },
  ])('含保护和对白的奖励改为 $probability% 时保留对白和区间外命令', ({ probability }) => {
    const input = checked([
      { kind: 'giveMoney', delta: 9 },
      { kind: 'branch', cond: { kind: 'chance', percent: 89 }, then: [{ kind: 'returnScript' }] },
      { kind: 'giveItem', itemId: 'herb' },
      structuredClone(rewardDialog),
      { kind: 'setFlag', flag: 'quest.done', value: true },
    ])
    const before = structuredClone(input)
    const span = findEditableEnemyDefeatedItemReward(input)
    expect(span).toEqual({
      startIndex: 1,
      endIndex: 4,
      itemId: 'herb',
      count: 1,
      probability: 11,
      dialog: rewardDialog,
    })
    const replaced = replaceEditableEnemyDefeatedItemReward(input, span, {
      itemId: 'herb',
      count: 3,
      probability,
    })
    const expectedGuard: AuthorEnemyDefeatedCommand[] =
      probability === 40
        ? [
            {
              kind: 'branch',
              cond: { kind: 'chance', percent: 60 },
              then: [{ kind: 'returnScript' }],
            },
          ]
        : []
    expect(replaced).toEqual([
      { kind: 'giveMoney', delta: 9 },
      ...expectedGuard,
      { kind: 'giveItem', itemId: 'herb', count: 3 },
      rewardDialog,
      { kind: 'setFlag', flag: 'quest.done', value: true },
    ])
    checkEnemyOnDefeatedCommands(replaced, 'onDefeated')
    expect(input).toEqual(before)
  })

  test('命中时才给物的单独分支可换概率，前后命令原顺序不变', () => {
    const input = checked([
      { kind: 'giveMoney', delta: 9 },
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: 11 },
        then: [{ kind: 'giveItem', itemId: 'herb' }, structuredClone(rewardDialog)],
      },
      { kind: 'setFlag', flag: 'quest.done', value: true },
    ])
    const span = findEditableEnemyDefeatedItemReward(input)
    expect(span).toEqual({
      startIndex: 1,
      endIndex: 2,
      itemId: 'herb',
      count: 1,
      probability: 11,
      dialog: rewardDialog,
    })
    const replaced = replaceEditableEnemyDefeatedItemReward(input, span, {
      itemId: 'antidote',
      count: 5,
      probability: 30,
    })
    expect(replaced).toEqual([
      { kind: 'giveMoney', delta: 9 },
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: 30 },
        then: [{ kind: 'giveItem', itemId: 'antidote', count: 5 }, rewardDialog],
      },
      { kind: 'setFlag', flag: 'quest.done', value: true },
    ])
    checkEnemyOnDefeatedCommands(replaced, 'onDefeated')
  })

  test('空失败分支仍可编辑保护概率，有独立指令的失败分支保持只读', () => {
    const guard = {
      kind: 'branch',
      cond: { kind: 'chance', percent: 60 },
      then: [{ kind: 'returnScript' }],
    } satisfies AuthorEnemyDefeatedCommand
    const give = { kind: 'giveItem', itemId: 'herb' } satisfies AuthorEnemyDefeatedCommand
    expect(
      findEditableEnemyDefeatedItemReward(checked([{ ...guard, else: [] }, give])),
    ).toMatchObject({ startIndex: 0, endIndex: 2, probability: 40 })
    expect(
      findEditableEnemyDefeatedItemReward(
        checked([{ ...guard, else: [{ kind: 'wait', ms: 1 }] }, give]),
      ),
    ).toBeUndefined()
  })

  test.each([
    {
      situation: '存在两个发放目标',
      input: [
        { kind: 'giveItem', itemId: 'herb' },
        { kind: 'giveItem', itemId: 'antidote' },
      ],
    },
    {
      situation: '先由其它分支决定是否终止',
      input: [
        { kind: 'branch', cond: { kind: 'allFullHp' }, then: [{ kind: 'returnScript' }] },
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 30 },
          then: [{ kind: 'giveItem', itemId: 'herb' }],
        },
      ],
    },
    {
      situation: '发放后有非对白动作',
      input: [
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 30 },
          then: [
            { kind: 'giveItem', itemId: 'herb' },
            { kind: 'wait', ms: 100 },
          ],
        },
      ],
    },
    {
      situation: '对白之后还有独立动作',
      input: [
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 30 },
          then: [
            { kind: 'giveItem', itemId: 'herb' },
            rewardDialog,
            { kind: 'giveMoney', delta: 1 },
          ],
        },
      ],
    },
    {
      situation: '未命中时还会执行独立动作',
      input: [
        {
          kind: 'branch',
          cond: { kind: 'chance', percent: 30 },
          then: [{ kind: 'giveItem', itemId: 'herb' }],
          else: [{ kind: 'giveMoney', delta: 1 }],
        },
      ],
    },
  ] satisfies Array<{
    situation: string
    input: AuthorEnemyDefeatedCommand[]
  }>)('$situation 时交由完整脚本编辑', ({ input }) => {
    expect(findEditableEnemyDefeatedItemReward(checked(input))).toBeUndefined()
  })

  test('没有单独奖励或新增配置时保留现有正文', () => {
    expect(findEditableEnemyDefeatedItemReward(undefined)).toBeUndefined()
    expect(findEditableEnemyDefeatedItemReward([])).toBeUndefined()
    const input = checked([{ kind: 'giveMoney', delta: 9 }])
    expect(replaceEditableEnemyDefeatedItemReward(input, undefined, undefined)).toEqual([
      { kind: 'giveMoney', delta: 9 },
    ])
  })

  test.each([
    { probability: 0 },
    { probability: 80 },
  ])('新增 $probability% 奖励把给物放在命中分支并保留前文', ({ probability }) => {
    const input = checked([{ kind: 'giveMoney', delta: 9 }])
    const next = replaceEditableEnemyDefeatedItemReward(input, undefined, {
      itemId: 'herb',
      count: 3,
      probability,
    })
    expect(next).toEqual([
      { kind: 'giveMoney', delta: 9 },
      {
        kind: 'branch',
        cond: { kind: 'chance', percent: probability },
        then: [{ kind: 'giveItem', itemId: 'herb', count: 3 }],
      },
    ])
    checkEnemyOnDefeatedCommands(next, 'onDefeated')
  })

  test('移除含对白的奖励时保留独立事件，全文只有奖励时写成缺省', () => {
    const rewardOnly = checked([
      { kind: 'giveItem', itemId: 'herb', count: 2 },
      structuredClone(rewardDialog),
    ])
    expect(
      replaceEditableEnemyDefeatedItemReward(
        rewardOnly,
        findEditableEnemyDefeatedItemReward(rewardOnly),
        undefined,
      ),
    ).toBeUndefined()
    const input = checked([{ kind: 'giveMoney', delta: 9 }, ...rewardOnly])
    const before = structuredClone(input)
    expect(
      replaceEditableEnemyDefeatedItemReward(
        input,
        findEditableEnemyDefeatedItemReward(input),
        undefined,
      ),
    ).toEqual([{ kind: 'giveMoney', delta: 9 }])
    expect(input).toEqual(before)
  })
})
