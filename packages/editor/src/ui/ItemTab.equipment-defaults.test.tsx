// @vitest-environment jsdom
import type { EquipEffect } from '@type-pal/content'
import { act } from 'react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { comboboxByAriaLabel } from './__tests__/dom-gestures.js'
import { chooseSelectOption } from './__tests__/glm-data-battle-kit.js'
import {
  loadItemAuthoringProject,
  validatedItemAuthorSnapshot,
} from './__tests__/item-authoring-project.js'
import { mountItemAuthoringWorkbench } from './__tests__/item-authoring-workbench.js'

let page: ReturnType<typeof mountItemAuthoringWorkbench>

beforeEach(() => {
  page = mountItemAuthoringWorkbench()
})
afterEach(async () => page.unmount())

const equipmentDefaults: ReadonlyArray<{ label: string; effect: EquipEffect }> = [
  { label: '上限加成', effect: { kind: 'maxPool', pool: 'hp', delta: 50 } },
  { label: '抗性', effect: { kind: 'resistance', element: 'fire', percent: 30 } },
  { label: '常驻状态', effect: { kind: 'grantStatus', status: 'dualAttack' } },
  { label: '授予技能', effect: { kind: 'grantSkill', skillId: '' } },
  { label: '攻击全体', effect: { kind: 'attackAll' } },
  { label: '回合回体力', effect: { kind: 'regenHp', amount: 20 } },
  { label: '回合回真气', effect: { kind: 'regenMp', amount: 10 } },
]

test.each(equipmentDefaults)('装备改为「$label」后记录该类缺省值，并可撤销', async ({
  label,
  effect,
}) => {
  const original = { kind: 'statBonus', stat: 'attack', delta: 3 } satisfies EquipEffect
  const project = await loadItemAuthoringProject('equipment-default', {
    items: [
      {
        id: 'weapon',
        name: '木剑',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        equip: { slot: 'weapon', equipableBy: ['hero'], effects: [original] },
      },
    ],
  })
  const { session } = project
  await page.render(project)

  await chooseSelectOption(comboboxByAriaLabel(page.host, '装备效果 1 类型'), label)
  expect(session.getState().items[0]?.equip).toEqual({
    slot: 'weapon',
    equipableBy: ['hero'],
    effects: [effect],
  })
  expect(session.getHistoryVersion()).toBe(1)

  // The skill form deliberately starts unbound until the author chooses a real skill.
  if (effect.kind !== 'grantSkill') validatedItemAuthorSnapshot(project)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(validatedItemAuthorSnapshot(project).items[0]?.equip?.effects).toEqual([original])
})
