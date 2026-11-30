import {
  type AuthorAcquisitionFlow,
  type AuthorSceneDef,
  type AuthorScriptLibrary,
  expandAcquisitionFlow,
  validateAuthorScenes,
} from '@type-pal/content'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { serializeProjectWithMapCopies, toEditorState } from './project-io.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import {
  AddEntityBehaviorCommand,
  ScriptEditSession,
  UpdateEntityBehaviorCommand,
} from './script-editor.js'
import { mergeEditorProjectionWithCurrentAuthorState } from './script-editor-projection.js'
import { authorFlowInitial, previewFlowCursor } from './script-flow-preview.js'
import {
  emptyScriptPreviewLibrary,
  removeDeletedScriptPreviewReferences,
  resolveScriptPreviewBinding,
  scriptPreviewSceneEntries,
} from './script-preview-library.js'
import { buildBlankProject } from './seed.js'

const chest: AuthorAcquisitionFlow = {
  kind: 'acquisition',
  recipe: 'builtin/item/chest',
  stages: {
    available: { id: 'original-first', label: '开箱' },
    collected: { id: 'original-empty', label: '空箱' },
  },
  rewards: [
    { kind: 'item', itemId: 'gift', count: 2 },
    { kind: 'money', amount: 5 },
  ],
  notice: { kind: 'standard', timing: 'before' },
  opening: { facing: 'left', frame: 1 },
  empty: { kind: 'silent' },
}
async function acquisitionProject() {
  const files = await buildBlankProject('acquisition-authoring')
  const [initial] = validateAuthorScenes([files['content/scenes/start.json']])
  if (!initial) throw new Error('Missing start scene')
  const scene: AuthorSceneDef = {
    ...initial,
    entities: [
      {
        id: 'box',
        sprite: 'hero',
        pos: { col: 1, row: 2, height: 0 },
        behaviors: { trigger: { collect: { label: '药箱', order: 0, flow: chest } } },
        pages: [{ id: 'base', label: '默认', trigger: 'collect' }],
        initialPage: 'base',
      },
    ],
  }
  const items = [
    { id: 'gift', name: '止血草', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
  ]
  const sharedScripts: AuthorScriptLibrary = {
    story: {
      name: '剧情发药',
      self: 'none',
      body: [
        {
          kind: 'grantReward',
          rewards: [{ kind: 'item', itemId: 'gift', count: 3 }],
          notice: { kind: 'silent' },
        },
      ],
    },
  }
  files['content/scenes/start.json'] = scene
  files['content/items.json'] = items
  files['content/shared-scripts.json'] = sharedScripts
  const source = fsaSource(memoryAuthorDirectory(files).dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const main = toEditorState(project, scenes, {}, {}, [])
  assertProjectSaveValid(main)
  const script = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  return { source, main, script, scene, address: { scene: scene.id, entity: 'box' } }
}

test('recipe parameters and nested direct rewards retain actual reference owners, including custom dialogue actors and sounds', async () => {
  const flow: AuthorAcquisitionFlow = {
    ...chest,
    opening: { facing: 'left', frame: 1, sound: 'missing-sound' },
    notice: {
      kind: 'custom',
      timing: 'before',
      cue: { identity: { kind: 'actor', actor: 'hero' }, rows: [{ text: '礼物' }] },
    },
  }
  const project = await acquisitionProject()
  project.script.dispatch(
    new UpdateEntityBehaviorCommand(project.address, 'trigger', 'collect', { flow }),
  )
  const author = project.script.getStateSnapshot()
  const index = collectCurrentProjectReferenceIndex(project.main, author)
  const rewards = index.referencesTo({ kind: 'item', id: 'gift' })
  expect(rewards).toHaveLength(2)
  const recipe = rewards.find((edge) => edge.locator.kind === 'script-owner')!
  expect(recipe.where).toBe(
    'scenes.start.entities.box.behaviors.trigger.collect.flow.rewards[0].itemId',
  )
  expect(recipe.locator).toEqual({
    kind: 'script-owner',
    owner: {
      kind: 'entity-behavior',
      sceneId: 'start',
      entityId: 'box',
      channel: 'trigger',
      behaviorId: 'collect',
    },
  })
  const direct = rewards.find((edge) => edge.locator.kind === 'canonical-script')!
  expect(direct.where).toBe('sharedScripts.story.body[0].rewards[0].itemId')
  expect(index.referencesTo({ kind: 'asset', id: 'missing-sound' })).toMatchObject([
    {
      where: 'scenes.start.entities.box.behaviors.trigger.collect.flow.opening.sound',
      locator: recipe.locator,
    },
  ])
  expect(() =>
    assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(author, project.main)),
  ).toThrow('missing-sound')
  expect(
    index
      .referencesTo({ kind: 'actor', id: 'hero' })
      .some(
        (edge) =>
          edge.where ===
            'scenes.start.entities.box.behaviors.trigger.collect.flow.notice.cue.identity.actor' &&
          edge.locator.kind === 'script-owner',
      ),
  ).toBe(true)
})

test('detach, undo and preview cleanup keep both existing step bindings and their selected cursors', async () => {
  const project = await acquisitionProject()
  const entries = scriptPreviewSceneEntries(project.scene)
  expect(entries.map((entry) => entry.stageId)).toEqual(['original-first', 'original-empty'])
  const library = {
    ...emptyScriptPreviewLibrary(),
    bindings: entries.map((entry) => ({ entry, stateId: null })),
  }
  const detached = expandAcquisitionFlow(
    chest,
    project.address,
    project.script.getStateSnapshot().items,
  )
  project.script.dispatch(
    new UpdateEntityBehaviorCommand(project.address, 'trigger', 'collect', {
      flow: detached,
    }),
  )
  const after = project.script.getStateSnapshot()
  const retained = removeDeletedScriptPreviewReferences(library, [project.scene], after.scenes)
  expect(retained).toEqual(library)
  expect(previewFlowCursor(detached, { kind: 'stage', stage: 'original-empty' })).toEqual({
    kind: 'stage',
    stage: 'original-empty',
  })
  expect(authorFlowInitial(detached)).toBe('original-first')
  expect(resolveScriptPreviewBinding(retained!, entries[1]!)).toEqual({
    stateId: null,
    source: 'step',
  })
  expect(project.script.undo()).toBe(true)
  expect(
    project.script.getStateSnapshot().scenes[0]!.entities[0]!.behaviors!.trigger!.collect!.flow,
  ).toEqual(chest)
})

test('the real author serializer and current loader reopen all four typed workflows without baking commands into saved content', async () => {
  const project = await acquisitionProject()
  const common = { kind: 'acquisition' as const, rewards: chest.rewards, notice: chest.notice }
  project.script.dispatch(
    new AddEntityBehaviorCommand(project.address, 'trigger', 'pickup', {
      label: '拾取',
      order: 1,
      flow: { ...common, recipe: 'builtin/item/pickup', stages: { available: { id: 'pick' } } },
    }),
  )
  project.script.dispatch(
    new AddEntityBehaviorCommand(project.address, 'trigger', 'search', {
      label: '搜刮',
      order: 2,
      flow: {
        ...common,
        recipe: 'builtin/item/search',
        stages: { available: { id: 'search' }, collected: { id: 'empty' } },
        afterCollect: 'repeat',
        empty: {
          kind: 'custom',
          cue: { identity: { kind: 'narration' }, rows: [{ text: '这里没有了。' }] },
        },
      },
    }),
  )
  const author = project.script.getStateSnapshot()
  const merged = mergeEditorProjectionWithCurrentAuthorState(author, project.main)
  const files = await serializeProjectWithMapCopies(merged, project.source)
  const reopened = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(files).dir))
  const saved = (await loadAllAuthorScenes(reopened))[0]!
  expect(saved.entities[0]!.behaviors!.trigger).toEqual(
    author.scenes[0]!.entities[0]!.behaviors!.trigger,
  )
  expect(reopened.authorContent.sharedScripts).toEqual(author.sharedScripts)
  expect(reopened.authorContent.sharedScripts.story!.body[0]!.kind).toBe('grantReward')
})
