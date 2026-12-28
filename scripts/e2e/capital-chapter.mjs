import assert from 'node:assert/strict'
import { capitalMain } from './capital-routes.mjs'

export const capitalEntry = capitalMain[0].spec
export const summitGoal = capitalMain.at(-1).spec
export const capitalDrivers = new Map()
for (const [i, { spec, run }] of capitalMain.entries()) {
  assert.equal(spec.fragment, String(97 + i).padStart(3, '0'))
  assert.equal(typeof run, 'function')
  if (i) {
    const previous = capitalMain[i - 1].spec
    assert.deepEqual(spec.start, previous.end)
    assert.equal(spec.startEvent, previous.endEvent)
  }
  capitalDrivers.set(spec.fragment, run)
}
assert.equal(summitGoal.fragment, '120')
assert.deepEqual(summitGoal.end, { scene: 's155', position: [132, 68], facing: 'left' })

export function capitalPlan(last = summitGoal.fragment) {
  const ids = Array.from(capitalDrivers.keys())
  assert(capitalDrivers.has(last), 'unregistered capital terminal')
  return ids.slice(0, ids.indexOf(last) + 1)
}
export function verifySummit(trace, game) {
  const { control, routeReady, routeDialogue, scene, actors } = trace.final
  assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, 's155'])
  assert(trace.worldRenders.some((q) => q.scene === 's155'))
  assert(!trace.worldRenders.some((q) => q.scene === 's157'), 'entered the courtyard')
  // The master's next exchange and the transfer share the same cell.
  // Both must still be armed after reload, and neither may have started.
  for (const [id, state, sprite, label, mode] of [
    [2518, 2, game ? 16 : 'jiu-jianxian', 'L_22546', 8],
    [2520, 1, game ? 0 : null, 'L_22607', 5],
  ]) {
    const actor = actors[`e${id}`]
    assert.deepEqual([actor.state, actor.visible, actor.sprite], [state, true, sprite])
    assert.deepEqual(actor.position, game ? [1552, 1336] : [132, 35, 0])
    if (game) assert.deepEqual([actor.trigger, actor.triggerMode], [label, mode])
    assert(
      !trace.causes.some((e) =>
        game
          ? e.phase === 'command' && e.channel === 'trigger' && e.scene === 's155' && e.actor === id
          : e.phase === 'run-started' && e.author?.entity === `e${id}`,
      ),
      `courtyard event e${id} fired`,
    )
  }
}
