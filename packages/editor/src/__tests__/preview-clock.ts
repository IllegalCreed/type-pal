import { act } from 'react'
import { vi } from 'vitest'

/** Freeze frame changes without blocking the real timers used by asset reads. */
export function useIntervalClock(): void {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
}

/** Bound attempts even when the preview controls performance.now and requestAnimationFrame. */
export async function pollUntil(predicate: () => boolean, what: string): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt++) {
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 5))
    })
    if (predicate()) return
  }
  throw new Error(`Timed out waiting for ${what}`)
}

export async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}
