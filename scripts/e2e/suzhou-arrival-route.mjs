import { INN_DEPARTURE_END, TRAVEL_BUNDLE } from './inn-departure-route.mjs'

export const SUZHOU_START = INN_DEPARTURE_END
export const SUZHOU_END = { scene: 's021', position: [121, 52], facing: 'right' }
export const SUZHOU_SCENES = ['s002', 's003', 's004', 's005', 's021']
export const BAG = TRAVEL_BUNDLE
export const SCROLL = '293'
export const IRON_SWORD = '168'
export const SCROLL_SKILLS = ['377', '307']
export const TRAVEL_GOODS = { 101: 2, 105: 2, 168: 1, 238: 1, 253: 1, 293: 1 }

const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }

function leg(id, scene, start, holds, destination, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: holds.map(([key, count]) => [keys[key], count]),
    completion: { scene: destination, position, mode },
  }
}

export const SUZHOU_ROUTE = {
  approachLinger: leg(
    'approach-linger',
    's002',
    [89, 2],
    [
      ['R', 2],
      ['U', 2],
    ],
    's002',
    [91, 0],
  ),
  leaveRoom: leg(
    'leave-aunt-room',
    's002',
    [91, 0],
    [
      ['L', 5],
      ['D', 11],
    ],
    's003',
    [132, 51],
  ),
  village: leg(
    'leave-inn',
    's003',
    [132, 51],
    [
      ['D', 16],
      ['R', 2],
      ['D', 5],
      ['R', 2],
      ['D', 1],
      ['R', 1],
      ['D', 1],
    ],
    's004',
    [95, 19],
    'dialogue',
  ),
  market: leg(
    'walk-to-market',
    's004',
    [95, 19],
    [
      ['R', 24],
      ['D', 5],
      ['R', 13],
      ['D', 17],
      ['R', 7],
      ['U', 12],
    ],
    's005',
    [111, 95],
  ),
  dealer: leg(
    'approach-boat-owner',
    's005',
    [111, 95],
    [
      ['U', 30],
      ['R', 1],
      ['U', 23],
    ],
    's005',
    [112, 42],
    'dialogue',
  ),
  fresh: leg('suzhou-fresh-control', 's021', [121, 52], [['R', 1]], 's021', [122, 52]),
}
