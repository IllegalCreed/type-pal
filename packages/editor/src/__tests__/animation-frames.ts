import { vi } from 'vitest'

/** Advance only callbacks queued for this turn. Callers restore the globals after unmount. */
export interface ManualAnimationFrames {
  pump(): void
  readonly pending: number
}

export function installManualAnimationFrames(): ManualAnimationFrames {
  const queue = new Map<number, FrameRequestCallback>()
  let nextId = 1
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => {
    const id = nextId
    nextId += 1
    queue.set(id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
    queue.delete(id)
  })
  return {
    pump() {
      for (const id of [...queue.keys()]) {
        const callback = queue.get(id)
        queue.delete(id)
        callback?.(0)
      }
    },
    get pending() {
      return queue.size
    },
  }
}
