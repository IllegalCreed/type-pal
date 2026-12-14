import { describe, expect, test, vi } from 'vitest'
import { DitherTransitionController } from './dither-transition.js'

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

  test('独立站点走命令内 snapshot；cancel 清状态并以 AbortError 收敛 Promise', async () => {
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

  test('新请求接管时旧 owner 退出，新 effect 保持活动直至正常完成', async () => {
    const controller = new DitherTransitionController<string>()
    const first = controller.beginEntry('first', 100)
    const second = controller.beginSnapshot(() => 'second', 100)

    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    expect(controller.active?.backup).toBe('second')
    controller.finish()
    await expect(second).resolves.toBeUndefined()
  })

  test('旧事务 cleanup 不能取消较新的 dither owner', async () => {
    const controller = new DitherTransitionController<string>()
    const oldOwner = {}
    const newerOwner = {}
    const old = controller.beginEntry('first', 100, oldOwner)
    const newer = controller.beginSnapshot(() => 'second', 100, newerOwner)

    await expect(old).rejects.toMatchObject({ name: 'AbortError' })
    expect(controller.cancelOwned(oldOwner)).toBe(false)
    expect(controller.active?.owner).toBe(newerOwner)
    controller.finish()
    await expect(newer).resolves.toBeUndefined()
  })

  test('owned cancellation accepts matching owner', async () => {
    const controller = new DitherTransitionController<string>()
    const owner = { tag: 'owner-a' }
    const pending = controller.beginEntry('backup', 100, owner)
    const reason = new Error('owned cancel')
    expect(controller.cancelOwned(owner, reason)).toBe(true)
    await expect(pending).rejects.toBe(reason) // 精确对象身份，非替换 AbortError
    expect(controller.active).toBeNull()
  })

  test('snapshot capture failure preserves active effect', async () => {
    const controller = new DitherTransitionController<string>()
    const owner = { tag: 'old-owner' }
    const first = controller.beginEntry('first', 100, owner)
    const boom = new Error('snapshot failed')
    // beginSnapshot 先求值 snapshot() 再进入 begin 的 supersede 取消——捕获抛出时
    // 旧 effect 未被取消、Promise 仍 pending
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

  test('explicit cancellation reason preserves object identity', async () => {
    const controller = new DitherTransitionController<string>()
    const pending = controller.beginEntry('active', 100)
    const reason = new Error('custom cancellation reason')
    controller.cancel(reason)
    await expect(pending).rejects.toBe(reason) // 同一对象，不换 AbortError
    expect(controller.active).toBeNull()
  })
})
