import { isDeepStrictEqual as same } from 'node:util'
import { observeMagicRecoil } from './battle-casualty-presentation.mjs'
import { BATTLE_FRAME_MS, enemyPose, playerPose } from './battle-rendered-frames.mjs'
import { enemyCastSources } from './battle-scenario-effects.mjs'

// The browser records changed draws rather than a sample of every display refresh.
const DRAW_EDGE_MS = 30
const sample = ({ seq, order, atMs, clockMs }) => ({ frame: seq, order, atMs, clockMs })
const enemy = (frame, slot) => frame && enemyPose(frame, slot)
const player = (frame, slot) => frame && playerPose(frame, slot)
const samePose = (draw, x, y, index) => draw?.x === x && draw.y === y && draw.frameIndex === index

// The fixed spell catalogue is verified against ABC and MAGIC before capture.
// Re-derive each caster from the pre-action slots before using any frame count.
export function matchesEnemyCastPlan({ actions, enemyCasts }) {
  let count = 0
  for (const [index, action] of actions.entries()) {
    if (action.actorSide !== 'enemy' || action.kind !== 'cast') continue
    const caster = action.before.enemies.find((unit) => unit?.id === action.actorId)
    const id = /^enemy-(\d+)$/u.exec(caster?.templateId)?.[1]
    const source = id && enemyCastSources[id]
    const probe = enemyCasts?.[count]
    if (
      !source ||
      source.skillId !== action.skillId ||
      probe?.actionIndex !== index ||
      probe.slot !== caster.slot ||
      !same(probe.poses, source.poses) ||
      !same(probe.fire, source.fire)
    )
      return false
    count++
  }
  return count ? Array.isArray(enemyCasts) && enemyCasts.length === count : enemyCasts === undefined
}

function castWindow(frames, animations, { actionIndex, slot }, actorId) {
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const window = start
    ? frames.filter(({ seq }) => seq >= start.seq && (!next || seq < next.seq))
    : []
  const home =
    start &&
    enemy(
      frames.findLast(({ seq }) => seq < start.seq),
      slot,
    )
  const entry = enemy(start, slot)?.frameIndex
  const released = window.filter(({ payload }) => payload.magicOverlays?.length)
  const first = released[0]
  const last = released.at(-1)
  const reaction = last && window.find(({ seq }) => seq > last.seq)
  const second =
    home &&
    window.find((frame) => {
      const caster = enemy(frame, slot)
      return caster?.x === home.x + 16 && caster.y === home.y + 8
    })
  const restored =
    reaction &&
    home &&
    window.find(
      (frame) => frame.seq > reaction.seq && samePose(enemy(frame, slot), home.x, home.y, 0),
    )
  const observed = {
    actionIndex,
    caster: actorId,
    home,
    entry,
    firstStep: start && sample(start),
    secondStep: second && sample(second),
    firstFire: first && sample(first),
    lastFire: last && sample(last),
    reaction: reaction && sample(reaction),
    restored: restored && sample(restored),
  }
  const approach = first ? window.filter(({ seq }) => seq < first.seq) : []
  return { start, window, approach, released, first, last, reaction, second, restored, observed }
}

function checkWindup({ approach, start, first, observed }, { slot, poses, fire }, fail) {
  const { home, entry } = observed
  const [idle, magic, attack, wait] = poses
  const delay = fire[3]
  // SDLPal fight.c:4681–4717. The first two delays move the caster without changing its pose.
  const intro = [
    { index: entry, dx: 12, dy: 6, ticks: 1 },
    { index: entry, dx: 16, dy: 8, ticks: 1 },
  ]
  for (let index = 0; index < magic; index++)
    intro.push({ index: idle + index, dx: 16, dy: 8, ticks: wait })
  if (!magic) intro.push({ ...intro[1], ticks: 1 })
  if (delay === 0)
    for (let index = 0; index <= attack; index++)
      intro.push({ index: idle + magic - 1 + index, dx: 16, dy: 8, ticks: wait })

  let elapsed = 0
  const expectedIntro = intro.flatMap((beat, index) => {
    const prior = intro[index - 1]
    const time = elapsed
    elapsed += beat.ticks * BATTLE_FRAME_MS
    if (prior && prior.index === beat.index && prior.dx === beat.dx) return []
    return [{ x: home.x + beat.dx, y: home.y + beat.dy, index: beat.index, time }]
  })
  const introDraws = approach.flatMap((frame, index) => {
    const caster = enemy(frame, slot)
    const previous = enemy(approach[index - 1], slot)
    if (caster && previous && samePose(previous, caster.x, caster.y, caster.frameIndex)) return []
    return [
      {
        x: caster?.x,
        y: caster?.y,
        index: caster?.frameIndex,
        time: frame.clockMs - start.clockMs,
      },
    ]
  })
  const introMs = first.clockMs - start.clockMs
  if (
    !(entry >= 0 && entry < idle) ||
    introDraws.length !== expectedIntro.length ||
    expectedIntro.some(
      ({ x, y, index, time }, i) =>
        x !== introDraws[i]?.x ||
        y !== introDraws[i].y ||
        index !== introDraws[i].index ||
        Math.abs(time - introDraws[i].time) > DRAW_EDGE_MS,
    ) ||
    Math.abs(introMs - elapsed) > DRAW_EDGE_MS
  )
    fail('business', 'enemy-cast-windup-poses', {
      ...observed,
      introMs,
      elapsed,
      expectedIntro,
      introDraws,
    })

  return { introMs, castPose: intro.at(-1).index }
}

