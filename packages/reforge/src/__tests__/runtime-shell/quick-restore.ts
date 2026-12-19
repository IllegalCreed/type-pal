import { expect } from 'vitest'
import type { FileSource } from '../../file-source.js'
import { loadCurrentProjectFrom } from '../../project-loader.js'
import { IndexedDbSaveStore } from '../../save/store.js'
import type { ShellHost } from './dom-host.js'
import { drain, key } from './driver.js'
import { projectData } from './project.js'
import { advance, state } from './scenarios.js'

const scope = { kind: 'project', projectId: 'shell-project' } as const

// Both save scenarios replace author files after shellProject assembled the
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
