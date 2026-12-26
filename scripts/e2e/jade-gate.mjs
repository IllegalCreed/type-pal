import { recoveryEnd } from './baihe-recovery-route.mjs'
import {
  JADE_BEATS,
  JADE_END,
  JADE_ROUTE,
  JADE_STEP,
  ROAD,
  readGateStart,
  TEMPLE_PATH,
} from './jade-gate-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { caveVictoryObserver, crossEncounters, unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export function gateObservation(engine) {
  const ranges = [
    [53, 903, 922],
    [52, 884, 902],
    [49, 800, 842],
    [54, 923, 930],
    [56, 936, 943],
  ]
  const routeContacts = ranges.flatMap(([id, lo, hi]) =>
    Array.from({ length: hi - lo + 1 }, (_, i) => ({ scene: `s0${id}`, owner: `e${lo + i}` })),
  )
  const observation = observeStoryBattle(TEMPLE_PATH, {
    engine,
    scene: 's054',
    gameScene: 55,
    owner: 'e929',
    watched: routeContacts.map((t) => t.owner),
    visitScenes: TEMPLE_PATH,
    routeContacts,
    battleContacts: ROAD.encounters.map(([s, id]) => ({ scene: `s0${s}`, owner: `e${id}` })),
    encounterCount: ROAD.encounters.length,
    seed: 4,
    longDialogue: true,
  })
  return [observeRouteAudio(observation), caveVictoryObserver(engine, ROAD)].join(';')
}
export async function runJadeGate(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '041',
    name: 'jade-gate',
    start: recoveryEnd,
    end: () => JADE_END,
    fresh: JADE_STEP,
    freshFacing: 'up',
    startEvent: 'han-family-trio-control',
    endEvent: 'jade-gate-control',
    exitActor: 'e938',
    waitForRemoval: true,
    scenes: TEMPLE_PATH,
    maps: [49, 47, 46, 59, 69],
    extraSources: [
      'data/extracted/data/enemy-pos.json',
      'data/extracted/data/level-up-exp.json',
      'data/extracted/data/level-up-magic.json',
      'projects/pal/content/actors.json',
    ],
    observation: gateObservation,
    beats: JADE_BEATS,
    traceConfig: 'scripts/e2e/jade-gate.config.mts',
    readStart: readGateStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      const { engine, report, page, walk, advance, control, press } = ctx
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 55)
      const [room, yard, guard, bridge, fork, monk, gate] = JADE_ROUTE
      const talk = engine === 'game' ? 'Space' : 'Enter'
      await walk(room)
      await walk(yard)
      await walk(guard)
      await control({ ...guard.completion, facing: 'down' })
      await press(talk, 'ask-bridge-guard')
      await advance('guard-directions', 3)
      await control(guard.completion)
      await walk(bridge)
      await crossEncounters(ctx, [fork])
      await walk(monk)
      await control({ ...monk.completion, facing: 'down' })
      // 0x11 moves only on alternating field ticks. Ask on the same
      // corner of the patrol regardless of the arrival tick's parity.
      await page.waitForFunction(
        () => {
          const { frames, worlds } = window.__palacePresentation.read()
          const monk = worlds[frames.at(-1)?.world]?.cast.find((a) => a.id === 'e939')
          return monk?.position[0] === 1216 && monk.position[1] === 1808
        },
        undefined,
        { timeout: 1500 },
      )
      await press(talk, 'ask-passing-monk')
      await advance('amitabha', 6)
      await control(monk.completion)
      await walk(gate)
      await advance('zhize', 17)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runJadeGate()
