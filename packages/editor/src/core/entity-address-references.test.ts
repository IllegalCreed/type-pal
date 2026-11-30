import {
  type AuthorCommand,
  type AuthorSceneDef,
  type AuthorStagesFlow,
  type EnemyDef,
  type ItemData,
  validateAuthorEnemies,
  validateAuthorScenes,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { battleTrialProjectFiles } from './__tests__/battle-trial-project.js'
import { EditSession } from './edit-session.js'
import {
  collectEntityAddressReferences,
  collectMissingEntityAddressReferences,
} from './entity-address-references.js'
import { DeleteEntityCommand, UpdateEntityCommand } from './entity-commands.js'
import { openLocalProject } from './open-local.js'
import { toEditorState } from './project-io.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

const address = { scene: 'start', entity: 'guard' }
const target = { kind: 'entity', sceneId: address.scene, entityId: address.entity } as const

function flow(body: AuthorCommand[]): AuthorStagesFlow {
  return { kind: 'stages', initial: 'step', stages: [{ id: 'step', body }] }
}

async function fixture() {
  const files = await battleTrialProjectFiles()
  const [base] = validateAuthorScenes([files['content/scenes/start.json']])
  if (!base) throw new Error('missing starting scene')
  const scene: AuthorSceneDef = {
    ...base,
    hooks: {
      onEnter: {
        initial: 'greet',
        variants: {
          greet: {
            label: '招呼',
            order: 0,
            flow: flow([{ kind: 'hideEntity', target: address, ticks: 1 }]),
          },
        },
      },
    },
    entities: [
      {
        id: 'speaker',
        pos: { col: 1, row: 1, height: 0 },
        sprite: 'hero',
        behaviors: {
          trigger: {
            speak: {
              label: '说话',
              order: 0,
              flow: flow([{ kind: 'hideEntity', target: address, ticks: 10 }]),
            },
          },
        },
      },
      {
        id: address.entity,
        pos: { col: 2, row: 2, height: 0 },
        sprite: 'hero',
        hostile: {
          enemyTeamId: 'practice',
          onVictory: { kind: 'remove' },
          onPlayerFlee: { kind: 'remain' },
        },
        behaviors: {
          trigger: {
            restore: {
              label: '自用',
              order: 0,
              flow: flow([{ kind: 'restoreEntity', target: address }]),
            },
          },
        },
      },
    ],
  }
  files['content/scenes/start.json'] = scene
  const item: ItemData = {
    id: 'place-guard',
    name: '安置守卫',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: {
      target: 'scene',
      consuming: false,
      effects: [{ kind: 'placeEntityInFront', target: address, state: 1 }],
    },
  }
  files['content/items.json'] = [item]
  const [enemy] = validateAuthorEnemies(files['content/enemies.json'])
  if (!enemy) throw new Error('missing enemy')
  files['content/enemies.json'] = [
    {
      ...enemy,
      onDefeated: [{ kind: 'branch', cond: { kind: 'entityInScene', target: address }, then: [] }],
    } satisfies EnemyDef,
  ]
  files['content/shared-scripts.json'] = {
    restore: {
      name: '恢复',
      self: 'none',
      body: [{ kind: 'restoreEntity', target: address }],
    },
  }

  const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
  return {
    opened,
    scene,
    state: toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps),
  }
}

