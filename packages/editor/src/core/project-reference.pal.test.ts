import {
  collectBattleSpriteDefinitionReferences,
  collectSpriteActionReferences,
  collectSpriteDefinitionReferences,
} from '@type-pal/content'
import {
  type FileSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadStampTemplates,
} from '@type-pal/reforge'
import { beforeAll, describe, expect, test } from 'vitest'
import { collectActorReferences } from './actor-references.js'
import { collectBattleDataReferences } from './battle-data-references.js'
import { collectEditorAssetReferences } from './editor-asset-references.js'
import { createEditorDerivedWorkerRuntime } from './editor-derived-core.js'
import { editorDiagnosticState } from './editor-derived-store.js'
import type { EntityAddressReferenceLocator } from './entity-address-references.js'
import { collectEditorDiagnosticsSnapshot } from './project-diagnostics.js'
import { toEditorState } from './project-io.js'
import { createProjectReferenceIndex, projectReferenceSourceOwnerKey } from './project-reference.js'

const rawJsonModules = import.meta.glob<string>('../../../../projects/pal/**/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
})
const rawJson = new Map(
  Object.entries(rawJsonModules).map(([path, value]) => {
    const marker = '/projects/pal/'
    const offset = path.indexOf(marker)
    if (offset < 0) throw new Error(`PAL fixture 路径不在 projects/pal：${path}`)
    return [path.slice(offset + marker.length), value] as const
  }),
)
const readText = (path: string): string => {
  const value = rawJson.get(path)
  if (value === undefined) throw new DOMException(`PAL fixture 缺文件：${path}`, 'NotFoundError')
  return value
}
const source: FileSource = {
  async readText(path: string): Promise<string> {
    return readText(path)
  },
  async readJson<T>(path: string): Promise<T> {
    return JSON.parse(readText(path)) as T
  },
  async readBytes(path: string): Promise<ArrayBuffer> {
    return new TextEncoder().encode(readText(path)).buffer
  },
  async urlFor(path: string): Promise<string> {
    return `fixture://${path}`
  },
}

function oldSourceKey(locator: EntityAddressReferenceLocator): string {
  switch (locator.kind) {
    case 'scene':
      return projectReferenceSourceOwnerKey({ kind: 'scene', id: locator.sceneId })
    case 'scene-entity':
      return projectReferenceSourceOwnerKey({
        kind: 'scene-entity',
        sceneId: locator.sceneId,
        entityId: locator.entityId,
      })
    case 'shared-script':
      return projectReferenceSourceOwnerKey({ kind: 'shared-script', id: locator.scriptId })
    case 'item':
      return projectReferenceSourceOwnerKey({ kind: 'item', id: locator.itemId })
    case 'enemy':
      return projectReferenceSourceOwnerKey({ kind: 'enemy', id: locator.enemyId })
    case 'world':
      return projectReferenceSourceOwnerKey({ kind: 'runtime-world' })
  }
}

async function loadReferenceContext() {
  const project = await loadCurrentProjectFrom(source)
  const [scenes, stamps] = await Promise.all([
    loadAllAuthorScenes(project),
    loadStampTemplates(project),
  ])
  const state = toEditorState(project, scenes, {}, {}, stamps)
  const canonical = {
    scenes: structuredClone(scenes),
    items: structuredClone(project.authorContent.items),
    sharedScripts: structuredClone(project.authorContent.sharedScripts),
  }
  const diagnostics = collectEditorDiagnosticsSnapshot(state, canonical)
  const index = createProjectReferenceIndex(diagnostics.projectReferences)
  const edges = index.allReferences()
  return { state, canonical, diagnostics, index, edges }
}

type ReferenceContext = Awaited<ReturnType<typeof loadReferenceContext>>
let sharedContext: ReferenceContext | undefined

function referenceContext(): Readonly<ReferenceContext> {
  if (!sharedContext) throw new Error('PAL reference context must be loaded by beforeAll')
  return sharedContext
}

