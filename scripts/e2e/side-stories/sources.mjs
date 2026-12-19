import { PALACE_RENDER_SOURCES } from '../palace-overnight-presentation.mjs'
import { suzhouSources } from './suzhou-sources.mjs'

// Both sides derive the required inputs from the registered route. A recording
// cannot establish completeness by listing only what it happened to hash.
export function sideStorySources(fragment, engine, spec) {
  return [
    ...suzhouSources(spec),
    'data/extracted/events/all.json',
    'data/extracted/data/event-objects.json',
    'projects/pal/content/locale.json',
    'projects/pal/content/items.json',
    'projects/pal/content/actors.json',
    'projects/pal/content/sprites.json',
    'projects/pal/content/ambiences.json',
    'projects/pal/assets/index.json',
    ...spec.scenes.map((id) => `projects/pal/content/scenes/${id}.json`),
    ...(spec.shopId && !spec.suzhou
      ? ['data/extracted/data/stores.json', 'data/extracted/data/items.json']
      : []),
    ...(fragment === '005-fence-day'
      ? [
          'data/extracted/data/scene/4.json',
          'data/extracted/data/tilemap/1.json',
          'projects/pal/content/maps/map-001.json',
          'packages/game/src/core/scene-system.ts',
          'packages/game/src/core/scene-collision.ts',
          'packages/reforge/src/world-motion-runtime.ts',
          'scripts/e2e/side-stories/fence-collision.mjs',
        ]
      : []),
    ...(fragment === '024-pharmacy'
      ? [
          'scripts/e2e/side-stories/pharmacy.mjs',
          'scripts/e2e/side-stories/pharmacy-observation.mjs',
          ...['001', '004', '014'].map((id) => `projects/pal/content/maps/map-${id}.json`),
          ...[1, 4, 14].map((id) => `data/extracted/data/tilemap/${id}.json`),
        ]
      : []),
    ...(spec.patrolMap
      ? [spec.patrolMap, ...spec.patrolSprites.map((id) => `data/extracted/data/sprite/${id}.rle`)]
      : []),
    ...(engine === 'game' ? PALACE_RENDER_SOURCES : []),
  ]
}
