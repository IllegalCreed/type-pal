import { expect, vi } from 'vitest'
import { expectDefined } from '../../defined.js'
import type { FileSource } from '../../file-source.js'
import { loadCurrentProjectFrom } from '../../project-loader.js'
import { IndexedDbSaveStore } from '../../save/store.js'
import type { ShellHost } from './dom-host.js'
import { drain, key } from './driver.js'
import { projectData } from './project.js'
import { advance, state } from './scenarios.js'

const scope = { kind: 'project', projectId: 'shell-project' } as const

// These save scenarios replace author files after shellProject assembled the
// initial tree. Load that final source before taking the immutable comparison.
export async function bootForQuickRestore(host: ShellHost, source: FileSource) {
  const project = await loadCurrentProjectFrom(source)
  const pristine = structuredClone(projectData(project))
  await (await import('../../main.js')).bootGame(project, scope)
  await advance(host, () => !state().script.running)
  await host.frame(100)
  await drain()
  return { project, pristine }
}

// F5 默认只推进一毫秒，整拍存档显式传入帧长。等待真实写入完成，不推进游戏时钟。
export async function saveInFlight(host: ShellHost, dt = 1) {
  const store = new IndexedDbSaveStore(scope)
  expect(await store.getPayload('quick')).toBeNull()
  await key(host, 'F5', dt)
  const saved = await vi.waitFor(async () => expectDefined(await store.getPayload('quick')), {
    interval: 1,
  })
  return { store, saved }
}

// Requires an empty quick slot and a clear step to the right. Move after F5
// so a missing or ignored F9 cannot pass by comparing an unchanged world.
export async function quickRestoreAfterStep(host: ShellHost) {
  const store = new IndexedDbSaveStore(scope)
  expect(await store.getPayload('quick')).toBeNull()
  await key(host, 'F5')
  for (let i = 0; i < 40 && !(await store.getPayload('quick')); i++) {
    await host.frame(100)
    await drain()
    await host.settleIO()
  }
  const payload = await store.getPayload('quick')
  if (!payload) throw new Error('quick save missing')
  expect(payload.version).toBe(12)
  const savedPos = { ...state().player.pos }
  await key(host, 'ArrowRight')
  await advance(host, () => state().player.pos.col !== savedPos.col)
  await key(host, 'F9')
  await advance(host, () => state().player.pos.col === savedPos.col)
  await host.frame(100)
  await drain()
  expect(state().player.pos).toStrictEqual(savedPos)
  expect(state().world.script).toStrictEqual(payload.world.script)
  return payload
}
