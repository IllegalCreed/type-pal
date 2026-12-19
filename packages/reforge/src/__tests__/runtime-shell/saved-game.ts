import { buildWorld } from '@type-pal/content'
import { expectDefined } from '../../defined.js'
import { buildCurrentSavePayload, buildMeta } from '../../save/ops.js'
import { IndexedDbSaveStore } from '../../save/store.js'
import { chromePng } from './dom-host.js'
import { shellProject, shellScene } from './project.js'

/** 在安装浏览器宿主后、启动之前，经同一工程的真实三表事务预置槽。 */
export async function seedShellSlot(
  slotId: string,
  sceneId: 'a' | 'b',
  money: number,
  savedAt = 1000,
) {
  const { project } = await shellProject({ money })
  const world = buildWorld(
    expectDefined(project.manifest.entryPoints[0]).startWorld,
    project.actorsById,
  )
  const { pos, facing } = shellScene(sceneId).entry
  const payload = buildCurrentSavePayload(world, { sceneId, pos, facing }, project.manifest.id)
  const meta = buildMeta(slotId, world, project.manifest.name, (member) => member.template, savedAt)
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: project.manifest.id })
  await store.putSlot(meta, payload, new Blob([chromePng().slice().buffer], { type: 'image/png' }))
}
