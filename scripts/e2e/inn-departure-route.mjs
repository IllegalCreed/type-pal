import { INN_AMBUSH_END } from './inn-ambush-route.mjs'

export const INN_DEPARTURE_SCENES = ['s001', 's002', 's003']
export const INN_DEPARTURE_START = INN_AMBUSH_END
export const INN_DEPARTURE_BEDROOM = { scene: 's001', position: [57, -24], facing: 'down' }
export const INN_DEPARTURE_END = { scene: 's002', position: [89, 2], facing: 'right' }
export const TRAVEL_BUNDLE = '280'

const keys = { L: 'ArrowLeft', R: 'ArrowRight', U: 'ArrowUp', D: 'ArrowDown' }

function leg(id, scene, start, moves, destination, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: moves.map(([dir, steps]) => [keys[dir], steps]),
    completion: { ...destination, mode },
  }
}

const upperHall = { scene: 's003', position: [123, 45] }
const lowerHall = { scene: 's003', position: [131, 52] }
const auntDoor = { scene: 's003', position: [132, 51] }
const auntRoom = { scene: 's002', position: [86, 9] }
const bedroomDoor = [
  ['R', 3],
  ['D', 11],
]

export const INN_DEPARTURE_ROUTE = {
  visitAunt: [
    leg(
      'leave-guest-room',
      's001',
      INN_DEPARTURE_START.position,
      [
        ['L', 4],
        ['D', 13],
      ],
      upperHall,
    ),
    leg(
      'day-stairs',
      's003',
      upperHall.position,
      [
        ['L', 2],
        ['D', 4],
        ['R', 1],
      ],
      lowerHall,
    ),
    leg(
      'find-aunt-in-hall',
      's003',
      lowerHall.position,
      [
        ['R', 1],
        ['D', 11],
        ['R', 3],
        ['D', 6],
      ],
      {
        scene: 's003',
        position: [135, 69],
      },
      'dialogue',
    ),
  ],
  night: leg(
    'find-linger-at-night',
    's001',
    INN_DEPARTURE_BEDROOM.position,
    bedroomDoor,
    {
      scene: 's003',
      position: [145, 45],
    },
    'dialogue',
  ),
  morning: [
    leg('leave-bedroom-in-morning', 's001', INN_DEPARTURE_BEDROOM.position, bedroomDoor, {
      scene: 's003',
      position: [143, 45],
    }),
    leg(
      'morning-stairs',
      's003',
      [143, 45],
      [
        ['L', 22],
        ['D', 4],
        ['R', 1],
      ],
      lowerHall,
    ),
    leg(
      'approach-aunt-door',
      's003',
      lowerHall.position,
      [
        ['R', 1],
        ['U', 1],
      ],
      auntDoor,
    ),
  ],
  enterAuntRoom: leg('enter-aunt-room', 's003', auntDoor.position, [['U', 1]], auntRoom),
  // Approach from the west so the aunt's scripted destination of [90,3] remains empty.
  trust: leg(
    'aunt-entrusts-the-journey',
    's002',
    auntRoom.position,
    [
      ['R', 2],
      ['U', 7],
      ['R', 1],
    ],
    {
      scene: 's002',
      position: INN_DEPARTURE_END.position,
    },
    'dialogue',
  ),
  fresh: leg('aunt-room-control', 's002', INN_DEPARTURE_END.position, [['L', 1]], {
    scene: 's002',
    position: [88, 2],
  }),
}
