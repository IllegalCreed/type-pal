import assert from 'node:assert/strict'
import { equipBead, installBeadDraw } from './baihe-bead-menu.mjs'
import {
  BEAD_BATTLES,
  BEAD_END,
  BEAD_LEGS,
  BEAD_MAPS,
  BEAD_SCENES,
  BEAD_STEP,
  CEMETERY_END,
  GATE_RETURN,
  readBeadStart,
} from './baihe-bead-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { installTravelDrawWitness } from './suzhou-arrival-menu.mjs'
import { caveVictoryObserver, crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
export function beadObservation(engine) {
  const contacts = [
    [64, 1218, 1236],
    [60, 1117, 1173],
  ].flatMap(([s, a, b]) =>
    Array.from({ length: b - a + 1 }, (_, i) => ({ scene: `s0${s}`, owner: `e${a + i}` })),
  )
  if (engine === 'reforge') contacts.push({ scene: 's064', owner: 'tomb-stairs' })
  const observation = observeStoryBattle(BEAD_SCENES, {
    engine,
    scene: 's064',
    gameScene: 65,
    owner: 'e1222',
    watched: contacts.map((t) => t.owner),
    visitScenes: BEAD_SCENES,
    routeContacts: contacts,
    battleContacts: BEAD_BATTLES.encounters.map(([s, id]) => ({
      scene: `s0${s}`,
      owner: `e${id}`,
    })),
    encounterCount: BEAD_BATTLES.encounters.length,
    seed: 4,
    longDialogue: true,
  })
  return [
    observeRouteAudio(observation),
    caveVictoryObserver(engine, BEAD_BATTLES),
    `(${installTravelDrawWitness})()`,
    `(${installBeadDraw})(${engine === 'game'})`,
  ].join(';')
}
export async function runBead(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '045',
    name: 'baihe-bead',
    start: CEMETERY_END,
    end: () => BEAD_END,
    fresh: BEAD_STEP,
    freshFacing: 'down',
    startEvent: 'cemetery-entrance-control',
    endEvent: 'tomb-entrance-control',
    scenes: BEAD_SCENES,
    maps: BEAD_MAPS,
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'data/extracted/data/enemy-objects.json',
      'data/extracted/data/enemy-teams.json',
      'data/extracted/data/enemies.json',
      'projects/pal/content/actors.json',
      'projects/pal/content/items.json',
    ],
    observation: beadObservation,
    beats: [530],
    traceConfig: 'scripts/e2e/baihe-bead.config.mts',
    readStart: readBeadStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      const { page, report, engine, advance, walk, control } = ctx
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 60)
      const [blocked, pass, back, again] = BEAD_LEGS
      const accessories = () => page.evaluate(() => globalThis.__beadWearers())
      report.startGears = await accessories()
      assert.deepEqual(report.startGears, ['249', '248', '253'])
      await crossEncounters(ctx, [blocked])
      await advance('blocked-by-the-mist', 1, 's064')
      await control({ scene: 's064', position: GATE_RETURN })
      await equipBead(ctx)
      await control({ scene: 's064', position: GATE_RETURN })
      for (const leg of [pass, back, again]) {
        await walk(leg)
        assert.deepEqual(await accessories(), ['249', '274', '253'])
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBead()
