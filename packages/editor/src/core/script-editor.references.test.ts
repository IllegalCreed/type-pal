import type { AuthorCommand, AuthorSceneDef, AuthorStagesFlow } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  buildCanonicalSchemeReferenceIndexesFromVisits,
  type CanonicalScriptCommandVisit,
  collectCanonicalScriptCommandVisits,
  describeCanonicalScriptReference,
  RenameEntityBehaviorCommand,
  resolveCanonicalScriptCommand,
  type ScriptEditorState,
  ScriptEditSession,
} from './script-editor.js'

const target = { scene: 's001', entity: 'e1' }

function stageFlow(body: AuthorCommand[] = []): AuthorStagesFlow {
  return { kind: 'stages', initial: 'start', stages: [{ id: 'start', body }] }
}

function selectionCommand(behaviorId: string): AuthorCommand {
  return {
    kind: 'selectEntityBehavior',
    target,
    channel: 'trigger',
    selection: { kind: 'use', value: behaviorId },
  }
}

/** 可见实体（带外观与行为） */
function npcEntity(): AuthorSceneDef['entities'][number] {
  return {
    id: 'e1',
    sprite: 'npc',
    pos: { col: 1, row: 1, height: 0 },
    initialPage: 'default',
    pages: [
      {
        id: 'default',
        label: '默认页',
        trigger: 'talk',
        triggerActivation: { on: 'interact', range: 1 },
      },
    ],
    behaviors: {
      trigger: {
        talk: { label: '交谈', order: 0, flow: stageFlow([selectionCommand('talk')]) },
      },
    },
  }
}

/** 无外观触发区（zone）：合法 EntityRef 第三选一 */
function zoneEntity(): AuthorSceneDef['entities'][number] {
  return {
    id: 'zone-1',
    zone: true as const,
    pos: { col: 3, row: 3, height: 0 },
  }
}

/** 敌对实体（hostile.onLose 命令来源） */
function hostileEntity(): AuthorSceneDef['entities'][number] {
  return {
    id: 'e2',
    sprite: 'npc',
    pos: { col: 2, row: 2, height: 0 },
    hostile: {
      enemyTeamId: 'team-1',
      onLose: [selectionCommand('talk')],
      onVictory: { kind: 'remove' },
      onPlayerFlee: { kind: 'remain' },
    },
  }
}

function sceneDef(entities: AuthorSceneDef['entities']): AuthorSceneDef {
  return {
    id: 's001',
    mapId: 'map-001',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities,
  }
}

function stateWith(entities: AuthorSceneDef['entities']): ScriptEditorState {
  return new ScriptEditSession({
    scenes: [sceneDef(entities)],
    items: [],
    sharedScripts: {
      'shared/user/lib': {
        name: '共享库',
        self: 'none',
        body: [
          {
            kind: 'setFlag',
            flag: 'lib-used',
            value: true,
          },
        ],
      },
    },
  }).getState()
}

const paths = (visits: readonly CanonicalScriptCommandVisit[]) => visits.map((v) => v.path)

