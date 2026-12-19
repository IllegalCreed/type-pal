import { setImmediate } from 'node:timers/promises'
import { describe, expect, test, vi } from 'vitest'
import { DitherTransitionController } from './dither-transition.js'
import { ScriptWorkQueue } from './script-work-queue.js'

describe('DitherTransitionController', () => {
  test('场景入场保持传入帧直至正常完成', async () => {
    const controller = new DitherTransitionController<string>()
    const done = controller.beginEntry('s000-final', 2160)
    expect(controller.active?.backup).toBe('s000-final')
    expect(controller.active?.source).toBe('entry')
    controller.finish()
    await expect(done).resolves.toBeUndefined()
    expect(controller.active).toBeNull()
  })

  test('独立命令只取一次快照，取消释放活动帧并拒绝等待', async () => {
    const controller = new DitherTransitionController<string>()
    const snapshot = vi.fn(() => 'same-scene-frame')
    const done = controller.beginSnapshot(snapshot, 720)
    expect(controller.active?.backup).toBe('same-scene-frame')
    expect(controller.active?.source).toBe('snapshot')
    expect(snapshot).toHaveBeenCalledOnce()

    controller.cancel()
    await expect(done).rejects.toMatchObject({ name: 'AbortError' })
    expect(controller.active).toBeNull()
  })

  test('快照接管入场效果后，迟到的旧事务清理不能取消新效果', async () => {
    const controller = new DitherTransitionController<string>()
    const oldOwner = {}
    const newerOwner = {}
    const old = controller.beginEntry('first', 100, oldOwner)
    const newer = controller.beginSnapshot(() => 'second', 100, newerOwner)

    await expect(old).rejects.toMatchObject({ name: 'AbortError' })
    const cancelled = controller.cancelOwned(oldOwner)
    const active = controller.active
    controller.finish()
    const [result] = await Promise.allSettled([newer])
    expect(cancelled).toBe(false)
    expect(active?.owner).toBe(newerOwner)
    expect(active?.backup).toBe('second')
    expect(result).toEqual({ status: 'fulfilled', value: undefined })
  })

  test('活动所有者取消时将原始错误交给等待方', async () => {
    const controller = new DitherTransitionController<string>()
    const owner = { tag: 'owner-a' }
    const pending = controller.beginEntry('backup', 100, owner)
    const reason = new Error('owned cancel')
    expect(controller.cancelOwned(owner, reason)).toBe(true)
    await expect(pending).rejects.toBe(reason)
    expect(controller.active).toBeNull()
  })

  test('拍摄新画面失败时原入场效果仍能完成', async () => {
    const controller = new DitherTransitionController<string>()
    const owner = { tag: 'old-owner' }
    const first = controller.beginEntry('first', 100, owner)
    const boom = new Error('snapshot failed')
    expect(() =>
      controller.beginSnapshot(
        () => {
          throw boom
        },
        100,
        { tag: 'new' },
      ),
    ).toThrow(boom)
    expect(controller.active?.owner).toBe(owner)
    expect(controller.active?.backup).toBe('first')
    controller.finish()
    await expect(first).resolves.toBeUndefined()
  })

  test('等待溶解的脚本让出绘制机会，完成后先运行脚本续段再绘制下一帧', async () => {
    const controller = new DitherTransitionController<string>()
    const queue = new ScriptWorkQueue()
    const signal = new AbortController().signal
    const end = queue.begin(signal)
    const events: string[] = []
    const script = controller
      .beginEntry('entry', 100, {}, signal)
      .then(async () => {
        await setImmediate()
        events.push('continued')
      })
      .finally(end)
    const draw = queue.whenIdle(() => {
      events.push('draw')
    })
    // 在完成回调之前让本轮微任务排空。漏传信号时检查绘制顺序，仍要释放等待。
    await setImmediate()
    try {
      expect(events).toEqual(['draw'])
    } finally {
      controller.finish()
      await Promise.all([
        draw,
        queue.whenIdle(() => {
          events.push('next draw')
        }),
        script,
      ])
    }
    expect(events).toEqual(['draw', 'continued', 'next draw'])
  })

  test('外部取消保留错误对象', async () => {
    const controller = new DitherTransitionController<string>()
    const pending = controller.beginEntry('active', 100)
    const reason = new Error('custom cancellation reason')
    controller.cancel(reason)
    await expect(pending).rejects.toBe(reason)
    expect(controller.active).toBeNull()
  })
})
