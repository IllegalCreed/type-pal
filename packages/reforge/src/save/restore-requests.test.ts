import * as content from '@type-pal/content'
import { expect, test } from 'vitest'
import { deferred } from '../__tests__/deferred.js'
import { makePayload, mapAssets, restoreFixture } from '../__tests__/restore-fixture.js'
import { ScriptWorkQueue } from '../script-work-queue.js'

function savedSlot(slot: string) {
  const payload = makePayload()
  payload.position.sceneId = slot === 'm01' ? 'old-save' : 'new-save'
  payload.world.money = slot === 'm01' ? 111 : 222
  return payload
}

test('新读档已提交时，迟到的场景资源不能再替换它', async () => {
  const entered = deferred()
  const gate = deferred()
  const h = restoreFixture(null, {
    saveStore: { getPayload: async (slot: string) => savedSlot(slot) },
    getMapAssets: async (id: string) => {
      if (id === 'map.old-save') {
        entered.resolve()
        await gate.promise
      }
      return mapAssets()
    },
  })
  const old = h.api.doLoad('m01')
  await entered.promise
  const newer = await h.api.doLoad('m02').finally(gate.resolve)
  expect(await old).toBe('rejected')
  expect(newer).toBe('loaded')
  expect(h.world.money).toBe(222)
  expect(h.activeScene.scene.id).toBe('new-save')
  expect(h.toasts).toEqual([])
})

test.each([
  ['read', '[save] 槽 m01 读取失败:'],
  ['normalize', '[save] 槽 m01 归一化拒绝:'],
  ['prepare', '[save] 存档槽 m01 场景预检失败:'],
])('旧读档在 %s 阶段迟到失败，保留错误诊断和新请求的成功提示', async (phase, message) => {
  const entered = deferred()
  const gate = deferred()
  const failure = new Error(`late-${phase}-failure`)
  async function failLate(): Promise<never> {
    entered.resolve()
    await gate.promise
    throw failure
  }
  // 在归一化内部阻塞。仅挂起 getPayload 会被读取完成后的代次检查提前拦住。
  let cold = true
  const h = restoreFixture(null, {
    saveStore: {
      getPayload: async (slot: string) => {
        if (slot === 'm01' && phase === 'read') return failLate()
        return savedSlot(slot)
      },
    },
    getLifecycleReferences: async () => {
      if (phase === 'normalize' && cold) {
        cold = false
        return failLate()
      }
      return content.buildEntityLifecycleReferenceIndex([
        { id: 'new-save', entities: [] },
        { id: 'old-save', entities: [] },
      ])
    },
    getMapAssets: async (id: string) => {
      if (phase === 'prepare' && id === 'map.old-save') return failLate()
      return mapAssets()
    },
  })
  const old = h.api.doLoad('m01')
  await entered.promise
  await expect(h.api.quickLoad().finally(gate.resolve)).resolves.toBeUndefined()
  expect(await old).toBe('rejected')
  expect(h.toasts).toEqual(['已读取快速存档'])
  expect(h.world.money).toBe(222)
  expect(h.activeScene.scene.id).toBe('new-save')
  const warnings = h.takeWarnings()
  expect(warnings).toEqual([[message, failure]])
  expect(warnings[0]?.[1]).toBe(failure)
})

test.each([
  'normalize',
  'prepare',
])('调用脚本在 %s 取消时结束请求，保留原场景与退出权', async (phase) => {
  const entered = deferred()
  const gate = deferred()
  const owner = new AbortController()
  const exitOwner = {}
  const h = restoreFixture(makePayload(), {
    sourceExitFadeOwner: exitOwner,
    getLifecycleReferences: async () => {
      if (phase === 'normalize') {
        entered.resolve()
        await gate.promise
      }
      return content.buildEntityLifecycleReferenceIndex([{ id: 'saved-scene', entities: [] }])
    },
    getMapAssets: async () => {
      entered.resolve()
      await gate.promise
      return mapAssets()
    },
  })
  // 场景预备也保留未在队列登记的外部调用者，验证 I/O 返回后的取消检查。
  const finish = phase === 'normalize' ? new ScriptWorkQueue().begin(owner.signal) : undefined
  try {
    const loading = h.api.doLoad('quick', owner.signal)
    await entered.promise
    owner.abort()
    gate.resolve()
    await expect(loading).rejects.toMatchObject({ name: 'AbortError' })
    expect(h.toasts).toEqual([])
    expect(h.world.script?.flags.live).toBe(true)
    expect(h.activeScene.scene.id).toBe('live-scene')
    expect(h.oldAbort.signal.aborted).toBe(false)
    expect(h.env.sourceExitFadeOwner).toBe(exitOwner)
    expect(h.events).not.toContain('stop-auto')
  } finally {
    gate.resolve()
    finish?.()
  }
})