describe('作者指令来源与定位', () => {
  test('实体 behavior flow 命令携带 entity-behavior owner 与完整 flow 路径', () => {
    const visits = collectCanonicalScriptCommandVisits(stateWith([npcEntity()]))
    const hit = paths(visits).filter((p) => p.includes('behaviors.trigger.talk.flow'))
    expect(hit).toContain(
      'scenes.s001.entities.e1.behaviors.trigger.talk.flow.stages.start.body[0]',
    )
    const visit = visits.find(
      (v) => v.path === 'scenes.s001.entities.e1.behaviors.trigger.talk.flow.stages.start.body[0]',
    )!
    expect(visit.locator.owner).toEqual({
      kind: 'entity-behavior',
      sceneId: 's001',
      entityId: 'e1',
      channel: 'trigger',
      behaviorId: 'talk',
    })
    expect(visit.locator.container).toEqual({ kind: 'step', stepId: 'start', section: 'body' })
  })

  test('hostile.onLose 命令以独立来源走访且路径精确', () => {
    // onLose 命令引用同场景 e1（靶实体必须在场，公开校验核实体存在性）。
    const visits = collectCanonicalScriptCommandVisits(stateWith([npcEntity(), hostileEntity()]))
    const hit = paths(visits).filter((p) => p.includes('hostile.onLose'))
    expect(hit).toEqual(['scenes.s001.entities.e2.hostile.onLose[0]'])
  })

  test('保留已登记脚本的来源，同时跳过没有脚本的触发区', () => {
    const visits = collectCanonicalScriptCommandVisits(stateWith([npcEntity(), zoneEntity()]))
    expect(paths(visits)).toEqual([
      'scenes.s001.entities.e1.behaviors.trigger.talk.flow.stages.start.body[0]',
      'sharedScripts.shared/user/lib.body[0]',
    ])
  })

  test('共享脚本命令走访携带 shared-script owner 与 body 容器', () => {
    const visits = collectCanonicalScriptCommandVisits(stateWith([]))
    const shared = visits.filter((v) => v.path.startsWith('sharedScripts.'))
    expect(shared).toHaveLength(1)
    expect(shared[0]!.path).toBe('sharedScripts.shared/user/lib.body[0]')
    expect(shared[0]!.locator.owner).toEqual({ kind: 'shared-script', scriptId: 'shared/user/lib' })
    expect(shared[0]!.locator.container).toEqual({ kind: 'body' })
  })
})

