import { type AuthorItemData, type ItemData, validateAuthorScenes } from '@type-pal/content'
import { fsaSource, loadCurrentProjectFrom } from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { openLocalProject } from './open-local.js'
import { serializeProjectWithMapCopies, toEditorState } from './project-io.js'
import type { ScriptEditorState } from './script-editor.js'
import {
  mergeEditorProjectionWithCurrentAuthorState,
  projectActiveScriptEditorState,
  projectCurrentAuthorReferenceSlices,
  projectEditorItemShells,
} from './script-editor-projection.js'
import { buildBlankProject } from './seed.js'

function item(ms: number, name = 'name.hero'): AuthorItemData {
  return {
    id: 'item-1',
    name,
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
          script: {
            id: 'use',
            label: '使用',
            body: [{ kind: 'wait', ms }],
          },
        },
      ],
    },
  }
}

const canonical: ScriptEditorState = {
  scenes: [],
  items: [item(21)],
  sharedScripts: {
    'shared/current': {
      name: '当前脚本',
      self: 'none',
      body: [{ kind: 'wait', ms: 41 }],
    },
  },
}

describe('current script editor projection', () => {
  test('UI-only item shells retain author order while canonical private/shared bodies round-trip', async () => {
    const author = item(21)
    author.id = '20'
    author.name = 'name.hero'
    const privateEffect = author.use!.effects[0]!
    if (privateEffect.kind !== 'itemPrivateScript') throw new Error('fixture has no private script')
    privateEffect.script.body = [{ kind: 'wait', ms: 20 }]
    author.use!.target = 'oneAlly'
    author.use!.effects.push({ kind: 'healHp', amount: 10 })
    const shared = item(99)
    shared.id = '3'
    shared.name = 'name.hero'
    shared.use!.effects = [{ kind: 'runScript', script: 'shared/current' }]
    const original = structuredClone(author)
    const withoutUse = { ...author, id: 'plain' }
    delete withoutUse.use
    const files = await buildBlankProject('item-shell-projection')
    files['content/items.json'] = [author, shared, withoutUse]
    files['content/shared-scripts.json'] = {
      'shared/current': { name: '共享', self: 'none', body: [] },
    }
    const loaded = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(files).dir))
    const projected = projectEditorItemShells(loaded)
    expect(projected.map((value) => value.id)).toEqual(['20', '3', 'plain'])
    expect(projected[0]!.use!.effects).toMatchObject([
      { kind: 'runScript', script: { chunk: '__author-item-private-runtime', id: '20' } },
      { kind: 'healHp', amount: 10 },
    ])
    expect(projected[1]!.use!.effects).toMatchObject([
      { kind: 'runScript', script: { id: 'shared/current' } },
    ])
    expect(author).toEqual(original)
    expect(
      projectActiveScriptEditorState(
        { ...canonical, items: [author, shared, withoutUse] },
        projected,
      ).items,
    ).toEqual([author, shared, withoutUse])
  })
  test('shell edits and private author bodies meet at the UI and serialized project boundaries', async () => {
    const files = await buildBlankProject('private-script-projection')
    files['content/items.json'] = [item(80)]
    files['content/shared-scripts.json'] = canonical.sharedScripts
    const { project, scenes, stamps } = await openLocalProject(memoryAuthorDirectory(files).dir)
    const shellItems = projectEditorItemShells(project)
    shellItems[0] = { ...shellItems[0]!, name: 'name.other' }
    const shell = { ...toEditorState(project, scenes, {}, {}, stamps), items: shellItems }
    shell.locale = { ...shell.locale, 'name.other': '改过的名称' }
    const current = { ...canonical, scenes }
    const expected = item(21, 'name.other')

    expect(projectActiveScriptEditorState(current, shellItems).items).toEqual([expected])
    const merged = mergeEditorProjectionWithCurrentAuthorState(current, shell)
    const output = await serializeProjectWithMapCopies(merged, project.source)
    const reopened = await openLocalProject(memoryAuthorDirectory({ ...files, ...output }).dir)
    expect(reopened.project.authorContent.items).toEqual([expected])
    expect(reopened.project.authorContent.sharedScripts).toEqual(canonical.sharedScripts)
    expect(project.authorContent.items).toEqual([item(80)])
  })

  test('removing the shell effect or use section does not revive detached author commands', async () => {
    const files = await buildBlankProject('detached-private-script')
    files['content/items.json'] = [item(80)]
    const { project, scenes, stamps } = await openLocalProject(memoryAuthorDirectory(files).dir)
    const projected = projectEditorItemShells(project)[0]!
    const shell = toEditorState(project, scenes, {}, {}, stamps)
    const current = { ...canonical, scenes }
    const noEffects: ItemData = { ...projected, use: { ...projected.use!, effects: [] } }
    const noUse: ItemData = { ...projected }
    delete noUse.use
    for (const candidate of [noEffects, noUse]) {
      expect(projectActiveScriptEditorState(current, [candidate]).items[0]!.use).toEqual(
        candidate.use,
      )
      const merged = mergeEditorProjectionWithCurrentAuthorState(current, {
        ...shell,
        items: [candidate],
      })
      expect(merged.items[0]!.use).toEqual(candidate.use)
    }
  })

  test('reference projection uses current shell identities and the canonical scene body', async () => {
    const files = await buildBlankProject('author-reference-projection')
    const { project, scenes, stamps } = await openLocalProject(memoryAuthorDirectory(files).dir)
    const shell = toEditorState(project, scenes, {}, {}, stamps)
    const entry = scenes[0]!
    const body = [{ kind: 'wait' as const, ms: 33 }]
    const authored = validateAuthorScenes([
      {
        ...entry,
        hooks: {
          onEnter: {
            initial: 'intro',
            variants: {
              intro: {
                label: '入场',
                order: 0,
                flow: { kind: 'stages', initial: 'first', stages: [{ id: 'first', body }] },
              },
            },
          },
        },
      },
    ])
    shell.scenes[0] = {
      ...shell.scenes[0]!,
      entry: { pos: { col: 10, row: 1, height: 0 }, facing: 'up' },
    }
    const before = structuredClone(shell.scenes)
    const slices = projectCurrentAuthorReferenceSlices({ ...canonical, scenes: authored }, shell)
    expect(Object.keys(slices).sort()).toEqual(['items', 'scenes', 'sharedScripts'])
    const merged = validateAuthorScenes(slices.scenes)[0]!
    expect(merged.entry).toEqual({ pos: { col: 10, row: 1, height: 0 }, facing: 'up' })
    expect(merged.hooks).toEqual(authored[0]!.hooks)
    expect(slices.sharedScripts).toEqual(canonical.sharedScripts)
    expect(shell.scenes).toEqual(before)
  })
})
