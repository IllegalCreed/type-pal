import assert from 'node:assert/strict'
import { defend } from './capital-butterfly.mjs'
import { encounterFiles, playEncounter } from './capital-encounter.mjs'
import { spider } from './capital-spider.mjs'
import { installTeachingFilm } from './jiu-jianxian-film.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

function bindMovie() {
  const player = window.__palacePresentation
  const read = player.read.bind(player)
  player.read = () => ({ ...read(), film: window.__teachingFilm.read() })
}
const mountain = point('s155', 132, 68, 'left')
export const sacrifice = {
  ...branch(spider, {
    fragment: '120',
    name: 'capital-sacrifice',
    endEvent: 'at-shushan-gate',
    track: 36,
    ranges: [
      [139, 2344, 2370, 129],
      [138, 2336, 2343, 130],
      [140, 2371, 2378, 130],
      [141, 2379, 2381, 129],
      [142, 2382, 2384, 106],
      [143, 2385, 2389, 114],
      [155, 2517, 2520, 132],
    ],
    legs: [
      ['spider-den', 'U1 L7', [138, 41], 2345, 's138'],
      ['poison-lady', 'L8', [125, 41], 2341, 's138', 'dialogue', mountain],
    ],
    visits: [],
    end: mountain,
    step: ['U1', [132, 67], 'up'],
  }),
  actor: 'e2341',
  battleScene: 's138',
  pages: 74,
  battlePages: 4,
  extraSources: [
    ...encounterFiles,
    'data/extracted/data/rng-frames.json',
    'data/extracted/data/animation/rng-03.rle',
    'projects/pal/assets/migrated/frame-animations/003.tpfs',
    'packages/game/src/shell/rng-player.ts',
    'packages/reforge/src/frame-animation-player.ts',
  ],
  traceConfig: 'scripts/e2e/capital-flight.config.mts',
  observers: [installTeachingFilm, bindMovie],
}
export async function performSacrifice({ page, walk, advance, battle }) {
  const arrive = (scene) =>
    page.waitForFunction((id) => window.__defeat.read().state?.scene === id, scene, {
      timeout: 52000,
    })
  for (const leg of sacrifice.walks) await walk(leg)
  await advance('tangled', 19, 's138')
  await battle(defend, 'terminated')
  await advance('master-arrives', 9, 's138')
  await advance('the-bargain', 14, 's140')
  await arrive('s141')
  // L22231–53 and L22301–36 advance on their own timers. Observe
  // each cut without injecting a key into either memory.
  await arrive('s140')
  await arrive('s142')
  await arrive('s143')
  await arrive('s140')
  await advance('farewell', 20, 's140')
  await arrive('s155')
  await advance('flight', 12, 's155')
}
export function verifySacrifice({ before, after, battlePages }) {
  assert.equal(battlePages.length, 4)
  assert.deepEqual(after, { ...before, party: ['li-xiaoyao', 'lin-yueru'] })
}
export const runSacrifice = (args = process.argv.slice(2), live) =>
  playEncounter(sacrifice, args, live, performSacrifice, verifySacrifice)
if (directStoryCommand(import.meta.url)) await runSacrifice()
