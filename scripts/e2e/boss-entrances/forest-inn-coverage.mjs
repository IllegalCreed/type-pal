import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { sourceDialogueGroups } from '../rendered-dialogue-comparison.mjs'
import { bindPresentedWorld } from './presented-world.mjs'
import { inspectWorldDialogueCoverage } from './world-dialogue-coverage.mjs'

function seatingRoute(commands, originalInn, actor, segments) {
  const original = originalInn.eventObjects.find(({ id }) => `e${id}` === actor)
  const origin = [original.x, original.y]
  const marks = []
  for (const { ip, steps, dx, dy } of segments) {
    const {
      opcode,
      operands: [x, y, half],
    } = commands[ip]
    assert.equal(opcode, Math.abs(dy) === 3 ? 0x10 : 0x11)
    const [left, top] = marks.at(-1) ?? origin
    for (let i = 1; i < steps; i++) marks.push([left + dx * i, top + dy * i])
    // PAL_NPCWalkTo snaps the last step. At 16784 this covers the final
    // ten horizontal pixels before the slower walk starts at 16785.
    marks.push([x * 32 + half * 16, y * 16 + half * 8])
  }
  return { actor, origin, marks, start: segments[0].ip, finish: segments.at(-1).ip }
}

export function readForestInnCoverage(commands, spec, originalInn) {
  const { scene, disk, sceneRoute } = spec
  const inn = sceneRoute.visits[0]
  const grouped = (id, ...windows) =>
    sourceDialogueGroups(
      commands,
      windows.map((window) => ({ scene: id, ...window })),
    )
  assert.deepEqual([commands[inn.start].op, commands[inn.start].messageIndex], ['showDialog', 5863])
  assert.deepEqual([commands[16791].opcode, commands[16791].operands], [0x93, [65532, 0, 0]])
  assert.deepEqual([commands[16798].opcode, commands[16798].operands], [0x24, [2057, 16784, 0]])
  assert.deepEqual([commands[16856].opcode, commands[16856].operands], [0x09, [5, 0, 0]])
  assert.equal(commands[17008].opcode, 5)

  const innActors = new Set([inn.owner])
  for (const { opcode, operands } of commands.slice(inn.start, 16934)) {
    if (![0x16, 0x24, 0x49].includes(opcode) || (opcode === 0x49 && operands[1] === 0)) continue
    const id = operands[0] - 1
    if (originalInn.eventObjects.some((actor) => actor.id === id && actor.spriteNum))
      innActors.add(`e${id}`)
  }
  return {
    innScene: inn.scene,
    innActors: [...innActors],
    seating: [
      seatingRoute(commands, originalInn, inn.owner, [{ ip: 16779, steps: 16, dx: -6, dy: -3 }]),
      seatingRoute(commands, originalInn, 'e2056', [
        { ip: 16784, steps: 18, dx: -6, dy: 3 },
        { ip: 16785, steps: 4, dx: 4, dy: 2 },
      ]),
    ],
    inn: grouped(inn.scene, { first: inn.start, last: inn.leave - 2, initialSlot: 'top' }),
    ambush: grouped(scene, {
      first: sceneRoute.return.start,
      last: disk.battle - 1,
      initialSlot: 'top',
    }),
    aftermath: grouped(scene, {
      first: disk.battle + 1,
      last: spec.world.handoff.select,
      initialSlot: 'top',
    }),
    return: grouped(
      inn.scene,
      { first: spec.world.handoff.start, last: 17008, initialSlot: 'top' },
      { first: 17009, last: 17013, initialSlot: 'top' },
    ),
  }
}

// 16791 fades the room while the attendant walks. A step may arrive after
// blackout. Count the submitted pose, never the curtain as visible dialogue.
function seatingSubmissions(events, scene, first, seated) {
  const walk = []
  let fading = false
  for (const [render, drawing] of bindPresentedWorld(events)) {
    if (render.scene !== scene || !(render.atMs >= first?.atMs && render.atMs < seated?.atMs))
      continue
    const layer = render.backdrop
    if (layer?.textured && layer.lit && drawing.visible) {
      fading = layer.dark
      walk.push(drawing)
    } else if (
      fading &&
      !render.dialogue &&
      layer?.dark &&
      !layer.lit &&
      drawing.visible === false
    ) {
      walk.push(drawing)
    }
  }
  return walk
}

export function inspectForestInnCoverage({ events, draws, source, facts, bounds, entries }) {
  const [, inn, ambush, returned] = entries
  const { launch, won } = bounds
  const until = events.findLast(({ kind }) => kind === 'world-control')?.atMs ?? events.at(-1)?.atMs
  const inspect = (phase, scene, start, end, actors, background) =>
    inspectWorldDialogueCoverage({
      phase,
      scene,
      start,
      end,
      expected: facts[phase],
      actors,
      background,
      events,
      draws,
      locale: source.locale,
    })
  const visit = inspect('inn', facts.innScene, inn?.atMs, ambush?.atMs, facts.innActors, true)
  const first = visit.cues.find(({ cue }) => cue === 'dlg.5863')
  const seated = visit.cues.find(({ cue }) => cue === 'dlg.5865')
  const walk = seatingSubmissions(
    events,
    facts.innScene,
    first?.firstComplete,
    seated?.firstComplete,
  )
  visit.seating = facts.seating.map(({ actor, origin, marks, start, finish }) => {
    const positions = []
    for (const event of walk) {
      const pose = event.actors[actor]
      const previous = positions.at(-1)?.position ?? origin
      if (!pose || isDeepStrictEqual(pose.position, previous)) continue
      positions.push({
        order: event.order,
        position: pose.position,
        asset: pose.asset,
        ...(!isDeepStrictEqual(pose.position, marks.at(-1)) && {
          facing: pose.facing,
          frame: pose.frame,
        }),
      })
    }
    const mismatch = marks.findIndex((mark, i) => !isDeepStrictEqual(mark, positions[i]?.position))
    if (mismatch >= 0 || positions.length !== marks.length)
      visit.issues.push({
        issue: 'incomplete-seating-walk',
        actor,
        start,
        finish,
        steps: marks.length,
        destination: marks.at(-1),
        step: (mismatch >= 0 ? mismatch : marks.length) + 1,
        positions,
      })
    return { actor, positions }
  })
  return [
    visit,
    inspect('ambush', ambush?.scene, ambush?.atMs, launch.atMs),
    inspect('aftermath', ambush?.scene, won.atMs, returned?.atMs),
    inspect('return', facts.innScene, returned?.atMs, until),
  ]
}
