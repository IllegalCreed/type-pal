import { readFile } from 'node:fs/promises'
import { tsImport } from 'tsx/esm/api'

export const spec = {
  scene: 's036',
  nextScene: 's037',
  owner: 'e602',
  team: 25,
  field: 24,
  seed: 6,
  start: [72, 10, 0],
  contact: [73, 10, 0],
  party: ['li-xiaoyao', 'lin-yueru'],
}

export async function reforgeFixture() {
  const { buildWorld, validateActors } = await tsImport(
    '../../packages/content/src/index.ts',
    import.meta.url,
  )
  const { buildCurrentSavePayload } = await tsImport(
    '../../packages/reforge/src/save/ops.ts',
    import.meta.url,
  )
  const actors = validateActors(
    JSON.parse(
      await readFile(new URL('../../projects/pal/content/actors.json', import.meta.url)),
    ).filter(({ id }) => spec.party.includes(id)),
  )
  const byId = Object.fromEntries(actors.map((actor) => [actor.id, actor]))
  const world = buildWorld({ party: spec.party, money: 150, inventory: [] }, byId)
  world.script.entityState[spec.scene] = { e601: 0, e602: 2, e603: 0 }
  const [col, row, height] = spec.start
  return {
    payload: buildCurrentSavePayload(
      world,
      {
        sceneId: spec.scene,
        pos: { col, row, height },
        facing: 'right',
      },
      'pal',
    ),
  }
}

export const escapeSources = (engine) =>
  engine === 'game'
    ? [
        'data/extracted/events/all.json',
        'data/extracted/data/event-objects.json',
        'data/extracted/data/enemy-teams.json',
        'data/extracted/data/enemy-objects.json',
        'data/extracted/data/enemies.json',
        'data/extracted/data/scene/36.json',
        'data/extracted/data/scene/37.json',
        'data/extracted/data/tilemap/51.json',
        'data/extracted/music/047.mid',
        'data/extracted/sounds/45.wav',
      ]
    : [
        'projects/pal/manifest.json',
        'projects/pal/content/scenes/s034.json',
        'projects/pal/content/scenes/s036.json',
        'projects/pal/content/scenes/s037.json',
        'projects/pal/content/maps/map-051.json',
        'projects/pal/content/actors.json',
        'projects/pal/content/enemies.json',
        'projects/pal/content/enemy-teams.json',
        'projects/pal/content/locale.json',
        'projects/pal/assets/index.json',
        'projects/pal/assets/migrated/music/047.mid',
        'projects/pal/assets/migrated/sounds/045.wav',
      ]