describe('ED-3 PAL project reference index', () => {
  // Load/project once; cases query this fixture and keep derived arrays local.
  beforeAll(async () => {
    sharedContext = await loadReferenceContext()
  }, 30_000)

  test('preserves entity address census, named cleanup targets and deletion blockers', () => {
    const { diagnostics, edges } = referenceContext()

    // Pin authored address occurrences alongside the independent deletion-blocker census.
    // The s019 patrol loops retire 759 repeated self-addresses. The s003 inn ambush
    // centralizes the three entrance scripts, and the village side stories add authored targets.
    // The fish seller takes and releases her own pose for that dialogue.
    // The pond timeline targets Ling’er once and retires the invisible slide controller.
    // The inn stairs now hand control to the next touch zone. This removes
    // e47's two explicit reads of e48 and e48's direct call to e46.
    // The Suzhou outdoor scripts lose 5 addresses at the wharf and 32 in
    // the streets/inn. The room loses 3 self/actor targets, the den adds 1.
    // The fortune teller's return route adds five self-addresses. Sitting
    // Ling’er up at the bedside adds the only external deletion blocker.
    // Four market conversations add 26 self-targets across nine stages.
    // The fortune teller's separately timed final step adds one more.
    // City interactions add 28 local takeovers and 45 facing/frame pairs.
    // L_7520 and L_7522 each add a facing/frame pair. L_7545 already
    // addressed the child twice, even before its two commands shared a beat.
    // L_36481 and L_36487 restore both actions of each repeat. The idle
    // loop now owns two poses, and the bark loop owns three sprite commands.
    // The street dog claims its pose and faces the party at rest before barking.
    // L_7223/7225 now finish the ascent outside the loop. Each step
    // targets the waiter twice, once for the offset and once for his gait.
    // Staging the tournament retires 16 ring addresses. The hall adds six
    // for Liu and the east room adds four across the two departing maids.
    // The garden patrols and west room lamps lose 62 repeated targets.
    // Three speakers now face Li and Dongmei's staged run adds ten targets.
    // The garden chase loses eight Yueru targets and adds seven maid landings.
    // Staging e616 through e619 removes 24 targets. Facing Li on the hill adds one.
    // Across the Baihe chapter, 2,598 self-addresses retire and 40 external addresses
    // are added. Of the self-addresses, 1,894 come from the 22 patrols in s108.
    // The capital shifts one-off actions to the foreground and compacts authored loops.
    // Against the chapter-six project, 203 self-addresses retire and 62 external targets enter.
    // The seventh-chapter tree has 19,016 addresses. Shushan retires 494 same-owner
    // targets and adds 34 deletion blockers, including the embrace in Yueru's flashback.
    // Miao retires 62 self-addresses and adds 15 external targets overall.
    expect(diagnostics.entityAddressReferences).toHaveLength(18_509)
    expect(diagnostics.entityAddressReferences).toContainEqual({
      sceneId: 's199',
      entityId: 'e3349',
      path: 'scenes[199].hooks.onEnter.variants.default.flow.stages[0].entry.prepare[1].target',
      locator: { kind: 'scene', sceneId: 's199' },
    })
    const delivery = diagnostics.entityAddressReferences.filter(
      ({ sceneId, entityId, locator, path }) =>
        sceneId === 's025' &&
        entityId === 'e480' &&
        locator.kind === 'scene-entity' &&
        locator.sceneId === sceneId &&
        locator.entityId === entityId &&
        path.includes('.behaviors.auto.default.'),
    )
    expect(delivery).toHaveLength(47)
    for (const i of [58, 59, 61, 62])
      expect(
        delivery.filter(({ path }) => path.endsWith(`body[0].body[${i}].target`)),
      ).toHaveLength(1)
    const dog = diagnostics.entityAddressReferences.filter(
      ({ sceneId, entityId, locator, path }) =>
        sceneId === 's023' &&
        entityId === 'e460' &&
        locator.kind === 'scene-entity' &&
        locator.sceneId === sceneId &&
        locator.entityId === entityId &&
        path.includes('.behaviors.auto.default.'),
    )
    expect(dog).toHaveLength(11)
    expect(dog.filter(({ path }) => path.includes('.body[4].body['))).toHaveLength(2)
    expect(dog.filter(({ path }) => path.includes('.body[11].body['))).toHaveLength(3)
    for (const [scene, id, commands] of [
      ['s023', 'e460', [0, 1, 2, 4]],
      ['s024', 'e466', [0, 1]],
      ['s024', 'e467', [0, 1]],
    ] as const) {
      const greeting = diagnostics.entityAddressReferences.filter(
        ({ sceneId, entityId, locator, path }) =>
          sceneId === scene &&
          entityId === id &&
          locator.kind === 'scene-entity' &&
          locator.sceneId === sceneId &&
          locator.entityId === id &&
          path.includes('.behaviors.trigger.default.flow.stages[0].body['),
      )
      for (const index of commands)
        expect(
          greeting.filter(({ path }) => path.endsWith(`body[${index}].target`)),
          id,
        ).toHaveLength(1)
    }
    expect(
      diagnostics.entityAddressReferences.filter(
        ({ sceneId, entityId, locator }) =>
          sceneId === 's003' &&
          locator.kind === 'scene-entity' &&
          locator.sceneId === 's003' &&
          ((locator.entityId === 'e47' && entityId === 'e48') ||
            (locator.entityId === 'e48' && entityId === 'e46')),
      ),
    ).toEqual([])
    expect(
      diagnostics.entityAddressReferences.some(
        ({ sceneId, entityId }) => sceneId === 's016' && entityId === 'e220',
      ),
    ).toBe(false)
    const pondTimelineTargets = diagnostics.entityAddressReferences.filter(
      ({ sceneId, entityId, locator, path }) =>
        sceneId === 's016' &&
        entityId === 'e219' &&
        locator.kind === 'scene-entity' &&
        locator.sceneId === 's016' &&
        locator.entityId === 'e213' &&
        path.endsWith('.tracks[0].target'),
    )
    expect(pondTimelineTargets).toHaveLength(1)
    expect(
      diagnostics.entityAddressReferences.filter(({ path }) =>
        path.includes('.behaviors.auto.c8-a0ab54723b62.'),
      ),
    ).toEqual([])
    expect(diagnostics.entityAddressReferences).toContainEqual({
      sceneId: 's273',
      entityId: 'e4724',
      path: 'items[231].use.effects[0].script.body[3].target',
      locator: { kind: 'item', itemId: '292' },
    })
    // GAME-SCRIPT-CORRECTIONS-1 adds seven cross-scene cleanup targets and Anu's
    // explicit entry reveal. Pin those new dependencies as well as the total census.
    expect(
      diagnostics.entityAddressReferences
        .filter(
          (reference) =>
            reference.sceneId === 's215' &&
            reference.locator.kind === 'scene-entity' &&
            reference.locator.sceneId === 's172' &&
            reference.locator.entityId === 'e2862',
        )
        .map((reference) => reference.entityId)
        .sort(),
    ).toEqual(['e3657', 'e3658', 'e3659', 'e3660', 'e3661', 'e3662', 'e3663'])
    expect(
      diagnostics.entityAddressReferences.filter(
        (reference) =>
          reference.sceneId === 's182' &&
          reference.entityId === 'e2984' &&
          reference.locator.kind === 'scene' &&
          reference.locator.sceneId === 's182' &&
          reference.path.includes('.prepare['),
      ),
    ).toHaveLength(1)

    expect(
      diagnostics.entityAddressReferences.filter(
        (reference) =>
          reference.sceneId === 's004' &&
          reference.entityId === 'e83' &&
          reference.locator.kind === 'scene' &&
          reference.locator.sceneId === 's004' &&
          reference.path.includes('.hooks.onEnter.variants.legacy-003.flow.'),
      ),
    ).toHaveLength(2)
    expect(
      diagnostics.entityAddressReferences.filter(
        (reference) =>
          reference.locator.kind === 'scene-entity' &&
          reference.locator.sceneId === 's003' &&
          reference.locator.entityId === 'e56' &&
          reference.path.includes('.behaviors.auto.legacy-006.flow.'),
      ),
    ).toHaveLength(10)
    const expectedEntityBlockers = diagnostics.entityAddressReferences
      .filter(
        ({ locator, sceneId, entityId }) =>
          locator.kind !== 'scene-entity' ||
          locator.sceneId !== sceneId ||
          locator.entityId !== entityId,
      )
      .map(
        (reference) =>
          `${reference.sceneId}\0${reference.entityId}\0${oldSourceKey(reference.locator)}\0${reference.path}`,
      )
      .sort()
    const actualEntityBlockers = edges
      .filter((edge) => edge.relation.kind === 'entity-address')
      .map((edge) => {
        if (edge.target.kind !== 'entity') throw new Error('entity-address target 必须是 entity')
        return `${edge.target.sceneId}\0${edge.target.entityId}\0${projectReferenceSourceOwnerKey(
          edge.source.owner,
        )}\0${edge.where}`
      })
      .sort()
    expect(actualEntityBlockers).toEqual(expectedEntityBlockers)
    // E2E-004 retires two self-only pose targets and restores the kitchen pose explicitly
    // in the food owner's body. Total addresses stay unchanged; external blockers gain two.
    expect(
      diagnostics.entityAddressReferences.filter(
        (reference) =>
          reference.sceneId === 's001' &&
          reference.entityId === 'e19' &&
          reference.locator.kind === 'scene-entity' &&
          reference.locator.sceneId === 's001' &&
          reference.locator.entityId === 'e20' &&
          reference.path.includes('.behaviors.trigger.take-dishes.flow.'),
      ),
    ).toHaveLength(5) // Four pose targets plus the unchanged post-pickup behavior selection.
    // Moving the secret passage cover adds one external blocker. The descent
    // still updates e9's own activation first, which is a self-reference.
    expect(
      diagnostics.entityAddressReferences
        .filter(
          ({ locator, path }) =>
            locator.kind === 'scene-entity' &&
            locator.sceneId === 's001' &&
            locator.entityId === 'e9' &&
            path.includes('.behaviors.trigger.legacy-002.flow.stages[1].'),
        )
        .map(({ sceneId, entityId }) => [sceneId, entityId]),
    ).toEqual([
      ['s001', 'e9'],
      ['s001', 'e8'],
    ])
    // The room entry owns both the cup and the two halves of the farewell.
    // Deleting either actor must find its new preparation and track owners.
    const room = 'scenes[26].hooks.onEnter.variants.legacy-001.flow.stages[0].'
    expect(
      edges.flatMap((edge) =>
        edge.relation.kind === 'entity-address' &&
        edge.target.kind === 'entity' &&
        ['e505', 'e509'].includes(edge.target.entityId) &&
        edge.where.startsWith(room)
          ? [[edge.target.entityId, edge.where.slice(room.length)]]
          : [],
      ),
    ).toEqual([
      ['e505', 'entry.prepare[0].target'],
      ['e505', 'body[1].target'],
      ['e505', 'body[16].target'],
      ['e509', 'body[28].target'],
      ['e509', 'body[46].tracks[0].target'],
      ['e509', 'body[49].tracks[0].target'],
    ])
    expect(
      edges
        .filter(
          (edge) =>
            edge.relation.kind === 'entity-address' &&
            edge.target.kind === 'entity' &&
            edge.target.entityId === 'e508' &&
            edge.where.includes('.behaviors.trigger.default.flow.stages[0].body[7].target'),
        )
        .map((edge) => edge.locator),
    ).toEqual([{ kind: 'object', object: { kind: 'entity', sceneId: 's026', entityId: 'e507' } }])
    // External references change by -16 on stage, +11 in the hall (including
    // two to Dongmei during the alarm) and +3 in the east room.
    // The room hook drops two e616 targets and gains one e617 and two each for e618 and e619.
    // Of the 40 additional blockers, s053 and s064 add one each, s056 adds eight
    // and the blood pool in s059 adds thirty.
    // The Dali restart first clears the other child's automatic behavior,
    // then selects the default. Both commands block deletion of e3475.
    expect(actualEntityBlockers).toHaveLength(4_925)
    expect(
      diagnostics.entityAddressReferences
        .filter(
          ({ sceneId, entityId, locator }) =>
            sceneId === 's206' &&
            entityId === 'e3475' &&
            locator.kind === 'scene-entity' &&
            locator.entityId === 'e3476',
        )
        .map(({ path }) => path.split('.legacy-003.flow.').at(-1)),
    ).toEqual(['stages[0].body[14].target', 'stages[0].body[15].target'])
  })

  test('keeps scene-entry, shop, map and environment reference facts', () => {
    const { edges, index } = referenceContext()

    // The stairs at s060/e1117 name an entry in s064. The tower route removes
    // one load of pal-entry-fb4b0ac1 from s156 to s168.
    expect(
      edges.filter(
        (edge) =>
          edge.relation.kind === 'command-target' && edge.relation.use === 'load-scene-entry',
      ),
    ).toHaveLength(796)
    const shopEdges = edges.filter((edge) => edge.target.kind === 'shop')
    expect(shopEdges).toHaveLength(31)
    // SCRIPT-GOV-1 restores the doctor's post-gift shop branch. Pin its exact owner,
    // step and branch leaf as well as the total; this is not another first-gift reward.
    expect(
      shopEdges
        .filter(
          (edge) =>
            edge.source.owner.kind === 'script-owner' &&
            edge.source.owner.owner.kind === 'entity-behavior' &&
            edge.source.owner.owner.sceneId === 's010' &&
            edge.source.owner.owner.entityId === 'e191' &&
            edge.source.owner.owner.behaviorId === 'legacy-001',
        )
        .map((edge) => ({
          target: edge.target,
          owner: edge.source.owner,
          relation: edge.relation,
          locator: edge.locator,
        })),
    ).toEqual([
      {
        target: { kind: 'shop', id: '1' },
        owner: {
          kind: 'script-owner',
          owner: {
            kind: 'entity-behavior',
            sceneId: 's010',
            entityId: 'e191',
            channel: 'trigger',
            behaviorId: 'legacy-001',
          },
        },
        relation: { kind: 'command-target', use: 'open-shop-buy' },
        locator: {
          kind: 'canonical-script',
          reference: {
            kind: 'command',
            path: 'scenes.s010.entities.e191.behaviors.trigger.legacy-001.flow.stages.care-and-shop.body[3].else[2]',
            locator: {
              kind: 'command',
              owner: {
                kind: 'entity-behavior',
                sceneId: 's010',
                entityId: 'e191',
                channel: 'trigger',
                behaviorId: 'legacy-001',
              },
              container: { kind: 'step', stepId: 'care-and-shop', section: 'body' },
              commandPath: '3/else/2',
            },
          },
        },
      },
    ])
    expect(
      edges.filter(
        (edge) =>
          edge.relation.kind === 'command-target' && edge.relation.use === 'scene-map-override',
      ),
    ).toHaveLength(2)
    // The three s003 inn ambush entrances use field 24. The Suzhou rescue
    // owns the field and the four portraits of its battle opening.
    const rescue =
      'scenes.s021.entities.e403.behaviors.trigger.legacy-002.flow.stages.initial.body[3]'
    expect(
      edges.filter((edge) => edge.where === `${rescue}.fieldId`).map((edge) => edge.target),
    ).toEqual([{ kind: 'battle-field', id: '7' }])
    expect(
      edges
        .filter(
          (edge) =>
            edge.relation.kind === 'asset-use' && edge.where.startsWith(`${rescue}.choreography[`),
        )
        .map((edge) => edge.target),
    ).toEqual(['009', '011', '001', '017'].map((n) => ({ kind: 'asset', id: `portrait.pal.${n}` })))
    expect(edges.filter((edge) => edge.relation.kind === 'battle-field-use')).toHaveLength(143)
    expect(edges.find((edge) => edge.where === 'scenes.s190.battleFieldId')).toMatchObject({
      relation: { kind: 'battle-field-use', use: 'scene-default' },
      target: { kind: 'battle-field', id: '47' },
    })
    // The independent exit preserves the original s286/e4841 enemy, including its
    // team and world sprite. Pin the restored dependency as well as the census.
    const enemyTeamEdges = edges.filter((edge) => edge.relation.kind === 'enemy-team-use')
    expect(enemyTeamEdges).toHaveLength(1_000)
    expect(
      enemyTeamEdges
        .filter(
          (edge) =>
            edge.source.owner.kind === 'scene-entity' &&
            edge.source.owner.sceneId === 's286' &&
            edge.source.owner.entityId === 'e4841',
        )
        .map((edge) => ({
          target: edge.target,
          owner: edge.source.owner,
          relation: edge.relation,
        })),
    ).toEqual([
      {
        target: { kind: 'enemy-team', id: 'team-267' },
        owner: { kind: 'scene-entity', sceneId: 's286', entityId: 'e4841' },
        relation: { kind: 'enemy-team-use', use: 'hostile' },
      },
    ])
    expect(edges.filter((edge) => edge.relation.kind === 'ambience-use')).toHaveLength(41)
    expect(index.referencesTo({ kind: 'map', id: 'map-164' })).toMatchObject([
      {
        source: {
          owner: {
            kind: 'script-owner',
            owner: {
              kind: 'scene-hook',
              sceneId: 's230',
              slot: 'onEnter',
              hookId: 'default',
            },
          },
        },
        locator: {
          kind: 'canonical-script',
          reference: { locator: { commandPath: '7' } },
        },
      },
    ])
    expect(index.referencesTo({ kind: 'map', id: 'map-165' })).toMatchObject([
      { source: { owner: { kind: 'scene', id: 's244' } } },
      {
        source: {
          owner: {
            kind: 'script-owner',
            owner: { kind: 'scene-hook', sceneId: 's243' },
          },
        },
        locator: {
          kind: 'canonical-script',
          reference: { locator: { commandPath: '6' } },
        },
      },
    ])
  })

  test('matches skill, enemy and poison references against independent collectors', () => {
    const { state, edges } = referenceContext()

    const battleDataEdges = edges.filter((edge) => edge.relation.kind === 'battle-data-use')
    expect(
      battleDataEdges.filter(
        (edge) => edge.relation.kind === 'battle-data-use' && edge.relation.target === 'skill',
      ),
    ).toHaveLength(338)
    expect(
      battleDataEdges.filter(
        (edge) => edge.relation.kind === 'battle-data-use' && edge.relation.target === 'enemy',
      ),
    ).toHaveLength(791)
    expect(
      battleDataEdges.filter(
        (edge) => edge.relation.kind === 'battle-data-use' && edge.relation.target === 'poison',
      ),
    ).toHaveLength(65)
    expect(
      battleDataEdges.filter(
        (edge) =>
          edge.relation.kind === 'battle-data-use' && edge.relation.use === 'command-learn-skill',
      ),
    ).toHaveLength(15)
    const oldBattleDataKeys = (['skill', 'enemy', 'poison'] as const)
      .flatMap((target) => collectBattleDataReferences(state, target))
      .map(
        (reference) =>
          `${reference.target}\0${reference.targetId}\0${reference.kind}\0${reference.where}`,
      )
      .sort()
    const unifiedBattleDataKeys = battleDataEdges
      .filter(
        (edge) =>
          edge.relation.kind === 'battle-data-use' &&
          edge.relation.use !== 'command-learn-skill' &&
          !edge.relation.use.startsWith('world-'),
      )
      .map((edge) => {
        if (edge.relation.kind !== 'battle-data-use') throw new Error('预期战斗数据边')
        if (edge.target.kind !== edge.relation.target) throw new Error('战斗数据 target 不一致')
        return `${edge.relation.target}\0${edge.target.id}\0${edge.relation.use}\0${edge.where}`
      })
      .sort()
    expect(unifiedBattleDataKeys).toEqual(oldBattleDataKeys)
  })

  test('preserves actor identities, structural references and deletion impact', () => {
    const { state, edges, index } = referenceContext()

    const actorEdges = edges.filter((edge) => edge.relation.kind === 'actor-use')
    // Chapter-one sprite cues in s001 and s021 add actor uses. The shared s003 ambush
    // consolidates dialogue actor references from the three entrance scripts.
    // The s182 entry and e3441's dialogue each drop two redundant party
    // rebuilds, removing four references apiece to Anu and Xiaoyao.
    expect(actorEdges).toHaveLength(806)
    const oldActorReferences = collectActorReferences(state)
    const oldActorKeys = oldActorReferences
      .map((reference) => `${reference.actorId}\0${reference.kind}`)
      .sort()
    const unifiedActorKeys = actorEdges
      .map((edge) => {
        if (edge.relation.kind !== 'actor-use' || edge.target.kind !== 'actor')
          throw new Error('预期人物引用边')
        return `${edge.target.id}\0${edge.relation.use}`
      })
      .sort()
    expect(unifiedActorKeys).toEqual(oldActorKeys)
    const structuralActorKinds = new Set([
      'scene-entity-actor',
      'entry-point-party',
      'entry-point-seed-stats',
      'entry-point-seed-condition',
      'actor-covered-by',
      'item-equipable-by',
      'item-battle-sprite-by-actor',
      'level-up-owner',
      'world-party-template',
      'world-reserve-template',
    ])
    expect(
      actorEdges
        .filter(
          (edge) =>
            edge.relation.kind === 'actor-use' && structuralActorKinds.has(edge.relation.use),
        )
        .map(
          (edge) =>
            `${edge.target.kind === 'actor' ? edge.target.id : ''}\0${edge.relation.kind === 'actor-use' ? edge.relation.use : ''}\0${edge.where}`,
        )
        .sort(),
    ).toEqual(
      oldActorReferences
        .filter((reference) => structuralActorKinds.has(reference.kind))
        .map((reference) => `${reference.actorId}\0${reference.kind}\0${reference.where}`)
        .sort(),
    )
    expect(actorEdges.filter((edge) => edge.locator.kind === 'canonical-script')).toHaveLength(516)
    expect(actorEdges.filter((edge) => edge.locator.kind === 'script-owner')).toHaveLength(0)
    expect(
      actorEdges
        .filter(
          (edge) =>
            edge.relation.kind === 'actor-use' &&
            edge.relation.use === 'command-set-actor-appearance' &&
            edge.source.owner.kind === 'script-owner' &&
            edge.source.owner.owner.kind === 'entity-behavior' &&
            edge.source.owner.owner.sceneId === 's001' &&
            ['e15', 'e20'].includes(edge.source.owner.owner.entityId),
        )
        .map((edge) => (edge.target.kind === 'actor' ? edge.target.id : '')),
    ).toEqual(['li-xiaoyao', 'li-xiaoyao'])
    expect(
      state.actors.reduce((count, actor) => {
        const target = { kind: 'actor', id: actor.id } as const
        return (
          count + index.deletionImpact(target, index.deletionScopeFor([target])).blockers.length
        )
      }, 0),
    ).toBe(802)
    expect(
      Object.fromEntries(
        [
          ...new Set(
            actorEdges.map((edge) => edge.relation.kind === 'actor-use' && edge.relation.use),
          ),
        ]
          .filter(Boolean)
          .map((kind) => [
            kind,
            actorEdges.filter(
              (edge) => edge.relation.kind === 'actor-use' && edge.relation.use === kind,
            ).length,
          ]),
      ),
    ).toMatchObject({
      'scene-entity-actor': 6,
      'entry-point-party': 1,
      'condition-in-party': 4,
      'enemy-condition-player-in-party': 4,
      'actor-covered-by': 6,
      'item-equipable-by': 261,
      'item-battle-sprite-by-actor': 7,
      'command-set-actor-sprite': 128,
      'command-set-actor-appearance': 21,
      'command-set-party-member': 209,
      'enemy-apply-actor-growth': 1,
      'enemy-play-actor-cast-effect': 1,
      'dialogue-actor': 153,
      'level-up-owner': 4,
    })
    expect(
      actorEdges.find(
        (edge) =>
          edge.target.kind === 'actor' &&
          edge.target.id === 'zhao-linger' &&
          edge.where ===
            'scenes.s023.entities.e433.behaviors.trigger.default.flow.stages.initial.body[3].cond.actorId',
      ),
    ).toMatchObject({
      source: {
        owner: {
          kind: 'script-owner',
          owner: { kind: 'entity-behavior', sceneId: 's023', entityId: 'e433' },
        },
      },
      relation: { kind: 'actor-use', use: 'condition-in-party' },
      locator: {
        kind: 'canonical-script',
        reference: {
          locator: {
            container: { kind: 'step', stepId: 'initial', section: 'body' },
            commandPath: '3',
          },
        },
      },
    })
  })

  test('preserves item access categories and external deletion blockers', () => {
    const { state, edges, index } = referenceContext()

    const itemEdges = edges.filter((edge) => edge.relation.kind === 'item-use')
    expect(itemEdges).toHaveLength(1_184)
    expect(
      state.items.reduce((count, item) => {
        const target = { kind: 'item', id: item.id } as const
        return (
          count + index.deletionImpact(target, index.deletionScopeFor([target])).blockers.length
        )
      }, 0),
    ).toBe(1_168)
    expect(
      Object.fromEntries(
        (['read', 'lose', 'consume', 'reward', 'hold', 'configure'] as const).map((access) => [
          access,
          itemEdges.filter(
            (edge) => edge.relation.kind === 'item-use' && edge.relation.access === access,
          ).length,
        ]),
      ),
    ).toEqual({ read: 46, lose: 42, consume: 9, reward: 899, hold: 34, configure: 154 })
    expect(itemEdges.filter((edge) => edge.locator.kind === 'canonical-script')).toHaveLength(801)
    // Shop 7 retains the Silver Needle at its fifth slot after the duplicate is removed.
    const silverNeedle = { kind: 'item', id: '255' } as const
    const shopSlots = index
      .deletionImpact(silverNeedle, index.deletionScopeFor([silverNeedle]))
      .blockers.filter(
        ({ locator }) =>
          locator.kind === 'object' && locator.object.kind === 'shop' && locator.object.id === '7',
      )
    expect(shopSlots.map(({ where, relation }) => ({ where, relation }))).toEqual([
      { where: 'shops[6](7).items[4]', relation: { kind: 'item-use', access: 'configure' } },
    ])
    // The authored loss and grant are distinct navigation targets for the same item.
    const book = index.referencesTo({ kind: 'item', id: '290' })
    const loss = 'scenes.s151.hooks.onEnter.variants.default.flow.stages.initial.body[70].itemId'
    const grant =
      'scenes.s154.entities.e2493.behaviors.trigger.legacy-001.flow.stages.initial.body[41].itemId'
    expect(book.filter((edge) => edge.where === loss)).toMatchObject([
      {
        relation: { kind: 'item-use', access: 'lose' },
        locator: {
          kind: 'canonical-script',
          reference: {
            locator: {
              owner: { kind: 'scene-hook', sceneId: 's151', slot: 'onEnter', hookId: 'default' },
              commandPath: '70',
            },
          },
        },
      },
    ])
    expect(book.filter((edge) => edge.where === grant)).toMatchObject([
      {
        relation: { kind: 'item-use', access: 'reward' },
        locator: {
          kind: 'canonical-script',
          reference: {
            locator: {
              owner: {
                kind: 'entity-behavior',
                sceneId: 's154',
                entityId: 'e2493',
                channel: 'trigger',
                behaviorId: 'legacy-001',
              },
              commandPath: '41',
            },
          },
        },
      },
    ])
    // The ninth recipe reward and the hammer's scripted self-removal have different
    // ownership: recipes point at their form, while direct grants keep a command locator.
    expect(
      itemEdges
        .filter((edge) => edge.locator.kind === 'script-owner')
        .map((edge) => [edge.target.kind === 'item' ? edge.target.id : '', edge.where])
        .sort(),
    ).toEqual(
      [
        ['99', 'scenes.s001.entities.e4.behaviors.trigger.default.flow.rewards[0].itemId'],
        ['99', 'scenes.s016.entities.e233.behaviors.trigger.default.flow.rewards[0].itemId'],
        ['108', 'scenes.s017.entities.e235.behaviors.trigger.default.flow.rewards[0].itemId'],
        ...['67', '68', '69', '70', '71'].map((id, index) => [
          id,
          `scenes.s017.entities.e263.behaviors.trigger.default.flow.rewards[${index}].itemId`,
        ]),
        ['238', 'scenes.s036.entities.e607.behaviors.trigger.default.flow.rewards[0].itemId'],
      ].sort(),
    )
    expect(
      itemEdges.filter(
        (edge) =>
          edge.where ===
          'scenes.s020.entities.e342.behaviors.trigger.default.flow.stages.initial.body[4].rewards[0].itemId',
      ),
    ).toMatchObject([
      {
        target: { kind: 'item', id: '273' },
        relation: { kind: 'item-use', access: 'reward' },
        locator: { kind: 'canonical-script' },
      },
    ])
    expect(
      itemEdges.filter(
        (edge) => edge.source.owner.kind === 'enemy' && edge.locator.kind === 'object',
      ),
    ).toHaveLength(161)
  })

  test('preserves world and battle sprite identities, action links and collector parity', () => {
    const { state, canonical, edges, index } = referenceContext()

    const worldSpriteEdges = edges.filter((edge) => edge.relation.kind === 'world-sprite-use')
    const worldSpriteActionEdges = edges.filter(
      (edge) => edge.relation.kind === 'world-sprite-action-use',
    )
    const battleSpriteEdges = edges.filter((edge) => edge.relation.kind === 'battle-sprite-use')
    expect(worldSpriteEdges).toHaveLength(3_842)
    // The woodshed descent explicitly sets the climbing sprite and restores the normal one.
    expect(
      worldSpriteEdges
        .filter((edge) =>
          edge.where.startsWith(
            'scenes.s001.entities.e9.behaviors.trigger.legacy-002.flow.stages.descend.',
          ),
        )
        .map((edge) => edge.target),
    ).toEqual([
      { kind: 'world-sprite', id: 'sprite-193' },
      { kind: 'world-sprite', id: 'li-xiaoyao' },
    ])
    expect(
      worldSpriteEdges
        .filter(
          (edge) =>
            edge.source.owner.kind === 'scene-entity' &&
            edge.source.owner.sceneId === 's286' &&
            edge.source.owner.entityId === 'e4841',
        )
        .map((edge) => ({ target: edge.target, owner: edge.source.owner })),
    ).toEqual([
      {
        target: { kind: 'world-sprite', id: 'sprite-548' },
        owner: { kind: 'scene-entity', sceneId: 's286', entityId: 'e4841' },
      },
    ])
    expect(index.referencesTo({ kind: 'world-sprite', id: 'sprite-208' })).toMatchObject([
      {
        source: {
          owner: {
            kind: 'script-owner',
            owner: { kind: 'entity-behavior', sceneId: 's001', entityId: 'e20' },
          },
        },
        relation: { kind: 'world-sprite-use' },
      },
    ])
    // The inn's e69 and e72 open pages and the landed-grain idle page contribute action references.
    // Six s130 playEntityAction commands replace three page bindings for sprite-439.
    // The s193 entrance retires the last use of sprite-242's pal-auto-v1-0cea4891241e76a8.
    expect(worldSpriteActionEdges).toHaveLength(405)
    expect(
      worldSpriteActionEdges
        .filter(
          (edge) =>
            edge.source.owner.kind === 'scene-page' &&
            edge.source.owner.sceneId === 's005' &&
            edge.source.owner.entityId === 'e116',
        )
        .map((edge) => ({ target: edge.target, owner: edge.source.owner, locator: edge.locator })),
    ).toEqual([
      {
        target: {
          kind: 'world-sprite-action',
          spriteId: 'sprite-196',
          actionId: 'pal-auto-v1-08679dac4d0551b2',
        },
        owner: { kind: 'scene-page', sceneId: 's005', entityId: 'e116', pageId: 'default' },
        locator: { kind: 'scene-page', sceneId: 's005', entityId: 'e116', pageId: 'default' },
      },
    ])
    expect(
      worldSpriteActionEdges
        .filter(
          (edge) => edge.target.kind === 'world-sprite-action' && edge.target.actionId === 'open',
        )
        .map((edge) => ({ target: edge.target, owner: edge.source.owner, locator: edge.locator })),
    ).toEqual(
      [
        ['s003', 'e69', 'sprite-54'],
        ['s003', 'e70', 'sprite-54'],
        ['s003', 'e71', 'sprite-53'],
        ['s003', 'e72', 'sprite-54'],
        ['s003', 'e73', 'sprite-54'],
        ['s003', 'e74', 'sprite-53'],
        ['s047', 'e757', 'sprite-255'],
        ['s093', 'e1749', 'sprite-275'],
        ['s093', 'e1750', 'sprite-274'],
        ['s093', 'e1751', 'sprite-275'],
        ['s093', 'e1752', 'sprite-274'],
        ['s093', 'e1753', 'sprite-275'],
        ['s093', 'e1754', 'sprite-274'],
        ['s093', 'e1755', 'sprite-275'],
        ['s093', 'e1756', 'sprite-274'],
      ].map(([sceneId, entityId, spriteId]) => ({
        target: { kind: 'world-sprite-action', spriteId, actionId: 'open' },
        owner: { kind: 'scene-page', sceneId, entityId, pageId: 'open' },
        locator: { kind: 'scene-page', sceneId, entityId, pageId: 'open' },
      })),
    )
    expect(battleSpriteEdges).toHaveLength(180)
    const currentContent = { ...state, items: canonical.items }
    const oldWorldSpriteReferences = collectSpriteDefinitionReferences(currentContent)
    const oldWorldStructuralReferences = oldWorldSpriteReferences.filter(
      (reference) =>
        reference.site.startsWith('actor:') ||
        /^scenes\[\d+\]\.entities\[\d+\](?:\.sprite|\.pages\[\d+\]\.animation\.sprite)$/.test(
          reference.where,
        ),
    )
    expect(
      [
        ...worldSpriteEdges
          .filter(
            (edge) =>
              edge.source.owner.kind === 'actor' || edge.source.owner.kind === 'scene-entity',
          )
          .map((edge) => {
            if (edge.target.kind !== 'world-sprite') throw new Error('预期世界精灵引用边')
            return `${edge.target.id}\0${edge.where}`
          }),
        ...worldSpriteActionEdges
          .filter((edge) => edge.source.owner.kind === 'scene-page')
          .map((edge) => {
            if (edge.target.kind !== 'world-sprite-action')
              throw new Error('预期世界精灵动作引用边')
            return `${edge.target.spriteId}\0${edge.where.replace(/\.action$/, '.sprite')}`
          }),
      ].sort(),
    ).toEqual(
      oldWorldStructuralReferences
        .map((reference) => `${reference.sprite}\0${reference.where}`)
        .sort(),
    )
    expect(
      // The definition collector includes both appearance changes and actions.
      // As with page animations, each playEntityAction refers to its parent sprite.
      [...worldSpriteEdges, ...worldSpriteActionEdges]
        .filter((edge) => edge.source.owner.kind === 'script-owner')
        .map(({ target }) => {
          if (target.kind === 'world-sprite') return target.id
          if (target.kind === 'world-sprite-action') return target.spriteId
          throw new Error('预期世界精灵或世界精灵动作引用边')
        })
        .sort(),
    ).toEqual(
      oldWorldSpriteReferences
        .filter((reference) => !oldWorldStructuralReferences.includes(reference))
        .map((reference) => reference.sprite)
        .sort(),
    )
    // The legacy collector indexes authored arrays. The editor identifies commands by
    // scene, entity and stage IDs. Keep the action path and all six target indices exact.
    const hall = canonical.scenes.findIndex((scene) => scene.id === 's130')
    const group = canonical.scenes[hall]?.entities.findIndex((entity) => entity.id === 'e2275')
    const indexed = `scenes[${hall}].entities[${group}].behaviors.auto.default.flow.stages[0].body`
    const named = 'scenes.s130.entities.e2275.behaviors.auto.default.flow.stages.initial.body'
    const danceCommands = worldSpriteActionEdges.filter((edge) => edge.where.startsWith(named))
    expect(danceCommands.map((edge) => edge.where).sort()).toEqual(
      Array.from({ length: 6 }, (_, i) => `${named}[${i}].action`),
    )
    expect(
      worldSpriteActionEdges
        .map((edge) => {
          if (
            edge.target.kind !== 'world-sprite-action' ||
            edge.relation.kind !== 'world-sprite-action-use'
          )
            throw new Error('预期世界精灵动作引用边')
          return `${edge.target.spriteId}\0${edge.target.actionId}\0${edge.where}`
        })
        .sort(),
    ).toEqual(
      collectSpriteActionReferences(currentContent)
        .map(
          ({ sprite, action, where }) => `${sprite}\0${action}\0${where.replace(indexed, named)}`,
        )
        .sort(),
    )
    const oldBattleSpriteReferences = collectBattleSpriteDefinitionReferences(currentContent)
    expect(
      battleSpriteEdges
        .filter((edge) => edge.source.owner.kind !== 'script-owner')
        .map((edge) => {
          if (edge.target.kind !== 'battle-sprite' || edge.relation.kind !== 'battle-sprite-use')
            throw new Error('预期战斗精灵引用边')
          return `${edge.target.id}\0${edge.relation.expectedProfile}\0${edge.where}`
        })
        .sort(),
    ).toEqual(
      oldBattleSpriteReferences
        .filter((reference) => !reference.site.startsWith('scene:'))
        .map(
          (reference) =>
            `${reference.battleSprite}\0${reference.expectedProfile}\0${reference.where}`,
        )
        .sort(),
    )
    expect(
      battleSpriteEdges
        .filter((edge) => edge.source.owner.kind === 'script-owner')
        .map((edge) => {
          if (edge.target.kind !== 'battle-sprite' || edge.relation.kind !== 'battle-sprite-use')
            throw new Error('预期战斗精灵引用边')
          return `${edge.target.id}\0${edge.relation.expectedProfile}`
        })
        .sort(),
    ).toEqual(
      oldBattleSpriteReferences
        .filter((reference) => reference.site.startsWith('scene:'))
        .map((reference) => `${reference.battleSprite}\0${reference.expectedProfile}`)
        .sort(),
    )
    const worldSpriteIds = new Set(oldWorldSpriteReferences.map((reference) => reference.sprite))
    expect(worldSpriteIds.size).toBe(574)
    expect(
      [...worldSpriteIds].reduce(
        (sum, id) => sum + index.referencesTo({ kind: 'world-sprite', id }).length,
        0,
      ),
    ).toBe(4_247)
    expect(new Set(oldBattleSpriteReferences.map((reference) => reference.battleSprite)).size).toBe(
      171,
    )
    expect(
      new Set(
        worldSpriteActionEdges.map((edge) =>
          edge.target.kind === 'world-sprite-action'
            ? `${edge.target.spriteId}\0${edge.target.actionId}`
            : '',
        ),
      ).size,
    ).toBe(37)
    expect(
      index.referencesTo({
        kind: 'world-sprite-action',
        spriteId: 'sprite-486',
        actionId: 'pal-auto-v1-2898ab1f6e18d521',
      }),
    ).toEqual([])
    expect(index.referencesTo({ kind: 'world-sprite', id: 'sprite-486' })).not.toEqual([])
  })

  test('preserves asset identities, restored portrait steps and optimized collector parity', () => {
    const { state, canonical, diagnostics, edges } = referenceContext()

    const assetEdges = edges.filter((edge) => edge.relation.kind === 'asset-use')
    // The shared inn ambush and retired enemy-485 dialogue account for the main asset changes.
    // Each of e536 and e540 loses three misplaced Li portraits and one dead-end reply.
    // Lin's room assignment (dlg.2999) reserves portrait space without drawing portrait 064.
    // The hillside and cave approach each have one call site per bird sound (079 and 067).
    // The shared sound loop drops four sites and e939 loses two portrait references.
    // Three music changes across s049, s059 and s064 add one reference overall.
    // The capital retires 2 music and 6 portrait references.
    // Floors s161–s163 add music.pal.038 and s154 retires ten portrait uses.
    // e3441 and e3647 drop four portraits. s201 adds a fallback battle theme.
    expect(assetEdges).toHaveLength(5_904)
    expect(
      assetEdges.find((edge) => edge.where === 'scenes[201].battleMusicStage.otherwise'),
    ).toMatchObject({
      relation: { kind: 'asset-use', expectedKind: 'music' },
      target: { kind: 'asset', id: 'music.pal.038' },
    })
    // Six explicit Asura hit sounds are now owned by the six hammer-trigger flows.
    expect(
      assetEdges
        .filter(
          (edge) =>
            edge.source.owner.kind === 'script-owner' &&
            edge.source.owner.owner.kind === 'entity-behavior' &&
            edge.source.owner.owner.sceneId === 's017' &&
            edge.source.owner.owner.behaviorId === 'break-with-hammer',
        )
        .map((edge) => [edge.target.kind === 'asset' ? edge.target.id : '', edge.where])
        .sort(),
    ).toEqual(
      ['e237', 'e238', 'e239', 'e240', 'e241', 'e242']
        .map((id) => [
          'sound.pal.262',
          `scenes.s017.entities.${id}.behaviors.trigger.break-with-hammer.flow.stages.initial.body[3].asset`,
        ])
        .sort(),
    )
    expect(
      assetEdges
        .filter((edge) => edge.locator.kind === 'script-owner')
        .map((edge) => edge.where)
        .sort(),
    ).toEqual([
      'scenes.s001.entities.e4.behaviors.trigger.default.flow.sound',
      'scenes.s016.entities.e233.behaviors.trigger.default.flow.sound',
      'scenes.s017.entities.e263.behaviors.trigger.default.flow.opening.sound',
      'scenes.s036.entities.e607.behaviors.trigger.default.flow.opening.sound',
    ])
    // The restored Xiulan/Ling'er follow-ups add one portrait each, and Anu's farewell
    // adds both speakers' portraits. Preserve exact canonical ownership and command paths.
    const restoredPortraitSteps = new Set([
      'fathers-chronic-illness',
      'urge-departure',
      'anu-farewell',
    ])
    expect(
      assetEdges
        .filter(
          (edge) =>
            edge.locator.kind === 'canonical-script' &&
            edge.locator.reference.locator.container.kind === 'step' &&
            restoredPortraitSteps.has(edge.locator.reference.locator.container.stepId),
        )
        .map((edge) => {
          if (
            edge.target.kind !== 'asset' ||
            edge.relation.kind !== 'asset-use' ||
            edge.source.owner.kind !== 'script-owner' ||
            edge.source.owner.owner.kind !== 'entity-behavior' ||
            edge.locator.kind !== 'canonical-script' ||
            edge.locator.reference.locator.container.kind !== 'step'
          )
            throw new Error('restored portrait requires an entity-owned canonical step')
          const owner = edge.source.owner.owner
          const locator = edge.locator.reference.locator
          expect(locator.owner).toEqual(owner)
          expect(edge.locator.reference.locator.container.section).toBe('body')
          return [
            owner.sceneId,
            owner.entityId,
            owner.channel,
            owner.behaviorId,
            edge.locator.reference.locator.container.stepId,
            locator.commandPath,
            edge.target.id,
            edge.relation.expectedKind,
          ]
        })
        .sort(),
    ).toEqual([
      [
        's008',
        'e177',
        'trigger',
        'legacy-002',
        'fathers-chronic-illness',
        '0',
        'portrait.pal.035',
        'portrait',
      ],
      [
        's020',
        'e342',
        'trigger',
        'legacy-001',
        'urge-departure',
        '0',
        'portrait.pal.011',
        'portrait',
      ],
      [
        's174',
        'e2875',
        'trigger',
        'legacy-003',
        'anu-farewell',
        '0',
        'portrait.pal.029',
        'portrait',
      ],
      [
        's174',
        'e2875',
        'trigger',
        'legacy-003',
        'anu-farewell',
        '2',
        'portrait.pal.082',
        'portrait',
      ],
    ])
    const baselineAssetReferences = collectEditorAssetReferences(state, canonical)
    const optimizedAssetReferences = diagnostics.assetSnapshot.references
    const assetReferenceIdentity = (reference: (typeof baselineAssetReferences)[number]): string =>
      JSON.stringify([reference.asset, reference.expectedKind, reference.origin, reference.site])
    expect(optimizedAssetReferences.map(assetReferenceIdentity).sort()).toEqual(
      baselineAssetReferences.map(assetReferenceIdentity).sort(),
    )
    const canonicalAssetOrigin = (
      origin: (typeof optimizedAssetReferences)[number]['origin'],
    ): boolean =>
      origin.kind === 'shared-script' ||
      origin.kind === 'scene-hook' ||
      (origin.kind === 'scene' && origin.section === 'entities') ||
      (origin.kind === 'item' && origin.section === 'commands')
    expect(
      assetEdges
        .filter((edge) => edge.source.owner.kind !== 'script-owner')
        .map((edge) => {
          if (edge.target.kind !== 'asset' || edge.relation.kind !== 'asset-use')
            throw new Error('预期资源引用边')
          return `${edge.target.id}\0${edge.relation.expectedKind}\0${edge.where}`
        })
        .sort(),
    ).toEqual(
      optimizedAssetReferences
        .filter((reference) => !canonicalAssetOrigin(reference.origin))
        .map((reference) => `${reference.asset}\0${reference.expectedKind}\0${reference.where}`)
        .sort(),
    )
    expect(
      assetEdges
        .filter((edge) => edge.source.owner.kind === 'script-owner')
        .map((edge) => {
          if (edge.target.kind !== 'asset' || edge.relation.kind !== 'asset-use')
            throw new Error('预期资源引用边')
          return `${edge.target.id}\0${edge.relation.expectedKind}`
        })
        .sort(),
    ).toEqual(
      optimizedAssetReferences
        .filter((reference) => canonicalAssetOrigin(reference.origin))
        .map((reference) => `${reference.asset}\0${reference.expectedKind}`)
        .sort(),
    )
  })

  test('preserves behavior, hook and parent-scene dependency locators', () => {
    const { edges, index } = referenceContext()

    // The inn ambush consolidation removes duplicate behavior selections. The s093
    // shared continuation and the direct s273 item route also retire old auto selections.
    // After the farewell walk, e425 returns to his existing patrol.
    // Four former auto selections give way to e624's two-step departure after control returns.
    // The broken room hook replaces four auto selections and three page bindings.
    // Changes in s048, s056, s058 and s064 remove eight selections and six page bindings.
    // The tower adds ten behavior selections overall and loses one page binding.
    // e3441 no longer selects the guard or the s206 entry hook. L29277
    // restarts e3475 once, with no dependency on the retired legacy address.
    expect(edges.filter((edge) => edge.relation.kind === 'behavior-reference')).toHaveLength(4_288)
    expect(
      edges
        .filter(
          (edge) =>
            edge.relation.kind === 'behavior-reference' &&
            edge.where.startsWith('scenes.s206.entities.e3476.behaviors.auto.legacy-003.'),
        )
        .map((edge) => edge.target),
    ).toEqual([
      {
        kind: 'entity-behavior',
        sceneId: 's206',
        entityId: 'e3475',
        channel: 'auto',
        behaviorId: 'default',
      },
    ])
    expect(
      index
        .referencesTo({
          kind: 'entity-behavior',
          sceneId: 's023',
          entityId: 'e425',
          channel: 'auto',
          behaviorId: 'default',
        })
        .filter(
          (edge) =>
            edge.relation.kind === 'behavior-reference' && edge.relation.use === 'select-behavior',
        )
        .map((edge) => edge.where),
    ).toEqual(['scenes.s023.entities.e425.behaviors.auto.legacy-001.flow.stages.initial.body[8]'])
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's273',
        entityId: 'e4724',
        channel: 'trigger',
        behaviorId: 'c8-f4bde04ce9f0',
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          where: 'items.292.use.effects[0].script.body[1]',
          relation: { kind: 'behavior-reference', use: 'select-behavior' },
        }),
      ]),
    )
    expect(
      edges
        .filter(
          (edge) =>
            edge.relation.kind === 'behavior-reference' &&
            edge.locator.kind === 'scene-page' &&
            edge.locator.sceneId === 's017' &&
            edge.target.kind === 'entity-behavior' &&
            edge.target.behaviorId === 'break-with-hammer',
        )
        .map((edge) => edge.where)
        .sort(),
    ).toEqual(
      ['e237', 'e238', 'e239', 'e240', 'e241', 'e242'].map(
        (id) => `scenes.s017.entities.${id}.pages.default.trigger`,
      ),
    )
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's019',
        entityId: 'e270',
        channel: 'auto',
        behaviorId: 'legacy-001',
      }),
    ).toEqual([])
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's005',
        entityId: 'e116',
        channel: 'auto',
        behaviorId: 'default',
      }),
    ).toEqual([])
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's001',
        entityId: 'e10',
        channel: 'auto',
        behaviorId: 'leave-bedroom',
      }),
    ).toMatchObject([
      {
        relation: { kind: 'behavior-reference', use: 'page-binding' },
        locator: {
          kind: 'scene-page',
          sceneId: 's001',
          entityId: 'e10',
          pageId: 'default',
          channel: 'auto',
        },
      },
    ])
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's004',
        entityId: 'e83',
        channel: 'trigger',
        behaviorId: 'report-aunt-illness',
      }),
    ).toMatchObject([
      {
        source: {
          owner: {
            kind: 'script-owner',
            owner: { kind: 'scene-hook', sceneId: 's004', slot: 'onEnter' },
          },
        },
        relation: { kind: 'behavior-reference' },
      },
    ])
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's001',
        entityId: 'e19',
        channel: 'auto',
        behaviorId: 'default',
      }),
    ).toEqual([])
    expect(
      index.referencesTo({
        kind: 'entity-behavior',
        sceneId: 's001',
        entityId: 'e20',
        channel: 'trigger',
        behaviorId: 'take-dishes',
      }),
    ).toMatchObject([
      {
        source: {
          owner: {
            kind: 'script-owner',
            owner: { kind: 'entity-behavior', sceneId: 's001', entityId: 'e19' },
          },
        },
        relation: { kind: 'behavior-reference' },
      },
    ])
    expect(
      edges
        .filter(
          (edge) =>
            edge.relation.kind === 'behavior-reference' &&
            edge.locator.kind === 'scene-page' &&
            edge.locator.sceneId === 's003' &&
            edge.locator.pageId === 'open',
        )
        .map((edge) => ({ target: edge.target, relation: edge.relation, locator: edge.locator })),
    ).toEqual(
      ['e70', 'e71', 'e73', 'e74'].map((entityId) => ({
        target: {
          kind: 'entity-behavior',
          sceneId: 's003',
          entityId,
          channel: 'trigger',
          behaviorId: 'default',
        },
        relation: { kind: 'behavior-reference', use: 'page-binding' },
        locator: {
          kind: 'scene-page',
          sceneId: 's003',
          entityId,
          pageId: 'open',
          channel: 'trigger',
        },
      })),
    )
    // Departure and ferry handoffs select entry variants. Three inn ambush entrances
    // each call the shared battle script.
    expect(edges.filter((edge) => edge.relation.kind === 'scene-hook-reference')).toHaveLength(299)
    expect(edges.filter((edge) => edge.relation.kind === 'script-reference')).toHaveLength(17)
    // The s005 return and s130 revisit restore their inherited selection. The s172 hook
    // disables both s182 slots. All three commands reference the parent scene.
    expect(
      edges
        .filter(
          (edge) =>
            edge.relation.kind === 'command-target' && edge.relation.use === 'select-scene-hooks',
        )
        .map((edge) => ({
          target: edge.target,
          where: edge.where,
          owner: edge.source.owner,
          locator: edge.locator,
          deletePolicy: edge.deletePolicy,
        })),
    ).toEqual([
      {
        target: { kind: 'scene', id: 's005' },
        where:
          'scenes.s005.hooks.onEnter.variants.return-with-linger.flow.stages.initial.body[0].scene',
        owner: {
          kind: 'script-owner',
          owner: {
            kind: 'scene-hook',
            sceneId: 's005',
            slot: 'onEnter',
            hookId: 'return-with-linger',
          },
        },
        locator: {
          kind: 'canonical-script',
          reference: {
            kind: 'command',
            path: 'scenes.s005.hooks.onEnter.variants.return-with-linger.flow.stages.initial.body[0]',
            locator: {
              kind: 'command',
              owner: {
                kind: 'scene-hook',
                sceneId: 's005',
                slot: 'onEnter',
                hookId: 'return-with-linger',
              },
              container: { kind: 'step', stepId: 'initial', section: 'body' },
              commandPath: '0',
            },
          },
        },
        deletePolicy: 'replace-suggest',
      },
      {
        target: { kind: 'scene', id: 's130' },
        where:
          'scenes.s130.hooks.onEnter.variants.revisit.flow.stages.initial.entry.prepare[2].scene',
        owner: {
          kind: 'script-owner',
          owner: { kind: 'scene-hook', sceneId: 's130', slot: 'onEnter', hookId: 'revisit' },
        },
        locator: {
          kind: 'canonical-script',
          reference: {
            kind: 'command',
            path: 'scenes.s130.hooks.onEnter.variants.revisit.flow.stages.initial.entry.prepare[2]',
            locator: {
              kind: 'command',
              owner: { kind: 'scene-hook', sceneId: 's130', slot: 'onEnter', hookId: 'revisit' },
              container: { kind: 'step', stepId: 'initial', section: 'prepare' },
              commandPath: '2',
            },
          },
        },
        deletePolicy: 'replace-suggest',
      },
      {
        target: { kind: 'scene', id: 's182' },
        where: 'scenes.s172.hooks.onEnter.variants.default.flow.stages.initial.body[0].scene',
        owner: {
          kind: 'script-owner',
          owner: { kind: 'scene-hook', sceneId: 's172', slot: 'onEnter', hookId: 'default' },
        },
        locator: {
          kind: 'canonical-script',
          reference: {
            kind: 'command',
            path: 'scenes.s172.hooks.onEnter.variants.default.flow.stages.initial.body[0]',
            locator: {
              kind: 'command',
              owner: { kind: 'scene-hook', sceneId: 's172', slot: 'onEnter', hookId: 'default' },
              container: { kind: 'step', stepId: 'initial', section: 'body' },
              commandPath: '0',
            },
          },
        },
        deletePolicy: 'replace-suggest',
      },
    ])
  })

  test('transports the compact reference snapshot through a fresh worker runtime', () => {
    const { state, canonical, diagnostics } = referenceContext()

    // Relative to the seventh-chapter snapshot, entity and behavior rows gain 34 and 9.
    // Entry, ambience, action and asset rows lose 1, 1, 1 and 7. Nine parent edges also enter.
    // Miao adds 15 external addresses and a battlefield. Eight actor, three
    // asset, two scene loads, one behavior and one hook reference go away.
    expect(diagnostics.projectReferences.rows).toHaveLength(25_545)
    expect(diagnostics.projectReferences.targetEdgeIds).toHaveLength(28_527)
    expect('targetKeys' in diagnostics.projectReferences).toBe(false)
    expect(diagnostics.projectReferences.sources.every((source) => !('key' in source))).toBe(true)
    expect(
      new TextEncoder().encode(JSON.stringify(diagnostics.projectReferences)).byteLength,
    ).toBeLessThanOrEqual(2_500_000)

    const request = {
      kind: 'init' as const,
      epoch: 1,
      jobId: 1,
      revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 },
      input: { state: editorDiagnosticState(state), canonical },
    }
    const reply = createEditorDerivedWorkerRuntime().handle(request)
    if (reply.kind !== 'ready') throw new Error(reply.message)
    expect(reply.data.projectReferences).toEqual(diagnostics.projectReferences)
    expect('entityAddressReferences' in reply.data).toBe(false)
    expect('sceneEntryReferences' in reply.data).toBe(false)
    expect('assetReferences' in reply.data).toBe(false)
    expect('worldVariableReferences' in reply.data).toBe(false)
    expect('canonicalBehaviorReferences' in reply.data).toBe(false)
    expect('canonicalSceneHookReferences' in reply.data).toBe(false)
  })
})
