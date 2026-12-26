import { CRYPT_END, readCryptStart } from './baihe-crypt-route.mjs'
import { readTombEntry } from './baihe-tomb-route.mjs'
export function readGeneralStart(engine, from) {
  return readTombEntry(engine, from, {
    id: '047',
    entry: 'baihe-crypt',
    read: readCryptStart,
    end: CRYPT_END,
    accepted: {
      game: '4de9031c41880b99e92d0a244a1c2cc84fd2f7fa70e98c4d018028616f3e905b',
      reforge: '5f80a88fe3ff04bf059485d59d90255640dfab70118f0f160eaf6aa5d29327bf',
    },
  })
}
// Native page-ready clocks in 100 ms units plus cumulative readable holds.
export const GENERAL_BEATS = [35, 233, 292, 337, 363, 392, 421]
export const GENERAL_END = { scene: 's059', position: [167, 57], facing: 'down' }
export const GENERAL_SCENES = ['s065', 's066', 's059']
export const GENERAL_STEP = {
  id: 'pool-readback',
  scene: 's059',
  start: GENERAL_END.position,
  holds: [['ArrowDown', 1]],
  completion: { scene: 's059', position: [167, 58], mode: 'ready' },
}
export const WAKE_GENERAL = {
  id: 'wake-general',
  scene: 's065',
  start: CRYPT_END.position,
  holds: [['ArrowUp', 1]],
  completion: { scene: 's065', position: [34, 3], mode: 'dialogue' },
}
