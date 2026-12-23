import assert from 'node:assert/strict'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { ALARM_END, ALARM_ROUTE, ALARM_SCENES, readAlarmStart } from './suzhou-alarm-route.mjs'
import { readSerpentStart, SERPENT_ROUTE, SERPENT_SCENES } from './suzhou-serpent-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import { EAST_ROOM } from './suzhou-tournament-route.mjs'

// These optional conversations never write a campaign predecessor. Walk the same
// accepted approach up to the fork. No new save is used between conversations.
const garden = 's035'
const step = (id, start, holds, position, mode = 'ready') => ({
  id,
  scene: garden,
  start,
  holds,
  completion: { scene: garden, position, mode },
})
const branches = {
  hints: {
    owner: 591,
    route: [
      ALARM_ROUTE[0],
      step(
        'west-hint',
        [57, -25],
        [
          ['ArrowDown', 1],
          ['ArrowLeft', 13],
        ],
        [44, -24],
      ),
    ],
    face: 'left',
    fresh: 'right',
    waitAt: [1072, 136],
    talks: [
      ['west-hint', 9111, 9123],
      ['repeat-west', 9111, 9123],
    ],
  },
  flowers: {
    owner: 591,
    route: [
      ...ALARM_ROUTE.slice(0, 4),
      step(
        'garden-hint',
        [69, 36],
        [
          ['ArrowUp', 16],
          ['ArrowLeft', 11],
          ['ArrowUp', 44],
        ],
        [58, -24],
      ),
    ],
    face: 'up',
    fresh: 'down',
    waitAt: [1328, 264],
    talks: [
      ['garden-hint', 9124, 9127],
      ['polite-greeting', 9128, 9130],
    ],
  },
  // Enter the moving actor's range on the last step.
  cries: {
    owner: 598,
    route: [
      SERPENT_ROUTE[0],
      step('fleeing-maid', [96, 1], [['ArrowLeft', 2]], [94, 1], 'dialogue'),
    ],
    face: 'left',
    fresh: 'right',
  },
  // Wait after landing. The actor enters range while the party stands still.
  second: {
    owner: 597,
    route: [
      SERPENT_ROUTE[0],
      step(
        'western-maid',
        [96, 1],
        [
          ['ArrowDown', 5],
          ['ArrowLeft', 5],
        ],
        [91, 6],
        'dialogue',
      ),
    ],
    face: 'left',
    fresh: 'right',
  },
  // The third trigger is manual. Stand beside the route so she can resume it.
  runner: {
    owner: 599,
    route: [
      SERPENT_ROUTE[0],
      step(
        'run-to-maid',
        [96, 1],
        [
          ['ArrowUp', 4],
          ['ArrowLeft', 2],
        ],
        [94, -3],
      ),
    ],
    face: 'left',
    fresh: 'up',
  },
}
const bedside = [
  [601, 8489, 8533, 'visit-linger'],
  [601, 8534, 8538, 'repeat-linger'],
]
const names = ['e591', 'e592', 'e593', 'e594', 'e595', 'e596', 'e597', 'e598', 'e599', 'e589']
export function gardenVisit(id) {
  assert(Object.hasOwn(branches, id), 'choose hints, flowers, cries, second or runner')
  const { owner, route, face, fresh, waitAt, talks } = branches[id]
  const alarm = owner === 591
  const scenes = alarm ? ALARM_SCENES : SERPENT_SCENES
  const maps = alarm ? [34, 15, 51, 32] : [32, 15, 51, 33, 35]
  const position = route.at(-1).completion.position
  const [x, y] = position
  const next = fresh === 'up' ? [x, y - 1] : fresh === 'down' ? [x, y + 1] : [x + 1, y]
  const key = `Arrow${fresh[0].toUpperCase()}${fresh.slice(1)}`
  const contacts = names.map((entity) => ({ scene: garden, owner: entity }))
  contacts.push(
    { scene: 's036', owner: 'e601' },
    alarm ? { scene: 's038', owner: 'e621' } : { scene: 's034', owner: 'e571' },
  )
  const windows = [
    ...(id === 'flowers' ? bedside : []),
    ...(alarm
      ? talks.map(([reason, a, b]) => [owner, a, b, reason])
      : [[owner, 8762, 8765, owner === 599 ? 'speak-once' : null]]),
  ]
  const recording = {
    beats: [],
    fragment: alarm ? '030' : '031',
    name: `garden-${id}`,
    start: alarm ? EAST_ROOM : ALARM_END,
    end: () => ({ scene: garden, position, facing: face }),
    fresh: step('after-readback', position, [[key, 1]], next),
    freshFacing: fresh,
    startEvent: 'native-predecessor',
    endEvent: `${id}-control`,
    scenes,
    maps,
    observation: (engine) =>
      observeSuzhouBattle(
        engine,
        scenes,
        alarm ? 'e573' : 'e602',
        [...Array.from({ length: 46 }, (_, i) => `e${i + 572}`), 'e621', 'e625', 'e626'],
        contacts,
        alarm ? 's034' : 's036',
        { longDialogue: true },
      ),
    traceConfig: `scripts/e2e/suzhou-${alarm ? 'alarm' : 'serpent'}.config.mts`,
    readStart: alarm ? readAlarmStart : readSerpentStart,
    verifyStart: (engine, trace, raw) => verifyTempleRestore(engine, trace, JSON.parse(raw)),
  }
  return { recording, windows, route, owner, waitAt }
}

// Verification-only. The chapter film follows the main route.
export async function visitGarden(id, engine, from) {
  const { recording, route, windows, waitAt } = gardenVisit(id)
  await runSuzhouStory({
    ...recording,
    args: ['--engine', engine, '--from', from],
    async story({ walk, press, advance, control, page }) {
      async function read([, first, , reason], at) {
        if (reason) await press(engine === 'game' ? 'Space' : 'Enter', reason)
        await advance(reason ?? at.id, first === 8489 ? 9 : first === 9111 ? 3 : 1)
        await control(at.completion)
      }
      for (const leg of route) {
        await walk(leg)
        if (leg.id === 'visit-linger')
          for (const talk of windows.filter((w) => w[0] === 601)) await read(talk, leg)
      }
      if (waitAt) {
        // Bind the opportunity to address the patrolling maid to a real draw.
        await page.waitForFunction(
          ([x, y]) => {
            const view = window.__palacePresentation.read()
            const actor = view.worlds[view.frames.at(-1).world]?.cast.find((a) => a.id === 'e591')
            return actor?.position[0] === x && actor.position[1] === y
          },
          waitAt,
          { timeout: 3800 },
        )
      }
      for (const talk of windows.filter((w) => w[0] !== 601)) await read(talk, route.at(-1))
    },
  })
}
if (directStoryCommand(import.meta.url)) await visitGarden(...process.argv.slice(2))
