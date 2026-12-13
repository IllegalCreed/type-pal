import { isDeepStrictEqual as equal } from 'node:util'

/** A same-page scene cache is proved by its actual store and later consumption. */
export function readCarriedActionBase(precedingTraces, trace, track) {
  if (!track?.origin?.preparation) return null
  const { scene, snapshotId } = track.origin.preparation
  const preparation = trace.causes.find(
    (event) =>
      event.phase === 'action-preparing' &&
      event.scene === scene &&
      event.snapshotId === snapshotId &&
      event.order < track.order,
  )
  const stored = precedingTraces
    .flatMap(({ causes }) =>
      causes.filter(
        (event) =>
          event.phase === 'runtime-stored' &&
          event.destination === 'cache' &&
          event.scene === scene &&
          event.atMs < preparation?.atMs,
      ),
    )
    .at(-1)
  if (
    !stored ||
    !preparation ||
    stored.snapshotId !== preparation.snapshotId ||
    !equal(stored.saved, preparation.saved)
  )
    return null
  return {
    base: stored.saved.actions.find(({ entity }) => entity === track.origin.entity)?.base,
    snapshotId,
    storedAtMs: stored.atMs,
    storedOrder: stored.order,
    preparingAtMs: preparation.atMs,
    preparingOrder: preparation.order,
    trackId: track.trackId,
  }
}
