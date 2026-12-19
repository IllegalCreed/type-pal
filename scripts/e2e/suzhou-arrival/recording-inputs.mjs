import { PALACE_RENDER_SOURCES } from '../palace-overnight-presentation.mjs'
import { SUZHOU_SCENES } from '../suzhou-arrival-route.mjs'

// The trace config does not import all of the maps, texts and asset indexes
// used by this journey. Recording and replay must agree on these inputs.
export function arrivalRecordingInputs(engine) {
  const game = engine === 'game'
  return [
    'data/extracted/events/all.json',
    'data/extracted/data/event-objects.json',
    'data/extracted/lookup/strings.json',
    'data/extracted/lookup/words.json',
    ...SUZHOU_SCENES.flatMap((id) => [
      `data/extracted/data/scene/${Number(id.slice(1))}.json`,
      ...(game ? [] : [`projects/pal/content/scenes/${id}.json`]),
    ]),
    ...[1, 2, 10, 12, 18].flatMap((id) => [
      `data/extracted/data/tilemap/${id}.json`,
      ...(game ? [] : [`projects/pal/content/maps/map-${String(id).padStart(3, '0')}.json`]),
    ]),
    ...(game
      ? PALACE_RENDER_SOURCES
      : [
          'projects/pal/manifest.json',
          'projects/pal/assets/index.json',
          ...['items', 'actors', 'ambiences', 'locale', 'sprites', 'shared-scripts'].map(
            (id) => `projects/pal/content/${id}.json`,
          ),
        ]),
  ]
}
