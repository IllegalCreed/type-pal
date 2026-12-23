import { buildWorld, type WorldState } from '@type-pal/content'
import { expectDefined } from '../../defined.js'
import { buildCurrentSavePayload, buildMeta } from '../../save/ops.js'
import { IndexedDbSaveStore } from '../../save/store.js'
import { chromePng } from './dom-host.js'
import { shellProject, shellScene } from './project.js'

/** Both slot writers start at (2, 2), facing down. Keep the expected
 * formation independent from the runtime's trail builder. */
export function expectedShellSave(world: WorldState) {
  return {
    sceneRuntime: { a: { entities: {}, automatic: {}, chaseClaims: [], actions: [] } },
    version: 12,
    contentVersion: 23,
    projectId: 'shell-project',
    world,
    position: { sceneId: 'a', pos: { col: 2, row: 2, height: 0 }, facing: 'down' },
    formation: {
      trail: [2, 1, 0, -1, -2, -3].map((row, index) => ({
        pos: { col: 2, row, height: 0 },
        dir: 'down',
        ...(index === 0 ? { formationSeed: true } : {}),
      })),
      frozen: [],
    },
  }
}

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
