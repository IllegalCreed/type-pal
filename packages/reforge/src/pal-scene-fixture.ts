import {
  buildEntityLifecycleReferenceIndex,
  buildWorld,
  type RuntimeCommand,
  type RuntimeSceneDef,
  resolveAuthorDialogueTree,
  validateActors,
  validateAuthorItems,
  validateAuthorScenes,
  validateCurrentManifestStartup,
  type WorldState,
} from '@type-pal/content'
import actorsJson from '../../../projects/pal/content/actors.json' with { type: 'json' }
import itemsJson from '../../../projects/pal/content/items.json' with { type: 'json' }
import manifestJson from '../../../projects/pal/manifest.json' with { type: 'json' }
import { normalizeCurrentSave, preflightCurrentSave } from './save/current-codec.js'
import { buildCurrentSavePayload, buildMeta } from './save/ops.js'
import { MemorySaveStore } from './save/store.js'

const manifest = validateCurrentManifestStartup(manifestJson).manifest
const modules = import.meta.glob<{ default: unknown }>(
  '../../../projects/pal/content/scenes/s*.json',
  { eager: true },
)
const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
export function palPartyWorld(party: string[]) {
  return buildWorld({ party, inventory: [], money: 0 }, actors)
}

export const palAuthorScenes = validateAuthorScenes(
  Object.values(modules).map((module) => module.default),
)
export const palScenes = resolveAuthorDialogueTree(palAuthorScenes, actors, 'scenes', {
  items: validateAuthorItems(itemsJson),
})
export const palReferences = buildEntityLifecycleReferenceIndex(palScenes)

export function palScene(id: string): RuntimeSceneDef {
  const value = palScenes.find((scene) => scene.id === id)
  if (!value) throw new Error(`missing ${id}`)
  return value
}

export function palStageBody(
  sceneId: string,
  entityId: string,
  behavior: string,
  stageId: string,
): RuntimeCommand[] {
  const owner = palScene(sceneId)
  const flow =
    entityId === 'hook'
      ? owner.hooks?.onEnter?.variants[behavior]?.flow
      : owner.entities.find((entity) => entity.id === entityId)?.behaviors?.trigger?.[behavior]
          ?.flow
  const value = flow?.stages.find((stage) => stage.id === stageId)?.body
  if (!value) throw new Error('missing canonical body')
  return value
}

// One isolated slot per call. Rebuild from the stored payload so later changes to the
// live world cannot satisfy a restore assertion.
export async function roundTripPalWorld(world: WorldState, sceneId: string) {
  const store = new MemorySaveStore({ kind: 'project', projectId: manifest.id })
  const payload = buildCurrentSavePayload(
    world,
    { sceneId, pos: palScene(sceneId).entry.pos, facing: 'down' },
    manifest.id,
  )
  await store.putSlot(
    buildMeta('m01', world, sceneId, (member) => member.id, 1),
    payload,
    new Blob(),
  )
  const saved = await store.getPayload('m01')
  if (!saved) throw new Error('PAL slot missing after successful save')
  const resolver = await preflightCurrentSave({ manifest, payload: saved })
  return {
    version: saved.version,
    world: normalizeCurrentSave(saved, resolver, palReferences).world,
  }
}
