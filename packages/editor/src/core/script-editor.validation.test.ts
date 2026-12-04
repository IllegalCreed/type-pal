import type {
  AuthorCommand,
  AuthorEntityBehaviors,
  AuthorSceneHooks,
  AuthorStagesFlow,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  AddEntityBehaviorCommand,
  AddItemDefinitionCommand,
  AddItemPrivateScriptCommand,
  AddSceneHookCommand,
  AddSharedScriptCommand,
  DeleteItemDefinitionCommand,
  DeleteItemPrivateScriptCommand,
  type ScriptEditorState,
  ScriptEditSession,
  SetEntityHostileOnLoseCommand,
  SetItemPrivateScriptBodyCommand,
  UpdateSharedScriptCommand,
} from './script-editor.js'

const target = { scene: 's001', entity: 'e1' }
const other = { scene: 's001', entity: 'e2' }

type AuthorEntityBehavior = NonNullable<AuthorEntityBehaviors['trigger']>[string]
type AuthorSceneHook = NonNullable<AuthorSceneHooks['onEnter']>['variants'][string]

function selectionCommand(behaviorId: string): AuthorCommand {
  return {
    kind: 'selectEntityBehavior',
    target,
    channel: 'trigger',
    selection: { kind: 'use', value: behaviorId },
  }
}

function stageFlow(body: AuthorCommand[] = []): AuthorStagesFlow {
  return { kind: 'stages', initial: 'start', stages: [{ id: 'start', body }] }
}

function behavior(
  id: string,
  flow?: AuthorStagesFlow,
): AuthorEntityBehavior & { flow: AuthorStagesFlow } {
  return { label: id, order: 0, flow: flow ?? stageFlow() }
}

function hook(label: string, body: AuthorCommand[] = []): AuthorSceneHook {
  return { label, order: 0, flow: stageFlow(body) }
}

function editorState(): ScriptEditorState {
  return {
    scenes: [
      {
        id: 's001',
        mapId: 'map-001',
        entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
        entities: [
          {
            id: 'e1',
            sprite: 'npc',
            pos: { col: 1, row: 1, height: 0 },
            initialPage: 'default',
            pages: [
              {
                id: 'default',
                label: '默认',
                trigger: 'talk',
                triggerActivation: { on: 'interact', range: 1 },
              },
            ],
            behaviors: { trigger: { talk: behavior('talk') } },
            hostile: {
              enemyTeamId: 'team-1',
              onLose: [{ kind: 'wait', ms: 1 }],
              onVictory: { kind: 'remove' },
              onPlayerFlee: { kind: 'remain' },
            },
          },
          { id: 'e2', sprite: 'npc', pos: { col: 2, row: 1, height: 0 } },
        ],
        hooks: {
          onEnter: {
            initial: 'enter-default',
            variants: { 'enter-default': hook('默认进场') },
          },
          onTeleport: {
            initial: 'tp-default',
            variants: { 'tp-default': hook('默认传送') },
          },
        },
      },
    ],
    items: [
      {
        id: 'private',
        name: '私有脚本物品',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: true,
          effects: [
            {
              kind: 'itemPrivateScript',
              script: { id: 'use', label: '使用', body: [selectionCommand('talk')] },
            },
          ],
        },
      },
    ],
    sharedScripts: {
      'shared/user/select-talk': {
        name: '选择交谈',
        self: 'none',
        body: [selectionCommand('talk')],
      },
    },
  }
}

/** 拒绝后保真：状态零变化、零历史、零脏。 */
function expectRejected(
  session: ScriptEditSession,
  build: () => Parameters<ScriptEditSession['dispatch']>[0],
  message: RegExp,
) {
  const before = session.getState()
  const undoable = session.canUndo()
  const dirty = session.isDirty()
  const historyVersion = session.getHistoryVersion()
  expect(() => session.dispatch(build())).toThrow(message)
  expect(session.getState()).toEqual(before)
  expect(session.canUndo()).toBe(undoable)
  expect(session.isDirty()).toBe(dirty)
  expect(session.getHistoryVersion()).toBe(historyVersion)
}

