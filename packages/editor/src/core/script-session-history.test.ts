import type {
  AuthorCommand,
  AuthorSceneDef,
  AuthorScriptLibrary,
  AuthorStagesFlow,
} from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import { buildProjectReferenceSnapshot, createProjectReferenceIndex } from './project-reference.js'
import { sharedScriptReferenceEdges } from './project-reference-adapters.js'
import {
  AddEntityBehaviorCommand,
  AddSceneHookCommand,
  AddSharedScriptCommand,
  collectCanonicalScriptCommandVisits,
  collectCanonicalSharedScriptReferencesFromVisits,
  DeleteSharedScriptCommand,
  type ScriptEditorState,
  ScriptEditSession,
  SetEntityPageAnimationCommand,
  SetEntityPageBehaviorCommand,
  SetEntityPageTriggerActivationCommand,
  UpdateEntityBehaviorCommand,
  UpdateSceneHookCommand,
  UpdateSharedScriptCommand,
} from './script-editor.js'

describe('script session history', () => {
  const target = { scene: 'canonical-scene', entity: 'owner' }
  function flow(id: string, body: AuthorCommand[] = []): AuthorStagesFlow {
    return { kind: 'stages', initial: id, stages: [{ id, body }] }
  }
  function canonicalState(): ScriptEditorState {
    const entity: AuthorSceneDef['entities'][number] = {
      id: target.entity,
      sprite: 'npc',
      pos: { col: 1, row: 1, height: 0 },
      initialPage: 'day',
      pages: [
        {
          id: 'night',
          label: '夜间',
          trigger: 'night-talk',
          triggerActivation: { on: 'touch', range: 0 },
        },
        {
          id: 'day',
          label: '白天',
          trigger: 'talk',
          triggerActivation: { on: 'interact', range: 1 },
        },
      ],
      behaviors: {
        trigger: {
          talk: { label: '交谈', order: 0, flow: flow('talk-step') },
          'night-talk': { label: '夜间交谈', order: 1, flow: flow('night-step') },
          idle: { label: '等待交互', order: 2, flow: flow('trigger-idle') },
        },
        auto: {
          idle: { label: '等待', order: 0, flow: flow('idle-step', [{ kind: 'wait', ms: 10 }]) },
        },
      },
    }
    const scene: AuthorSceneDef = {
      id: target.scene,
      mapId: 'canonical-map',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [entity, { ...structuredClone(entity), id: 'peer' }],
      hooks: {
        onEnter: {
          initial: 'enter',
          variants: { enter: { label: '进场', order: 0, flow: flow('enter-step') } },
        },
        onTeleport: {
          initial: 'return',
          variants: { return: { label: '返回', order: 0, flow: flow('return-step') } },
        },
      },
    }
    return {
      scenes: [scene, { ...structuredClone(scene), id: 'other-scene' }],
      items: [],
      sharedScripts: {
        'shared/utility': { name: '共用等待', self: 'none', body: [{ kind: 'wait', ms: 10 }] },
      },
    }
  }
  const currentScene = (state: ScriptEditorState) =>
    state.scenes.find((scene) => scene.id === target.scene)!
  const currentEntity = (state: ScriptEditorState) =>
    currentScene(state).entities.find((entity) => entity.id === target.entity)!
  const currentPage = (state: ScriptEditorState, id: string) =>
    currentEntity(state).pages!.find((page) => page.id === id)!
  const currentSharedReferences = (state: ScriptEditorState) => {
    const visits = collectCanonicalScriptCommandVisits(state)
    return createProjectReferenceIndex(
      buildProjectReferenceSnapshot(
        sharedScriptReferenceEdges(collectCanonicalSharedScriptReferencesFromVisits(state, visits)),
      ),
    )
  }

  test('creates the first shared script from an empty library and isolates its payload across undo/redo', () => {
    const initial = canonicalState()
    initial.sharedScripts = {}
    const session = new ScriptEditSession(initial)
    const before = session.getStateSnapshot()
    const value: AuthorScriptLibrary[string] = {
      name: '新增等待',
      self: 'none',
      body: [{ kind: 'wait', ms: 100 }],
    }
    session.dispatch(new AddSharedScriptCommand('shared/new', value))
    const committed = session.getState()
    value.name = '外部改变'
    value.body.push({ kind: 'wait', ms: 999 })
    expect(committed.sharedScripts['shared/new']).toEqual({
      name: '新增等待',
      self: 'none',
      body: [{ kind: 'wait', ms: 100 }],
    })
    expect(session.getState()).toEqual(committed)
    expect(before.sharedScripts).toEqual({})
    expect(initial.sharedScripts).toEqual({})
    expect(session.undo()).toBe(true)
    expect(session.getState()).toEqual(initial)
    expect(session.canUndo()).toBe(false)
    expect(session.redo()).toBe(true)
    expect(session.getState()).toEqual(committed)
  })

  test('rejects a broken shared-script update without clearing the existing redo branch', () => {
    const session = new ScriptEditSession(canonicalState())
    session.dispatch(
      new UpdateSharedScriptCommand('shared/utility', { body: [{ kind: 'wait', ms: 20 }] }),
    )
    session.undo()
    session.markSaved()
    const before = session.getStateSnapshot()
    const version = session.getVersion()
    const history = session.getHistoryVersion()
    const notify = vi.fn()
    session.subscribe(notify)
    expect(() =>
      session.dispatch(
        new UpdateSharedScriptCommand('shared/utility', {
          body: [{ kind: 'callScript', script: 'shared/missing' }],
        }),
      ),
    ).toThrow(/不在当前脚本库/)
    expect(session.getStateSnapshot()).toBe(before)
    expect(session.getVersion()).toBe(version)
    expect(session.getHistoryVersion()).toBe(history)
    expect(session.isDirty()).toBe(false)
    expect(session.canRedo()).toBe(true)
    expect(notify).not.toHaveBeenCalled()
    expect(session.redo()).toBe(true)
    expect(session.getState().sharedScripts['shared/utility']!.body).toEqual([
      { kind: 'wait', ms: 20 },
    ])
    expect(notify).toHaveBeenCalledOnce()
  })

  test('updates one private auto flow despite identical behavior ids in another channel, entity and scene', () => {
    const initial = canonicalState()
    const session = new ScriptEditSession(initial)
    const before = session.getStateSnapshot()
    const replacement = flow('auto-replacement', [{ kind: 'wait', ms: 200 }])
    session.dispatch(new UpdateEntityBehaviorCommand(target, 'auto', 'idle', { flow: replacement }))
    const after = session.getState()
    expect(currentEntity(after).behaviors!.auto!.idle).toEqual({
      label: '等待',
      order: 0,
      flow: replacement,
    })
    expect(currentEntity(after).behaviors!.trigger).toEqual(
      currentEntity(initial).behaviors!.trigger,
    )
    expect(currentScene(after).entities[1]).toEqual(currentScene(initial).entities[1])
    expect(after.scenes[1]).toEqual(initial.scenes[1])
    expect(after.sharedScripts).toEqual(initial.sharedScripts)
    expect(before).toEqual(initial)
    session.undo()
    expect(session.getState()).toEqual(initial)
    session.redo()
    expect(session.getState()).toEqual(after)
  })

  test('shared deletion waits for both a nested hook caller and an automatic behavior caller to be removed', () => {
    const initial = canonicalState()
    currentScene(initial).hooks!.onEnter!.variants.enter!.flow = flow('entry-call', [
      {
        kind: 'branch',
        cond: { kind: 'flag', flag: 'ready', is: true },
        then: [{ kind: 'callScript', script: 'shared/utility' }],
      },
    ])
    currentEntity(initial).behaviors!.auto!.idle!.flow = flow('auto-call', [
      { kind: 'callScript', script: 'shared/utility' },
    ])
    const session = new ScriptEditSession(initial)
    const before = session.getStateSnapshot()
    expect(() =>
      session.dispatch(new DeleteSharedScriptCommand('shared/utility', currentSharedReferences)),
    ).toThrow(/仍有 2 个引用/)
    expect(session.getStateSnapshot()).toBe(before)
    expect(session.getHistoryVersion()).toBe(0)
    expect(session.isDirty()).toBe(false)
    session.dispatch(
      new UpdateSceneHookCommand(target.scene, 'onEnter', 'enter', { flow: flow('entry-call') }),
    )
    expect(() =>
      session.dispatch(new DeleteSharedScriptCommand('shared/utility', currentSharedReferences)),
    ).toThrow(/仍有 1 个引用/)
    expect(session.getHistoryVersion()).toBe(1)
    session.dispatch(
      new UpdateEntityBehaviorCommand(target, 'auto', 'idle', { flow: flow('auto-call') }),
    )
    const detached = session.getState()
    session.dispatch(new DeleteSharedScriptCommand('shared/utility', currentSharedReferences))
    expect(session.getState().sharedScripts).toEqual({})
    session.undo()
    expect(session.getState()).toEqual(detached)
    session.redo()
    expect(session.getState().sharedScripts).toEqual({})
    expect(before).toEqual(initial)
  })

  test('replaces a multi-step entry hook while preserving stable step ids, the teleport hook and default selection', () => {
    const initial = canonicalState()
    const session = new ScriptEditSession(initial)
    const replacement: AuthorStagesFlow = {
      kind: 'stages',
      initial: 'arrive',
      stages: [
        { id: 'arrive', body: [{ kind: 'wait', ms: 10 }] },
        { id: 'greet', body: [{ kind: 'wait', ms: 20 }] },
      ],
    }
    session.dispatch(
      new UpdateSceneHookCommand(target.scene, 'onEnter', 'enter', { flow: replacement }),
    )
    const after = session.getState()
    expect(currentScene(after).hooks!.onEnter).toEqual({
      initial: 'enter',
      variants: { enter: { label: '进场', order: 0, flow: replacement } },
    })
    expect(currentScene(after).hooks!.onTeleport).toEqual(currentScene(initial).hooks!.onTeleport)
    expect(currentScene(after).entities).toEqual(currentScene(initial).entities)
    expect(after.scenes[1]).toEqual(initial.scenes[1])
    replacement.stages[0]!.body.push({ kind: 'wait', ms: 999 })
    expect(session.getState()).toEqual(after)
    session.undo()
    expect(session.getState()).toEqual(initial)
    session.redo()
    expect(session.getState()).toEqual(after)
  })

  test('invalid automatic-flow entry rejects atomically and a later valid body edit remains independently undoable', () => {
    const initial = canonicalState()
    const session = new ScriptEditSession(initial)
    const before = session.getStateSnapshot()
    const notify = vi.fn()
    session.subscribe(notify)
    const invalid: AuthorStagesFlow = {
      kind: 'stages',
      initial: 'absent',
      stages: [{ id: 'actual', body: [] }],
    }
    expect(() =>
      session.dispatch(new UpdateEntityBehaviorCommand(target, 'auto', 'idle', { flow: invalid })),
    ).toThrow(/initial/)
    expect(session.getStateSnapshot()).toBe(before)
    expect(session.getHistoryVersion()).toBe(0)
    expect(session.canUndo()).toBe(false)
    expect(notify).not.toHaveBeenCalled()
    const replacement = flow('actual', [{ kind: 'wait', ms: 123 }])
    session.dispatch(new UpdateEntityBehaviorCommand(target, 'auto', 'idle', { flow: replacement }))
    expect(session.getHistoryVersion()).toBe(1)
    expect(currentEntity(session.getState()).behaviors!.auto!.idle).toEqual({
      label: '等待',
      order: 0,
      flow: replacement,
    })
    session.undo()
    expect(session.getState()).toEqual(initial)
    expect(session.canUndo()).toBe(false)
    session.redo()
    expect(currentEntity(session.getState()).behaviors!.auto!.idle!.flow).toEqual(replacement)
  })

  test('page behavior and activation edits address the stable second page while preserving sibling pages and entities', () => {
    const initial = canonicalState()
    const session = new ScriptEditSession(initial)
    session.dispatch(new SetEntityPageBehaviorCommand(target, 'day', 'auto', 'idle'))
    session.dispatch(
      new SetEntityPageTriggerActivationCommand(target, 'day', { on: 'touch', range: 3 }),
    )
    const after = session.getState()
    expect(currentEntity(after).pages!.map((page) => page.id)).toEqual(['night', 'day'])
    expect(currentEntity(after).initialPage).toBe('day')
    expect(currentPage(after, 'day')).toMatchObject({
      auto: 'idle',
      trigger: 'talk',
      triggerActivation: { on: 'touch', range: 3 },
    })
    expect(currentPage(after, 'night')).toEqual(currentPage(initial, 'night'))
    expect(currentScene(after).entities[1]).toEqual(currentScene(initial).entities[1])
    session.undo()
    expect(currentPage(session.getState(), 'day')).toMatchObject({
      auto: 'idle',
      triggerActivation: { on: 'interact', range: 1 },
    })
    session.undo()
    expect(session.getState()).toEqual(initial)
    session.redo()
    session.redo()
    expect(session.getState()).toEqual(after)
  })

  test('missing canonical edit targets reject without implicit creation, dirty state or history notifications', () => {
    const session = new ScriptEditSession(canonicalState())
    const before = session.getStateSnapshot()
    const notify = vi.fn()
    session.subscribe(notify)
    const missing = [
      new UpdateSharedScriptCommand('shared/absent', { body: [] }),
      new UpdateSceneHookCommand('absent-scene', 'onEnter', 'enter', { label: '不存在的场景' }),
      new UpdateSceneHookCommand(target.scene, 'onEnter', 'absent-hook', { label: '不存在的方案' }),
      new UpdateEntityBehaviorCommand({ ...target, entity: 'absent-entity' }, 'auto', 'idle', {
        label: '不存在的实体',
      }),
      new UpdateEntityBehaviorCommand(target, 'auto', 'absent-behavior', { label: '不存在的行为' }),
      new SetEntityPageBehaviorCommand(target, 'absent-page', 'auto', 'idle'),
    ]
    for (const command of missing) {
      expect(() => session.dispatch(command)).toThrow(/不存在/)
      expect(session.getStateSnapshot()).toBe(before)
      expect(session.getHistoryVersion()).toBe(0)
      expect(session.getVersion()).toBe(0)
    }
    expect(session.isDirty()).toBe(false)
    expect(session.canUndo()).toBe(false)
    expect(notify).not.toHaveBeenCalled()
  })

  test('first hook creation owns only its slot and duplicate rejection does not consume either undo unit', () => {
    const initial = canonicalState()
    delete currentScene(initial).hooks
    const session = new ScriptEditSession(initial)
    const hook = { label: '返回', order: 99, flow: flow('return-step') }
    session.dispatch(new AddSceneHookCommand(target.scene, 'onTeleport', 'return', hook))
    const first = session.getState()
    expect(currentScene(first).hooks).toEqual({
      onTeleport: { initial: 'return', variants: { return: { ...hook, order: 0 } } },
    })
    expect(() =>
      session.dispatch(
        new AddSceneHookCommand(target.scene, 'onTeleport', 'return', { ...hook, label: '不覆盖' }),
      ),
    ).toThrow(/HookId 已存在/)
    expect(session.getState()).toEqual(first)
    expect(session.getHistoryVersion()).toBe(1)
    session.dispatch(
      new AddSceneHookCommand(target.scene, 'onEnter', 'enter', {
        label: '进场',
        order: 99,
        flow: flow('enter-step'),
      }),
    )
    const both = session.getState()
    session.undo()
    expect(session.getState()).toEqual(first)
    session.undo()
    expect(session.getState()).toEqual(initial)
    expect(currentScene(session.getState()).hooks).toBeUndefined()
    expect(session.canUndo()).toBe(false)
    session.redo()
    session.redo()
    expect(session.getState()).toEqual(both)
  })

  test('creating a first named trigger on an unpaged entity never invents a page or silently binds one', () => {
    const initial = canonicalState()
    const empty = currentEntity(initial)
    delete empty.pages
    delete empty.initialPage
    delete empty.behaviors
    const session = new ScriptEditSession(initial)
    session.dispatch(
      new AddEntityBehaviorCommand(target, 'trigger', 'first', {
        label: '首个交互',
        order: 99,
        flow: flow('first-step'),
      }),
    )
    const after = session.getState()
    expect(currentEntity(after).pages).toBeUndefined()
    expect(currentEntity(after).initialPage).toBeUndefined()
    expect(currentEntity(after).behaviors!.trigger!.first!.order).toBe(0)
    expect(() =>
      session.dispatch(new SetEntityPageBehaviorCommand(target, 'day', 'trigger', 'first')),
    ).toThrow(/实体页不存在/)
    expect(session.getState()).toEqual(after)
    expect(session.getHistoryVersion()).toBe(1)
    session.undo()
    expect(session.getState()).toEqual(initial)
    session.redo()
    expect(session.getState()).toEqual(after)
  })

  test('adding and binding an automatic behavior keeps the existing trigger, animation page and neighboring empty page', () => {
    const initial = canonicalState()
    currentPage(initial, 'night').animation = { sprite: 'npc', action: 'idle', loop: true }
    currentEntity(initial).pages!.splice(1, 0, { id: 'spare', label: '备用空页' })
    const session = new ScriptEditSession(initial)
    session.dispatch(
      new AddEntityBehaviorCommand(target, 'auto', 'walk', {
        label: '巡视',
        order: 99,
        flow: flow('walk-step'),
      }),
    )
    const added = session.getState()
    session.dispatch(new SetEntityPageBehaviorCommand(target, 'day', 'auto', 'walk'))
    const bound = session.getState()
    expect(currentEntity(bound).pages!.map((page) => page.id)).toEqual(['night', 'spare', 'day'])
    expect(currentPage(bound, 'day').trigger).toBe('talk')
    expect(currentPage(bound, 'day').auto).toBe('walk')
    expect(currentPage(bound, 'night')).toEqual(currentPage(initial, 'night'))
    expect(currentPage(bound, 'spare')).toEqual(currentPage(initial, 'spare'))
    expect(currentEntity(bound).behaviors!.trigger).toEqual(
      currentEntity(initial).behaviors!.trigger,
    )
    expect(currentEntity(bound).behaviors!.auto!.idle).toEqual(
      currentEntity(initial).behaviors!.auto!.idle,
    )
    expect(currentEntity(bound).behaviors!.auto!.walk!.order).toBe(1)
    session.undo()
    expect(session.getState()).toEqual(added)
    session.undo()
    expect(session.getState()).toEqual(initial)
    session.redo()
    session.redo()
    expect(session.getState()).toEqual(bound)
  })

  test('the selected page owns its animation across edits, undo and redo', () => {
    const initial = canonicalState()
    const session = new ScriptEditSession(initial)
    const animation = { sprite: 'npc', action: 'idle', loop: true, startAtMs: 240 }
    session.dispatch(new SetEntityPageAnimationCommand(target, 'day', animation))
    animation.startAtMs = 999
    const day = () => currentPage(session.getStateSnapshot(), 'day')
    expect(day().animation).toEqual({ sprite: 'npc', action: 'idle', loop: true, startAtMs: 240 })
    expect(currentPage(session.getStateSnapshot(), 'night')).toEqual(currentPage(initial, 'night'))
    expect(currentPage(initial, 'day').animation).toBeUndefined()
    expect(session.undo()).toBe(true)
    expect(day().animation).toBeUndefined()
    expect(session.redo()).toBe(true)
    expect(day().animation?.startAtMs).toBe(240)
  })

  test('clearing one stable page activation removes only that field and restores a zero-range sibling exactly', () => {
    const initial = canonicalState()
    const session = new ScriptEditSession(initial)
    session.dispatch(new SetEntityPageTriggerActivationCommand(target, 'day', undefined))
    const cleared = session.getState()
    expect(currentPage(cleared, 'day')).not.toHaveProperty('triggerActivation')
    expect(currentPage(cleared, 'day').trigger).toBe('talk')
    expect(currentPage(cleared, 'night').triggerActivation).toEqual({ on: 'touch', range: 0 })
    expect(currentEntity(cleared).behaviors).toEqual(currentEntity(initial).behaviors)
    expect(currentScene(cleared).entities[1]).toEqual(currentScene(initial).entities[1])
    expect(currentEntity(cleared).initialPage).toBe('day')
    session.undo()
    expect(session.getState()).toEqual(initial)
    session.redo()
    expect(session.getState()).toEqual(cleared)
  })
})
