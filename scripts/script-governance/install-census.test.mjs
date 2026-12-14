import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { tsImport } from 'tsx/esm/api'
import { buildCensus as buildInstallCensus } from './install-census.mjs'
import { indexSource, sourceSegment } from './install-source.mjs'

const { validateAuthorScenes } = await tsImport(
  '../../packages/content/src/validate-author.ts',
  import.meta.url,
)

function inspectFixtureCensus(input) {
  validateAuthorScenes(input.canonicalScenes)
  return buildInstallCensus(input)
}

const raw = (opcode, ...operands) => ({
  op: 'raw',
  opcode,
  operands: [...operands, 0, 0, 0].slice(0, 3),
})
const end = (extra = {}) => ({ op: 'end', ...extra })
const dialogue = (messageIndex) => ({
  op: 'showDialog',
  messageIndex,
  text: `line-${messageIndex}`,
})
const dialog = (...indices) => ({
  kind: 'dialog',
  cue: {
    identity: { kind: 'narration' },
    rows: indices.map((index) => ({ text: `dlg.${index}` })),
  },
})
const behavior = (body, extra = {}) => ({
  label: 'Fixture behavior',
  order: 0,
  flow: { kind: 'stages', initial: 'first', stages: [{ id: 'first', body, ...extra }] },
})
const position = () => ({ col: 2, row: 4, height: 0 })
const scene = (id, entities = []) => ({
  id,
  mapId: 'map-014',
  entry: { pos: position(), facing: 'down' },
  entities,
})
const entity = (id, trigger = {}) => ({
  id,
  pos: position(),
  sprite: 'sprite-31',
  behaviors: { trigger },
})
function censusFixture(commands, behaviors = { renamed: behavior([dialog(100)]) }) {
  return {
    events: { segments: [{ name: 'all', commands }] },
    sourceScenes: [{ sceneId: 10, eventObjects: [{ id: 191, triggerLabel: 'L_1' }] }],
    canonicalScenes: [scene('s010', [entity('e191', behaviors)])],
  }
}
const triggerInstallFixture = (owner = 192, target = 3) =>
  censusFixture([
    end(),
    raw(0x25, owner, target),
    end(),
    dialogue(100),
    end({ advance: true }),
    dialogue(101),
    end(),
  ])

test('confirmation refusal remains structurally reachable with its real caller owner', () => {
  const input = censusFixture([
    end(),
    raw(0x0a, 4),
    dialogue(101),
    end(),
    raw(0x25, 192, 6),
    end(),
    dialogue(100),
    end(),
  ])
  const source = indexSource(input.events, input.sourceScenes)
  const edge = inspectFixtureCensus(input).edges[0]
  assert.equal(edge.address, 4)
  assert.deepEqual(edge.callers, [{ root: 's010/e191/trigger', entry: 1, owner: 191 }])
  assert.equal(edge.rootReachability, 'structurally-reached-from-static-root')
  assert.equal(sourceSegment(source.commands, 1, 191).terminal.kind, 'nonlinear')
})

test('current loadScene.scene contributes its actual canonical scene token', () => {
  const input = censusFixture(
    [end(), raw(0x25, 192, 3), end(), { op: 'loadScene', sceneId: 22 }, end()],
    { current: behavior([{ kind: 'loadScene', scene: 's021' }]) },
  )
  input.canonicalScenes.push(scene('s021'))
  const row = inspectFixtureCensus(input).edges[0].bindings[0]
  assert.equal(row.status, 'mapped')
  assert.equal(row.behavior, 'current')
})

