import { INN_RESCUE_SCENES } from './inn-rescue-route.mjs'
import { PALACE_RENDER_SOURCES } from './palace-overnight-presentation.mjs'

// The stairs and story routes share one observer. Rebuild its inputs from the
// route at comparison time, independently of what the recording declares.
export function innRescueSources(engine) {
  return [
    'data/extracted/events/all.json',
    ...INN_RESCUE_SCENES.flatMap((id) => [
      `data/extracted/data/scene/${Number(id.slice(1))}.json`,
      `projects/pal/content/scenes/${id}.json`,
    ]),
    ...[1, 10, 12].flatMap((id) => [
      `data/extracted/data/tilemap/${id}.json`,
      `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
    ]),
    'projects/pal/content/ambiences.json',
    'projects/pal/content/locale.json',
    'projects/pal/content/sprites.json',
    'projects/pal/content/shared-scripts.json',
    'projects/pal/content/enemy-teams.json',
    'projects/pal/content/enemies.json',
    'projects/pal/content/battle-fields.json',
    ...(engine === 'game'
      ? PALACE_RENDER_SOURCES
      : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
  ]
}
