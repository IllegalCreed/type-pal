import { loadCurrentProjectFrom } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { fixtureSource } from './__tests__/battle-trial-project.js'
import { serializeProjectWithMapCopies } from './project-io.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import {
  AddSharedScriptCommand,
  DeleteSharedScriptCommand,
  ScriptEditSession,
  UpdateSharedScriptCommand,
  UpdateSharedScriptMetadataCommand,
} from './script-editor.js'
import { mergeEditorProjectionWithCurrentAuthorState } from './script-editor-projection.js'

test.each([
  '正文',
  '元数据',
  '删除',
] as const)('共享脚本 %s 操作只接受已登记的稳定 ID', async (operation) => {
  const id = 'constructor'
  const { state, canonical } = await referenceProject()
  const session = new ScriptEditSession(canonical)
  const commands = {
    正文: new UpdateSharedScriptCommand(id, { body: [{ kind: 'wait', ms: 80 }] }),
    元数据: new UpdateSharedScriptMetadataCommand(id, { name: '移动准备' }),
    删除: new DeleteSharedScriptCommand(id, (candidate) =>
      collectCurrentProjectReferenceIndex(state, candidate),
    ),
  }

  expect(() => session.dispatch(commands[operation])).toThrow('共享脚本不存在 constructor')
  expect(session.getState()).toEqual(canonical)
  expect(session.getHistoryVersion()).toBe(0)
})

test('updates, deletes, and restores a registered script with the same ID', async () => {
  const id = 'constructor'
  const { state, canonical, source } = await referenceProject()
  const session = new ScriptEditSession(canonical)
  session.dispatch(new AddSharedScriptCommand(id, { name: '准备', self: 'none', body: [] }))
  session.dispatch(new UpdateSharedScriptCommand(id, { body: [{ kind: 'wait', ms: 80 }] }))
  session.dispatch(new UpdateSharedScriptMetadataCommand(id, { name: '移动准备' }))
  const edited = { name: '移动准备', self: 'none', body: [{ kind: 'wait', ms: 80 }] }
  expect(session.getState().sharedScripts[id]).toEqual(edited)
  const files = await serializeProjectWithMapCopies(
    mergeEditorProjectionWithCurrentAuthorState(session.getState(), state),
    source,
  )
  const reopened = await loadCurrentProjectFrom(fixtureSource(files))
  expect(Object.hasOwn(reopened.authorContent.sharedScripts, id)).toBe(true)
  expect(reopened.authorContent.sharedScripts[id]).toEqual(edited)

  session.dispatch(
    new DeleteSharedScriptCommand(id, (candidate) => {
      return collectCurrentProjectReferenceIndex(state, candidate)
    }),
  )
  expect(Object.hasOwn(session.getState().sharedScripts, id)).toBe(false)
  session.undo()
  expect(session.getState().sharedScripts[id]).toEqual(edited)
})
