import { describe, expect, test } from 'vitest'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
  createProjectReferenceSource,
  defaultProjectReferenceSourceLabel,
  type ProjectReferenceEdgeInput,
  type ProjectReferenceSourceOwner,
  type ProjectReferenceTarget,
  projectReferenceSourceSceneId,
  projectReferenceTargetKey,
} from './project-reference.js'

const unavailable = { kind: 'unavailable', reason: '只读来源' } as const

function edge(
  target: ProjectReferenceTarget,
  options: Partial<ProjectReferenceEdgeInput> = {},
): ProjectReferenceEdgeInput {
  return {
    target,
    source: createProjectReferenceSource({ kind: 'scene', id: 'source' }, '来源场景', {
      deletedWith: [{ kind: 'scene', id: 'source' }],
    }),
    relation: { kind: 'command-target', use: 'load-scene' },
    where: 'scenes.source.command.scene',
    locator: unavailable,
    deletePolicy: 'block',
    ...options,
  }
}

describe('project reference snapshot', () => {
  test('interns repeated edges and orders distinct target rows before checking source identity', () => {
    const first = edge({ kind: 'scene', id: 'target' })
    const duplicate = structuredClone(first)
    const other = edge({ kind: 'scene', id: 'another-target' }, { where: 'scenes.source.other' })
    const snapshot = buildProjectReferenceSnapshot([duplicate, first, other])
    expect(snapshot.rows).toHaveLength(2)
    expect(snapshot.sources).toHaveLength(1)
    expect(snapshot.targets).toEqual([
      [2, 'another-target'],
      [2, 'target'],
    ])

    expect(() =>
      buildProjectReferenceSnapshot([
        first,
        {
          ...edge({ kind: 'scene', id: 'other' }),
          source: { ...first.source, label: '冲突显示名' },
        },
      ]),
    ).toThrow(/定义不一致/)
    expect(() =>
      buildProjectReferenceSnapshot([
        { ...first, source: { ...first.source, key: 'display-derived-or-random' } },
      ]),
    ).toThrow(/不是 owner\/section 的稳定派生 key/)
  })

  test('keeps arbitrary action ids collision-free while interning relation rows', () => {
    const first = edge(
      { kind: 'world-sprite-action', spriteId: 'sprite', actionId: 'a:b' },
      {
        relation: { kind: 'world-sprite-action-use', actionId: 'a:b' },
        where: 'first',
      },
    )
    const second = edge(
      { kind: 'world-sprite-action', spriteId: 'sprite', actionId: 'a-b' },
      {
        relation: { kind: 'world-sprite-action-use', actionId: 'a-b' },
        where: 'second',
      },
    )
    const snapshot = buildProjectReferenceSnapshot([first, second])
    expect(snapshot.relations).toEqual([
      { kind: 'world-sprite-action-use', actionId: 'a:b' },
      { kind: 'world-sprite-action-use', actionId: 'a-b' },
    ])
  })

  test('omits derived source/target keys and interns repeated detail without changing decoded edges', () => {
    const source = createProjectReferenceSource({ kind: 'scene', id: 'source' }, '来源场景', {
      section: 'battle-data',
      deletedWith: [{ kind: 'scene', id: 'source' }],
    })
    const snapshot = buildProjectReferenceSnapshot([
      edge({ kind: 'skill', id: 'one' }, { source, where: 'source.one', detail: '重复说明' }),
      edge({ kind: 'skill', id: 'two' }, { source, where: 'source.two', detail: '重复说明' }),
    ])
    expect('targetKeys' in snapshot).toBe(false)
    expect(snapshot.sources[0]?.[0]).toEqual([2, 'source'])
    expect(snapshot.sources[0]?.[4]).toBe('source.')
    expect(snapshot.whereSuffixes).toEqual(['one', 'two'])
    expect(snapshot.rows.map((row) => row[4])).toEqual([0, 1])
    expect('deletionTargets' in snapshot).toBe(false)
    expect(snapshot.targets).not.toContainEqual([2, 'source'])
    expect(snapshot.details).toEqual(['重复说明'])
    expect(snapshot.rows.map((row) => row[5])).toEqual([0, 0])
    const decoded = createProjectReferenceIndex(snapshot).allReferences()
    expect(decoded.map((reference) => reference.detail)).toEqual(['重复说明', '重复说明'])
    expect(decoded.map((reference) => reference.where)).toEqual(['source.one', 'source.two'])
    expect(decoded.every((reference) => reference.source.key === source.key)).toBe(true)
  })

  test('compact locators preserve owner, container and a canonical path distinct from where', () => {
    const commandLocator = {
      kind: 'command',
      owner: { kind: 'shared-script', scriptId: 'shared/test' },
      container: { kind: 'body' },
      commandPath: '0',
    } as const
    const canonicalSource = createProjectReferenceSource(
      { kind: 'script-owner', owner: commandLocator.owner },
      '共享脚本 shared/test',
      { deletedWith: [{ kind: 'shared-script', id: 'shared/test' }] },
    )
    const inputs: ProjectReferenceEdgeInput[] = [
      edge(
        { kind: 'skill', id: 'exact' },
        {
          source: canonicalSource,
          where: 'shared.test.body[0].skill',
          locator: {
            kind: 'canonical-script',
            reference: {
              kind: 'command',
              path: 'shared.test.body[0].skill',
              locator: commandLocator,
            },
          },
        },
      ),
      edge(
        { kind: 'skill', id: 'root-path' },
        {
          source: canonicalSource,
          where: 'shared.test.body[0].skill',
          locator: {
            kind: 'canonical-script',
            reference: { kind: 'command', path: 'shared.test.body[0]', locator: commandLocator },
          },
        },
      ),
      edge(
        { kind: 'actor', id: 'object' },
        {
          where: 'object',
          locator: {
            kind: 'object',
            object: { kind: 'actor', id: 'object' },
            section: 'relationships',
          },
        },
      ),
      edge(
        { kind: 'actor', id: 'owner' },
        {
          where: 'owner',
          locator: {
            kind: 'script-owner',
            owner: {
              kind: 'entity-behavior',
              sceneId: 'scene',
              entityId: 'entity',
              channel: 'trigger',
              behaviorId: 'default',
            },
          },
        },
      ),
      edge(
        { kind: 'world-sprite-action', spriteId: 'sprite', actionId: 'idle' },
        {
          where: 'page',
          locator: { kind: 'scene-page', sceneId: 'scene', entityId: 'entity', pageId: 'page' },
        },
      ),
      edge(
        { kind: 'actor', id: 'nul-one' },
        {
          where: 'nul-one',
          locator: {
            kind: 'object',
            object: { kind: 'entity', sceneId: 'a\0b', entityId: 'c' },
          },
        },
      ),
      edge(
        { kind: 'actor', id: 'nul-two' },
        {
          where: 'nul-two',
          locator: {
            kind: 'object',
            object: { kind: 'entity', sceneId: 'a', entityId: 'b\0c' },
          },
        },
      ),
      edge({ kind: 'actor', id: 'readonly' }, { where: 'readonly', locator: unavailable }),
    ]
    const snapshot = buildProjectReferenceSnapshot(inputs)
    const canonicalLocators = snapshot.locators.filter((locator) => locator[0] === 1)
    expect(canonicalLocators.map((locator) => locator.length)).toEqual([3, 4])
    expect(
      createProjectReferenceIndex(snapshot)
        .allReferences()
        .map((reference) => reference.locator),
    ).toEqual(inputs.map((input) => input.locator))
  })

  test('compact source sentinel preserves an explicit empty label', () => {
    const source = createProjectReferenceSource({ kind: 'scene', id: 'source' }, '')
    const index = createProjectReferenceIndex(
      buildProjectReferenceSnapshot([
        edge({ kind: 'scene', id: 'target' }, { source, where: 'empty-label' }),
      ]),
    )

    expect(index.allReferences()[0]?.source.label).toBe('')
  })
})

