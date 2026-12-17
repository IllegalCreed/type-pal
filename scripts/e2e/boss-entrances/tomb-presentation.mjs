import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { expectedDialoguePages, speaker, subtitle } from './dialogue.mjs'
import { sceneChecks, spriteDigests } from './scene-comparison.mjs'

export function checkTombPresentation(
  spec,
  source,
  { events, resources },
  draws,
  { trigger, launch, won, control },
) {
  const handoff = spec.world.handoff
  const original = source.tomb
  const { issues, check } = sceneChecks()
  const world = events.filter(({ kind }) => kind === 'world-drawn')
  if (source.preludePartyLayer !== undefined) {
    const drawn = world.filter(
      ({ scene, order }) => scene === spec.scene && trigger.order < order && order < control.order,
    )
    check(
      'actual party layer in the restored blood pool',
      [source.preludePartyLayer],
      [...new Set(drawn.map(({ partyLayer }) => partyLayer))],
    )
  }
  const firstSpeech = draws.find(
    ({ scene, atMs, slots }) =>
      scene === spec.scene && atMs > trigger.atMs && atMs < launch.atMs && slots.length > 0,
  )
  assert(firstSpeech, 'the speech after the boss reveal was not rendered')
  const rise = []
  for (const frame of world) {
    if (frame.order <= trigger.order || frame.atMs > firstSpeech.atMs) continue
    const actor = frame.actors[original.actor]
    if (actor && actor.frame !== rise.at(-1)?.frame) rise.push({ ...actor, atMs: frame.atMs })
  }
  if (handoff && rise[0]?.frame !== 0) {
    const previous = world.findLast(
      ({ order, scene, actors }) =>
        order < trigger.order && scene === spec.scene && actors[original.actor],
    )
    if (previous) rise.unshift({ ...previous.actors[original.actor], atMs: previous.atMs })
  }
  check(
    'all reveal frames painted before speech',
    original.poses,
    rise.map(({ frame }) => frame),
  )
  for (const pose of rise)
    check(
      'revealing actor feet and sprite',
      [original.position, original.asset],
      [pose.position, pose.asset],
    )
  const stopMusic =
    handoff &&
    events.find(
      ({ kind, order }) => kind === 'music-stop' && order > trigger.order && order < launch.order,
    )
  if (handoff) assert(stopMusic, 'music stops before the coffin begins to open')
  const intervals = rise.slice(1).map(({ atMs }, index) => {
    const previous = rise[index].atMs
    return atMs - (stopMusic && index === 0 ? Math.max(stopMusic.atMs, previous) : previous)
  })
  for (const [index, actual] of intervals.entries()) {
    const expected = original.intervals[index]
    if (Math.abs(actual - expected) > 50)
      issues.push({ rule: 'drawn boss reveal cadence', step: index + 1, expected, actual })
  }
  const visibleBeforeSpeech = rise.length > 0 ? firstSpeech.atMs - rise[0].atMs : 0
  if (
    (!handoff && Math.abs(visibleBeforeSpeech - original.beforeTalkMs) > 100) ||
    (handoff &&
      firstSpeech.atMs - (rise.at(-1)?.atMs ?? firstSpeech.atMs) < original.beforeTalkMs - 50)
  )
    issues.push({ rule: 'speech must follow the full reveal', actual: visibleBeforeSpeech })

  const arrival = []
  if (original.arrival) {
    const lead = control.party?.map(({ id, spriteId, frame, world }) => ({
      id,
      sprite: typeof spriteId === 'number' ? spriteId : source.spriteChunks.get(spriteId),
      frame,
      world,
    }))
    check(
      'first visible handoff costume and party',
      [{ id: 'li-xiaoyao', ...original.arrival, world: control.leader }],
      lead,
    )
    const successorFrames = world.filter(
      ({ scene, order, atMs }) =>
        scene === handoff.scene && order >= control.order - 1 && atMs <= control.atMs + 2350,
    )
    for (const [actor, { asset, position, frame, facing: direction, turns }] of Object.entries(
      original.arrivalActors,
    )) {
      check(
        `returned actor ${actor} remains in the visible cast`,
        [],
        successorFrames
          .filter((sample) => sample.visible && !sample.actors[actor])
          .map(({ order }) => order),
      )
      const poses = []
      for (const sample of successorFrames) {
        const draw = sample.actors[actor]
        if (!draw) continue
        const { atMs } = sample
        const pose = {
          asset: draw.asset,
          position: draw.position,
          frame: draw.frame,
          facing: draw.facing,
        }
        if (isDeepStrictEqual(poses.at(-1)?.pose, pose)) continue
        poses.push({ atMs, pose, resource: draw.resource, rect: draw.rect })
      }
      const expected = [{ ms: 0, frame, facing: direction }, ...turns]
      check(
        `returned actor ${actor} pose sequence`,
        expected.map(({ frame, facing }) => ({ asset, position, frame, facing })),
        poses.map(({ pose }) => pose),
      )
      for (const [index, { atMs }] of poses.entries()) {
        const actual = atMs - control.atMs
        if (expected[index] && Math.abs(actual - expected[index].ms) > 65)
          issues.push({
            rule: `returned actor ${actor} turn time`,
            step: index,
            expected: expected[index].ms,
            actual,
          })
      }
      arrival.push({ actor, poses })
    }
    const falseReturn = world.find(
      ({ order, scene, colors, visible }) =>
        scene === spec.scene &&
        won.order < order &&
        order < control.order &&
        (visible ?? colors.some(([r, g, b]) => r || g || b)),
    )
    if (falseReturn)
      issues.push({ rule: 'source scene flashed before the direct handoff', actual: falseReturn })
    const music = events.find(
      ({ kind, track, context, order }) =>
        kind === 'music-start' &&
        track === source.successorTrack &&
        context === 'running' &&
        won.order < order,
    )
    assert(music, 'authored handoff music reached the audio output')
  }

  let rewardMs
  if (original.reward) {
    const visible = ({ slots }) =>
      slots.some(({ slot, lines }) => slot === 'narration' && lines.join('') === original.reward)
    const note = draws.find((draw) => draw.atMs > won.atMs && visible(draw))
    const cleared = note && draws.find((draw) => draw.atMs > note.atMs && !visible(draw))
    assert(note && cleared, 'earned item notice must be visibly shown and cleared')
    rewardMs = cleared.atMs - note.atMs
    if (Math.abs(rewardMs - 1400) > 45)
      issues.push({ rule: 'earth bead notice dwell', actual: rewardMs })
  }
  let quake
  if (original.quake) {
    const { frames, level, steps, stepMs } = original.quake
    const finalFrames = events.filter(
      ({ kind, scene, order }) =>
        kind === 'scene-composite' &&
        scene === spec.scene &&
        order > won.order &&
        order < control.order,
    )
    quake = finalFrames.filter(({ ditherStep }) => ditherStep !== undefined)
    check(
      'all dither steps reached the final screen',
      Array.from({ length: steps + 1 }, (_, step) => step),
      [...new Set(quake.map(({ ditherStep }) => ditherStep))],
    )
    check(
      'reward panel cleared before the dither snapshot',
      true,
      quake[0]?.ditherStep === 0 && quake[0].notePlatePixels < 64,
    )
    const start = quake[0]?.atMs
    for (const { atMs, ditherStep, shift, black } of quake) {
      const countdown = frames - ditherStep + 1
      const expected = ditherStep > 0 && countdown > 0 ? (countdown % 2 ? -level : level) : 0
      check(`composited quake step ${ditherStep}`, [expected, expected !== 0], [shift, black])
      if (Math.abs(atMs - start - ditherStep * stepMs) > 75)
        issues.push({ rule: 'dither output cadence', step: ditherStep, actual: atMs - start })
    }
    if (frames === steps) {
      const trailing = finalFrames.filter(
        ({ order, shift }) => order > (quake.at(-1)?.order ?? won.order) && shift !== 0,
      )
      check('no quake bleeds into the following dialogue', [], trailing)
    }
  }
  const dialogue = [
    [source.pre, trigger, launch],
    [source.post, won, control],
  ].flatMap(([commands, from, until]) => {
    let at = from.atMs
    const presented = draws.filter(
      ({ scene, atMs }) => scene === spec.scene && atMs >= at && atMs < until.atMs,
    )
    const pages = expectedDialoguePages(commands).flatMap(({ lines, ...heading }) => {
      const result = []
      for (let i = 0; i < lines.length; i += 4)
        result.push({ ...heading, lines: lines.slice(i, i + 4) })
      return result
    })
    return pages.map((page) => {
      const witness = presented.find(
        ({ atMs, slots }) =>
          atMs >= at &&
          slots.some(
            ({ portrait, slot, portraitLayout, speaker: heading, lines }) =>
              portrait === page.portrait &&
              slot === page.slot &&
              speaker(heading) === page.speaker &&
              portraitLayout === (page.portrait !== null) &&
              isDeepStrictEqual(lines.map(subtitle), page.lines),
          ),
      )
      if (!witness)
        issues.push({ rule: 'rendered dialogue page, portrait, speaker and slot', expected: page })
      else at = witness.atMs
      return { ...page, atMs: witness?.atMs }
    })
  })
  const paintDigest = spriteDigests(resources)
  const pixels = rise.map(({ resource }) => paintDigest(resource))
  const arrivalPixels = arrival.map(({ actor, poses }) => ({
    actor,
    draws: poses.map(({ resource, rect }) => ({ rect, pixels: paintDigest(resource) })),
  }))
  return {
    issues,
    rise,
    intervals,
    firstSpeech,
    arrival,
    arrivalPixels,
    rewardMs,
    quake,
    dialogue,
    pixels,
  }
}
