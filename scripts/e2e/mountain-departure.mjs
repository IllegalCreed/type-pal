// Observe after arming the route. Taking the start snapshot and setting up
// the input binding can otherwise consume an entire 100 ms patrol beat.
export function patrolLeg(ctx, leg, patrol) {
  if (!patrol) return leg
  return {
    ...leg,
    async beforeFirstInput() {
      ctx.report.patrolDeparture = await waitForPatrol(ctx.page, ctx.engine, ...patrol)
    },
  }
}

// One fast and one slow pursuer give an 18-tick cycle. Observe both
// before the first key, without writing a clock or changing either actor.
// Otherwise an exact-axis tie can randomly divert the next pursuit.
function waitForPatrol(page, engine, fastId, slowId, beat) {
  return page.evaluate(
    async ({ game, fastId, slowId, beat }) => {
      const sample = () => {
        if (game) {
          const cursor = (id) => window.__tpgs.npcs.find((q) => q.id === id)?.autoCursor
          const fast = cursor(fastId)
          return [fast?.ip, fast?.idleFrameCount ?? 0, cursor(slowId)?.ip]
        }
        const { entities } = window.__tpE2e.dumpMotionState()
        return [fastId, slowId].map((id) => entities.find((q) => q.id === `e${id}`)?.gait)
      }
      const matches = (q, n) => {
        if (!game) return q[0] % 9 === n % 9 && q[1] % 2 === n % 2
        const phase = n % 9
        const ip = phase < 4 ? 42409 + phase : phase < 8 ? 42413 : 42414
        return (
          q[0] === ip &&
          q[1] === (phase >= 4 && phase < 8 ? phase - 4 : 0) &&
          q[2] === 41124 + (n % 2)
        )
      }
      const start = performance.now()
      let previous = sample()
      while (performance.now() - start < 2400) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const next = sample()
        if (matches(previous, beat + 17) && matches(next, beat))
          return { start, at: performance.now(), previous, next }
        previous = next
      }
      throw new Error(`No joint pursuit beat at ${fastId}/${slowId}: ${previous}`)
    },
    { game: engine === 'game', fastId, slowId, beat },
  )
}
