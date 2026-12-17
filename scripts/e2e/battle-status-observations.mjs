import { isDeepStrictEqual as same } from 'node:util'
import { firstNumberDraws } from './battle-rendered-frames.mjs'

export const hero = 'li-xiaoyao'
export const linger = 'zhao-linger'
export const anu = 'anu'
export const foe = 'foe-0'
export const confirmKey = (trace) => (trace.engine === 'game' ? 'Space' : 'Enter')
export const player = (state, id) => state?.players.find((unit) => unit.id === id)
export const status = (unit, key) => unit?.statuses[key] ?? 0
export const enemyHealth = (state) => state?.enemies.filter(Boolean).map(({ hp }) => hp)
export const spellAction = (trace, id) => trace.actions.find(({ skillId }) => skillId === id)
export const itemAction = (trace, id, turn) =>
  trace.actions.find(({ itemId, turn: round }) => itemId === id && round === turn)
export const actionByTurn = (trace, turn, actorId) =>
  trace.actions.find((action) => action.turn === turn && action.actorId === actorId)
export const mpChange = (action, id) =>
  [action?.before, action?.after].map((state) => player(state, id)?.mp)
export const countItem = (state, id) =>
  state?.inventory.find(({ itemId }) => itemId === id)?.count ?? 0
export const hpAndStatuses = (action, id, keys) =>
  [action?.before, action?.after].map((state) => {
    const unit = player(state, id)
    return [unit?.hp, ...keys.map((key) => status(unit, key))]
  })
export const statusAfterRounds = (trace, id, key) =>
  (trace.rounds ?? []).map(({ after }) => status(player(after, id), key))
export const randomSamples = (trace, purpose) =>
  trace.randomDraws.filter((draw) => draw.purpose === purpose).map(({ value }) => value)
export const queuedSpeeds = (trace, slot) =>
  trace.randomDraws
    .filter(({ queue }) => queue?.side === 'player' && queue.slot === slot)
    .map(({ queue }) => [queue.turn, queue.speed])
export const actionFrames = (frames, turn, actor, kind) =>
  frames.filter(
    ({ payload }) =>
      payload.turn === turn &&
      payload.animation?.actorId === actor &&
      payload.animation.kind === kind,
  )
export const fighterSpriteId = (appearance) =>
  typeof appearance === 'string'
    ? Number(/^player-fighter-(\d+)$/u.exec(appearance)?.[1])
    : appearance
export const appearances = (frames, slot) => [
  ...new Set(
    frames.flatMap(({ payload }) =>
      payload.players
        .filter((player) => player.slot === slot)
        .map(({ appearance }) => fighterSpriteId(appearance)),
    ),
  ),
]
export function physicalOverlaySequence(frames) {
  const overlays = []
  let previous
  for (const { payload } of frames) {
    const drawings = payload.physicalOverlays ?? []
    if (drawings.length && !same(previous, drawings))
      overlays.push(
        drawings.map(({ x, y, frameIndex }) => [x, y, frameIndex]).sort((a, b) => a[0] - b[0]),
      )
    previous = drawings
  }
  return overlays
}
export const drawnAmounts = (frames) => firstNumberDraws(frames).map(({ number }) => number.value)
export const drawPosition = (draw) => draw && [draw.x, draw.y]
export const soundId = (event) => Number(event.assetId.split('.').at(-1))
// A request can precede the first drawn frame. Keep the existing 45 ms allowance
// for that edge and follow its own cue through asynchronous decoding.
export const cuesDuringFrames = (trace, frames) => {
  const first = frames[0],
    last = frames.at(-1)
  if (!first || !last) return []
  const requests = (trace.audioEvents ?? []).filter(
    ({ kind, atMs }) => kind === 'sfx-request' && atMs >= first.atMs - 45 && atMs <= last.atMs,
  )
  const starts = (trace.audioEvents ?? []).filter(
    ({ kind, contextState }) => kind === 'sfx-start' && contextState === 'running',
  )
  return requests.map((request) => ({
    cue: soundId(request),
    request: request.atMs,
    starts: starts
      .filter(({ cueId, assetId }) => cueId === request.cueId && assetId === request.assetId)
      .map(({ atMs }) => atMs),
  }))
}
