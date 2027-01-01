import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { branch, point } from './yangzhou-visits.mjs'

// Long ascents outlive the ordinary landing guard. Arm its second half
// on an actual mid-flight world submission, including on the continuous run.
export function mount(parent, entry, fragment, bird) {
  const first = bird === 3298
  assert(first || bird === 3299)
  const start = first ? [121, 22] : [97, 26]
  const finish = first ? [87, -15] : [54, -15]
  const scene = 's192'
  assert.deepEqual(parent.end.position, start)
  const spec = branch(parent, {
    fragment,
    name: first ? 'miao-first-flight' : 'miao-second-flight',
    endEvent: `left-e${bird}`,
    track: 70,
    ranges: [canopyRange],
    visits: [],
    legs: [[`board-e${bird}`, first ? 'U1' : 'D1', finish, bird]],
    end: point(scene, ...finish, 'right'),
    step: ['R1', [finish[0] + 1, finish[1]], 'right'],
  })
  const [col, row] = first ? [122, 20] : [96, 27]
  spec.walks[0].cameraCheckpoint = {
    scene,
    x: 16 * (col - row) - 160,
    y: 8 * (col + row) - 112 - 320,
  }
  return { ...spec, entry, bird }
}

export function ride(spec, args, live) {
  return playCapital(spec, args, live, async (ctx) => {
    await ctx.walk(spec.walks[0])
    await ctx.control(spec.end)
    await ctx.page.waitForFunction(
      (id) => window.__readErrandStatus().final?.actors?.[id]?.visible === false,
      `e${spec.bird}`,
      { timeout: 5000, polling: 100 },
    )
  })
}
