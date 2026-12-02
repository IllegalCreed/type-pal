import type { AuthorStagesFlow } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  AddEntityBehaviorCommand,
  AddSceneHookCommand,
  DeleteEntityBehaviorCommand,
  DeleteSceneHookCommand,
  SaveSceneHookDetailsCommand,
  type ScriptEditorState,
  ScriptEditSession,
  SetEntityPageBehaviorCommand,
} from './script-editor.js'

const target = { scene: 'inn', entity: 'aunt' }
const flow: AuthorStagesFlow = {
  kind: 'stages',
  initial: 'start',
  stages: [{ id: 'start', body: [] }],
}
const variant = { label: '原方案', order: 0, flow }

function freshSession(): ScriptEditSession {
  const state: ScriptEditorState = {
    scenes: [
      {
        id: target.scene,
        mapId: 'inn-map',
        entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
        entities: [
          {
            id: target.entity,
            sprite: 'aunt-sprite',
            pos: { col: 1, row: 0, height: 0 },
            initialPage: 'default',
            pages: [{ id: 'default', label: '默认', trigger: 'talk' }],
            behaviors: { trigger: { talk: variant } },
          },
        ],
        hooks: { onEnter: { initial: 'arrival', variants: { arrival: variant } } },
      },
    ],
    items: [],
    sharedScripts: {},
  }
  return new ScriptEditSession(state)
}

describe('registered behavior and scene hook IDs', () => {
  test('registers a legal behavior ID and binds the existing entity page by that ID', () => {
    const session = freshSession()
    session.dispatch(new AddEntityBehaviorCommand(target, 'trigger', 'constructor', variant))
    session.dispatch(new SetEntityPageBehaviorCommand(target, 'default', 'trigger', 'constructor'))

    const entity = session.getState().scenes[0]?.entities[0]
    expect(Object.keys(entity?.behaviors?.trigger ?? {})).toEqual(['talk', 'constructor'])
    expect(entity?.pages?.[0]?.trigger).toBe('constructor')
    expect(entity?.behaviors?.trigger?.constructor).toEqual({ ...variant, order: 1 })
    expect(() =>
      session.dispatch(new AddEntityBehaviorCommand(target, 'trigger', 'constructor', variant)),
    ).toThrow('BehaviorId 已存在 constructor')
  })

  test('registers a legal hook ID in a populated channel and makes it the default', () => {
    const session = freshSession()
    session.dispatch(new AddSceneHookCommand('inn', 'onEnter', 'constructor', variant))
    session.dispatch(
      new SaveSceneHookDetailsCommand('inn', 'onEnter', 'constructor', '进场致意', true),
    )

    const channel = session.getState().scenes[0]?.hooks?.onEnter
    expect(Object.keys(channel?.variants ?? {})).toEqual(['arrival', 'constructor'])
    expect(channel?.initial).toBe('constructor')
    expect(channel?.variants.constructor).toEqual({ ...variant, label: '进场致意', order: 1 })
    expect(() =>
      session.dispatch(new AddSceneHookCommand('inn', 'onEnter', 'constructor', variant)),
    ).toThrow('HookId 已存在 constructor')
  })

  test.each([
    {
      name: 'entity behavior',
      command: () => new DeleteEntityBehaviorCommand(target, 'trigger', 'constructor'),
      message: 'behavior 不存在 inn/aunt/trigger/constructor',
    },
    {
      name: 'scene hook',
      command: () => new DeleteSceneHookCommand('inn', 'onEnter', 'constructor'),
      message: 'hook 不存在 inn/onEnter/constructor',
    },
  ])('rejects deletion of an unregistered $name without recording an edit', ({
    command,
    message,
  }) => {
    const session = freshSession()
    const initial = session.getState()

    expect(() => session.dispatch(command())).toThrow(message)
    expect(session.getState()).toEqual(initial)
    expect(session.getHistoryVersion()).toBe(0)
    expect(session.canUndo()).toBe(false)
  })
})
