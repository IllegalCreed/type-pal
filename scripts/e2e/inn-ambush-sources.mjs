import { readSources, scenarios } from './boss-entrances/scenarios.mjs'
import { INN_AMBUSH_SCENES } from './inn-ambush-route.mjs'
import { PALACE_RENDER_SOURCES } from './palace-overnight-presentation.mjs'

export function readInnAmbushSource() {
  return readSources(scenarios['inn-leader'])
}

// Party, street (e84/e76), hall (e56–e61/e68), and bedroom (e30).
// Both engines compare the visible frames against the same disk sprites.
const worldSprites = [2, 3, 4, 32, 21, 215, 214, 207, 29, 30, 239]

// Rebuild this list from the encounter on both capture and comparison.
// The asset index pins the compressed fighter and effect sheets by digest.
export function innAmbushSources(engine, { paths }) {
  return [
    ...paths,
    'data/raw/unifont-cn.bdf',
    'data/extracted/data/palette/0.json',
    ...worldSprites.map((id) => `data/extracted/data/sprite/${id}.rle`),
    'data/extracted/data/object-magics.json',
    'data/extracted/data/magic.json',
    'projects/pal/assets/index.json',
    'data/extracted/events/all.json',
    'data/extracted/lookup/strings.json',
    'data/extracted/lookup/words.json',
    'data/extracted/data/event-objects.json',
    ...INN_AMBUSH_SCENES.flatMap((id) => [
      `data/extracted/data/scene/${Number(id.slice(1))}.json`,
      `projects/pal/content/scenes/${id}.json`,
    ]),
    ...[1, 10, 12].flatMap((map) => [
      `data/extracted/data/tilemap/${map}.json`,
      `projects/pal/content/maps/map-${String(map).padStart(3, '0')}.json`,
    ]),
    ...[
      'ambiences',
      'locale',
      'sprites',
      'shared-scripts',
      'enemy-teams',
      'enemies',
      'battle-fields',
      'items',
      'skills',
    ].map((name) => `projects/pal/content/${name}.json`),
    ...(engine === 'game' ? PALACE_RENDER_SOURCES : ['projects/pal/manifest.json']),
  ]
}