test('keeps every physical edge, including duplicates, no-op and clear', () => {
  const input = censusFixture([
    end(),
    raw(0x25, 192, 6),
    raw(0x25, 192, 6),
    raw(0x25, 0, 6),
    raw(0x24, 192, 0),
    end(),
    dialogue(100),
    end(),
  ])
  const report = inspectFixtureCensus(input)
  assert.equal(report.totals.rawEdges, 4)
  assert.equal(report.totals.uniqueNonzeroBindings, 1)
  assert.deepEqual(report.totals.byEffect, { clear: 1, install: 2, 'no-op': 1 })
  assert.deepEqual(
    report.edges.map((edge) => edge.address),
    [1, 2, 3, 4],
  )
  assert.deepEqual(
    report.edges.slice(0, 2).map((edge) => edge.bindings[0].behavior),
    ['renamed', 'renamed'],
  )
})

test('maps by explicit identity and unique body, never legacy number or array position', () => {
  const input = triggerInstallFixture()
  input.sourceScenes[0].eventObjects.unshift({ id: 700 })
  input.canonicalScenes[0].entities.unshift(entity('e700'))
  const edge = inspectFixtureCensus(input).edges[0]
  assert.equal(edge.status, 'mapped')
  assert.equal(edge.bindings[0].behavior, 'renamed')
  assert.equal(edge.bindings[0].entity, 'e191')
  assert.deepEqual(edge.bindings[0].missingSuccessorTokens, ['dialog:101'])
})

test('missing explicit source/canonical identities remain unknown', () => {
  const wrongOperand = inspectFixtureCensus(triggerInstallFixture(1)).edges[0]
  assert.equal(wrongOperand.status, 'unknown')
  const input = triggerInstallFixture()
  input.canonicalScenes[0].entities[0].id = 'e0'
  assert.equal(
    inspectFixtureCensus(input).edges[0].bindings[0].reason,
    'canonical-identity-not-found',
  )
})

test('self is resolved from each caller owner, not the source array or a default NPC', () => {
  const input = triggerInstallFixture(65535)
  input.sourceScenes[0].eventObjects.push({ id: 200, triggerLabel: 'L_1' })
  input.canonicalScenes[0].entities.push(entity('e200', { different: behavior([dialog(100)]) }))
  const edge = inspectFixtureCensus(input).edges[0]
  assert.equal(edge.status, 'multicontext')
  assert.deepEqual(edge.owners, [191, 200])
  assert.equal(edge.callers.length, 2)
  assert.equal(edge.bindings.length, 2)
})

test('scene/item self lacks a world owner even when its item id resembles an entity', () => {
  const input = triggerInstallFixture(65535)
  input.sourceScenes[0].eventObjects[0].triggerLabel = undefined
  input.sourceScenes[0].onEnterLabel = 'L_1'
  input.externalTables = [{ name: 'items', rows: [{ id: 191, scriptOnUse: 1 }] }]
  const edge = inspectFixtureCensus(input).edges[0]
  assert.equal(edge.status, 'unknown')
  assert.equal(edge.unknownSelfContext, true)
  assert.deepEqual(edge.owners, [])
})

test('a known self owner does not erase another unknown caller context', () => {
  const input = triggerInstallFixture(65535)
  input.sourceScenes[0].onEnterLabel = 'L_1'
  const edge = inspectFixtureCensus(input).edges[0]
  assert.equal(edge.status, 'unknown')
  assert.deepEqual(edge.owners, [191])
})

test('call override uses its own 1-based identity; 65535 is not self in call opcode', () => {
  for (const [operand, owner] of [
    [0, 191],
    [201, 200],
    [65535, null],
  ]) {
    const input = censusFixture([
      end(),
      raw(0x04, 4, operand),
      end(),
      end(),
      raw(0x25, 65535, 7),
      end(),
      end(),
      dialogue(100),
      end(),
    ])
    input.sourceScenes[0].eventObjects.push({ id: 200 })
    assert.equal(inspectFixtureCensus(input).edges[0].callers[0].owner, owner)
  }
})

