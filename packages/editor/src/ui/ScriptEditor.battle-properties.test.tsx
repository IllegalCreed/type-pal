// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import { choose, commandForm, input } from './__tests__/script-command-dialog-fixture.js'

test('全队资源的负数扣除与单独法力选择保持原样', async () => {
  const f = await commandForm({ kind: 'increaseHpMp', delta: 10 }, { requireLeafFormRow: false })
  await input('恢复量（负数表示扣除）', -12)
  await choose('作用资源', '仅法力')
  await f.finish({ kind: 'increaseHpMp', delta: -12, pools: 'mp' })
})

test('战斗结束结果选择从终止切为胜利，不改指令类型', async () => {
  const f = await commandForm(
    { kind: 'endBattle', result: 'terminate' },
    { requireLeafFormRow: false },
  )
  await choose('结束结果', '判定玩家胜利')
  await f.finish({ kind: 'endBattle', result: 'won' })
})

test('确认双臂由指令树编辑，不再暴露结果标识', async () => {
  const initial: AuthorCommand = {
    kind: 'confirm',
    onYes: [{ kind: 'wait', ms: 20 }],
    onNo: [{ kind: 'wait', ms: 40 }],
  }
  const f = await commandForm(initial, { requireLeafFormRow: false })
  expect(document.body.textContent).not.toContain('高级：结果识别名')
  await f.finishUnchanged()
})
