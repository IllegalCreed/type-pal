import type { AuthorCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import repairReceipt from '../../../docs/testing/archive/legacy/batches/script-governance/successor-repairs.json' with {
  type: 'json',
}
import locale from '../../../projects/pal/content/locale.json' with { type: 'json' }
import { sha256Bytes } from './hash.js'
import { palAuthorScenes, palScene } from './pal-scene-fixture.js'

test('restored rows retain their original text and NPC identity', () => {
  expect(locale).toHaveProperty(['dlg.719'], '还想要抓那些药方？')
  expect(locale).toHaveProperty(['dlg.1245'], '好～真是孝顺的好孩子啊．．')
  for (const [sceneId, entityId, speaker] of [
    ['s010', 'e191', 'spk.洪大夫'],
    ['s008', 'e180', 'spk.老王'],
  ] as const) {
    const behavior = palScene(sceneId).entities.find((entity) => entity.id === entityId)?.behaviors
      ?.trigger?.['legacy-001']
    if (!behavior || behavior.flow.kind !== 'stages') throw new Error('expected ordinary steps')
    expect(behavior.label).not.toMatch(/^触发行为 /)
    expect(behavior.flow.stages).toHaveLength(2)
    expect(behavior.flow.stages.every((stage) => Boolean(stage.label?.trim()))).toBe(true)
    const check = (commands: (typeof behavior.flow.stages)[number]['body']): void => {
      for (const command of commands) {
        if (command.kind === 'dialog') expect(command.cue.speaker).toBe(speaker)
        if (command.kind === 'branch') {
          check(command.then)
          if (command.else) check(command.else)
        }
      }
    }
    for (const stage of behavior.flow.stages) check(stage.body)
  }
})

function originalOpening(binding: (typeof repairReceipt.bindings)[number], body: AuthorCommand[]) {
  // 先逐项断言后来增加的朝向、站姿和对白位置，再在副本上还原首段。
  const historicalBody = structuredClone(body)
  const target = { scene: binding.scene, entity: binding.entity }
  const facing = { kind: 'faceEntityToParty', target }
  const idle = { kind: 'setEntityFrame', target, frame: 0 }
  if (
    binding.behavior === 'legacy-001' &&
    ((binding.scene === 's010' && binding.entity === 'e191') ||
      (binding.scene === 's035' && binding.entity === 'e591'))
  ) {
    expect(historicalBody.splice(0, 3)).toEqual([{ kind: 'takeEntity', target }, facing, idle])
    const greeting = historicalBody[0]
    if (greeting?.kind !== 'dialog') throw new Error('missing opening dialogue')
    expect(greeting.cue.slot).toBe('top')
    delete greeting.cue.slot
  }
  if (binding.scene === 's008' && binding.entity === 'e176' && binding.behavior === 'legacy-004') {
    expect(historicalBody.splice(0, 2)).toEqual([facing, idle])
  }
  if (binding.scene === 's050' && binding.entity === 'e844' && binding.behavior === 'legacy-001') {
    // L11053 骆员外初次问答的 4015 / 4016 共用上栏，词条与说话人仍由原摘要校验。
    expect(binding.sourceEntry).toBe(11053)
    const greeting = historicalBody[0]
    if (greeting?.kind !== 'dialog') throw new Error('missing Luo greeting')
    expect(greeting.cue.slot).toBe('top')
    delete greeting.cue.slot
  }
  return historicalBody
}

test('18 段起始正文与 28 个新增词条匹配迁移来源', async () => {
  const sha256 = (text: string) => sha256Bytes(new TextEncoder().encode(text))
  expect(repairReceipt.bindings).toHaveLength(18)
  expect(
    new Set(repairReceipt.bindings.map((b) => [b.scene, b.entity, b.behavior].join('/'))).size,
  ).toBe(18)
  expect(new Set(repairReceipt.localeAdditions.map((e) => e.key)).size).toBe(28)
  for (const binding of repairReceipt.bindings) {
    const behavior = palAuthorScenes
      .find((candidate) => candidate.id === binding.scene)
      ?.entities.find((candidate) => candidate.id === binding.entity)?.behaviors?.trigger?.[
      binding.behavior
    ]
    if (!behavior || behavior.flow.kind !== 'stages') throw new Error('missing repaired behavior')
    const first = behavior.flow.stages[0]
    if (!first) throw new Error('missing repaired first step')
    expect(first.id).toBe('initial')
    const historicalBody = originalOpening(binding, first.body)
    expect(await sha256(JSON.stringify(historicalBody))).toBe(binding.firstBodySha256)
    expect(behavior.label).toBe(binding.behaviorLabel)
    expect(behavior.flow.stages.every((stage) => Boolean(stage.label?.trim()))).toBe(true)
  }
  expect(repairReceipt.localeAdditions).toHaveLength(28)
  const texts = new Map(Object.entries(locale))
  for (const entry of repairReceipt.localeAdditions) {
    const text = texts.get(entry.key)
    if (text === undefined) throw new Error(`missing restored locale ${entry.key}`)
    expect(await sha256(text)).toBe(entry.textSha256)
  }
})
