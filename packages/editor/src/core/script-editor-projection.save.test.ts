import type { AuthorItemData } from '@type-pal/content'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { describe, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { UpdateItemCommand } from './commands.js'
import { serializeProjectWithMapCopies, toEditorState } from './project-io.js'
import type { ScriptEditorState } from './script-editor.js'
import {
  mergeEditorProjectionWithCurrentAuthorState,
  projectActiveScriptEditorState,
  projectCurrentAuthorReferenceSlices,
} from './script-editor-projection.js'
import { buildBlankProject } from './seed.js'

async function projectFixture(surface: 'lowered' | 'canonical') {
  const files = await buildBlankProject('history-save-guard')
  const item: AuthorItemData = {
    id: 'history-item',
    name: 'history.item',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: {
      target: 'scene',
      consuming: true,
      effects: [{ kind: 'itemPrivateScript', script: { id: 'use', label: '使用', body: [] } }],
    },
  }
  files['content/items.json'] = [item]
  files['content/locale.json'] = {
    ...(files['content/locale.json'] as object),
    'history.item': '测试物品',
  }
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  let shell = toEditorState(project, scenes, {}, {}, [])
  const canonical: ScriptEditorState = {
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  }
  expect(shell.items[0]!.use!.effects[0]).toMatchObject({ kind: 'itemPrivateScript' })
  if (surface === 'lowered') {
    // ItemTab 当前配对命令仍可生成这个内部引用；不是 loader 输出形态。
    shell = new UpdateItemCommand('history-item', {
      use: {
        target: 'scene',
        consuming: true,
        effects: [
          {
            kind: 'runScript',
            script: { chunk: '__author-item-private-runtime', id: 'history-item' },
          },
        ],
      },
    }).apply(shell)
  }
  return { shell, canonical, source, disk }
}

describe.each(['lowered', 'canonical'] as const)('save completeness: %s reference', (surface) => {
  test.each([
    'item absent',
    'script absent',
    'body absent',
  ] as const)('rejects %s before serialization reads, without breaking UI projection', async (missing) => {
    const { shell, canonical, source, disk } = await projectFixture(surface)
    const broken = structuredClone(canonical)
    if (missing === 'item absent') broken.items = []
    else if (missing === 'script absent') broken.items[0]!.use!.effects = []
    else {
      const effect = broken.items[0]!.use!.effects[0]!
      if (effect.kind !== 'itemPrivateScript') throw new Error('fixture has no private script')
      Reflect.deleteProperty(effect.script, 'body')
    }
    const before = structuredClone({ shell, broken })
    const read = vi.spyOn(source, 'readText')
    await expect(
      (async () =>
        serializeProjectWithMapCopies(
          mergeEditorProjectionWithCurrentAuthorState(broken, shell),
          source,
        ))(),
    ).rejects.toThrow(/history-item.*use.*正文缺失/)
    expect(read).not.toHaveBeenCalled()
    expect({ shell, broken }).toEqual(before)
    expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
    expect(() => projectActiveScriptEditorState(broken, shell.items)).not.toThrow()
    expect(() => projectCurrentAuthorReferenceSlices(broken, shell)).not.toThrow()
    // 同一输入恢复合法正文后必须可保存/正式重开，空正文不是缺席。
    const output = await serializeProjectWithMapCopies(
      mergeEditorProjectionWithCurrentAuthorState(canonical, shell),
      source,
    )
    const reopened = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(output).dir))
    expect(reopened.authorContent.items[0]!.use!.effects).toEqual(canonical.items[0]!.use!.effects)
  })

  test('unreferenced canonical record is not resurrected or rejected at save', async () => {
    const { shell, canonical, source } = await projectFixture(surface)
    shell.items[0]!.use!.effects = []
    const output = await serializeProjectWithMapCopies(
      mergeEditorProjectionWithCurrentAuthorState(canonical, shell),
      source,
    )
    const reopened = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(output).dir))
    expect(reopened.authorContent.items[0]!.use!.effects).toEqual([])
  })
})
