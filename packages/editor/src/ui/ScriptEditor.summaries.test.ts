import type {
  AuthorCommand,
  AuthorCondition,
  AuthorSceneDef,
  AuthorScriptLibrary,
} from '@type-pal/content'
import { checkAuthorCommands } from '@type-pal/content'
import { expect, test } from 'vitest'
import { summaryContext } from './__tests__/script-summary-context.js'
import type { CanonicalScriptEditorContext } from './ScriptEditor.js'
import { describeCanonicalCommand } from './script-command-description.js'

const scene: AuthorSceneDef = {
  id: 's003',
  mapId: 'inn',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
  entities: [
    {
      id: 'e56',
      sprite: 'aunt',
      pos: { col: 2, row: 3, height: 0 },
      pages: [{ id: 'default', label: '厨房阶段' }],
      initialPage: 'default',
      behaviors: {
        trigger: {
          'go-to-kitchen': {
            label: '让逍遥去厨房',
            order: 0,
            flow: { kind: 'stages', initial: 'talk', stages: [{ id: 'talk', body: [] }] },
          },
        },
      },
    },
  ],
}
const context: CanonicalScriptEditorContext = {
  ...summaryContext(),
  state: {
    scenes: [scene],
    items: [],
    sharedScripts: {
      'beggar-first-talk': { name: '醉道士首次交谈', self: 'none', body: [] },
    },
  },
  currentSceneId: 's003',
  shellScenes: [],
  locale: { greeting: '吃饭啦' },
}
const target = { scene: 's003', entity: 'e56' }

test('explicit entity invocation shows a named stable target and its waiting/current-scene contract', () => {
  const summary = describeCanonicalCommand({ kind: 'runEntityTrigger', target }, conditionContext)
  expect(summary.label).toBe('大厅李大娘 · e56 执行交互方案')
  expect(summary.detail).toContain('等执行完成后继续')
  expect(summary.detail).toContain('切场、战斗在调用返回后编排')
})

const conditionContext: CanonicalScriptEditorContext = {
  ...context,
  shellScenes: [
    {
      ...scene,
      entities: [
        { id: 'e56', label: '大厅李大娘', sprite: 'aunt', pos: { col: 1, row: 2, height: 0 } },
      ],
    },
    {
      ...scene,
      id: 's001',
      entities: [
        { id: 'e56', label: '厨房李大娘', sprite: 'aunt', pos: { col: 1, row: 2, height: 0 } },
      ],
    },
  ],
  references: {
    ...context.references,
    label: (kind, id) =>
      kind === 'item' && id === 'wine'
        ? '酒葫芦'
        : kind === 'actor' && id === 'hero'
          ? '李逍遥'
          : id,
  },
}

test.each([
  { condition: { kind: 'hasItem', itemId: 'wine', atLeast: 2 }, expected: '持有物品 酒葫芦≥2' },
  {
    condition: { kind: 'ownsItem', itemId: 'wine', atLeast: 3 },
    expected: '拥有物品 酒葫芦≥3（背包与装备合计）',
  },
  {
    condition: { kind: 'itemEquipped', itemId: 'wine', atLeast: 2 },
    expected: '装备物品 酒葫芦≥2',
  },
  { condition: { kind: 'inParty', actorId: 'hero' }, expected: '队伍含 李逍遥' },
  {
    condition: { kind: 'facingEntity', target, range: 3 },
    expected: '面向实体 大厅李大娘 · e56（3 格内）',
  },
] satisfies Array<{
  condition: AuthorCondition
  expected: string
}>)('branch and loop preserve readable condition requirements: $condition.kind', ({
  condition,
  expected,
}) => {
  expect(
    describeCanonicalCommand({ kind: 'branch', cond: condition, then: [] }, conditionContext).label,
  ).toBe(`如果 ${expected}`)
  expect(
    describeCanonicalCommand(
      {
        kind: 'loop',
        mode: 'while',
        cond: condition,
        body: [],
      },
      conditionContext,
    ).label,
  ).toBe(`当 ${expected}`)
})

test('mixed nested conditions keep named references, thresholds and full entity addresses together', () => {
  const command: AuthorCommand = {
    kind: 'branch',
    cond: {
      kind: 'all',
      of: [
        { kind: 'hasItem', itemId: 'wine', atLeast: 2 },
        {
          kind: 'any',
          of: [
            { kind: 'inParty', actorId: 'hero' },
            {
              kind: 'not',
              cond: { kind: 'facingEntity', target: { scene: 's001', entity: 'e56' }, range: 4 },
            },
          ],
        },
        { kind: 'facingEntity', target, range: 1 },
      ],
    },
    then: [],
  }
  const label = describeCanonicalCommand(command, conditionContext).label
  expect(label).toContain('持有物品 酒葫芦≥2')
  expect(label).toContain('队伍含 李逍遥')
  expect(label).toContain('s001 / 厨房李大娘 · e56（4 格内）')
  expect(label).toContain('大厅李大娘 · e56（1 格内）')
})