test('duplicate canonical bodies and distinct source entries with identical bodies are ambiguous', () => {
  const input = triggerInstallFixture()
  input.canonicalScenes[0].entities[0].behaviors.trigger.copy = behavior([dialog(100)])
  assert.equal(inspectFixtureCensus(input).edges[0].status, 'multicontext')
  const sourceCollision = triggerInstallFixture()
  sourceCollision.events.segments[0].commands.push(raw(0x25, 192, 9), end(), dialogue(100), end())
  assert.equal(
    inspectFixtureCensus(sourceCollision).edges[0].bindings[0].reason,
    'source-target-body-collision',
  )
})

test('author edits are unmapped or protected, not converted into a missing-script verdict', () => {
  const input = triggerInstallFixture()
  input.canonicalScenes[0].entities[0].behaviors.trigger.renamed = behavior([dialog(999)])
  assert.equal(inspectFixtureCensus(input).edges[0].status, 'unknown')
  const protectedReport = inspectFixtureCensus({
    ...triggerInstallFixture(),
    protectedSceneIds: ['s010'],
  })
  assert.equal(protectedReport.edges[0].status, 'author-protected')
  assert.equal(protectedReport.totals.riskCandidates, 0)
})

test('unknown instruction or source branch cannot yield a confident simple-body match', () => {
  for (const command of [raw(0xffff, 0), raw(0x74, 5)]) {
    const input = triggerInstallFixture()
    input.events.segments[0].commands[4] = command
    assert.equal(inspectFixtureCensus(input).edges[0].status, 'unknown')
  }
})

test('successor content elsewhere never proves the installed cursor is fixed', () => {
  const input = triggerInstallFixture()
  input.canonicalScenes[0].entities[0].behaviors.trigger.other = behavior([dialog(101)])
  const report = inspectFixtureCensus(input)
  assert.equal(report.edges[0].bindings[0].risk, 'missing-successor-candidate')
  assert.equal(report.totals.alreadyFixed, 0)
  assert.equal(report.totals.provenMissing, 0)
  input.canonicalScenes[0].entities[0].behaviors.trigger.renamed.flow.stages.push({
    id: 'unreachable',
    body: [dialog(101)],
  })
  assert.equal(
    inspectFixtureCensus(input).edges[0].bindings[0].reason,
    'successor-content-present-cursor-not-proven',
  )
})

test('reward then source advance flags a risk even when the successor starts with a condition', () => {
  const input = censusFixture(
    [
      end(),
      raw(0x25, 192, 3),
      end(),
      { op: 'giveItem', itemId: 107, count: 0 },
      end({ advance: true }),
      raw(0x74, 8),
      dialogue(101),
      end(),
      end(),
    ],
    { reward: behavior([{ kind: 'giveItem', itemId: '107' }]) },
  )
  const binding = inspectFixtureCensus(input).edges[0].bindings[0]
  assert.equal(binding.risk, 'repeat-reward-candidate')
  assert.equal(binding.successor.terminal.kind, 'nonlinear')
})

test('recipe body mapping uses the shared lowerer while evidence hashes remain authored parameters', () => {
  const recipe = {
    label: 'Search',
    order: 0,
    flow: {
      kind: 'acquisition',
      recipe: 'builtin/item/search',
      stages: { available: { id: 'first' }, collected: { id: 'empty' } },
      rewards: [{ kind: 'item', itemId: '107', count: 1 }],
      notice: { kind: 'silent' },
      afterCollect: 'repeat',
      empty: {
        kind: 'custom',
        cue: { identity: { kind: 'narration' }, rows: [{ text: 'dlg.101' }] },
      },
    },
  }
  const input = censusFixture(
    [
      end(),
      raw(0x25, 192, 3),
      end(),
      { op: 'giveItem', itemId: 107, count: 0 },
      end({ advance: true }),
      dialogue(101),
      end(),
    ],
    { search: recipe },
  )
  input.canonicalItems = [
    { id: '107', name: 'item.107' },
    { id: '108', name: 'item.108' },
  ]
  const row = inspectFixtureCensus(input).edges[0].bindings[0]
  assert.equal(row.status, 'mapped')
  assert.equal(row.behaviorHash, createHash('sha256').update(JSON.stringify(recipe)).digest('hex'))
  assert.deepEqual(row.missingSuccessorTokens, [])
  assert.equal(row.reason, 'successor-content-present-cursor-not-proven')
  recipe.flow.rewards[0].itemId = '108'
  assert.equal(inspectFixtureCensus(input).edges[0].bindings[0].status, 'unknown')
})

