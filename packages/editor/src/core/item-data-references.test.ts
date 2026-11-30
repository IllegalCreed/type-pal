import {
  validateActors,
  validateAuthorEnemies,
  validateAuthorItems,
  validateCurrentManifestStartup,
  validateSkills,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test('the reference index keeps each author table slot and its editable owner', async () => {
  const { state } = await referenceProject((files) => {
    const { manifest, defaultEntry } = validateCurrentManifestStartup(files['manifest.json'])
    defaultEntry.startWorld.inventory = [{ itemId: 'trial-herb', count: 1 }]
    manifest.entryPoints.push({
      ...structuredClone(defaultEntry),
      id: 'chapter-two',
      label: '第二章',
      startWorld: {
        ...structuredClone(defaultEntry.startWorld),
        inventory: [{ itemId: 'trial-herb', count: 2 }],
      },
    })
    manifest.content.shops = 'content/shops.json'
    manifest.content.poisons = 'content/poisons.json'
    files['manifest.json'] = manifest
    files['content/shops.json'] = [{ id: 7, items: ['trial-herb', 'trial-herb'] }]
    files['content/poisons.json'] = [
      {
        id: 9,
        name: '练习毒',
        curability: 'common',
        color: 0,
        playerTicks: [{ grantItem: 'trial-herb' }],
        enemyTicks: [{ grantItem: 'trial-herb' }],
      },
    ]
    const hero = validateActors(files['content/actors.json']).find(({ id }) => id === 'hero')
    if (!hero?.battler) throw new Error('Missing trial hero battler')
    hero.battler.initialEquipment = { weapon: 'trial-sword' }
    const { skills } = validateSkills(files['content/skills.json'])
    const skill = skills.find(({ id }) => id === 'trial-spark')
    if (!skill) throw new Error('Missing trial skill')
    skill.cost = { ...skill.cost, items: [{ itemId: 'trial-herb', amount: 2 }] }
    const [enemy] = validateAuthorEnemies(files['content/enemies.json'])
    if (!enemy) throw new Error('Missing trial enemy')
    enemy.steal = { itemId: 'trial-herb', count: 3 }
    enemy.attackEquivItem = { itemId: 'trial-herb', rate: 20 }
  })
  assertProjectSaveValid(state)
  const references = collectCurrentProjectReferenceIndex(state).allReferences()
  for (const [id, where, access, objectKind, objectId] of [
    ['trial-herb', 'shops[0](7).items[0]', 'configure', 'shop', '7'],
    ['trial-herb', 'shops[0](7).items[1]', 'configure', 'shop', '7'],
    [
      'trial-herb',
      'manifest.entryPoints[0](new-game).startWorld.inventory[0].itemId',
      'hold',
      'entry-point',
      'new-game',
    ],
    [
      'trial-herb',
      'manifest.entryPoints[1](chapter-two).startWorld.inventory[0].itemId',
      'hold',
      'entry-point',
      'chapter-two',
    ],
    ['trial-sword', 'actors[0](hero).battler.initialEquipment.weapon', 'hold', 'actor', 'hero'],
    [
      'trial-herb',
      'skills[0](trial-spark).cost.items[0].itemId',
      'consume',
      'skill',
      'trial-spark',
    ],
    ['trial-herb', 'enemies[0](dummy).steal.itemId', 'reward', 'enemy', 'dummy'],
    ['trial-herb', 'enemies[0](dummy).attackEquivItem.itemId', 'read', 'enemy', 'dummy'],
    ['trial-herb', 'poisons[0](9).playerTicks[0].grantItem', 'reward', 'poison', '9'],
    ['trial-herb', 'poisons[0](9).enemyTicks[0].grantItem', 'reward', 'poison', '9'],
  ]) {
    const object = { kind: objectKind, id: objectId }
    expect(references.filter((reference) => reference.where === where)).toMatchObject([
      {
        target: { kind: 'item', id },
        relation: { kind: 'item-use', access },
        source: { owner: object },
        locator: { kind: 'object', object },
      },
    ])
  }
})

test('the enemy reward flow indexes the predicate and both outcomes as enemy data', async () => {
  const { state } = await referenceProject((files) => {
    const [enemy] = validateAuthorEnemies(files['content/enemies.json'])
    if (!enemy) throw new Error('Missing trial enemy')
    enemy.onDefeated = [
      {
        kind: 'branch',
        cond: { kind: 'hasItem', itemId: 'trial-herb', atLeast: 2 },
        then: [{ kind: 'giveItem', itemId: 'trial-sword' }],
        else: [{ kind: 'loseItem', itemId: 'trial-herb', count: 3 }],
      },
    ]
  })
  assertProjectSaveValid(state)
  const object = { kind: 'enemy', id: 'dummy' }
  const base = 'enemies[0](dummy).onDefeated/0'
  const references = collectCurrentProjectReferenceIndex(state)
    .allReferences()
    .filter((reference) => reference.where.startsWith(base))
  expect(references).toMatchObject(
    [
      ['trial-herb', '.cond', 'read', '检查背包数量 ≥ 2'],
      ['trial-sword', '/then/0.itemId', 'reward', '给出 ×1'],
      ['trial-herb', '/else/0.itemId', 'lose', '失去 ×3'],
    ].map(([id, suffix, access, detail]) => ({
      target: { kind: 'item', id },
      relation: { kind: 'item-use', access },
      where: `${base}${suffix}`,
      detail,
      source: { owner: object },
      locator: { kind: 'object', object },
    })),
  )
})

test('recipe and resource-pool links keep their distinct author sections', async () => {
  const { state } = await referenceProject((files) => {
    const items = validateAuthorItems(files['content/items.json'])
    items.push({
      id: 'gourd',
      name: '试炼葫芦',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      use: {
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'craftRecipe',
            recipes: [
              {
                ingredients: [
                  { itemId: 'trial-herb', count: 2 },
                  { itemId: 'gourd', count: 1 },
                ],
                products: [{ itemId: 'trial-sword', count: 1 }],
              },
            ],
          },
          {
            kind: 'drawFromResourcePool',
            resource: 'collectValue',
            maxRoll: 1,
            rewards: [{ itemId: 'trial-herb', count: 1 }],
          },
        ],
      },
    })
  })
  assertProjectSaveValid(state)
  const object = { kind: 'item', id: 'gourd' } as const
  const index = collectCurrentProjectReferenceIndex(state)
  const references = index
    .allReferences()
    .filter((reference) => reference.where.startsWith('items[2](gourd).use.effects'))
  expect(references).toHaveLength(4)
  for (const [id, suffix, access, section] of [
    ['trial-herb', '[0].recipes[0].ingredients[0].itemId', 'consume', 'crafting'],
    ['gourd', '[0].recipes[0].ingredients[1].itemId', 'consume', 'crafting'],
    ['trial-sword', '[0].recipes[0].products[0].itemId', 'reward', 'crafting'],
    ['trial-herb', '[1].rewards[0].itemId', 'reward', 'spirit-gourd'],
  ]) {
    expect(
      references.filter((reference) => reference.where === `items[2](gourd).use.effects${suffix}`),
    ).toMatchObject([
      {
        target: { kind: 'item', id },
        relation: { kind: 'item-use', access },
        source: { owner: object },
        locator: { kind: 'object', object, section },
      },
    ])
  }
  expect(index.deletionImpact(object, index.deletionScopeFor([object])).blockers).toEqual([])
})
