import {
  CRYPT,
  CRYPT_BATTLES,
  CRYPT_END,
  CRYPT_STEP,
  readCryptStart,
} from './baihe-crypt-route.mjs'
import { observeTomb, runTombVisit } from './baihe-tomb.mjs'
import { TOMB_END } from './baihe-tomb-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
export const cryptObservation = (engine) => observeTomb(engine, CRYPT_BATTLES)
export async function runCrypt(args = process.argv.slice(2), live) {
  return runTombVisit({
    args,
    live,
    fragment: '047',
    name: 'baihe-crypt',
    start: TOMB_END,
    end: () => CRYPT_END,
    fresh: CRYPT_STEP,
    freshFacing: 'up',
    startEvent: 'tomb-descent-control',
    endEvent: 'general-approach-control',
    observation: cryptObservation,
    readStart: readCryptStart,
    route: CRYPT,
    terminalFrames: [
      ['party', 6],
      ['party-member-1', 6],
      ['party-member-2', 6],
    ],
  })
}
if (directStoryCommand(import.meta.url)) await runCrypt()