test('missing successor dialogue does not imply a repeat reward after explicit completion or disabling', () => {
  const grant = { kind: 'giveItem', itemId: '107' }
  const behaviors = [
    behavior([grant], { next: { kind: 'complete' } }),
    behavior([grant, { kind: 'finishStep', next: { kind: 'complete' } }]),
    behavior([
      grant,
      {
        kind: 'selectEntityBehavior',
        channel: 'trigger',
        target: { scene: 's010', entity: 'e191' },
        selection: { kind: 'disabled' },
      },
    ]),
    behavior([grant]),
  ]
  const findings = behaviors.map((reward) => {
    const input = censusFixture(
      [
        end(),
        raw(0x25, 192, 3),
        end(),
        { op: 'giveItem', itemId: 107, count: 0 },
        end({ advance: true }),
        dialogue(101),
        end(),
      ],
      { reward },
    )
    const { risk, missingSuccessorTokens } = inspectFixtureCensus(input).edges[0].bindings[0]
    return { risk, missingSuccessorTokens }
  })
  assert.deepEqual(findings, [
    { risk: 'missing-successor-candidate', missingSuccessorTokens: ['dialog:101'] },
    { risk: 'missing-successor-candidate', missingSuccessorTokens: ['dialog:101'] },
    { risk: 'missing-successor-candidate', missingSuccessorTokens: ['dialog:101'] },
    { risk: 'repeat-reward-and-missing-successor', missingSuccessorTokens: ['dialog:101'] },
  ])
})

test('source and author explicit successor handoff is separate from missing-successor risks', () => {
  const input = censusFixture(
    [
      end(),
      raw(0x25, 192, 3),
      end(),
      dialogue(100),
      raw(0x25, 192, 6),
      end({ advance: true }),
      dialogue(101),
      end(),
    ],
    {
      first: behavior([
        dialog(100),
        {
          kind: 'selectEntityBehavior',
          target: { scene: 's010', entity: 'e191' },
          channel: 'trigger',
          selection: { kind: 'use', value: 'second' },
        },
      ]),
      second: behavior([dialog(101)]),
    },
  )
  const report = inspectFixtureCensus(input)
  const binding = report.edges[0].bindings[0]
  assert.equal(binding.risk, undefined)
  assert.equal(binding.reviewType, 'selection-handoff')
  assert.equal(binding.handoffBehavior, 'second')
  assert.equal(report.totals.alreadyFixed, 0)
  assert.equal(report.totals.handoffReviewCases, 1)
  input.canonicalScenes[0].entities[0].behaviors.trigger.second = behavior([dialog(999)])
  assert.equal(inspectFixtureCensus(input).edges[0].bindings[0].risk, 'missing-successor-candidate')
})

test('an install cycle is reached only when one of its callers has a reachable entry', () => {
  const input = censusFixture([
    end(),
    raw(0x25, 192, 4),
    end(),
    end(),
    raw(0x25, 192, 7),
    end(),
    end(),
    raw(0x25, 192, 4),
    end(),
    raw(0x25, 192, 11),
    end(),
    raw(0x25, 192, 9),
    end(),
    raw(0x25, 192, 4),
    end(),
  ])
  assert.deepEqual(
    inspectFixtureCensus(input).edges.map(({ address, rootReachability }) => [
      address,
      rootReachability,
    ]),
    [
      [1, 'structurally-reached-from-static-root'],
      [4, 'structurally-reached-via-dynamic-install'],
      [7, 'structurally-reached-via-dynamic-install'],
      [9, 'unproven-dynamic-root'],
      [11, 'unproven-dynamic-root'],
      [13, 'not-observed-in-modeled-roots'],
    ],
  )
})