test('canonical movement summary reads unsaved instance labels from the property session', () => {
  const command = {
    kind: 'moveEntity' as const,
    target,
    to: { col: 9, row: 8, height: 0 },
    speed: 'fast' as const,
  }
  expect(describeCanonicalCommand(command, conditionContext).label).toContain('大厅李大娘')
  expect(describeCanonicalCommand(command, conditionContext).label).toContain('e56')
  expect(describeCanonicalCommand(command, context).label).not.toContain('大厅李大娘')
})

test.each([
  { kind: 'setEntityState', target, state: 0 },
  { kind: 'setEntityFacing', target, facing: 'up' },
  { kind: 'setEntityFrame', target, frame: 1 },
  { kind: 'setEntityPos', target, pos: { col: 1, row: 2, height: 0 } },
  { kind: 'setEntityLayer', target, layer: 1 },
  { kind: 'takeEntity', target },
  { kind: 'releaseEntity', target },
  { kind: 'hideEntity', target, ticks: 2 },
  { kind: 'restoreEntity', target },
  { kind: 'removeEntity', target },
] satisfies AuthorCommand[])('all entity command paths show the current instance name: $kind', (command) => {
  expect(describeCanonicalCommand(command, conditionContext).label).toContain('大厅李大娘 · e56')
})

test('cross-scene equal IDs and nested conditions resolve their full address', () => {
  expect(
    describeCanonicalCommand(
      { kind: 'setEntityState', target: { scene: 's001', entity: 'e56' }, state: 2 },
      conditionContext,
    ).label,
  ).toContain('s001 / 厨房李大娘 · e56')
  const described = describeCanonicalCommand(
    {
      kind: 'branch',
      cond: {
        kind: 'all',
        of: [
          { kind: 'entityInScene', target },
          {
            kind: 'not',
            cond: { kind: 'entityState', target: { scene: 's001', entity: 'e56' }, is: 0 },
          },
        ],
      },
      then: [],
    },
    conditionContext,
  )
  expect(described.label).toContain('大厅李大娘 · e56')
  expect(described.label).toContain('s001 / 厨房李大娘 · e56')
})

test('behavior, page and shared-call summaries resolve semantic names', () => {
  expect(
    describeCanonicalCommand(
      {
        kind: 'selectEntityBehavior',
        target,
        channel: 'trigger',
        selection: { kind: 'use', value: 'go-to-kitchen' },
      },
      context,
    ).detail,
  ).toBe('让逍遥去厨房')
  expect(
    describeCanonicalCommand(
      { kind: 'selectEntityPage', target, selection: { kind: 'use', value: 'default' } },
      context,
    ).detail,
  ).toBe('厨房阶段')
  expect(
    describeCanonicalCommand({ kind: 'callScript', script: 'beggar-first-talk' }, context).label,
  ).toBe('调用共享脚本：醉道士首次交谈')
  expect(
    describeCanonicalCommand(
      {
        kind: 'selectEntityBehavior',
        target,
        channel: 'trigger',
        selection: { kind: 'use', value: 'missing' },
      },
      context,
    ).detail,
  ).toContain('未解析')
})

test('trigger and movement summaries show actionable distance and speed', () => {
  expect(
    describeCanonicalCommand(
      {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'interact', range: 0 } },
      },
      context,
    ).detail,
  ).toBe('主动交互 · 1 格内')
  expect(
    describeCanonicalCommand(
      {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch' } },
      },
      context,
    ).detail,
  ).toBe('靠近触发 · 0 格内')
  expect(
    describeCanonicalCommand(
      {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'interact', range: 2 } },
      },
      context,
    ).detail,
  ).toBe('主动交互 · 2 格内')
  expect(
    describeCanonicalCommand(
      {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch', range: 3 } },
      },
      context,
    ).detail,
  ).toBe('靠近触发 · 3 格内')
  expect(
    describeCanonicalCommand(
      { kind: 'moveEntity', target, to: { col: 9, row: 8, height: 2 }, speed: 'fast' },
      context,
    ).detail,
  ).toBe('(9, 8) · 快走 · 高度 2')
})

