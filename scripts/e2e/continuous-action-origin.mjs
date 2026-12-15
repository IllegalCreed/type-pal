import { isDeepStrictEqual as equal } from 'node:util'

// A later cache write for the same scene supersedes the old snapshot, even if
// the old ID matches the track. Independent saves never replace this cache.
function latestCache(traces, preparation) {
  for (let i = traces.length - 1; i >= 0; i--) {
    const stored = traces[i].causes.findLast(
      (event) =>
        event.phase === 'runtime-stored' &&
        event.destination === 'cache' &&
        event.scene === preparation.scene &&
        event.atMs < preparation.atMs,
    )
    if (stored) return stored
  }
  return null
}

/** Bind an action's restored base to the same-page cache and the input actually consumed. */
export function readCarriedActionBase(precedingTraces, trace, track) {
  const origin = track?.origin
  if (origin?.kind !== 'restored' || origin.slot !== 'base' || !origin.preparation) return null
  const { scene, snapshotId } = origin.preparation
  if (!Number.isSafeInteger(snapshotId) || snapshotId <= 0) return null
  const preparation = trace.causes.find(
    (event) =>
      event.phase === 'action-preparing' &&
      event.scene === scene &&
      event.snapshotId === snapshotId &&
      event.order < track.order,
  )
  if (!preparation) return null
  const stored = latestCache(precedingTraces, preparation)
  if (stored?.snapshotId !== snapshotId || !equal(stored.saved, preparation.saved)) return null
  const base = stored.saved?.actions?.find(({ entity }) => entity === origin.entity)?.base
  if (!base || !equal(origin.input, base)) return null
  return {
    base,
    snapshotId,
    storedAtMs: stored.atMs,
    storedOrder: stored.order,
    preparingAtMs: preparation.atMs,
    preparingOrder: preparation.order,
    trackId: track.trackId,
  }
}
