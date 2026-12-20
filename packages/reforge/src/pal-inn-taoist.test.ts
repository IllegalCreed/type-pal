import { resolveAuthorDialogueTree, validateActors } from '@type-pal/content'
import { expect, test } from 'vitest'
import authorActors from '../../../projects/pal/content/actors.json' with { type: 'json' }
import { innCommandHost, innEntity } from './__tests__/inn-script.js'
import { expectDefined } from './defined.js'
import { compileRuntimeScriptFlow } from './runtime-script-compiler.js'
import { RuntimeScriptRunner } from './runtime-script-runner.js'

const target = { scene: 's003', entity: 'e62' }
const taoist = innEntity(target.scene, target.entity)

test('醉道士每段对白都从接管开始，期间只在末尾归还本人', () => {
  const conversations: string[] = []
  for (const [id, behavior] of Object.entries(expectDefined(taoist.behaviors?.trigger))) {
    if (behavior.flow.kind !== 'stages') throw new Error(`醉道士触发方案 ${id} 应为普通步骤`)
    for (const stage of behavior.flow.stages) {
      const key = `${id}/${stage.id}`
      if (!stage.body.some((c) => c.kind === 'dialog')) continue
      conversations.push(key)
      expect(stage.body[0], key).toEqual({ kind: 'takeEntity', target })
      expect(stage.body.at(-1), key).toEqual({ kind: 'releaseEntity', target })
      expect(
        stage.body.filter((c) => c.kind === 'takeEntity' || c.kind === 'releaseEntity'),
        key,
      ).toHaveLength(2)
    }
  }
  expect(conversations.sort()).toEqual([
    'beg-for-guest-wine/initial',
    'beggar-first-talk/ask-again',
    'beggar-first-talk/initial',
    'beggar-first-talk/persistent-begging',
    'c8-321c0a7d7de1/stage-1',
    'default/initial',
    'legacy-001/initial',
  ])
})

test('醉道士等待两拍后交替卧姿，间隔为两拍和十三拍', async () => {
  const flow = taoist.behaviors?.auto?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('缺少醉道士卧姿循环')
  const controller = new AbortController()
  let elapsed = 0
  let lastTurn: number | undefined
  const poses: { at: number; frame: number }[] = []
  // 734–739 按探索节拍展开。这里只累加显式等待，不将编译器的时间轴当成渲染实测。
  const host = innCommandHost((command) => {
    if (command.kind === 'wait') {
      elapsed += command.ms
      if (elapsed > 3200) throw new Error('姿势循环超出观察窗口')
      return
    }
    if (command.kind === 'setEntityFacing') {
      expect(command).toEqual({ kind: 'setEntityFacing', target, facing: 'down' })
      lastTurn = elapsed
      return
    }
    if (command.kind !== 'setEntityFrame') throw new Error(`卧姿循环多余指令 ${command.kind}`)
    expect(command.target).toEqual(target)
    expect(lastTurn).toBe(elapsed)
    lastTurn = undefined
    poses.push({ at: elapsed, frame: command.frame })
    if (poses.length === 5) controller.abort()
  })
  const actors = Object.fromEntries(validateActors(authorActors).map((actor) => [actor.id, actor]))
  await expect(
    new RuntimeScriptRunner(host, controller.signal).runFlow(
      compileRuntimeScriptFlow(resolveAuthorDialogueTree(flow, actors), {
        canonicalContentDigest: 'a'.repeat(64),
        timing: 'auto',
      }),
      {
        self: target,
        cursorController: { reachSafePoint: () => 'continue' },
      },
    ),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(poses).toEqual([
    { at: 200, frame: 1 },
    { at: 400, frame: 0 },
    { at: 1700, frame: 1 },
    { at: 1900, frame: 0 },
    { at: 3200, frame: 1 },
  ])
})
