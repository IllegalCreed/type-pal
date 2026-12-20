import type { AuthorSceneDef } from '@type-pal/content'
import { expect, onTestFinished, vi } from 'vitest'
import { expectDefined } from '../../defined.js'
import { IndexedDbSaveStore } from '../../save/store.js'
import type { ShellHost } from './dom-host.js'
import { drain, key } from './driver.js'
import { bootScenario, installShellHost, type ScenarioOptions, state } from './scenarios.js'
import { interactiveWalker } from './scene-entry.js'

export const target = { scene: 'a', entity: 'npc' }
export function npc() {
  return expectDefined(state().entities.find((e) => e.id === target.entity))
}

export async function bootSaveScenario(options: ScenarioOptions) {
  const host = await installShellHost()
  onTestFinished(() => host.close())
  const run = await bootScenario(host, options)
  return { host, assertInputUnchanged: run.assertInputUnchanged }
}

// 两次交互依次暂停、恢复。使用者和被暂停者可以是不同实体。
export function pauseSwitch(
  paused: typeof target,
  kind: 'hideEntity' | 'suspendEntity',
): AuthorSceneDef['entities'][number] {
  return {
    id: 'switch',
    sprite: 'walker',
    pos: { col: 2, row: 3, height: 0 },
    pages: [
      {
        id: 'normal',
        label: 'Normal',
        trigger: 'pause',
        triggerActivation: { on: 'interact', range: 2 },
      },
    ],
    initialPage: 'normal',
    behaviors: {
      trigger: {
        pause: {
          label: 'Pause / resume',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'pause',
            stages: [
              { id: 'pause', body: [{ kind, target: paused, ticks: 1_000_000 }], next: 'resume' },
              {
                id: 'resume',
                body: [{ kind: 'restoreEntity', target: paused }],
                next: { kind: 'complete' },
              },
            ],
          },
        },
      },
    },
  }
}

export function startRouteSwitch() {
  return interactiveWalker('switch', 2, [
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'route' },
    },
  ])
}

// 按 Escape 冻结世界后经系统菜单写入 m01。等事务时不得推进游戏时间。
export async function saveFirstManualSlot(host: ShellHost) {
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  expect(await store.getPayload('m01')).toBeNull()
  await key(host, 'Escape', 1)
  expect(state().renderDebug.menuActive).toBe(true)
  for (const value of ['ArrowUp', 'Enter', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter'])
    await key(host, value)
  const saved = await vi.waitFor(async () => expectDefined(await store.getPayload('m01')), {
    interval: 1,
  })
  return { saved, store }
}

// 同场景读取也会提交一组新实体，world 则原地写回。不能靠读档前后的相同数值证明成功。
export async function reloadQuickSlot(host: ShellHost, dt = 1) {
  const previousEntities = state().entities
  await key(host, 'F9', dt)
  await vi.waitFor(() => expect(state().entities).not.toBe(previousEntities), { interval: 1 })
  await drain()
}

// 用于证明恢复后旧任务在足够长的窗口内也没有迟到写入。
export async function advanceWorldFrames(host: ShellHost, count: number) {
  for (let frame = 0; frame < count; frame++) {
    await host.frame(100)
    await drain()
    await host.settleIO()
  }
}
