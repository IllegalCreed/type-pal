import { checkAuthorScriptLibrary, type WorldVariableRegistryV1 } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { collectCanonicalScriptCommandVisits, type ScriptEditorState } from './script-editor.js'
import {
  collectWorldVariableReferencesV1FromVisits,
  collectWorldVariableRegistryIssuesV1,
} from './world-variable-references.js'

function collectReferences(state: ScriptEditorState) {
  return collectWorldVariableReferencesV1FromVisits(
    state,
    collectCanonicalScriptCommandVisits(state),
  )
}

function state(): ScriptEditorState {
  return {
    scenes: [
      {
        id: 'scene-a',
        mapId: 'map-a',
        entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
        hooks: {
          onEnter: {
            initial: 'main',
            variants: {
              main: {
                label: '进场',
                order: 0,
                flow: {
                  kind: 'stages',
                  initial: 'start',
                  stages: [
                    {
                      id: 'start',
                      label: '开始',
                      body: [
                        {
                          kind: 'branch',
                          cond: {
                            kind: 'all',
                            of: [
                              { kind: 'flag', flag: 'quest.open', is: true },
                              {
                                kind: 'not',
                                cond: { kind: 'var', var: 'score', op: '>=', value: 2 },
                              },
                            ],
                          },
                          then: [{ kind: 'setVar', var: 'score', value: 3 }],
                        },
                        {
                          kind: 'branch',
                          cond: { kind: 'flag', flag: 'transition.ready', is: true },
                          then: [{ kind: 'finishStep', next: { kind: 'stay' } }],
                          else: [{ kind: 'finishStep', next: { kind: 'stage', stage: 'start' } }],
                        },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
        entities: [
          {
            id: 'enemy-a',
            zone: true,
            pos: { col: 0, row: 0, height: 0 },
            hostile: {
              enemyTeamId: 'team-a',
              onLose: [{ kind: 'setFlag', flag: 'lost', value: true }],
              onVictory: { kind: 'remove' },
              onPlayerFlee: { kind: 'remain' },
            },
            behaviors: {
              trigger: {
                talk: {
                  label: '交互',
                  order: 0,
                  flow: {
                    kind: 'stages',
                    initial: 'start',
                    stages: [{ id: 'start', body: [{ kind: 'addVar', var: 'score', delta: 1 }] }],
                  },
                },
              },
            },
          },
        ],
      },
    ],
    items: [
      {
        id: 'item-a',
        name: 'item-a',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'itemPrivateScript',
              script: { id: 'use', body: [{ kind: 'setFlag', flag: 'used.item', value: true }] },
            },
          ],
        },
      },
    ],
    sharedScripts: {
      shared: {
        name: '共享',
        self: 'none',
        body: [
          { kind: 'setVar', var: 'shared.value', value: 1 },
          { kind: 'setFlag', flag: 'sys:screenWave', value: true },
        ],
      },
    },
  }
}

describe('world variable canonical references', () => {
  test('covers nested conditions, transitions and every canonical owner while filtering sys:', () => {
    const index = collectReferences(state())
    expect(index.all.map((reference) => reference.id).sort()).toEqual(
      [
        'quest.open',
        'score',
        'score',
        'transition.ready',
        'score',
        'lost',
        'used.item',
        'shared.value',
      ].sort(),
    )
    expect(index.byId.has('sys:screenWave')).toBe(false)
    expect(new Set(index.all.map((reference) => reference.owner.kind))).toEqual(
      new Set([
        'scene-hook',
        'entity-behavior',
        'entity-hostile-on-lose',
        'item-private-script',
        'shared-script',
      ]),
    )
    expect(index.byId.get('transition.ready')?.[0]?.reference).toBeDefined()
    expect(index.byId.get('quest.open')?.[0]?.reference).toBeDefined()
    expect(index.byId.get('lost')?.[0]).toMatchObject({
      ownerLabel: '场景 scene-a · 实体 enemy-a · 战败处理',
      sourceLabel: 'scene-a/enemy-a/onLose',
      access: 'write',
    })
  })

  test('conflicting flag and number uses take precedence over declaration checks', () => {
    const conflict = state()
    conflict.sharedScripts.shared!.body.push({ kind: 'setFlag', flag: 'score', value: true })
    const index = collectReferences(conflict)
    expect(
      collectWorldVariableRegistryIssuesV1({}, index).filter(({ id }) => id === 'score'),
    ).toEqual([
      {
        code: 'kind-conflict',
        id: 'score',
        message: '变量 "score" 同时按开关与数值使用',
        path: 'scenes.scene-a.entities.enemy-a.behaviors.trigger.talk.flow.stages.start.body[0].var',
      },
    ])
  })
})

function sharedReadsAndWrites(): ScriptEditorState {
  const state: ScriptEditorState = {
    scenes: [],
    items: [],
    sharedScripts: {
      entry: {
        name: 'Entry',
        self: 'none',
        body: [
          { kind: 'addVar', var: 'score', delta: -2 },
          { kind: 'addVar', var: 'score', delta: 0 },
          {
            kind: 'branch',
            cond: {
              kind: 'any',
              of: [
                { kind: 'flag', flag: 'open', is: false },
                { kind: 'not', cond: { kind: 'var', var: 'score', op: '<', value: 1 } },
              ],
            },
            then: [{ kind: 'setFlag', flag: 'open', value: true }],
          },
        ],
      },
    },
  }
  checkAuthorScriptLibrary(state.sharedScripts)
  return state
}
test('negative and zero writes retain exact details and nested reads keep command navigation locators', () => {
  const input = sharedReadsAndWrites()
  const before = structuredClone(input)
  const index = collectReferences(input)
  expect(
    index.all.map(({ id, kind, access, detail, path }) => ({ id, kind, access, detail, path })),
  ).toEqual([
    {
      id: 'score',
      kind: 'number',
      access: 'write',
      detail: '= -2',
      path: 'sharedScripts.entry.body[0].var',
    },
    {
      id: 'score',
      kind: 'number',
      access: 'write',
      detail: '+= 0',
      path: 'sharedScripts.entry.body[1].var',
    },
    {
      id: 'open',
      kind: 'flag',
      access: 'read',
      detail: 'is false',
      path: 'sharedScripts.entry.body[2].cond.any[0]',
    },
    {
      id: 'score',
      kind: 'number',
      access: 'read',
      detail: '< 1',
      path: 'sharedScripts.entry.body[2].cond.any[1].not',
    },
    {
      id: 'open',
      kind: 'flag',
      access: 'write',
      detail: '= true',
      path: 'sharedScripts.entry.body[2].then[0].flag',
    },
  ])
  expect(index.all.map((entry) => entry.reference?.kind)).toEqual([
    'command',
    'command',
    'command',
    'command',
    'command',
  ])
  expect(index.byId.get('score')).toEqual([index.all[0], index.all[1], index.all[3]])
  expect(input).toEqual(before)
})
test('registry diagnostics return exact mismatch/undeclared records without changing caller data', () => {
  const input = sharedReadsAndWrites()
  const index = collectReferences(input)
  const registry: WorldVariableRegistryV1 = {
    score: { kind: 'flag', name: 'Wrong', description: '', initial: false },
  }
  const before = structuredClone({ input, registry })
  expect(collectWorldVariableRegistryIssuesV1(registry, index)).toEqual([
    {
      code: 'kind-mismatch',
      id: 'score',
      message: '变量 "score" 定义为 flag，脚本按 number 使用',
      path: 'sharedScripts.entry.body[0].var',
    },
    {
      code: 'undeclared',
      id: 'open',
      message: '变量 "open" 未在 worldVariables 登记',
      path: 'sharedScripts.entry.body[2].cond.any[0]',
    },
  ])
  const declared: WorldVariableRegistryV1 = {
    score: { kind: 'number', name: 'Score', description: '', initial: 0 },
    open: { kind: 'flag', name: 'Open', description: '', initial: false },
  }
  expect(collectWorldVariableRegistryIssuesV1(declared, index)).toEqual([])
  expect({ input, registry }).toEqual(before)
})
