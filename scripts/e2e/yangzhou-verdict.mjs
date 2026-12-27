import assert from 'node:assert/strict'
import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { caveVictoryObserver, crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { passage } from './yangzhou-passage.mjs'
import {
  lastThiefObserver,
  lastThieves,
  wellFights,
  winLastThieves,
} from './yangzhou-verdict-battle.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const clear = point('s081', 111, 15, 'down')
export const verdict = {
  ...branch(passage, {
    fragment: '080',
    name: 'yangzhou-verdict',
    endEvent: 'yangzhou-acquittal',
    end: clear,
    track: 81,
    ranges: [
      [92, 1688, 1722, 85],
      [81, 1517, 1544, 84],
    ],
    legs: [
      ['lower-well', 'R6 D18', [121, 28], 1689, 's092'],
      [
        'corner-ji',
        'D5 L15 U11 L9 U8 L13 U13 L26 U11 L8 D11 L11',
        [39, 1],
        1692,
        's092',
        'dialogue',
        clear,
      ],
    ],
    visits: [],
    step: ['D1', [111, 16], 'down'],
  }),
  visits: [
    { id: 'unmask-ji', scene: 's092', owner: 1692, leg: 1, first: 14669, last: 14699, pages: 3 },
    { id: 'verdict', scene: 's081', owner: 1692, leg: 1, first: 14707, last: 14975, pages: 48 },
  ],
  fights: wellFights,
}
const scenes = Object.keys(verdict.maps)
function observe(engine) {
  const routeContacts = verdict.ranges.flatMap(([_num, lo, hi], i) =>
    Array.from({ length: hi - lo + 1 }, (_, j) => ({ scene: scenes[i], owner: `e${lo + j}` })),
  )
  const { scene, owner } = lastThieves
  const battleContacts = wellFights.encounters.map(([, id]) => ({ scene, owner: `e${id}` }))
  // Native hostiles bind their contact at collision. L14691 is an authored
  // startBattle, so count it when the command dispatches after the third page.
  const observer = observeStoryBattle(scenes, {
    engine,
    scene,
    owner,
    gameScene: 93,
    watched: routeContacts.map((t) => t.owner),
    routeContacts,
    visitScenes: scenes,
    battleContacts,
    encounterCount: battleContacts.length + 1,
    handoffScene: 's081',
    seed: 4,
    longDialogue: true,
    longGameVisit: true,
  })
  return [
    observeRouteAudio(observer),
    caveVictoryObserver(engine, wellFights),
    lastThiefObserver(engine),
  ].join(';')
}
export function runVerdict(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...verdict,
    args,
    live,
    end: () => verdict.end,
    fresh: verdict.freshStep,
    scenes,
    maps: [85, 84],
    beats: Array(51).fill(0),
    extraSources: POOL_SOURCES,
    observation: observe,
    quickVictory: winLastThieves,
    async story(ctx) {
      const { engine, page, report, advance, battle, control } = ctx
      if (!live) await unlockCaveAudio(page, engine, 81)
      report.before = await readTravelKit(page, engine)
      assert.deepEqual(report.before.party, ['li-xiaoyao'])
      await crossEncounters(ctx, verdict.walks)
      assert.deepEqual(
        report.encounters.map((e) => e.id),
        wellFights.encounters.map(([, id]) => `e${id}`),
      )
      await advance('unmask-ji', 3, 's092')
      await battle('ji')
      await advance('verdict', 48, 's081')
      await control(clear)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual(report.after.party, ['li-xiaoyao', 'lin-yueru'])
      assert.equal(
        report.after.money,
        report.before.money +
          wellFights.encounters.reduce((s, v) => s + v[5], 0) +
          lastThieves.cash,
      )
    },
  })
}
if (directStoryCommand(import.meta.url)) await runVerdict()
