import type { AuthorItemData } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMap,
} from '@type-pal/reforge'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { type Command, UpdateItemCommand } from './commands.js'
import { EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import { toEditorState } from './project-io.js'
import {
  AddSharedScriptCommand,
  type ScriptEditorCommand,
  ScriptEditSession,
} from './script-editor.js'
import { buildBlankProject } from './seed.js'

afterEach(() => vi.restoreAllMocks())

async function fixture() {
  const files = await buildBlankProject('history-timeline')
  const item: AuthorItemData = {
    id: 'item',
    name: 'name.hero',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
  }
  files['content/items.json'] = [item]
  const project = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(files).dir))
  const scenes = await loadAllAuthorScenes(project)
  const main = new EditSession(toEditorState(project, scenes, {}, {}, []), {
    loadMap: (_id, path) => loadProjectMap(project.assetBase, path),
  })
  const script = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: {},
  })
  const history = new EditorHistoryCoordinator(main, script)
  const value = () => [
    main.getState().items[0]!.buyPrice,
    Object.keys(script.getState().sharedScripts),
  ]
  const versions = () =>
    [
      main.getVersion(),
      script.getVersion(),
      main.getHistoryVersion(),
      script.getHistoryVersion(),
    ] as const
  return { main, script, history, value, versions }
}
const setPrice = (price: number) => new UpdateItemCommand('item', { buyPrice: price })
const addScript = (id: string) =>
  new AddSharedScriptCommand(id, { name: id, self: 'none', body: [] })

