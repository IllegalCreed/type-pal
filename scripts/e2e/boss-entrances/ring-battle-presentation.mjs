import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { expectedDialoguePages, speaker, subtitle } from './dialogue.mjs'

export function checkRingPresentation(
  spec,
  source,
  events,
  draws,
  { trigger, launch, entry, menu, won, control },
  game,
) {
  const expected = source.ring
  const window = (event) => event.atMs > entry.atMs && event.atMs < menu.atMs
  const audible = (event) => event.context === 'running'
  const dialogue = draws
    .filter((draw) => window(draw) && draw.scene === spec.scene && draw.slots.length > 0)
    .map(({ atMs, slots }) => ({
      atMs,
      slots: slots.map(({ slot, speaker: name, portrait, portraitLayout, lines }) => ({
        slot,
        speaker: speaker(name),
        portrait,
        portraitLayout,
        lines: lines.map(subtitle).filter(Boolean),
      })),
    }))
  const pages = expectedDialoguePages(source.turnStart).map((page) => ({
    ...page,
    portraitLayout: true,
  }))
  assert.equal(pages.length, 6, 'six original battle pages')
  const full = pages.map((page, i) => {
    const slots = i === 4 ? [page, pages[3]] : [page]
    const draw = dialogue.find(
      ({ slots: actual }) =>
        actual.length === slots.length &&
        slots.every((slot) => actual.some((candidate) => isDeepStrictEqual(candidate, slot))),
    )
    assert(draw, `missing ring battle page ${i + 1} with all intended portraits`)
    return draw
  })
  assert(
    full.every(({ atMs }, i) => i === 0 || full[i - 1].atMs < atMs),
    'ring page order',
  )

  const stop = events.find(
    (event) =>
      window(event) &&
      event.kind === (game ? 'music-stop' : 'music-fade-out') &&
      event.track === spec.music &&
      audible(event),
  )
  assert(stop, 'native battle track stops or starts fading at the script cue')
  if (!game) assert.equal(stop.ms, expected.fadeMs, 'authored battle fade duration')
  assert(full[4].atMs < stop.atMs && stop.atMs < full[5].atMs, 'music stop between the two pages')
  const effects = events.filter(
    (event) => window(event) && event.kind === 'sfx-start' && event.asset === expected.cue,
  )
  assert.equal(effects.length, 1, 'ring challenge sound plays once')
  const [sound] = effects
  assert(audible(sound) && sound.atMs > full[5].atMs, 'sound follows the final timed line')
  assert(dialogue.at(-1).atMs < sound.atMs, 'battle dialogue is cleared before the sound')
  const restart = events.find(
    (event) =>
      event.kind === 'music-start' && event.track === expected.restartTrack && window(event),
  )
  assert(restart && audible(restart), 'native duel music starts before player selection')
  const waitMs = restart.atMs - sound.atMs
  assert(
    Math.abs(waitMs - expected.waitMs) < 100,
    `ring duel music after source wait (${waitMs}ms, expected ${expected.waitMs}ms)`,
  )

  const frames = events.filter(({ kind }) => kind === 'world-drawn')
  const visible = ({ colors }) => colors.some(([r, g, b]) => r || g || b)
  const moves = []
  for (const frame of frames) {
    if (frame.order <= trigger.order || frame.order >= launch.order) continue
    const actor = frame.actors.e548
    if (!actor || isDeepStrictEqual(moves.at(-1)?.position, actor.position)) continue
    moves.push({ atMs: frame.atMs, camera: frame.camera, ...actor })
  }
  assert.deepEqual(
    moves.map(({ position }) => position),
    expected.movements,
    'Yueru actual movement',
  )
  assert(
    moves.every(({ frame, asset }) => Number.isInteger(frame) && asset === expected.yueruSprite),
    'Yueru uses the actual movement sprite',
  )
  let nextStep = 1
  const movementIntervals = expected.movementBeats.map(({ count, intervalMs }, i) => {
    const run = moves.slice(nextStep, nextStep + count)
    nextStep += count
    const intervals = run.slice(1).map(({ atMs }, index) => atMs - run[index].atMs)
    assert(
      intervals.every((elapsed) => Math.abs(elapsed - intervalMs) <= 50),
      `ring movement ${i + 1} cadence: ${JSON.stringify(intervals)}ms`,
    )
    return intervals
  })
  const returned = frames.find(
    (frame) => frame.order > won.order && frame.scene === spec.scene && visible(frame),
  )
  assert(returned && returned.order < control.order, 'actual first visible ring return')
  assert.deepEqual(
    [returned.leader, returned.camera],
    [expected.leader, expected.camera],
    'ring return at the source party position and camera anchor',
  )
  assert.deepEqual(
    [returned.actors.e547 ?? null, returned.actors.e548?.position, returned.actors.e551?.position],
    [null, expected.movements.at(-1), expected.patriarch],
    'ring winner and Lin family actors at the actual first visible return',
  )
  const successorMusic = events.find(
    (event) =>
      event.kind === 'music-start' &&
      event.track === expected.successorTrack &&
      event.order > returned.order,
  )
  assert(
    successorMusic && audible(successorMusic) && successorMusic.order < control.order,
    'Lin family music starts before the first visible frame',
  )
  for (const frame of frames.filter((frame) => frame.scene === control.scene && visible(frame))) {
    assert.deepEqual(
      [frame.camera, frame.leader],
      [control.camera, control.leader],
      'successor geometry throughout the recorded entrance',
    )
  }
  return { full, stop, sound, restart, waitMs, moves, movementIntervals, returned, successorMusic }
}
