import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { describe, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import { toEditorState } from './project-io.js'
import {
  AddSharedScriptCommand,
  type ScriptEditorCommand,
  type ScriptEditorState,
  ScriptEditSession,
} from './script-editor.js'
import { buildBlankProject } from './seed.js'

const emptyState = (): ScriptEditorState => ({ scenes: [], items: [], sharedScripts: {} })
const definition = { name: 'history.script', self: 'none' as const, body: [] }
const addScript = () => new AddSharedScriptCommand('history-script', definition)

function snapshot(session: ScriptEditSession) {
  return {
    state: session.getState(),
    dirty: session.isDirty(),
    undo: session.canUndo(),
    redo: session.canRedo(),
    version: session.getVersion(),
    historyVersion: session.getHistoryVersion(),
  }
}

describe('script history failure boundaries', () => {
  test('failed invert preserves the pending undo, state, versions and affected records; retry succeeds', () => {
    const session = new ScriptEditSession(emptyState())
    const actual = addScript()
    let reject = true
    const command: ScriptEditorCommand = {
      label: actual.label,
      affectedRecords: actual.affectedRecords,
      apply: (state) => actual.apply(state),
      invert: (state) => {
        if (reject) throw new Error('injected invert failure')
        return actual.invert(state)
      },
    }
    session.dispatch(command)
    session.markSaved()
    const before = snapshot(session)
    const affected = session.getAffectedRecordsSince(0)
    const listener = vi.fn()
    session.subscribe(listener)
    expect(() => session.undo()).toThrow('injected invert failure')
    expect(snapshot(session)).toEqual(before)
    expect(session.getAffectedRecordsSince(0)).toEqual(affected)
    expect(listener).not.toHaveBeenCalled()
    reject = false
    expect(session.undo()).toBe(true)
    expect(session.getState().sharedScripts).toEqual({})
    expect(session.redo()).toBe(true)
    expect(session.getState().sharedScripts['history-script']).toEqual(definition)
  })

  test('failed redo preserves its future entry and can retry without new dispatch', () => {
    const session = new ScriptEditSession(emptyState())
    const actual = addScript()
    let reject = false
    session.dispatch({
      label: actual.label,
      affectedRecords: actual.affectedRecords,
      apply: (state) => {
        if (reject) throw new Error('injected redo failure')
        return actual.apply(state)
      },
      invert: (state) => actual.invert(state),
    })
    session.undo()
    const before = snapshot(session)
    reject = true
    expect(() => session.redo()).toThrow('injected redo failure')
    expect(snapshot(session)).toEqual(before)
    reject = false
    expect(session.redo()).toBe(true)
    expect(session.getState().sharedScripts['history-script']).toEqual(definition)
  })

  test.each([
    'empty',
    'undo',
    'redo',
  ] as const)('same-reference no-op preserves %s history and notifications', (position) => {
    const session = new ScriptEditSession(emptyState())
    if (position !== 'empty') session.dispatch(addScript())
    if (position === 'redo') session.undo()
    session.markSaved()
    const before = snapshot(session)
    const affected = session.getAffectedRecordsSince(0)
    const listener = vi.fn()
    session.subscribe(listener)
    expect(
      session.dispatch({
        label: 'explicit no-op',
        affectedRecords: { all: true },
        apply: (state) => state,
        invert: (state) => state,
      }),
    ).toBe(false)
    expect(snapshot(session)).toEqual(before)
    expect(session.getAffectedRecordsSince(0)).toEqual(affected)
    expect(listener).not.toHaveBeenCalled()
    if (position === 'redo') {
      expect(session.redo()).toBe(true)
      expect(session.getState().sharedScripts['history-script']).toEqual(definition)
    }
  })
})

test('paired dispatch rejects a script no-op before applying the main command', async () => {
  const opened = await loadCurrentProjectFrom(
    fsaSource(memoryAuthorDirectory(await buildBlankProject('paired-history-admission')).dir),
  )
  const scenes = await loadAllAuthorScenes(opened)
  const shell = toEditorState(opened, scenes, {}, {}, [])
  const canonical = {
    scenes,
    items: opened.authorContent.items,
    sharedScripts: opened.authorContent.sharedScripts,
  }
  const main = new EditSession(shell)
  const script = new ScriptEditSession(canonical)
  const coordinator = new EditorHistoryCoordinator(main, script)
  const beforeScript = snapshot(script)
  const apply = vi.fn((state) => ({
    ...state,
    locale: { ...state.locale, 'name.hero': 'changed' },
  }))
  expect(() =>
    coordinator.dispatch(
      {
        label: 'no-op script',
        affectedRecords: {},
        apply: (state) => state,
        invert: (state) => state,
      },
      { label: 'main must not run', apply, invert: (state) => state },
    ),
  ).toThrow('未修改脚本')
  expect(apply).not.toHaveBeenCalled()
  expect(main.getState()).toBe(shell)
  expect(main.isDirty()).toBe(false)
  expect(main.canUndo()).toBe(false)
  expect(snapshot(script)).toEqual(beforeScript)
})
