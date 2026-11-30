import { validateAuthorItems, validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test('the reference index locates item conditions and both arms of an author flow', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
    if (!scene) throw new Error('Missing trial start scene')
    scene.hooks = {
      onEnter: {
        initial: 'arrival',
        variants: {
          arrival: {
            label: '检查行囊',
            order: 0,
            flow: stageFlow([
              {
                kind: 'loop',
                mode: 'while',
                cond: { kind: 'hasItem', itemId: 'trial-herb' },
                body: [{ kind: 'wait', ms: 1 }],
              },
              {
                kind: 'branch',
                cond: {
                  kind: 'all',
                  of: [
                    { kind: 'itemEquipped', itemId: 'trial-sword' },
                    { kind: 'not', cond: { kind: 'ownsItem', itemId: 'trial-herb', atLeast: 2 } },
                  ],
                },
                then: [{ kind: 'loseItem', itemId: 'trial-herb' }],
                else: [{ kind: 'giveItem', itemId: 'trial-herb', count: 2 }],
              },
            ]),
          },
        },
      },
    }
  })
  assertProjectSaveValid(state)
  const before = structuredClone({ state, canonical })
  const edges = collectCurrentProjectReferenceIndex(state, canonical)
    .allReferences()
    .filter(
      ({ source, relation }) =>
        source.owner.kind === 'script-owner' && relation.kind === 'item-use',
    )
  const owner = { kind: 'scene-hook', sceneId: 'start', slot: 'onEnter', hookId: 'arrival' }
  const body = 'scenes.start.hooks.onEnter.variants.arrival.flow.stages.initial.body'
  expect(edges).toHaveLength(5)
  for (const [id, suffix, access, detail, commandPath] of [
    ['trial-herb', '[0].cond', 'read', '检查背包数量 ≥ 1', '0'],
    ['trial-sword', '[1].cond.of[0]', 'read', '检查装备数量 ≥ 1', '1'],
    ['trial-herb', '[1].cond.of[1].cond', 'read', '检查背包与装备总数 ≥ 2', '1'],
    ['trial-herb', '[1].then[0].itemId', 'lose', '失去 ×1', '1/then/0'],
    ['trial-herb', '[1].else[0].itemId', 'reward', '获得 ×2', '1/else/0'],
  ]) {
    const where = `${body}${suffix}`
    expect(edges.filter((edge) => edge.where === where)).toMatchObject([
      {
        target: { kind: 'item', id },
        relation: { kind: 'item-use', access },
        source: { owner: { kind: 'script-owner', owner } },
        where,
        detail,
        locator: {
          kind: 'canonical-script',
          reference: {
            kind: 'command',
            locator: {
              kind: 'command',
              owner,
              container: { kind: 'step', stepId: 'initial', section: 'body' },
              commandPath,
            },
          },
        },
      },
    ])
  }
  expect({ state, canonical }).toEqual(before)
})

test('arrival preparation and recovery branches keep the command that owns each item edge', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
    if (!scene) throw new Error('Missing trial start scene')
    scene.hooks = {
      onEnter: {
        variants: {
          arrival: {
            label: '试炼入场',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'initial',
              stages: [
                {
                  id: 'initial',
                  entry: {
                    prepare: [{ kind: 'giveItem', itemId: 'trial-herb' }],
                    reveal: { kind: 'cut' },
                  },
                  body: [
                    {
                      kind: 'confirm',
                      onYes: [],
                      onNo: [{ kind: 'loseItem', itemId: 'trial-herb' }],
                    },
                    {
                      kind: 'startBattle',
                      enemyTeamId: 'practice',
                      onLose: [{ kind: 'giveItem', itemId: 'trial-herb' }],
                      onFlee: [{ kind: 'loseItem', itemId: 'trial-herb' }],
                    },
                    {
                      kind: 'teleportOut',
                      onFail: [{ kind: 'giveItem', itemId: 'trial-herb' }],
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    }
  })
  assertProjectSaveValid(state)
  const references = collectCurrentProjectReferenceIndex(state, canonical).referencesTo({
    kind: 'item',
    id: 'trial-herb',
  })
  const start = 'scenes.start.hooks.onEnter.variants.arrival.flow.stages.initial'
  expect(references).toHaveLength(5)
  for (const [suffix, commandPath, section, access] of [
    ['entry.prepare[0].itemId', '0', 'prepare', 'reward'],
    ['body[0].onNo[0].itemId', '0/onNo/0', 'body', 'lose'],
    ['body[1].onLose[0].itemId', '1/onLose/0', 'body', 'reward'],
    ['body[1].onFlee[0].itemId', '1/onFlee/0', 'body', 'lose'],
    ['body[2].onFail[0].itemId', '2/onFail/0', 'body', 'reward'],
  ]) {
    expect(
      references.filter((reference) => reference.where === `${start}.${suffix}`),
    ).toMatchObject([
      {
        relation: { kind: 'item-use', access },
        locator: {
          kind: 'canonical-script',
          reference: {
            locator: {
              owner: { kind: 'scene-hook', sceneId: 'start', slot: 'onEnter', hookId: 'arrival' },
              container: { kind: 'step', stepId: 'initial', section },
              commandPath,
            },
          },
        },
      },
    ])
  }
})

test('deletion keeps a shared script blocker and ignores the item’s own private script', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const herb = validateAuthorItems(files['content/items.json']).find(
      ({ id }) => id === 'trial-herb',
    )
    if (!herb) throw new Error('Missing trial herb')
    herb.use = {
      target: 'scene',
      consuming: false,
      effects: [
        {
          kind: 'itemPrivateScript',
          script: { id: 'use', body: [{ kind: 'giveItem', itemId: herb.id }] },
        },
      ],
    }
    files['content/shared-scripts.json'] = {
      refill: { name: '补给', self: 'none', body: [{ kind: 'loseItem', itemId: herb.id }] },
    }
  })
  assertProjectSaveValid(state)
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const target = { kind: 'item', id: 'trial-herb' } as const
  expect(index.referencesTo(target)).toHaveLength(2)
  const { blockers } = index.deletionImpact(target, index.deletionScopeFor([target]))
  expect(blockers).toMatchObject([
    {
      target,
      where: 'sharedScripts.refill.body[0].itemId',
      source: {
        owner: { kind: 'script-owner', owner: { kind: 'shared-script', scriptId: 'refill' } },
      },
      relation: { kind: 'item-use', access: 'lose' },
    },
  ])
})
