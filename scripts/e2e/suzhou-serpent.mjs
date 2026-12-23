import { enemyEscapeObserver } from './battle-enemy-escape-observer.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { ALARM_END } from './suzhou-alarm-route.mjs'
import {
  readSerpentStart,
  SERPENT_BEATS,
  SERPENT_END,
  SERPENT_ROUTE,
  SERPENT_SCENES,
  SERPENT_STEP,
} from './suzhou-serpent-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

// One recorder owns exploration. Add the battle-only render evidence to
// the trace sealed by the ordinary story runner.
function attachFlightTrace() {
  const trace = globalThis.__defeat.trace
  globalThis.__defeat.trace = () => ({ ...trace(), flight: globalThis.__enemyEscape.trace() })
}
export function serpentObservation(engine) {
  const story = observeSuzhouBattle(
    engine,
    SERPENT_SCENES,
    'e602',
    [
      'e572',
      'e573',
      'e575',
      'e577',
      'e578',
      'e579',
      'e580',
      'e581',
      'e583',
      'e584',
      'e585',
      'e591',
      'e595',
      'e596',
      'e597',
      'e598',
      'e599',
      'e601',
      'e602',
      'e604',
      'e605',
      'e606',
      'e607',
      'e613',
      'e614',
      'e615',
      'e616',
      'e617',
      'e618',
      'e619',
      'e633',
      'e634',
    ],
    [
      { scene: 's034', owner: 'e571' },
      ...['e596', 'e597', 'e598', 'e599', 'e589'].map((owner) => ({ scene: 's035', owner })),
      { scene: 's036', owner: 'e602' },
      { scene: 's039', owner: 'e633' },
    ],
    's036',
    { longDialogue: true },
  )
  return [
    enemyEscapeObserver({ engine, scene: 's036', owner: 'e602', seed: 4 }),
    story,
    `(${attachFlightTrace.toString()})()`,
  ].join(';')
}
export async function runSuzhouSerpent(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '031',
    name: 'suzhou-serpent',
    start: ALARM_END,
    end: () => SERPENT_END,
    fresh: SERPENT_STEP,
    freshFacing: 'left',
    startEvent: 'hall-alarm-control',
    endEvent: 'hillside-partners-control',
    scenes: SERPENT_SCENES,
    maps: [32, 15, 51, 33, 35],
    observation: serpentObservation,
    beats: SERPENT_BEATS,
    traceConfig: 'scripts/e2e/suzhou-serpent.config.mts',
    readStart: readSerpentStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ walk, advance, control }) {
      const [garden, warning, serpent, hillside] = SERPENT_ROUTE
      await walk(garden)
      await walk(warning)
      await advance('yueru-warning', 7)
      await control({ scene: 's036', position: [65, -3] })
      await walk(serpent)
      await advance('serpent-flight', 3)
      await advance('broken-room', 20, 's037')
      await control({ scene: 's039', position: [112, 11] })
      await walk(hillside)
      await advance('partners', 15)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouSerpent()
