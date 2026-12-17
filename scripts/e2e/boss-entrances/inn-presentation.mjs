import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { expectedDialoguePages, speaker, subtitle } from './dialogue.mjs'
import { sceneChecks, spriteDigests } from './scene-comparison.mjs'

function expectedInnDialogue(source) {
  const phases = []
  const group = []
  let visible = {}
  const flush = () => {
    for (const { lines, ...page } of expectedDialoguePages(group)) {
      for (let row = 0; row < lines.length; row += 4) {
        visible = {
          ...visible,
          [page.slot]: { ...page, portraitLayout: true, lines: lines.slice(row, row + 4) },
        }
        phases.push(['top', 'bottom'].flatMap((slot) => (visible[slot] ? [visible[slot]] : [])))
      }
    }
    group.length = 0
    visible = {}
    phases.push([])
  }
  for (const command of source.turnStart) {
    if (command.opcode === 0x05) flush()
    else group.push(command)
  }
  flush()
  return phases
}

export function checkInnPresentation(
  spec,
  source,
  { events, resources },
  draws,
  { entered, trigger, entry, menu, control },
) {
  const { issues, check } = sceneChecks()
  const phases = expectedInnDialogue(source)
  const fullPages = []
  let retainedGap
  let index = 0
  for (const { atMs, scene, slots } of draws) {
    if (scene !== spec.scene || atMs < entry.atMs || atMs > menu.atMs) continue
    const actual = slots
      .map(({ speaker: name, lines, slot, portrait, portraitLayout }) => ({
        slot,
        portrait,
        portraitLayout,
        speaker: speaker(name),
        lines: lines.map(subtitle).filter(Boolean),
      }))
      .sort((a, b) => (a.slot === b.slot ? 0 : a.slot === 'top' ? -1 : 1))
    const expected = phases[index]
    if (isDeepStrictEqual(expected, actual)) {
      if (actual.length) fullPages.push({ atMs, slots: actual })
      index += 1
      continue
    }
    const previous = phases[index - 1]
    if (isDeepStrictEqual(previous, actual)) continue
    const retained = expected?.find((page) =>
      previous?.some((visible) => isDeepStrictEqual(visible, page)),
    )
    if (retained && !retainedGap && !actual.some((page) => isDeepStrictEqual(page, retained))) {
      retainedGap = {
        rule: 'retained inn dialogue slot disappeared',
        phase: index + 1,
        atMs,
        retained,
        actual,
      }
    }
    if (!actual.length) continue
    const printsExpected = actual.every(({ lines, ...style }) =>
      expected?.some(
        ({ lines: text, ...page }) =>
          isDeepStrictEqual(style, page) && lines.every((line, row) => text[row]?.startsWith(line)),
      ),
    )
    if (!printsExpected && !issues.length)
      issues.push({ rule: 'unexpected inn dialogue draw', phase: index + 1, expected, actual })
  }
  check(
    'inn battle dialogue completed every page and clear before the command menu',
    phases.length,
    index,
  )
  if (retainedGap) issues.push(retainedGap)

  const [start, duplicate] = events.filter(({ kind }) => kind === 'entrance-drawn')
  assert(start && !duplicate, 'one first visible inn entrance')
  assert.equal(start.scene, spec.scene)
  assert(entered.order < start.order && start.order < trigger.order)
  assert(
    events.some(({ kind, order }) => kind === 'world-drawn' && order === start.order - 1),
    'the entrance receipt must bind to an actual draw',
  )
  const formation = (frame) =>
    frame && {
      leader: frame.leader,
      camera: frame.camera,
      actors: Object.fromEntries(
        Object.entries(frame.actors).map(([id, { asset, position, facing, frame }]) => [
          id,
          { asset, position, facing, frame },
        ]),
      ),
    }
  check('inn actors on the first visible entrance draw', source.inn.start, formation(start))
  check('inn actors on the script return first draw', source.inn.returned, formation(control))
  check(
    'the departed Taoist stays absent throughout the later inn visit',
    [],
    events
      .filter(
        ({ kind, scene, actors }) => kind === 'world-drawn' && scene === spec.scene && actors.e62,
      )
      .map(({ atMs, actors }) => ({ atMs, actor: actors.e62 })),
  )
  const chaseFrames = events.filter(
    ({ kind, order }) => kind === 'world-drawn' && order > start.order && order < trigger.order,
  )
  const chase =
    spec.owner === 'e59'
      ? undefined
      : Object.fromEntries(
          Object.entries(source.inn.chase).map(([id, { stride, step }]) => {
            const original = source.inn.start.actors[id]
            const frames = chaseFrames.map(({ order, atMs, leader, actors }) => ({
              order,
              atMs,
              leader,
              actor: actors[id] ?? null,
            }))
            const moves = []
            let previous = original.position
            for (const sample of frames) {
              if (!sample.actor || isDeepStrictEqual(sample.actor.position, previous)) continue
              moves.push(sample)
              previous = sample.actor.position
            }
            // Every approach starts with two unobstructed chases. The door entry and the
            // half-step rule come from 0x46 and 0x4c. A later collision can change the path.
            const expected = [1, 2].map((index) => ({
              position: original.position.map((value, axis) => value + index * step[axis]),
              facing: original.facing,
              frame: original.frame + (index % 2),
            }))
            const first = moves.slice(0, expected.length)
            check(`inn chase ${id} drew two consecutive steps`, expected.length, first.length)
            check(
              `inn chase ${id} stride and gait`,
              expected,
              expected.map((_, index) => {
                const actor = first[index]?.actor
                return (
                  actor && {
                    position: actor.position,
                    facing: actor.facing,
                    frame: actor.frame,
                  }
                )
              }),
            )
            if (first.length === 2) {
              const intervalMs = first[1].atMs - first[0].atMs
              // The 100 ms world tick is observed at draw time, up to two display frames later.
              if (intervalMs < 70 || intervalMs > 135)
                issues.push({ rule: `inn chase ${id} world cadence`, actual: intervalMs })
            }
            return [id, { stride, step, frames }]
          }),
        )
  const paintDigest = spriteDigests(resources)
  const drawnSprites = (frame) =>
    frame &&
    Object.fromEntries(
      Object.entries(frame.actors).map(([id, { rect, resource }]) => {
        return [id, { rect, rgba: paintDigest(resource) }]
      }),
    )
  return {
    issues,
    fullPages,
    start,
    chase,
    returned: control,
    actorPixels: [start, control].map(drawnSprites),
  }
}
