/** The same normal inputs are consumed on both engines; coordinates are authored grid cells. */
export const TEMPLE_RETURN_SCENES = ['s011', 's007', 's006', 's004', 's003']
export const TEMPLE_RETURN_MAPS = [19, 5, 4, 1, 10]
export const TEMPLE_RETURN_START = { scene: 's011', position: [46, 4], facing: 'down' }
export const TEMPLE_RETURN_CHECKPOINT = { scene: 's004', position: [95, 16], facing: 'up' }
export const TEMPLE_RETURN_END = { scene: 's003', position: [137, 71], mode: 'dialogue' }
export const TEMPLE_RETURN_STANDING_START = {
  'leave-temple': 0,
  'meet-white-miao-envoys': 0,
  'reach-inn-door': 0,
}

export function returnPageContents(engine, { key, text }) {
  const cue = JSON.parse(key)
  // The initial draw belongs to each browser's clock. Keep both original timestamps in the report.
  if (engine === 'reforge') delete cue.pageStartedAtMs
  return { cue, text }
}

const keys = { L: 'ArrowLeft', U: 'ArrowUp', D: 'ArrowDown', R: 'ArrowRight' }

function leg(id, scene, start, holds, to, position, mode = 'ready') {
  return {
    id,
    scene,
    start,
    holds: holds.split(' ').map((hold) => [keys[hold[0]], Number(hold.slice(1))]),
    completion: { scene: to, position, mode },
  }
}

export const TEMPLE_RETURN_FRESH = leg(
  'enter-inn',
  's004',
  [95, 16],
  'U1',
  's003',
  [137, 71],
  'dialogue',
)

export const TEMPLE_RETURN_ROUTE = [
  leg('leave-temple', 's011', [46, 4], 'D6 R1 D3 L1 D6', 's007', [76, 12], 'dialogue'),
  leg('meet-white-miao-envoys', 's007', [76, 12], 'D2 R23', 's007', [99, 14], 'dialogue'),
  leg('leave-temple-grounds', 's007', [99, 14], 'R6', 's006', [18, 5]),
  leg(
    'cross-hillside',
    's006',
    [18, 5],
    'U7 R5 U2 R11 D21 R9 D9 R11 D8 R12 D4 R12 U2 R1 U1 R1 U2 R1 U1 R21 D3 R27 D19 R10 D9 R38',
    's004',
    [93, 79],
  ),
  leg('reach-inn-door', 's004', [93, 79], 'R8 U62 L6 U1', 's004', [95, 16]),
  TEMPLE_RETURN_FRESH,
]

// Both engines run the ambient patrol independently. Keep recording real
// idle paints until the same foot and facing coincide with the standing cue.
export async function sealInnDoor(game, host = globalThis) {
  const deadline = performance.now() + 30_000
  const probe = host.__palacePresentation
  while (performance.now() < deadline) {
    const standing = await host.__routeWaitStandingPhase({ game, stepFrame: 0 })
    const { frames, worlds } = probe.read()
    const last = frames.at(-1)
    const world = last?.painted && worlds[last.world]
    if (world?.scene !== 's004') throw new Error('lost inn door during standing observation')
    const patrol = world.cast.find((actor) => actor.id === 'e93')
    if (patrol?.position[0] === 1104 && patrol.position[1] === 952 && patrol.facing === 'down') {
      probe.seal()
      return { standing, frame: last.id }
    }
  }
  throw new Error('inn-door patrol did not return to the paired standing cue')
}
