import assert from 'node:assert/strict'
import { hasInk } from './story-world-frames.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import { blackoutWindows } from './suzhou-world-draws.mjs'

const room = ['s140', [1184, 1216]]
const grove = ['s141', [1184, 272]]
const tree = ['s142', [320, 784]]
const bedside = ['s143', [736, 448]]
const spell = ['s140', [1168, 1208]]
const fades = [
  [21657, ['s139', [384, 640]], ['s138', [1392, 1320]]],
  [21876, ['s138', [1216, 1104]], room, true],
  [21979, room, grove],
  [22264, grove, room],
  [21988, room, tree],
  [22295, tree, bedside],
  [22337, bedside, room, 'timed'],
  [22000, room, room],
  [22108, spell, null, true],
  [22114, null, ['s155', [864, 1488]]],
]

// The first page after brightening is independently read by lines or
// memoryDialogue. Its opening draw may contain only the title or the scroll.
function entryText(ip, q) {
  const plan = new Map([
    [21876, ['top', 6]],
    [22000, ['top', 37]],
    [22295, ['center', null]],
  ])
  if (!plan.has(ip) || !q.slots.length) return [[], []]
  assert.deepEqual(
    q.slots.map((s) => [s.slot, s.portrait]),
    [plan.get(ip)],
  )
  return [q.slots, q.marks]
}

// The two edges of RNG 3 share the same black interval as the live
// transfer. summitFilm owns every movie draw, including its final hold.
function movieEdge(rows, cut, from, film) {
  const { from: i, firstBlack, end, to } = cut
  if (from) {
    const before = rows[i - 1]
    assert(before.dialogueWait && hasInk(before))
    assert(firstBlack <= rows.findIndex((q) => q.id === film.first))
    for (const q of rows.slice(i, firstBlack)) {
      assert(q.effects.held)
      assert.deepEqual(
        [q.world, q.cast, q.slots, q.marks, q.dialogueWait],
        [before.world, before.cast, before.slots, before.marks, before.dialogueWait],
      )
      assert.deepEqual([q.world.scene, q.world.camera], from)
    }
  } else {
    assert(rows[i - 1].id >= film.last && rows[end].id >= film.dark)
    const reveal = rows.slice(end + 1, to + 2)
    for (const q of reveal) {
      assert(q.lit && !q.cinematic && !hasInk(q))
      assert.deepEqual([q.world.scene, q.world.camera], fades.at(-1)[2])
    }
    assert(Math.abs(rows[to].atMs - rows[end].atMs - 600) < 110)
  }
}
export function flightCuts({ r, rows }, source, film) {
  const game = r.engine === 'game'
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, fades.length)
  const masked = new Set()
  return cuts.map((cut, i) => {
    const [ip, depart, arrive, hold] = fades[i]
    const instruction = source.commands[ip]
    assert.equal(instruction.opcode, 80)
    const outDuration = 600 * Math.max(1, instruction.operands[0])
    const { from, firstBlack, end, to } = cut
    const last = rows[firstBlack - 1]
    const visible = rows[firstBlack].atMs - rows[from].atMs
    if (game) {
      const out = rows.slice(from, end + 1).filter((q) => q.effects.paletteFade === 'out')
      assert(out.length >= firstBlack - from && out.every((q) => q.effects.caller === ip))
      assert(
        Math.abs(out.at(-1).atMs - rows[from].atMs - outDuration) < 100,
        `L_${ip} fade deadline`,
      )
    } else {
      const start = rows.slice(from, firstBlack).find((q) => q.effects.paletteFade > 0)
      const elapsed = last.atMs - start.atMs
      const delta = last.effects.paletteFade - start.effects.paletteFade
      assert(delta > 0.75 && Math.abs(elapsed / delta - outDuration) < 90, `L_${ip} fade speed`)
    }
    if (!arrive || !depart) {
      assert(Math.abs(visible - outDuration) < 100)
      movieEdge(rows, cut, depart, film)
      return { from: rows[from].id, end: rows[to].id }
    }
    return inspectCurtain({
      game,
      rows,
      cut,
      masked,
      ip,
      scenes: [depart[0], arrive[0]],
      departing: depart[1],
      incoming: arrive[1],
      hold,
      outDuration,
      firstFullInk: () => entryText(ip, rows[to + 1]),
    })
  })
}