test('scene hooks expose a caller only when the opcode names a destination scene', () => {
  const inputsFor = (destination) =>
    censusFixture([
      end(),
      raw(0x6d, destination, 3),
      end(),
      raw(0x25, 65535, 5),
      end(),
      dialogue(100),
      end(),
    ])
  const actual = inspectFixtureCensus(inputsFor(11)).edges[0]
  assert.deepEqual(actual.callers, [{ root: 'scene-hook@1:3', entry: 3, owner: null }])
  assert.equal(actual.rootReachability, 'structurally-reached-via-dynamic-install')

  const noOp = inspectFixtureCensus(inputsFor(0)).edges[0]
  assert.deepEqual(noOp.callers, [])
  assert.equal(noOp.rootReachability, 'not-observed-in-modeled-roots')
})

test('a frame change in another scene cannot match the same local entity ID', () => {
  const frame = { kind: 'setEntityFrame', target: { scene: 's010', entity: 'e191' }, frame: 4 }
  const input = censusFixture([end(), raw(0x25, 192, 3), end(), raw(0x14, 4), end()], {
    pose: behavior([frame]),
  })
  input.canonicalScenes.push(scene('s011', [entity('e191')]))
  assert.equal(inspectFixtureCensus(input).edges[0].bindings[0].behavior, 'pose')

  frame.target.scene = 's011'
  const binding = inspectFixtureCensus(input).edges[0].bindings[0]
  assert.equal(binding.status, 'unknown')
  assert.equal(binding.reason, 'author-body-different-or-unmapped')
  assert.deepEqual(binding.candidates, [])
})

test('invalid global addresses and duplicate source IDs fail closed', () => {
  const input = triggerInstallFixture()
  input.events.segments[0].commands[3].label = 'L_99'
  assert.throws(() => indexSource(input.events, input.sourceScenes), /address mismatch/)
  delete input.events.segments[0].commands[3].label
  input.sourceScenes[0].eventObjects.push({ id: 191 })
  assert.throws(() => indexSource(input.events, input.sourceScenes), /duplicate explicit/)
})

test('report carries hashes and token IDs but no dialogue plaintext; inputs are unchanged', () => {
  const input = triggerInstallFixture()
  const before = JSON.stringify(input)
  const report = inspectFixtureCensus(input)
  assert.equal(JSON.stringify(input), before)
  assert.match(report.inputHashes.events, /^[a-f0-9]{64}$/)
  assert.ok(!JSON.stringify(report).includes('line-100'))
})

test('real corpus inventory can be reproduced without an archived converter', async (context) => {
  let input
  try {
    input = JSON.parse(
      await readFile(new URL('../../data/extracted/events/all.json', import.meta.url), 'utf8'),
    )
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    context.skip('Original extracted input is optional; synthetic safety tests still run')
    return
  }
  const source = indexSource(input, [])
  // The current extraction is versioned; faithful source audits retain the original size.
  // Both corpora have the same 639 physical script-installation edges.
  const correction = JSON.parse(
    await readFile(
      new URL('../../data/extracted/script-corrections.json', import.meta.url),
      'utf8',
    ),
  )
  assert.equal(
    correction.source.sha256,
    'ce448a90c9797648eea315fe589b2bd434139ffc423bf0a5954dae6f4c8b4756',
  )
  assert.ok(correction.mode === 'faithful' || correction.mode === 'corrected')
  assert.equal(correction.version, correction.mode === 'corrected' ? 'pal-win-2' : null)
  assert.equal(source.commands.length, correction.mode === 'corrected' ? 43522 : 43503)
  assert.equal(source.edges.length, 639)
  assert.equal(source.edges.filter((edge) => edge.effect === 'no-op').length, 6)
  assert.equal(source.edges.filter((edge) => edge.effect === 'clear').length, 53)
  assert.equal(source.edges.filter((edge) => edge.operand === 65535).length, 48)
})
