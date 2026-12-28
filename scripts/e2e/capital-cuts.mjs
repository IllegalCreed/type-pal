import assert from 'node:assert/strict'
import { cameraAt } from './story-world-frames.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { blackoutWindows, changeRows, leader } from './suzhou-world-draws.mjs'

// L17982 is already on step two at first light. Only the next five
// increments and the sixth at the fade boundary can affect this camera.
function upstairs(rows, { end, to }, origin) {
  const light = rows.slice(end + 1, to + 2)
  const steps = changeRows(light, (q) => leader(q).position)
  assert(steps.length === 6 || steps.length === 7)
  const cameras = new Map()
  let n = 0
  for (const q of light) {
    if (q === steps[n + 1]) n++
    const time = q.atMs - light[0].atMs
    assert(Math.abs(steps[n].atMs - light[0].atMs - n * 100) < 85 && time - n * 100 < 145)
    cameras.set(q.id, cameraAt([origin[0] + 4 * (n + 2), origin[1] + 2 * (n + 2)]))
  }
  return cameras
}

export function estateCuts(plan) {
  return ({ game, commands }, rows, scenes, ports) => {
    const cuts = blackoutWindows(rows)
    assert.equal(cuts.length, plan.length)
    const masked = new Set()
    const fades = cuts.map((cut, i) => {
      const [scene, arrival, idx, dialogue] = plan[i]
      const [ip, feet] = Array.isArray(idx) ? idx : ports[idx]
      const place = ip === 17980 ? 18022 : ip === 18108 ? 18113 : ip
      const held = ip === 17980 || ip === 18108
      if (ip === 17377) {
        assert.equal(commands[17380].opcode, 80)
        assert.equal(scene, arrival)
      } else {
        assert.equal(commands[held ? ip : ip - 1].sceneId, Number(arrival.slice(1)) + 1)
        if (ip === 17980) assert.equal(commands[17977].opcode, 80)
        else assert.equal(commands[ip + 1].opcode, 80)
      }
      assert(scenes.includes(scene) && scenes.includes(arrival))
      assert.equal(commands[place].opcode, 70)
      const origin = destination(commands[place].operands)
      const full = rows[cut.to + 1]
      if (dialogue) assert(full.slots.length && full.slots[0].slot === dialogue)
      return inspectCurtain({
        game,
        rows,
        cut,
        ip,
        masked,
        scenes: [scene, arrival],
        hold: held,
        departing: cameraAt(feet),
        incoming: cameraAt(origin),
        moving: ip === 15616 ? upstairs(rows, cut, origin) : undefined,
        // Exact page, speaker, portrait and ink onset are independently
        // checked on the original sequence in inspectScene.
        firstFullInk: dialogue ? () => [full.slots, full.marks] : undefined,
      })
    })
    return { fades, masked }
  }
}