test('author references are located by source and detect an actually missing target', async () => {
  const { state } = await fixture()
  expect(
    collectEntityAddressReferences(state).map(({ locator, path }) => ({ locator, path })),
  ).toEqual([
    {
      locator: { kind: 'scene', sceneId: 'start' },
      path: 'scenes[0].hooks.onEnter.variants.greet.flow.stages[0].body[0].target',
    },
    {
      locator: { kind: 'scene-entity', sceneId: 'start', entityId: 'speaker' },
      path: 'scenes[0].entities[0].behaviors.trigger.speak.flow.stages[0].body[0].target',
    },
    {
      locator: { kind: 'scene-entity', sceneId: 'start', entityId: 'guard' },
      path: 'scenes[0].entities[1].behaviors.trigger.restore.flow.stages[0].body[0].target',
    },
    {
      locator: { kind: 'shared-script', scriptId: 'restore' },
      path: 'sharedScripts.restore.body[0].target',
    },
    {
      locator: { kind: 'item', itemId: 'place-guard' },
      path: 'items[0].use.effects[0].target',
    },
    {
      locator: { kind: 'enemy', enemyId: 'dummy' },
      path: 'enemies[0].onDefeated[0].cond.target',
    },
  ])
  expect(collectMissingEntityAddressReferences(state)).toEqual([])
  state.scenes[0]!.entities = state.scenes[0]!.entities.filter(({ id }) => id !== address.entity)
  expect(collectMissingEntityAddressReferences(state)).toHaveLength(5)
})

test('the current index and delete command keep external references and allow removing the entity with its own script', async () => {
  const { opened, scene, state } = await fixture()
  const index = collectCurrentProjectReferenceIndex(state)
  const references = index.referencesTo(target)
  const impact = index.deletionImpact(target, index.deletionScopeFor([target]))
  const paths = references.map((edge) => edge.where)
  expect(paths).toHaveLength(5)
  expect(paths.some((path) => path.includes('.trigger.restore'))).toBe(false)
  expect(impact.blockers).toEqual(references)

  const session = new EditSession(state)
  expect(() =>
    session.dispatch(
      new DeleteEntityCommand(address.scene, address.entity, collectCurrentProjectReferenceIndex),
    ),
  ).toThrow('仍被引用')
  expect(session.getState().scenes[0]?.entities.map(({ id }) => id)).toEqual(['speaker', 'guard'])
  expect(session.canUndo()).toBe(false)

  const cleanScene = {
    ...scene,
    hooks: undefined,
    entities: [{ ...scene.entities[0]!, behaviors: undefined }, scene.entities[1]!],
  }
  const clean = toEditorState(opened.project, [cleanScene], {}, {}, opened.stamps)
  clean.items = []
  clean.enemies = clean.enemies?.map(({ onDefeated: _onDefeated, ...enemy }) => enemy)
  clean.sharedScripts = {}
  const cleanSession = new EditSession(clean)
  const command = new DeleteEntityCommand(
    address.scene,
    address.entity,
    collectCurrentProjectReferenceIndex,
  )
  expect(cleanSession.dispatch(command)).toBe(true)
  expect(cleanSession.getState().scenes[0]?.entities.map(({ id }) => id)).toEqual(['speaker'])
  expect(cleanSession.undo()).toBe(true)
  expect(cleanSession.getState().scenes[0]?.entities.map(({ id }) => id)).toEqual([
    'speaker',
    'guard',
  ])
  expect(cleanSession.redo()).toBe(true)
  expect(cleanSession.getState().scenes[0]?.entities.map(({ id }) => id)).toEqual(['speaker'])
})

test('current hostile policy replacement is reversible in author edit history', async () => {
  const { state } = await fixture()
  const session = new EditSession(state)
  const hostile = {
    enemyTeamId: 'practice',
    onVictory: { kind: 'hide', ticks: 800 },
    onPlayerFlee: { kind: 'suspend', ticks: 15 },
  } as const
  const command = new UpdateEntityCommand(address.scene, address.entity, { hostile })
  const current = () => session.getState().scenes[0]?.entities[1]?.hostile
  expect(session.dispatch(command)).toBe(true)
  expect(current()).toEqual(hostile)
  expect(session.undo()).toBe(true)
  expect(current()).toMatchObject({
    onVictory: { kind: 'remove' },
    onPlayerFlee: { kind: 'remain' },
  })
  expect(session.redo()).toBe(true)
  expect(current()).toEqual(hostile)
})