const owners: ProjectReferenceSourceOwner[] = [
  { kind: 'world-sprite-action', spriteId: 'same', actionId: 'idle' },
  {
    kind: 'script-owner',
    owner: { kind: 'item-private-script', itemId: 'item', ability: 'use', scriptId: 'use' },
  },
  {
    kind: 'script-owner',
    owner: { kind: 'entity-hostile-on-lose', sceneId: 'scene', entityId: 'enemy' },
  },
  {
    kind: 'script-owner',
    owner: { kind: 'scene-hook', sceneId: 'scene', slot: 'onTeleport', hookId: 'entry' },
  },
]
const targets: ProjectReferenceTarget[] = [
  {
    kind: 'entity-behavior',
    sceneId: 'scene',
    entityId: 'enemy',
    channel: 'auto',
    behaviorId: 'same',
  },
  { kind: 'scene-hook', sceneId: 'scene', slot: 'onTeleport', hookId: 'same' },
  { kind: 'world-sprite-action', spriteId: 'same', actionId: 'idle' },
]
function edges(): ProjectReferenceEdgeInput[] {
  return owners.map((owner, index) => ({
    target: targets[index % targets.length]!,
    source: createProjectReferenceSource(owner, defaultProjectReferenceSourceLabel(owner)),
    relation: { kind: 'entity-address' },
    where: `owner.${index}.target`,
    locator: { kind: 'unavailable', reason: 'static reference' },
    deletePolicy: 'block',
  }))
}
test('composite script and sprite owners round-trip independently despite reused display IDs', () => {
  const input = edges()
  const before = structuredClone(input)
  const index = createProjectReferenceIndex(buildProjectReferenceSnapshot(input))
  expect(index.allReferences().map(({ id: _id, ...edge }) => edge)).toEqual(input)
  expect(owners.map(projectReferenceSourceSceneId)).toEqual([
    undefined,
    undefined,
    'scene',
    'scene',
  ])
  expect(input).toEqual(before)
})
test.each([
  'length',
  'tail',
] as const)('invalid snapshot target offset %s fails at the public index boundary', (axis) => {
  const snapshot = buildProjectReferenceSnapshot(edges())
  const before = structuredClone(snapshot)
  const invalid = {
    ...snapshot,
    targetOffsets:
      axis === 'length'
        ? snapshot.targetOffsets.slice(1)
        : [...snapshot.targetOffsets.slice(0, -1), snapshot.targetEdgeIds.length + 1],
  }
  expect(() => createProjectReferenceIndex(invalid)).toThrow(
    axis === 'length' ? 'targetOffsets 长度不匹配' : 'targetOffsets 尾界不匹配',
  )
  expect(snapshot).toEqual(before)
})
test('custom deletion targets decode in stable order without mutating the supplied source', () => {
  const input = edges()
  const first = input[0]!
  const keys = [
    projectReferenceTargetKey({ kind: 'scene', id: 'z' }),
    projectReferenceTargetKey({ kind: 'scene', id: 'a' }),
  ]
  first.source = { ...first.source, deletedWith: keys }
  const before = structuredClone(input)
  const index = createProjectReferenceIndex(buildProjectReferenceSnapshot(input))
  expect(index.allReferences().at(0)?.source.deletedWith).toEqual([keys[1], keys[0]])
  expect(
    index.deletionScopeFor([{ kind: 'scene', id: 'a' }]).removedSourceKeys.has(first.source.key),
  ).toBe(true)
  expect(input).toEqual(before)
})