test('拒绝不合法的行为、场景事件与共享脚本 ID', () => {
  const session = new ScriptEditSession(editorState())
  expectRejected(
    session,
    () => new AddEntityBehaviorCommand(target, 'trigger', '  ', behavior('x')),
    /BehaviorId 不能为空/,
  )
  expectRejected(
    session,
    () => new AddEntityBehaviorCommand(target, 'trigger', 'a/b', behavior('x')),
    /BehaviorId 非法 a\/b/,
  )
  expectRejected(
    session,
    () => new AddEntityBehaviorCommand(target, 'trigger', 'a\\b', behavior('x')),
    /BehaviorId 非法/,
  )
  expectRejected(
    session,
    () => new AddSceneHookCommand('s001', 'onEnter', ' ', hook('x')),
    /HookId 不能为空/,
  )
  expectRejected(
    session,
    () => new AddSceneHookCommand('s001', 'onEnter', 'a/b', hook('x')),
    /HookId 非法 a\/b/,
  )
  expectRejected(
    session,
    () => new AddSharedScriptCommand(' ', { name: '空', self: 'none', body: [] }),
    /ScriptId 不能为空/,
  )
  expectRejected(
    session,
    () => new AddSharedScriptCommand('shared\\back', { name: '反斜杠', self: 'none', body: [] }),
    /ScriptId 非法 shared\\back/,
  )
  expectRejected(
    session,
    () => new AddSharedScriptCommand('/lead', { name: '前导斜杠', self: 'none', body: [] }),
    /ScriptId 非法 \/lead/,
  )
  expectRejected(
    session,
    () => new AddSharedScriptCommand('trail/', { name: '尾斜杠', self: 'none', body: [] }),
    /ScriptId 非法 trail\//,
  )
})

test('物品编辑拒绝重复定义、缺失物品和不存在的脚本槽', () => {
  const session = new ScriptEditSession(editorState())
  const item = structuredClone(session.getState().items[0]!)
  expectRejected(session, () => new AddItemDefinitionCommand(item), /物品已存在 private/)
  expectRejected(session, () => new DeleteItemDefinitionCommand('ghost'), /物品不存在 ghost/)
  expectRejected(
    session,
    () => new AddItemPrivateScriptCommand('ghost', '标签'),
    /物品不存在 ghost/,
  )
  expectRejected(
    session,
    () => new SetItemPrivateScriptBodyCommand('ghost', 'use', 0, []),
    /物品不存在 ghost/,
  )
  expectRejected(
    session,
    () => new SetItemPrivateScriptBodyCommand('private', 'use', 9, []),
    /不是物品私有脚本/,
  )
  expectRejected(
    session,
    () => new DeleteItemPrivateScriptCommand('private', 'throw', 'use'),
    /private.throw 不存在/,
  )
})

test('只允许敌对实体编辑战败脚本，移除可撤销', () => {
  const state = editorState()
  const session = new ScriptEditSession(state)
  expectRejected(
    session,
    () => new SetEntityHostileOnLoseCommand(other, [{ kind: 'wait', ms: 2 }]),
    /实体不是敌对实体 s001\/e2/,
  )
  expect(session.getState().scenes[0]!.entities[0]!.hostile?.onLose).toEqual([
    { kind: 'wait', ms: 1 },
  ])
  session.dispatch(new SetEntityHostileOnLoseCommand(target, undefined))
  expect(session.getState().scenes[0]!.entities[0]!.hostile).toEqual({
    enemyTeamId: 'team-1',
    onVictory: { kind: 'remove' },
    onPlayerFlee: { kind: 'remain' },
  })
  expect(session.undo()).toBe(true)
  expect(session.getState().scenes[0]!.entities[0]!.hostile?.onLose).toEqual([
    { kind: 'wait', ms: 1 },
  ])
})

test('只接受实际登记的实体行为作为共享脚本的选择目标', () => {
  const patch = { body: [selectionCommand('constructor')] }
  const base = editorState()
  const session = new ScriptEditSession(base)
  expectRejected(
    session,
    () => new UpdateSharedScriptCommand('shared/user/select-talk', patch),
    /trigger behavior "constructor" 不存在/,
  )

  const registry = base.scenes[0]?.entities[0]?.behaviors?.trigger
  if (!registry) throw new Error('fixture requires a registered trigger behavior')
  Object.assign(registry, { constructor: { ...behavior('备用交谈'), order: 1 } })
  const withRegistration = new ScriptEditSession(base)
  withRegistration.dispatch(new UpdateSharedScriptCommand('shared/user/select-talk', patch))
  expect(withRegistration.getState().sharedScripts['shared/user/select-talk']?.body).toEqual(
    patch.body,
  )
})

test('拒绝已被新写入替代的脚本事务准备结果', () => {
  const session = new ScriptEditSession(editorState())
  const command = new AddEntityBehaviorCommand(target, 'trigger', 'extra', behavior('extra'))
  const prepared = session.prepareHistoryChange('dispatch', command, Symbol('stale-preparation'))
  if (!prepared) throw new Error('expected a pending script edit')
  session.dispatch(new AddEntityBehaviorCommand(target, 'trigger', 'another', behavior('a')))
  const committed = session.getState()
  expect(() => prepared.validate()).toThrow('脚本历史准备结果已失效')
  expect(session.getState()).toEqual(committed)
  expect(Object.keys(committed.scenes[0]?.entities[0]?.behaviors?.trigger ?? {})).toEqual([
    'talk',
    'another',
  ])
  expect(session.getHistoryVersion()).toBe(1)
})