test('dialogue keeps content and presentation flags, not the long asset identifier', () => {
  const result = describeCanonicalCommand(
    {
      kind: 'dialog',
      cue: {
        identity: {
          kind: 'unbound',
          portrait: { asset: 'portrait.pal.original.055', side: 'left' },
        },
        rows: [{ text: 'greeting' }],
        slot: 'top',
      },
    },
    context,
  )
  expect(result.label).toBe('吃饭啦')
  expect(result.detail).toBe('顶部 · 显示立绘')
  expect(JSON.stringify(result)).not.toContain('portrait.pal')
})

test('开战与传送保留各自异常续接的标题、键和值', () => {
  const loss = { kind: 'wait', ms: 40 } as const
  const flee = { kind: 'wait', ms: 80 } as const
  const noExit = { kind: 'wait', ms: 120 } as const
  const battle = describeCanonicalCommand(
    {
      kind: 'startBattle',
      enemyTeamId: 'practice',
      onLose: [loss],
      onFlee: [flee],
    },
    context,
  )
  const teleport = describeCanonicalCommand({ kind: 'teleportOut', onFail: [noExit] }, context)
  expect(battle.label).toBe('战斗 敌队 practice')
  expect(battle.children).toEqual([
    { key: 'onLose', label: '战败', body: [loss] },
    { key: 'onFlee', label: '逃跑', body: [flee] },
  ])
  expect(teleport.label).toBe('传送出口(引路蜂)')
  expect(teleport.children).toEqual([{ key: 'onFail', label: '无法传送', body: [noExit] }])
})

test('挂载与走一步的摘要按指令各自显示实际目标和方向', () => {
  const mount = describeCanonicalCommand(
    { kind: 'mountParty', target, dx: 1, dy: -1 },
    conditionContext,
  )
  const step = describeCanonicalCommand({ kind: 'stepEntity', target, dir: 'up' }, conditionContext)
  expect(mount.label).toBe('挂载 → 大厅李大娘 · e56')
  expect(step.label).toBe('大厅李大娘 · e56 走一步')
  expect(step.detail).toMatch(/上/)
})

test('命名落点只解析目标场景实际定义的同名项，缺失时仍能显示待修的指令', () => {
  const entryId = 'constructor'
  const command: AuthorCommand = { kind: 'loadScene', scene: scene.id, entryId }
  checkAuthorCommands([command], 'flow.body')
  const door = { label: '后门', pos: { col: 6, row: 3, height: 1 } }
  const destination = { ...scene, entities: [] }
  const summary = (entries: Record<string, typeof door>) =>
    describeCanonicalCommand(command, { ...context, shellScenes: [{ ...destination, entries }] })
  expect(summary({ [entryId]: door }).detail).toBe('后门 · constructor · (6,3,h1) · 现代过渡')
  expect(summary({ door }).detail).toBe('constructor (落点缺失) · 现代过渡')
})

test('shared script lookup distinguishes an absent identifier from the registered body', () => {
  const script = 'constructor'
  const defined: AuthorScriptLibrary[string] = { name: '开门', self: 'none', body: [] }
  const command: AuthorCommand = { kind: 'callScript', script }
  checkAuthorCommands([command], 'shared.body')
  expect(describeCanonicalCommand(command, context).label).toBe(
    '调用共享脚本：constructor（未找到）',
  )
  expect(
    describeCanonicalCommand(command, {
      ...context,
      state: {
        ...context.state,
        sharedScripts: { [script]: defined },
      },
    }).label,
  ).toBe('调用共享脚本：开门')
})

test('choices preserve distinct labels, paths and bodies in display order', () => {
  const left: AuthorCommand[] = [{ kind: 'wait', ms: 40 }]
  const right: AuthorCommand[] = [{ kind: 'wait', ms: 80 }]
  const branch: AuthorCommand = {
    kind: 'branch',
    cond: { kind: 'allFullHp' },
    then: left,
    else: right,
  }
  const confirm: AuthorCommand = { kind: 'confirm', onYes: right, onNo: left }
  checkAuthorCommands([branch, confirm], 'flow.body')
  expect(describeCanonicalCommand(branch, context).children).toEqual([
    { key: 'then', label: '满足条件', body: [{ kind: 'wait', ms: 40 }] },
    { key: 'else', label: '不满足条件', body: [{ kind: 'wait', ms: 80 }] },
  ])
  expect(describeCanonicalCommand(confirm, context).children).toEqual([
    { key: 'onYes', label: '选择“是”', body: [{ kind: 'wait', ms: 80 }] },
    { key: 'onNo', label: '选择“否”', body: [{ kind: 'wait', ms: 40 }] },
  ])
})