// A second paint of one effect frame advances neither the FIRE index nor the
// caster. Retain it so a different index on any of the three points is visible.
function fireSteps(released) {
  const steps = []
  for (const frame of released) {
    const index = frame.payload.magicOverlays[0].frameIndex
    if (index !== steps.at(-1)?.index) steps.push({ index, paints: [] })
    steps.at(-1).paints.push(frame)
  }
  return steps
}

function checkFire({ first, reaction, observed }, steps, fire, fail) {
  const [chunk, count, speed, delay, repeats] = fire
  // These original spells have zero shake. Repeats return to fireDelay without replaying the cue.
  const fireIndices = Array.from({ length: count + (count - delay) * repeats }, (_, i) =>
    i < count ? i : ((i - delay) % (count - delay)) + delay,
  )
  let wrong
  for (const [i, step] of steps.entries()) {
    wrong = step.paints.find(({ payload }) =>
      payload.magicOverlays.some(
        (draw) => draw.spriteChunk !== chunk || draw.frameIndex !== fireIndices[i],
      ),
    )
    if (wrong) break
  }
  const fireMs = reaction.clockMs - first.clockMs
  const expectedFireMs = fireIndices.length * (speed + 5) * 10
  if (
    steps.length !== fireIndices.length ||
    wrong ||
    Math.abs(fireMs - expectedFireMs) > DRAW_EDGE_MS
  )
    fail('business', 'enemy-cast-fire-frames', {
      ...observed,
      fireMs,
      expectedFireMs,
      fireIndices,
      drawn: steps.map(({ index }) => index),
      wrong: wrong && { ...sample(wrong), overlays: wrong.payload.magicOverlays },
    })

  return fireMs
}

function checkCaster(
  { window, reaction, restored, observed },
  steps,
  { slot, poses, fire },
  castPose,
  fail,
) {
  const { home } = observed
  const [idle, magic, attack] = poses
  const delay = fire[3]
  let lastPose = castPose
  let wrongCaster
  for (const [effectFrame, { paints }] of steps.entries()) {
    if (delay > 0 && effectFrame >= delay && effectFrame < delay + attack)
      lastPose = idle + magic + effectFrame - delay
    const wrong = paints.find(
      (frame) => !samePose(enemy(frame, slot), home.x + 16, home.y + 8, lastPose),
    )
    if (wrong)
      wrongCaster ??= { ...sample(wrong), draw: enemy(wrong, slot), expectedIndex: lastPose }
  }
  if (wrongCaster) fail('business', 'enemy-cast-fire-pose', { ...observed, ...wrongCaster })

  const recoveryMs = restored && restored.clockMs - reaction.clockMs
  const earlyReturn = window.find(
    (frame) =>
      frame.seq >= reaction.seq &&
      (!restored || frame.seq < restored.seq) &&
      !samePose(enemy(frame, slot), home.x + 16, home.y + 8, lastPose),
  )
  if (!restored || earlyReturn || Math.abs(recoveryMs - 5 * BATTLE_FRAME_MS) > DRAW_EDGE_MS)
    fail('business', 'enemy-cast-five-tick-recovery', {
      ...observed,
      recoveryMs,
      earlyReturn: earlyReturn && sample(earlyReturn),
    })

  return recoveryMs
}