describe('脚本方案引用索引', () => {
  test('同键引用按走访序精确追加：page-binding 在前、命令 selection 在后', () => {
    const state = stateWith([npcEntity()])
    const visits = collectCanonicalScriptCommandVisits(state)
    const indexes = buildCanonicalSchemeReferenceIndexesFromVisits(state, visits)
    const key = JSON.stringify(['s001', 'e1', 'trigger', 'talk'])
    const references = [
      {
        kind: 'page',
        path: 'scenes.s001.entities.e1.pages.default.trigger',
        locator: {
          kind: 'entity-page',
          sceneId: 's001',
          entityId: 'e1',
          pageId: 'default',
          channel: 'trigger',
        },
      },
      {
        kind: 'command',
        path: 'scenes.s001.entities.e1.behaviors.trigger.talk.flow.stages.start.body[0]',
        locator: {
          kind: 'command',
          owner: {
            kind: 'entity-behavior',
            sceneId: 's001',
            entityId: 'e1',
            channel: 'trigger',
            behaviorId: 'talk',
          },
          container: { kind: 'step', stepId: 'start', section: 'body' },
          commandPath: '0',
        },
      },
    ]
    expect(indexes.behavior.get(key)).toEqual(references)
    expect(indexes.behaviorEntries).toEqual([
      {
        target,
        channel: 'trigger',
        behaviorId: 'talk',
        use: 'page-binding',
        reference: references[0],
      },
      {
        target,
        channel: 'trigger',
        behaviorId: 'talk',
        use: 'select-behavior',
        reference: references[1],
      },
    ])
    expect(
      indexes.behaviorEntries.map(({ reference }) =>
        describeCanonicalScriptReference(state, reference),
      ),
    ).toEqual([
      '场景 s001 / 实体 e1 / 页面“默认页” / 使用交互脚本',
      '场景 s001 / 实体 e1 / 交互脚本“交谈” / 步骤 1 / 脚本正文 / 第 1 条指令「切换实体脚本方案」',
    ])
  })

  test('scene-hook entry 以 canonicalSceneHookReferenceKey 聚合', () => {
    const state = stateWith([])
    state.scenes[0]!.hooks = {
      onEnter: {
        initial: 'enter-a',
        variants: {
          'enter-a': { label: '进场A', order: 0, flow: stageFlow() },
        },
      },
    }
    const visits = collectCanonicalScriptCommandVisits(new ScriptEditSession(state).getState())
    const indexes = buildCanonicalSchemeReferenceIndexesFromVisits(state, visits)
    const key = JSON.stringify(['s001', 'onEnter', 'enter-a'])
    const entry = indexes.sceneHook.get(key)
    expect(entry).toBeDefined()
    expect(entry![0]).toMatchObject({
      kind: 'initial',
      path: 'scenes.s001.hooks.onEnter.initial',
    })
    expect(indexes.sceneHookEntries[0]).toMatchObject({
      sceneId: 's001',
      slot: 'onEnter',
      hookId: 'enter-a',
    })
    expect(
      indexes.sceneHookEntries.map(({ reference }) =>
        describeCanonicalScriptReference(state, reference),
      ),
    ).toEqual(['场景 s001 / 进入场景时默认使用“进场A”'])
  })

  test('页面绑定的自动行为显示对应的来源和通道', () => {
    const entity: AuthorSceneDef['entities'][number] = {
      ...npcEntity(),
      behaviors: { auto: { idle: { label: '巡逻', order: 0, flow: stageFlow() } } },
      pages: [{ id: 'default', label: '巡逻时', auto: 'idle' }],
    }
    const state = stateWith([entity])
    const index = buildCanonicalSchemeReferenceIndexesFromVisits(
      state,
      collectCanonicalScriptCommandVisits(state),
    )
    expect(
      index.behaviorEntries.map(({ reference }) =>
        describeCanonicalScriptReference(state, reference),
      ),
    ).toEqual(['场景 s001 / 实体 e1 / 页面“巡逻时” / 使用自动行为'])
  })

  test('记录战败、逃跑和传送失败续段中的方案引用', () => {
    const state = stateWith([npcEntity()])
    state.sharedScripts['shared/user/lib'] = {
      name: '续段',
      self: 'none',
      body: [
        {
          kind: 'startBattle',
          enemyTeamId: 'team-1',
          onLose: [selectionCommand('talk')],
          onFlee: [{ kind: 'teleportOut', onFail: [selectionCommand('talk')] }],
        },
        { kind: 'teleportOut', onFail: [selectionCommand('talk')] },
      ],
    }
    const session = new ScriptEditSession(state)
    const valid = session.getState()
    const indexes = buildCanonicalSchemeReferenceIndexesFromVisits(
      valid,
      collectCanonicalScriptCommandVisits(valid),
    )
    const calls = indexes.behaviorEntries.filter(
      ({ reference }) =>
        reference.locator.kind === 'command' && reference.locator.owner.kind === 'shared-script',
    )
    expect(calls.map(({ reference }) => reference.path)).toEqual([
      'sharedScripts.shared/user/lib.body[0].onLose[0]',
      'sharedScripts.shared/user/lib.body[0].onFlee[0].onFail[0]',
      'sharedScripts.shared/user/lib.body[1].onFail[0]',
    ])
    session.dispatch(new RenameEntityBehaviorCommand(target, 'trigger', 'talk', 'greet'))
    const renamed = session.getState()
    for (const { reference } of calls) {
      if (reference.locator.kind !== 'command') throw new Error('expected a command reference')
      expect(resolveCanonicalScriptCommand(renamed, reference.locator)).toEqual(
        selectionCommand('greet'),
      )
    }
    expect(session.undo()).toBe(true)
    expect(session.getState()).toEqual(valid)
  })

  test('不为无方案引用的正文创建空反向索引项', () => {
    const state = stateWith([])
    const indexes = buildCanonicalSchemeReferenceIndexesFromVisits(
      state,
      collectCanonicalScriptCommandVisits(state),
    )
    expect(indexes.behavior.size).toBe(0)
    expect(indexes.sceneHook.size).toBe(0)
    expect(indexes.behaviorEntries).toEqual([])
    expect(indexes.sceneHookEntries).toEqual([])
  })
})
