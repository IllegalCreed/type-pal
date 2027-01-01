import assert from 'node:assert/strict'
import { observeScriptedBoss, winBoss } from './baihe-boss-victory.mjs'
import { encounterFiles, encounterObserver } from './capital-encounter.mjs'
import { nestRange } from './miao-farside.mjs'
import { nest } from './miao-nest.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { enemyImage } from './tower-fights.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const clearingRange = [188, 3155, 3159, 153]
export const encounter = {
  scene: 's185',
  owner: 'e3115',
  position: [26, 7],
  ip: 26192,
  start: 26202,
  field: 17,
  music: 42,
  team: 203,
  id: 464,
  hp: 3000,
  exp: 5290,
  cash: 0,
  hook: null,
  entry: 0,
  party: ['li-xiaoyao'],
}
const end = point('s188', 107, 73, 'down')
// L26297 and the first five lines on waking are timed, as is the
// wind pearl notice. The movement key has already been released.
export const phoenix = {
  ...branch(nest, {
    fragment: '185',
    name: 'miao-phoenix',
    endEvent: 'anu-joins',
    track: 70,
    ranges: [nestRange, clearingRange],
    end,
    // The entrance stride remains visible during the ambush and determines
    // the foot used throughout the chase. Bind it at the real keydown.
    standing: { 'approach-nest': 0 },
    legs: [['approach-nest', 'L1', encounter.position, 3115, 's185', 'blocked-world', end]],
    visits: [],
    step: ['D1', [107, 74], 'down'],
  }),
  battleScene: encounter.scene,
  actor: encounter.owner,
  pages: 34,
  battlePages: 0,
  worldPages: 41,
  extraSources: [...encounterFiles, enemyImage(encounter.id)],
}
export function watchPhoenix(engine) {
  return [encounterObserver(phoenix, engine), observeScriptedBoss(engine, encounter)].join(';')
}
export function runPhoenix(args, live) {
  return runSuzhouStory({
    ...phoenix,
    args,
    live,
    end: () => end,
    fresh: phoenix.freshStep,
    scenes: Object.keys(phoenix.maps),
    maps: [152, 153],
    beats: Array(phoenix.pages).fill(0),
    observation: watchPhoenix,
    quickVictory: (ctx) => winBoss(ctx, encounter),
    async story(ctx) {
      const { report, page, engine, walk, battle, advance, control } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, phoenix.track)
      report.before = await readTravelKit(page, engine)
      await walk(phoenix.walks[0])
      await battle()
      await advance('save-the-egg', 11, 's185')
      // Before the first manual line: fade, 179 authored world
      // beats, five timed lines and a dissolve. No key during the fall.
      await advance('anu-joins', 23, 's188', 45000)
      await control(end)
      report.after = await readTravelKit(page, engine)
      const expected = structuredClone(report.before)
      assert.deepEqual(expected.party, encounter.party)
      assert(!expected.inventory[263] && !expected.inventory[275])
      expected.inventory[263] = 1
      expected.party = ['anu', 'li-xiaoyao']
      for (const id of expected.skills) assert(report.after.skills.includes(id))
      expected.skills = report.after.skills
      assert.deepEqual(report.after, expected)
    },
  })
}
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, phoenix.fragment)
  await runPhoenix(args)
}
