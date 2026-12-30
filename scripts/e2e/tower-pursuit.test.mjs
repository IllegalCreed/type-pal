import assert from 'node:assert/strict'
import test from 'node:test'
import { require as load } from 'tsx/cjs/api'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { main } from './tower-routes.mjs'
import { actualFunction, gameFile, source } from './trace-source-fixture.mjs'

const { isWalkable } = load('../../packages/game/src/core/scene-collision.ts', import.meta.url)
const { walkFrameMod } = load('../../packages/game/src/core/npc-walk-frame.ts', import.meta.url)

// Map 142, cols 19–26, rows 91–99. Bits 0/1 are the lower/upper blocking
// flags. Only e2718 can obstruct the party within this contact window.
function corridor() {
  const cells = []
  const rows = [
    '03000000',
    '00300002',
    '00210021',
    '02100210',
    '21002100',
    '10003000',
    '00000300',
    '00000030',
    '30000003',
  ]
  for (const [row, flags] of rows.entries()) {
    cells[row + 91] = []
    for (const [col, mask] of [...flags].entries())
      cells[row + 91][col + 19] = {
        lower: (Number(mask) & 1) << 13,
        upper: (Number(mask) & 2) << 12,
      }
  }
  return { width: 64, height: 128, cells }
}

test('first descent commits every step before e2718 takes control, including either chase tie', () => {
  const map = corridor()
  const chase = new Function(
    'isObstacle',
    'walkFrameMod',
    'Math',
    `${actualFunction(source(gameFile), 'monsterChasePlayer')}\nreturn monsterChasePlayer`,
  )
  const { walk } = main.find((row) => row.id === 'first-descent')
  const { steps } = fixedRoutePlan('game', walk)
  // s165 L41093, ground chase speed 4, range 7. Before entering the
  // corridor the previous encounter cannot advance this stationary guard.
  const guard = {
    id: 2718,
    x: 704,
    y: 1552,
    sState: 2,
    facing: 'down',
    nSpriteFrames: 0,
    nSpriteFramesAuto: 11,
  }
  const distance = ([x, y], npc) => Math.abs(x - npc.x) + 2 * Math.abs(y - npc.y)
  assert(steps.slice(0, 242).every((step) => distance(step.from, guard) >= 7 * 32))
  const alternatives = [0.25, 0.75].map((random) =>
    chase(
      (x, y) => !isWalkable(map, x, y),
      walkFrameMod,
      Object.create(Math, { random: { value: () => random } }),
    ),
  )
  let reachable = [guard]
  for (let i = 242; i < 249; i++) {
    const {
      from: [x, y],
      to,
    } = steps[i]
    const next = new Map()
    for (const state of reachable) {
      assert(distance([x, y], state) >= 48, 'early contact')
      for (const advance of alternatives) {
        const npc = { ...state }
        advance({ party: { x, y }, wChaseRange: 1 }, npc, 4, 7, false)
        assert(isWalkable(map, ...to, [npc]), `e2718 can block step ${i + 1}`)
        next.set([npc.x, npc.y, npc.facing].join(), npc)
      }
    }
    reachable = [...next.values()]
  }
  assert.deepEqual(steps[248].to, [720, 1528])
  for (const npc of reachable) assert.equal(distance(steps[248].to, npc), 32)
})
