import { ERRAND_TRACE_TARGETS } from './errand-trace-plugin.mjs'
import { NIGHT_SCENES } from './night-exit-route.mjs'
import { PALACE_RENDER_SOURCES } from './palace-overnight-presentation.mjs'

// Both routes use the same collector. Include its whole scene set even
// when the stairs branch ends inside the inn.
export function nightExitSources(engine) {
  return [
    ...ERRAND_TRACE_TARGETS.filter((name) => name.startsWith(`packages/${engine}/`)),
    'data/extracted/events/all.json',
    'data/extracted/data/event-objects.json',
    ...[12, 10, 1, 4].flatMap((id) => [
      `data/extracted/data/tilemap/${id}.json`,
      `projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`,
    ]),
    ...NIGHT_SCENES.flatMap((id) => [
      `data/extracted/data/scene/${Number(id.slice(1))}.json`,
      `projects/pal/content/scenes/${id}.json`,
    ]),
    'projects/pal/content/locale.json',
    'projects/pal/content/ambiences.json',
    'projects/pal/content/sprites.json',
    ...(engine === 'game'
      ? PALACE_RENDER_SOURCES
      : ['projects/pal/manifest.json', 'projects/pal/assets/index.json']),
  ]
}
