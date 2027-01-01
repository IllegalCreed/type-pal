import type { Playback } from '../core/playback.js'

export function previewFrames(
  playback: Playback,
  draw: (now: number, dt: number) => void,
): () => void {
  let last = performance.now()
  let advanceId: number | undefined
  let paintId: number
  let advanced = false
  let active = true
  // The first animation timestamp can predate the effect installing this loop.
  const elapsed = (now: number) => Math.max(0, Math.min(100, now - last))

  function advance(now: number): void {
    advanceId = undefined
    if (!active || !playback.movingParty) return
    advanced = true
    playback.tick(elapsed(now), 'canvas')
  }
  function paint(now: number): void {
    if (!active) return
    const dt = elapsed(now)
    last = now
    // A walk started after the advance callback must get a full frame of its own.
    if (!advanced && !playback.movingParty) playback.tick(dt)
    advanced = false
    if (active) draw(now, dt)
    if (active) schedule()
  }
  function schedule(): void {
    // Both callbacks share an animation timestamp. The browser drains the
    // runner's promise continuations between them, including the outgoing
    // stride of a consecutive walk. Unrelated commands still tick in paint.
    if (playback.mode === 'running' || playback.mode === 'paused')
      advanceId = requestAnimationFrame(advance)
    paintId = requestAnimationFrame(paint)
  }

  schedule()
  return () => {
    active = false
    if (advanceId !== undefined) cancelAnimationFrame(advanceId)
    cancelAnimationFrame(paintId)
  }
}
