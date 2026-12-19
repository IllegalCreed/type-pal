import { validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import opening from '../../../projects/pal/content/scenes/s000.json' with { type: 'json' }
import room from '../../../projects/pal/content/scenes/s001.json' with { type: 'json' }
import inn from '../../../projects/pal/content/scenes/s003.json' with { type: 'json' }

const scenes = validateAuthorScenes([opening, room, inn])

test.each([
  ['e59', '接待结束：苗人头领进房', '走到房门，切换房内头领'],
  ['e60', '接待结束：苗人随从开门进房', '开门进房，切换房内随从'],
  ['e61', '接待结束：苗人随从跟随进房', '跟随进房，切换房内随从'],
])('%s room entry has a plot name on its existing stable behavior and step', (id, name, stepName) => {
  const behavior = scenes[2]!.entities.find((entity) => entity.id === id)!.behaviors!.auto![
    'legacy-003'
  ]!
  expect(behavior.label).toBe(name)
  expect(behavior.order).toBe(3)
  if (behavior.flow.kind !== 'stages') throw new Error('expected one room-entry step')
  expect(behavior.flow.initial).toBe('initial')
  expect(behavior.flow.stages).toHaveLength(1)
  expect(behavior.flow.stages[0]).toMatchObject({
    id: 'initial',
    label: stepName,
    next: { kind: 'complete' },
  })
})

test('开场和客栈唤醒的入场步骤指向各自的剧情', () => {
  const labels = scenes.slice(0, 2).map((scene) => {
    const flow = scene.hooks!.onEnter!.variants.default!.flow
    if (flow.kind !== 'stages') throw new Error('expected opening stages')
    return flow.stages[0]?.label
  })
  expect(labels).toEqual(['梦中遭擒，转入客栈醒来', '叫醒逍遥并交代接客'])
})

test.each([
  ['e56', 'trigger', 'default', ['首次接待与赏银', '复读：提醒别怠慢客人']],
  ['e56', 'trigger', 'greet-after-guests', ['交代赶走门口道士', '复读：提醒去厨房帮忙']],
  ['e56', 'auto', 'legacy-006', ['下楼到大厅，开放交谈']],
  ['e56', 'auto', 'go-to-kitchen', ['走进厨房，切换厨房角色']],
  [
    'e62',
    'trigger',
    'beggar-first-talk',
    ['首次讨酒，逍遥拒绝', '再次恳求喝一口酒', '复读：赖着不走继续讨酒'],
  ],
  ['e62', 'auto', 'default', ['按节拍切换醉卧姿态']],
] as const)('%s/%s/%s 按剧情顺序标明首次与重复步骤', (entityId, channel, behaviorId, expected) => {
  const flow = scenes[2]!.entities.find((entity) => entity.id === entityId)!.behaviors![channel]![
    behaviorId
  ]!.flow
  if (flow.kind !== 'stages') throw new Error('expected reviewed stages')
  expect(flow.stages.map((stage) => stage.label)).toEqual(expected)
})