describe('project history timeline', () => {
  test('M/S/M undo and redo use submission order, including direct session entry points', async () => {
    const { main, script, history, value } = await fixture()
    main.dispatch(setPrice(10))
    script.dispatch(addScript('one'))
    main.dispatch(setPrice(20))
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([10, ['one']])
    expect(main.undo()).toBe(true)
    expect(value()).toEqual([10, []])
    expect(script.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    expect(history.undo()).toBe(false)
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([10, []])
    expect(script.redo()).toBe(true)
    expect(value()).toEqual([10, ['one']])
    expect(main.redo()).toBe(true)
    expect(value()).toEqual([20, ['one']])
    expect(history.redo()).toBe(false)
  })

  test('S/M/S has the same order and no domain preference', async () => {
    const { main, script, history, value } = await fixture()
    script.dispatch(addScript('one'))
    main.dispatch(setPrice(10))
    script.dispatch(addScript('two'))
    history.undo()
    expect(value()).toEqual([10, ['one']])
    history.undo()
    expect(value()).toEqual([0, ['one']])
    history.undo()
    expect(value()).toEqual([0, []])
    history.redo()
    history.redo()
    history.redo()
    expect(value()).toEqual([10, ['one', 'two']])
  })

  test('pairs and independent edits keep their exact place in the common timeline', async () => {
    const { main, script, history, value } = await fixture()
    history.dispatch(addScript('first-pair'), setPrice(10))
    expect(main.dispatch(setPrice(20))).toBe(true)
    expect(script.dispatch(addScript('solo'))).toBe(true)
    history.dispatch(addScript('second-pair'), setPrice(30))
    expect(value()).toEqual([30, ['first-pair', 'solo', 'second-pair']])

    expect(history.undo()).toBe(true)
    expect(value()).toEqual([20, ['first-pair', 'solo']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([20, ['first-pair']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([10, ['first-pair']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    expect(history.undo()).toBe(false)
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([10, ['first-pair']])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([20, ['first-pair']])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([20, ['first-pair', 'solo']])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([30, ['first-pair', 'solo', 'second-pair']])
    expect(history.redo()).toBe(false)
  })

  test('a pair after script and data edits restores both preceding values in one undo', async () => {
    const { main, script, history, value } = await fixture()
    expect(script.dispatch(addScript('solo'))).toBe(true)
    expect(main.dispatch(setPrice(10))).toBe(true)
    history.dispatch(addScript('pair'), setPrice(20))
    expect(value()).toEqual([20, ['solo', 'pair']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([10, ['solo']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, ['solo']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([0, ['solo']])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([10, ['solo']])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([20, ['solo', 'pair']])
  })

  test('successive pairs restore both fields of each transaction independently', async () => {
    const { history, value } = await fixture()
    history.dispatch(addScript('first'), setPrice(11))
    history.dispatch(addScript('second'), setPrice(22))
    expect(value()).toEqual([22, ['first', 'second']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([11, ['first']])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([11, ['first']])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([22, ['first', 'second']])
  })

  test('a no-op in the other session leaves an undone script available for redo', async () => {
    const { main, script, history, versions, value } = await fixture()
    script.dispatch(addScript('undone'))
    expect(script.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    const before = versions()
    const noop: Command = { label: 'no-op', apply: (state) => state, invert: (state) => state }
    expect(main.dispatch(noop)).toBe(false)
    expect(versions()).toEqual(before)
    expect(history.canRedo()).toBe(true)
    expect(script.redo()).toBe(true)
    expect(value()).toEqual([0, ['undone']])
  })

  test.each([
    'main',
    'script',
  ] as const)('%s new branch immediately discards both redo stacks', async (side) => {
    const { main, script, history, value } = await fixture()
    history.dispatch(addScript('pair'), setPrice(10))
    history.undo()
    const other = side === 'main' ? script : main
    const beforeOtherVersion = other.getHistoryVersion()
    if (side === 'main') main.dispatch(setPrice(30))
    else script.dispatch(addScript('branch'))
    expect(other.getHistoryVersion()).toBe(beforeOtherVersion + 1)
    expect(main.canRedo()).toBe(false)
    expect(script.canRedo()).toBe(false)
    expect(history.redo()).toBe(false)
    expect(main.redo()).toBe(false)
    expect(script.redo()).toBe(false)
    expect(value()).toEqual(side === 'main' ? [30, []] : [0, ['branch']])
  })

  test('failed second redo participant preserves the whole future and retries without compensation', async () => {
    const { main, script, history, value, versions } = await fixture()
    const command = setPrice(10)
    let fail = false
    history.dispatch(addScript('pair'), {
      label: command.label,
      apply: (state) => {
        if (fail) throw new Error('redo main failed')
        return command.apply(state)
      },
      invert: (state) => command.invert(state),
    })
    history.undo()
    main.markSaved()
    script.markSaved()
    const before = versions()
    const mainState = main.getState()
    const scriptState = script.getStateSnapshot()
    const notified = vi.fn()
    main.subscribe(notified)
    script.subscribe(notified)
    fail = true
    expect(() => history.redo()).toThrow('redo main failed')
    expect(versions()).toEqual(before)
    expect(main.getState()).toBe(mainState)
    expect(script.getStateSnapshot()).toBe(scriptState)
    expect([main.isDirty(), script.isDirty(), history.canUndo(), history.canRedo()]).toEqual([
      false,
      false,
      false,
      true,
    ])
    expect(notified).not.toHaveBeenCalled()
    fail = false
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([10, ['pair']])
    expect(history.redo()).toBe(false)
  })

  test('asymmetric mixed futures are discarded in full before a new branch', async () => {
    const { main, script, history, value } = await fixture()
    main.dispatch(setPrice(1))
    main.dispatch(setPrice(2))
    history.dispatch(addScript('pair'), setPrice(3))
    script.dispatch(addScript('solo'))
    for (let i = 0; i < 4; i++) expect(history.undo()).toBe(true)
    main.dispatch(setPrice(9))
    for (let i = 0; i < 4; i++) {
      expect(main.redo()).toBe(false)
      expect(script.redo()).toBe(false)
    }
    expect(value()).toEqual([9, []])
    expect(history.undo()).toBe(true)
    expect(history.undo()).toBe(false)
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([9, []])
  })

  test('map-reference observers see both committed domains, versions and global history', async () => {
    const { main, script, history, versions } = await fixture()
    await main.ensureMapLoaded('start')
    await main.ensureMapReferencesIndexed()
    const initial = main.getState().maps.start!
    const edited = {
      ...initial,
      layers: initial.layers.map((layer, i) =>
        i === 0 ? { ...layer, name: 'atomic observer' } : layer,
      ),
    }
    const before = versions()
    const seen: unknown[] = []
    main.subscribeMapReferences(() =>
      seen.push({
        map: main.getState().maps.start,
        body: script.getState().sharedScripts.pair,
        versions: versions(),
        undo: history.canUndo(),
      }),
    )
    history.dispatch(addScript('pair'), {
      label: 'map observer',
      apply: (state) => ({ ...state, maps: { ...state.maps, start: edited } }),
      invert: (state) => ({ ...state, maps: { ...state.maps, start: initial } }),
    })
    expect(seen.length).toBeGreaterThan(0)
    for (const entry of seen)
      expect(entry).toEqual({
        map: edited,
        body: { name: 'pair', self: 'none', body: [] },
        versions: before.map((v) => v + 1),
        undo: true,
      })
  })

  test('pair success notifies both domains only after both states and history are committed', async () => {
    const { main, script, history, value } = await fixture()
    const capture = () => ({
      value: value(),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
    })
    const mainUpdates: ReturnType<typeof capture>[] = []
    const scriptUpdates: ReturnType<typeof capture>[] = []
    main.subscribe(() => mainUpdates.push(capture()))
    script.subscribe(() => scriptUpdates.push(capture()))
    history.dispatch(addScript('pair'), setPrice(10))
    history.undo()
    const expected = [
      { value: [10, ['pair']], canUndo: true, canRedo: false },
      { value: [0, []], canUndo: false, canRedo: true },
    ]
    expect(mainUpdates).toEqual(expected)
    expect(scriptUpdates).toEqual(expected)
  })

  test.each([
    'script',
    'main',
  ] as const)('%s preparation failure preserves both domains and can be retried', async (side) => {
    const { main, script, history, value, versions } = await fixture()
    const before = { value: value(), versions: versions(), toolbar: history.getToolbarSnapshot() }
    const listener = vi.fn()
    main.subscribe(listener)
    script.subscribe(listener)
    let fail = true
    const failure = new Error('prepare failed')
    const scriptCommand = addScript('pair')
    const mainCommand = setPrice(10)
    const scriptParticipant: ScriptEditorCommand = {
      label: scriptCommand.label,
      affectedRecords: scriptCommand.affectedRecords,
      apply: (state) => {
        if (fail && side === 'script') throw failure
        return scriptCommand.apply(state)
      },
      invert: (state) => scriptCommand.invert(state),
    }
    const mainParticipant: Command = {
      label: mainCommand.label,
      apply: (state) => {
        if (fail && side === 'main') throw failure
        return mainCommand.apply(state)
      },
      invert: (state) => mainCommand.invert(state),
    }
    expect(() => history.dispatch(scriptParticipant, mainParticipant)).toThrow(failure)
    expect({ value: value(), versions: versions(), toolbar: history.getToolbarSnapshot() }).toEqual(
      before,
    )
    expect(listener).not.toHaveBeenCalled()
    expect(main.isDirty()).toBe(false)
    expect(script.isDirty()).toBe(false)
    fail = false
    history.dispatch(scriptParticipant, mainParticipant)
    expect(value()).toEqual([10, ['pair']])
  })

  test('second inverse failure does not compensate by visible redo; retry remains possible', async () => {
    const { main, script, history, value, versions } = await fixture()
    const actual = addScript('pair')
    let fail = true
    const command: ScriptEditorCommand = {
      label: actual.label,
      affectedRecords: actual.affectedRecords,
      apply: (s) => actual.apply(s),
      invert: (s) => {
        if (fail) throw new Error('inverse failed')
        return actual.invert(s)
      },
    }
    history.dispatch(command, setPrice(10))
    main.markSaved()
    script.markSaved()
    const before = { value: value(), versions: versions() }
    const listener = vi.fn()
    main.subscribe(listener)
    script.subscribe(listener)
    expect(() => history.undo()).toThrow('inverse failed')
    expect({ value: value(), versions: versions() }).toEqual(before)
    expect(main.isDirty()).toBe(false)
    expect(script.isDirty()).toBe(false)
    expect(listener).not.toHaveBeenCalled()
    fail = false
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, []])
  })

  test('transaction identity is not command object identity for reissued stateless commands', async () => {
    const { main, history, value } = await fixture()
    const step: Command = {
      label: 'step',
      apply: (s) => ({ ...s, items: s.items.map((i) => ({ ...i, buyPrice: i.buyPrice + 1 })) }),
      invert: (s) => ({ ...s, items: s.items.map((i) => ({ ...i, buyPrice: i.buyPrice - 1 })) }),
    }
    history.dispatch(addScript('pair'), step)
    main.dispatch(step)
    history.undo()
    expect(value()).toEqual([1, ['pair']])
    history.undo()
    expect(value()).toEqual([0, []])
    history.redo()
    history.redo()
    expect(value()).toEqual([2, ['pair']])
  })

  test('observer failure cannot roll back a committed pair or hide it from other observers', async () => {
    const { main, script, history, value } = await fixture()
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const failure = new Error('observer failure')
    script.subscribe(() => {
      throw failure
    })
    const seen = vi.fn()
    main.subscribe(seen)
    script.subscribe(seen)
    expect(() => history.dispatch(addScript('pair'), setPrice(10))).not.toThrow()
    expect(value()).toEqual([10, ['pair']])
    expect(seen).toHaveBeenCalled()
    expect(errors.mock.calls).toEqual([['编辑器状态订阅更新失败（操作已提交）', failure]])
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    expect(errors.mock.calls).toEqual([
      ['编辑器状态订阅更新失败（操作已提交）', failure],
      ['编辑器状态订阅更新失败（操作已提交）', failure],
    ])
  })

  test('dispose/connect is idempotent, preserves history and rejects unrecorded detached edits', async () => {
    const { main, script, history, value, versions } = await fixture()
    history.dispatch(addScript('pair'), setPrice(10))
    const before = { value: value(), versions: versions(), toolbar: history.getToolbarSnapshot() }
    history.dispose()
    history.dispose()
    expect(() => main.dispatch(setPrice(30))).toThrow('断开')
    expect(() => script.dispatch(addScript('lost'))).toThrow('断开')
    expect(() => history.undo()).toThrow('断开')
    expect(() => history.redo()).toThrow('断开')
    history.connect()
    history.connect()
    expect({ value: value(), versions: versions(), toolbar: history.getToolbarSnapshot() }).toEqual(
      before,
    )
    expect(history.undo()).toBe(true)
    expect(value()).toEqual([0, []])
    expect(history.redo()).toBe(true)
    expect(value()).toEqual([10, ['pair']])
  })

  test('duplicate/foreign owner binding fails before attaching either fresh participant', async () => {
    const { main, script, history } = await fixture()
    const otherMain = new EditSession(main.getState())
    const otherScript = new ScriptEditSession(script.getState())
    expect(() => new EditorHistoryCoordinator(main, otherScript)).toThrow('其他项目历史')
    expect(() => new EditorHistoryCoordinator(otherMain, script)).toThrow('其他项目历史')
    expect(otherMain.dispatch(setPrice(1))).toBe(true)
    expect(otherScript.dispatch(addScript('independent'))).toBe(true)
    expect(history.canUndo()).toBe(false)
    expect(() => main.prepareHistoryChange('dispatch', setPrice(2), Symbol(), {})).toThrow('Owner')
    expect(() =>
      script.prepareHistoryChange('dispatch', addScript('foreign'), Symbol(), {}),
    ).toThrow('Owner')
    expect(() => main.prepareHistoryChange('undo', setPrice(1), Symbol(), history)).toThrow(
      '执行索引',
    )
    expect(() =>
      script.prepareHistoryChange('redo', addScript('foreign'), Symbol(), history),
    ).toThrow('执行索引')
  })

  test.each([
    'main-past',
    'main-future',
    'script-past',
    'script-future',
  ])('cannot infer a global order from existing %s', async (mode) => {
    const { main: originalMain, script: originalScript } = await fixture()
    const main = new EditSession(originalMain.getState())
    const script = new ScriptEditSession(originalScript.getState())
    if (mode.startsWith('main')) {
      main.dispatch(setPrice(1))
      if (mode.endsWith('future')) main.undo()
    } else {
      script.dispatch(addScript('existing'))
      if (mode.endsWith('future')) script.undo()
    }
    const before = [
      main.getState(),
      script.getState(),
      main.getHistoryVersion(),
      script.getHistoryVersion(),
    ]
    expect(() => new EditorHistoryCoordinator(main, script)).toThrow('已有独立')
    expect([
      main.getState(),
      script.getState(),
      main.getHistoryVersion(),
      script.getHistoryVersion(),
    ]).toEqual(before)
  })

  test.each([
    'main',
    'script',
  ] as const)('%s explicit discard clears the entire future, not half a pair', async (side) => {
    const { main, script, history, value } = await fixture()
    const m = setPrice(10),
      s = addScript('pair')
    history.dispatch(s, m)
    history.undo()
    expect(main.discardRedo(setPrice(30))).toBe(false)
    expect(script.discardRedo(addScript('wrong'))).toBe(false)
    const versions = [main.getHistoryVersion(), script.getHistoryVersion()]
    expect(side === 'main' ? main.discardRedo(m) : script.discardRedo(s)).toBe(true)
    expect([main.getHistoryVersion(), script.getHistoryVersion()]).toEqual(
      versions.map((v) => v + 1),
    )
    expect(main.canRedo()).toBe(false)
    expect(script.canRedo()).toBe(false)
    expect(history.redo()).toBe(false)
    expect(value()).toEqual([0, []])
  })

  test('prepare cannot reenter and notification cannot disconnect an active transaction', async () => {
    const { main, script, history, value } = await fixture()
    expect(() =>
      main.dispatch({
        label: 'reenter',
        apply: (state) => {
          script.dispatch(addScript('nested'))
          return state
        },
        invert: (state) => state,
      }),
    ).toThrow('不能重入')
    expect(value()).toEqual([0, []])
    expect(history.canUndo()).toBe(false)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const off = main.subscribe(() => history.dispose())
    history.dispatch(addScript('pair'), setPrice(10))
    expect(value()).toEqual([10, ['pair']])
    expect(errors.mock.calls).toEqual([
      [
        '编辑器状态订阅更新失败（操作已提交）',
        expect.objectContaining({ message: '历史操作期间不能断开协调器' }),
      ],
    ])
    off()
    history.undo()
    expect(value()).toEqual([0, []])
  })

  test('save notifications and map hydration leave the author timeline unchanged', async () => {
    const { main, script, history, value, versions } = await fixture()
    main.dispatch(setPrice(10))
    const snapshot = history.getToolbarSnapshot()
    const version = history.getVersion()
    const [mainVersion, scriptVersion, mainHistoryVersion, scriptHistoryVersion] = versions()
    main.markSaved()
    script.markSaved()
    expect(versions()).toEqual([
      mainVersion + 1,
      scriptVersion + 1,
      mainHistoryVersion,
      scriptHistoryVersion,
    ])
    await main.ensureMapLoaded('start')
    expect(main.getHistoryVersion()).toBe(mainHistoryVersion)
    expect(script.getHistoryVersion()).toBe(scriptHistoryVersion)
    expect(history.getVersion()).toBe(version)
    expect(history.getToolbarSnapshot()).toBe(snapshot)
    main.dispatch(setPrice(20))
    expect(history.getToolbarSnapshot()).toBe(snapshot)
    history.undo()
    expect(value()).toEqual([10, []])
    history.undo()
    expect(value()).toEqual([0, []])
    expect(main.getState().maps.start).toBeDefined()
  })

  test('failed paired map undo leaves revision, dirty, loaded map and reference cache untouched', async () => {
    const { main, script, history, versions } = await fixture()
    const initial = await main.ensureMapLoaded('start')
    const edited = {
      ...initial,
      layers: initial.layers.map((layer, index) =>
        index === 0 ? { ...layer, name: 'changed' } : layer,
      ),
    }
    const mapCommand: Command = {
      label: 'rename map layer',
      apply: (state) => ({ ...state, maps: { ...state.maps, start: edited } }),
      invert: (state) => ({ ...state, maps: { ...state.maps, start: initial } }),
    }
    const actual = addScript('pair')
    let fail = true
    history.dispatch(
      {
        label: actual.label,
        affectedRecords: actual.affectedRecords,
        apply: (state) => actual.apply(state),
        invert: (state) => {
          if (fail) throw new Error('map undo companion failed')
          return actual.invert(state)
        },
      },
      mapCommand,
    )
    main.markSaved()
    script.markSaved()
    await main.ensureMapReferencesIndexed()
    const before = {
      versions: versions(),
      revision: main.getMapRevision('start'),
      status: main.getMapDocumentStatus('start'),
      refVersion: main.getMapReferenceVersion(),
    }
    const batch = main.getMapReferenceBatch()
    const notified = vi.fn()
    main.subscribeMapReferences(notified)
    script.subscribe(notified)
    expect(() => history.undo()).toThrow('map undo companion failed')
    expect({
      versions: versions(),
      revision: main.getMapRevision('start'),
      status: main.getMapDocumentStatus('start'),
      refVersion: main.getMapReferenceVersion(),
    }).toEqual(before)
    expect(main.getMapReferenceBatch()).toBe(batch)
    expect(main.getState().maps.start).toBe(edited)
    expect(notified).not.toHaveBeenCalled()
    fail = false
    history.undo()
    expect(main.getState().maps.start).toBe(initial)
    expect(main.getMapRevision('start')).toBe(before.revision + 1)
    expect(main.getMapDocumentStatus('start')).toEqual({ state: 'ready', dirty: true })
    history.redo()
    expect(main.getState().maps.start).toBe(edited)
    expect(main.getMapRevision('start')).toBe(before.revision + 2)
  })
})
