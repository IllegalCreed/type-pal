import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'
import { readGateStart } from './suzhou-gate-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scene = 's047'
const keys = { R: 'ArrowRight', L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown' }
const leg = (id, start, path, position) => ({
  id,
  scene,
  start,
  holds: path.split(' ').map((t) => [keys[t[0]], Number(t.slice(1))]),
  completion: { scene, position, mode: 'ready' },
})

// From the post-fox position walk around the partition. The second
// encounter with e771 is a touch. Only the last visit is a conversation.
export const maidVisits = [
  [761, 9424, 9427, 'D10 L5 D10 R24 D4 L1 D14 L1 U1', [79, 13]],
  [771, 9600, 9602, 'D38 R25 U8 L15 U1', [89, 42]],
  [773, 9614, 9615, 'D1 R15 D8 L26 U24 L5', [73, 27]],
  [772, 9609, 9610, 'D1 L2', [71, 28]],
  [770, 9593, 9596, 'U1 L2 D2', [69, 29]],
  [766, 9445, 9447, 'L1', [68, 29]],
  [767, 9448, 9451, 'U3', [68, 26]],
  [765, 9440, 9444, 'L6 U1 L1', [61, 25]],
  [762, 9428, 9431, 'D1 L5 U1 L1', [55, 25]],
  [763, 9432, 9435, 'D5 R2', [57, 30]],
  [764, 9436, 9439, 'D1 L1 D1', [56, 32]],
  [771, 9603, 9605, 'R15 D4 R1', [72, 36]],
]
export const maidRoute = maidVisits.map(([id, ip, , path, end], i) =>
  leg(
    ip === 9600 ? 'second-flight' : `ask-${id}`,
    i ? maidVisits[i - 1][4] : FOX_END.position,
    path,
    end,
  ),
)

const end = { scene, position: maidVisits.at(-1)[4], facing: 'right' }
export const maidSpec = {
  fragment: '036',
  name: 'suzhou-maids',
  start: FOX_END,
  end: () => end,
  fresh: leg('after-readback', end.position, 'L1', [71, 36]),
  freshFacing: 'left',
  startEvent: 'fox-defeated-control',
  endEvent: 'last-maid-control',
  scenes: [scene],
  maps: [43],
  beats: [],
  traceConfig: 'scripts/e2e/suzhou-gate.config.mts',
  readStart: readGateStart,
  verifyStart: (engine, trace, raw) => verifyTempleRestore(engine, trace, JSON.parse(raw)),
  observation: (engine) =>
    observeRouteAudio(
      observeSuzhouBattle(
        engine,
        [scene],
        'e771',
        Array.from({ length: 32 }, (_, i) => `e${757 + i}`),
        Array.from({ length: 17 }, (_, i) => `e${757 + i}`),
        scene,
        { longDialogue: true },
      ),
    ),
}
export async function runMaids(args) {
  await runSuzhouStory({
    ...maidSpec,
    args,
    async story({ walk, advance, press, control, engine, page }) {
      const game = engine === 'game'
      await unlockCaveAudio(page, engine)
      for (const [i, visit] of maidRoute.entries()) {
        await walk(visit)
        if (maidVisits[i][1] === 9600) {
          // The maid crosses two rooms and is no longer visible. Use her
          // actual release, not a wall-clock sleep or a guessed number of ticks.
          await page.waitForFunction(
            (game) => {
              const actor = window.__readErrandStatus().final.actors.e771
              return game
                ? actor?.triggerMode === 2
                : actor?.behavior?.triggerActivation?.value?.on === 'interact'
            },
            game,
            { timeout: 52000 },
          )
        } else {
          await press(game ? 'Space' : 'Enter', visit.id)
          await advance(visit.id, 1)
        }
        await control(visit.completion)
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runMaids(process.argv.slice(2))