function checkDamage({ start, reaction, restored, observed }, action, numberDraws, fail) {
  const targets = action.before.players.filter(
    (before) =>
      action.targetId === before.id ||
      (action.targetSide === 'player' && before.hp !== action.after.players[before.slot].hp),
  )
  const expectedNumbers = targets.flatMap(({ slot, hp }) => {
    const damage = hp - action.after.players[slot].hp
    return damage > 0 ? [{ slot, value: damage }] : []
  })
  const damageDraws = numberDraws.filter(
    ({ frame, number }) =>
      frame.seq >= start.seq &&
      (!restored || frame.seq < restored.seq) &&
      number.side === 'player' &&
      number.tone === 'blue',
  )
  if (
    damageDraws.length !== expectedNumbers.length ||
    expectedNumbers.some(({ slot, value }) => {
      const actual = damageDraws.find(({ number }) => number.slot === slot)
      const foot = player(reaction, slot)
      return (
        !actual ||
        actual.frame.seq < reaction.seq ||
        // Game can draw the zero-duration death cue and the damage blit on adjacent refreshes.
        actual.frame.clockMs - reaction.clockMs > BATTLE_FRAME_MS ||
        actual.number.value !== value ||
        actual.number.right !== foot?.x + 6 ||
        actual.number.y + actual.number.age !== Math.max(foot?.y - 75, 10)
      )
    })
  )
    fail('business', 'enemy-cast-damage-at-fire-end', {
      ...observed,
      expectedNumbers,
      damageDraws: damageDraws.map(({ frame, number }) => ({ ...sample(frame), number })),
    })
  return targets
}

function checkReactions({ last, reaction, window, restored, observed }, targets, fail) {
  // SDLPal restores the caster first. At that edge the player can still be in
  // the final hurt pose or already be back at rest, so exclude that paint.
  const hitDraws = restored
    ? window.filter(({ seq }) => seq >= reaction.seq && seq < restored.seq)
    : []
  for (const { slot: targetSlot } of targets) {
    const foot = player(last, targetSlot)
    const finish = player(restored, targetSlot)
    const recoil = foot && observeMagicRecoil(hitDraws, targetSlot, foot)
    if (!finish || !recoil?.valid)
      fail('business', 'enemy-cast-target-reaction', {
        ...observed,
        targetSlot,
        foot,
        hurt: player(reaction, targetSlot),
        finish,
        recoil,
      })
  }
}

function checkAutoDefend({ approach, released, observed }, guards, fail) {
  for (const targetSlot of guards) {
    const early = approach.find((frame) => player(frame, targetSlot)?.frameIndex === 3)
    const absent = released.find((frame) => player(frame, targetSlot)?.frameIndex !== 3)
    if (early || absent)
      fail('business', 'enemy-cast-auto-defend-fire-edge', {
        ...observed,
        targetSlot,
        early: early && sample(early),
        absent: absent && sample(absent),
      })
  }
}

function checkCues({ first, second, observed }, audio, fail) {
  for (const cue of audio?.cues ?? []) {
    const { kind, request, start: sound } = cue
    if (cue.actionIndex !== observed.actionIndex || !['cast-windup', 'spell-effect'].includes(kind))
      continue
    const release = kind === 'spell-effect'
    const edge = release ? first : second
    const expectedCueMs = edge.atMs + (release ? 0 : BATTLE_FRAME_MS)
    const through = Math.min(first.atMs + DRAW_EDGE_MS, expectedCueMs + DRAW_EDGE_MS)
    if (
      request.atMs < expectedCueMs - DRAW_EDGE_MS ||
      (!release && request.order <= second.order) ||
      request.atMs > through ||
      !sound
    )
      fail('business', 'enemy-cast-sound-edge', { ...observed, kind, request, sound, through })
  }
}

/** The CLASSIC two-step cast, MAGIC release and five-tick reaction from actual draws. */
export function compareEnemyCast(frames, animations, expected, audio, numberDraws, probe, fail) {
  const action = expected.actions[probe.actionIndex]
  const draws = castWindow(frames, animations, probe, action.actorId)
  const { observed } = draws
  if (!observed.home || !draws.start || !draws.second || !draws.first || !draws.reaction) {
    fail('business', 'enemy-cast-render-edges', observed)
    return observed
  }
  const { introMs, castPose } = checkWindup(draws, probe, fail)
  const steps = fireSteps(draws.released)
  const fireMs = checkFire(draws, steps, probe.fire, fail)
  const recoveryMs = checkCaster(draws, steps, probe, castPose, fail)
  const targets = checkDamage(draws, action, numberDraws, fail)
  checkReactions(draws, targets, fail)
  checkAutoDefend(draws, action.spellGuards ?? [], fail)
  checkCues(draws, audio, fail)
  return { ...observed, introMs, fireMs, recoveryMs }
}
