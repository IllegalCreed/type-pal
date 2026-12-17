const FRAME_SOURCE = {
  game: 'game:BattlePresent.draw',
  reforge: 'reforge:BattleSession.render',
}

// The source duration is measured between rendered edges, with up to two 40 ms Game ticks
// of sampling uncertainty. Reforge's wall time can also include paused gameplay time.
export const EDGE_TOLERANCE_MS = 80
// The CLASSIC battle clock uses 40 ms ticks (battle.h).
export const BATTLE_FRAME_MS = 40
export const frameStamp = (frame) => ({
  frame: frame.seq,
  clockMs: frame.clockMs,
  atMs: frame.atMs,
})
export const playerPose = (frame, slot) =>
  frame.payload.players.find((player) => player.slot === slot)
export const samePosition = (a, b) => a?.x === b?.x && a?.y === b?.y
export const enemyPose = (frame, slot) => frame.payload.enemies.find((draw) => draw.slot === slot)
export const animationMatches = (frame, action) =>
  frame.payload.turn === action.turn &&
  frame.payload.animation?.actorId === action.actorId &&
  frame.payload.animation.kind === action.kind &&
  frame.payload.animation.targetId === action.targetId

function uniqueSlots(entries, size) {
  return (
    Array.isArray(entries) &&
    entries.every((slot) => Number.isInteger(slot) && slot >= 0 && slot < size) &&
    new Set(entries).size === entries.length
  )
}

export const validFrameIndex = (value) => Number.isSafeInteger(value) && value >= 0
export const indexedFighter = (draw) =>
  draw && validFrameIndex(draw.frameIndex) && Number.isFinite(draw.x) && Number.isFinite(draw.y)

function validDialogueDraws(draws) {
  return (
    Array.isArray(draws) &&
    draws.filter((draw) => draw?.active).length <= 1 &&
    draws.every(
      (draw) =>
        typeof draw?.source === 'string' &&
        typeof draw.slot === 'string' &&
        typeof draw.phase === 'string' &&
        typeof draw.active === 'boolean' &&
        Array.isArray(draw.lines) &&
        draw.lines.every((line) => typeof line === 'string') &&
        (draw.portrait === null ||
          ((Number.isSafeInteger(draw.portrait?.id) || typeof draw.portrait?.id === 'string') &&
            [draw.portrait.x, draw.portrait.y].every(Number.isFinite) &&
            [draw.portrait.width, draw.portrait.height].every(
              (size) => Number.isSafeInteger(size) && size > 0,
            ))),
    )
  )
}

export function drewBattleNarration(frame, engine, text) {
  const source = engine === 'game' ? 'game:drawDialogBox' : 'reforge:DialogBox.renderSlot'
  return (
    frame.kind === 'battle-frame' &&
    validDialogueDraws(frame.payload?.dialogue) &&
    frame.payload.dialogue.some(
      (draw) =>
        draw.active &&
        draw.slot === 'narration' &&
        draw.source === source &&
        draw.lines.length === 1 &&
        draw.lines[0] === text,
    )
  )
}

function validFrame(entry, source, playerCount) {
  const p = entry.payload
  return (
    entry.source === source &&
    Number.isFinite(entry.clockMs) &&
    typeof p?.phase === 'string' &&
    Number.isSafeInteger(p.turn) &&
    typeof p.selecting === 'boolean' &&
    (p.animation === null ||
      (typeof p.animation?.actorId === 'string' &&
        typeof p.animation.kind === 'string' &&
        (p.animation.targetId === null || typeof p.animation.targetId === 'string'))) &&
    Array.isArray(p.enemies) &&
    uniqueSlots(
      p.enemies.map((draw) => draw?.slot),
      5,
    ) &&
    p.enemies.every(
      (draw) =>
        typeof draw.fading === 'boolean' && (draw.frameIndex === undefined || indexedFighter(draw)),
    ) &&
    Array.isArray(p.players) &&
    uniqueSlots(
      p.players.map((draw) => draw?.slot),
      playerCount,
    ) &&
    p.players.every(
      (draw) =>
        Number.isFinite(draw.x) &&
        Number.isFinite(draw.y) &&
        (draw.frameIndex === undefined ||
          (validFrameIndex(draw.frameIndex) && Number.isSafeInteger(draw.colorShift))),
    ) &&
    (p.magicOverlays === undefined ||
      (Array.isArray(p.magicOverlays) &&
        p.magicOverlays.every(
          (draw) =>
            Number.isFinite(draw?.x) && Number.isFinite(draw.y) && validFrameIndex(draw.frameIndex),
        ))) &&
    (p.physicalOverlays === undefined ||
      (Array.isArray(p.physicalOverlays) && p.physicalOverlays.every(indexedFighter))) &&
    (p.summon === undefined || indexedFighter(p.summon)) &&
    uniqueSlots(p.panels, playerCount) &&
    (p.dialogue === undefined || validDialogueDraws(p.dialogue)) &&
    (p.settlement === null || typeof p.settlement === 'string') &&
    Array.isArray(p.numbers) &&
    p.numbers.every(
      (draw) =>
        ['yellow', 'blue', 'cyan'].includes(draw?.tone) &&
        uniqueSlots([draw.slot], draw.side === 'player' ? playerCount : 5) &&
        ['player', 'enemy'].includes(draw.side) &&
        (draw.numberId === undefined ||
          (Number.isSafeInteger(draw.numberId) && draw.numberId >= 0)) &&
        [draw.value, draw.right, draw.y, draw.age].every(Number.isFinite) &&
        Number.isInteger(draw.age) &&
        draw.age >= 0 &&
        draw.age <= 10,
    )
  )
}

/** Only rendered frames have a native draw source and a comparable battle clock. */
export function validBattleFrames(frames, engine, playerCount) {
  const source = FRAME_SOURCE[engine]
  return (
    frames.length > 0 &&
    frames.every(
      (frame, index) =>
        validFrame(frame, source, playerCount) &&
        (index === 0 || frame.clockMs >= frames[index - 1].clockMs),
    )
  )
}

export function firstNumberDraws(frames) {
  const draws = []
  const seen = new Set()
  for (const frame of frames)
    for (const number of frame.payload.numbers) {
      const { numberId, age } = number
      // Old trace format stored only the initial age of the actual draw.
      if (numberId === undefined ? age !== 0 : seen.has(numberId)) continue
      draws.push({ frame, number })
      if (numberId !== undefined) seen.add(numberId)
    }
  return draws
}
