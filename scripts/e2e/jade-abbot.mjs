import assert from 'node:assert/strict'
import { pressRecordedKey } from './input-ledger.mjs'
import { guardVictoryObserver, winHallGuard } from './jade-abbot-guard.mjs'
import {
  ABBOT_BEATS,
  ABBOT_CAST,
  ABBOT_END,
  ABBOT_SCENES,
  ABBOT_STEP,
  abbotPlan,
  readAbbotStart,
} from './jade-abbot-route.mjs'
import { HALL_END } from './jade-courtyard-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

function askAbbot(page, engine, report) {
  return pressRecordedKey({
    keyboard: page.keyboard,
    action: {
      phase: 'ask-abbot',
      key: engine === 'game' ? 'Space' : 'Enter',
      reason: 'ask the abbot about the undead',
      scene: 's058',
    },
    record: (entry) => report.actions.push(entry),
  })
}

export function abbotObservation(engine) {
  const source = observeStoryBattle(ABBOT_SCENES, {
    engine,
    scene: 's058',
    gameScene: 59,
    owner: 'e958',
    watched: [...ABBOT_CAST, 'e944'],
    seed: 4,
    handoffScene: 's057',
    visitScenes: ABBOT_SCENES,
    longDialogue: true,
    encounterCount: 2,
    routeContacts: ABBOT_CAST.map((owner) => ({ scene: 's058', owner })),
  })
  return observeRouteAudio([source, guardVictoryObserver(engine)].join(';'))
}
export async function runAbbot(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '043',
    name: 'jade-abbot',
    start: HALL_END,
    end: () => ABBOT_END,
    fresh: ABBOT_STEP,
    freshFacing: 'right',
    startEvent: 'outside-abbot-control',
    endEvent: 'vanished-temple-control',
    scenes: ABBOT_SCENES,
    maps: [71, 125],
    observation: abbotObservation,
    beats: ABBOT_BEATS,
    traceConfig: 'scripts/e2e/jade-abbot.config.mts',
    readStart: readAbbotStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'data/extracted/data/enemy-objects.json',
      'data/extracted/data/enemy-teams.json',
      'projects/pal/content/actors.json',
      'projects/pal/content/battle-sprites.json',
      'projects/pal/content/scenes/s054.json',
      'projects/pal/content/scenes/s056.json',
    ],
    async story(context) {
      const { engine, page, report, advance, battle, until, control } = context
      const read = () => page.evaluate(() => globalThis.__defeat.read())
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 10)
      await askAbbot(page, engine, report)
      await advance('forced-ordination', 18)
      report.guardBattle = await winHallGuard(context)
      await advance('blocked-exit', 6)
      await until(
        () =>
          page.evaluate(() => {
            const obs = globalThis.__defeat
            const { encounter, ended } = obs.read()
            return (
              encounter === 2 &&
              !ended &&
              obs.trace().events.filter((t) => t.kind === 'prepared').length === 2
            )
          }),
        Boolean,
        'L11535 must prepare a separate battle',
        30000,
      )
      assert.equal(await page.evaluate(() => globalThis.__innVictory.request()), false)
      await battle(abbotPlan)
      await advance('reform-the-bead', 25)
      // The onDefeated reward and the subsequent jade bead are self-closing.
      // Only the rescued villagers and the final reveal outside wait for input.
      await advance('release-villagers', 6)
      await advance('vanished-temple', 1, 's057')
      await control(ABBOT_END)
      const final = await read()
      assert.equal(final.encounter, 2)
      report.abbotExit = {
        cash: final.state.cash,
        inventory: final.state.inventory,
        party: final.state.party,
        position: final.state.position,
        facing: final.state.facing,
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runAbbot()
