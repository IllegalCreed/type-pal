import assert from 'node:assert/strict'

const normalized = (input) => ({
  ...input,
  owner: input.owner ?? null,
  pendingLoopStartAtMs: input.pendingLoopStartAtMs ?? null,
})

// While a scene is cached, scripts may change other entities before the
// next installation. A command on one actor does not authorize another.
function verifySceneMutationScope(sources, saved, preparing, afterOrder) {
  const mutations = sources.filter((candidate) => {
    const command = candidate.occurrence?.command?.command,
      target = command?.target
    return (
      candidate.phase === 'command' &&
      candidate.order > afterOrder &&
      candidate.order < preparing.order &&
      target?.scene === preparing.scene &&
      [
        'setEntityPos',
        'selectEntityBehavior',
        'selectEntityPage',
        'hideEntity',
        'removeEntity',
      ].includes(command.kind)
    )
  })
  assert(mutations.length, 'action preparation changed source snapshot without a scene mutation')
  const targets = new Set(
    mutations.map((mutation) => mutation.occurrence.command.command.target.entity),
  )
  const changed = new Set(
    [
      ...new Set([
        ...Object.keys(preparing.saved.automatic ?? {}),
        ...Object.keys(saved.automatic ?? {}),
      ]),
      ...(preparing.saved.actions ?? []).map((entry) => entry.entity),
      ...(saved.actions ?? []).map((entry) => entry.entity),
      ...new Set([
        ...Object.keys(preparing.saved.entities ?? {}),
        ...Object.keys(saved.entities ?? {}),
      ]),
    ].filter(
      (entity) =>
        JSON.stringify(preparing.saved.automatic?.[entity]) !==
          JSON.stringify(saved.automatic?.[entity]) ||
        JSON.stringify(preparing.saved.entities?.[entity]) !==
          JSON.stringify(saved.entities?.[entity]) ||
        JSON.stringify(preparing.saved.actions?.find((entry) => entry.entity === entity)) !==
          JSON.stringify(saved.actions?.find((entry) => entry.entity === entity)),
    ),
  )
  for (const entity of changed)
    assert(targets.has(entity), `action preparation changed unowned entity ${entity}`)
}

// Preflight prepares tracks from the input before load commits. Revisiting a
// scene after that commit uses its cached clone, with a different identity.
export function verifyRestoredAction(event, sources, restoreCommits = []) {
  assert.equal(event.origin.kind, 'restored', 'unknown action origin')
  assert.deepEqual(
    event.state,
    normalized(event.origin.input),
    'action restore changed input phase',
  )
  const preparation = event.origin.preparation
  assert(
    Number.isSafeInteger(preparation?.snapshotId) && preparation.snapshotId > 0,
    'action restoration has no actual preparation identity',
  )
  const preparing = sources.find(
    (e) =>
      e.phase === 'action-preparing' &&
      e.snapshotId === preparation.snapshotId &&
      e.order < event.order,
  )
  assert(
    preparing && preparing.scene === preparation.scene,
    'action restoration lacks earlier preparation',
  )
  const captured = sources.find(
    (e) =>
      e.phase === 'runtime-captured' &&
      e.snapshotId === preparation.snapshotId &&
      e.order < preparing.order,
  )
  const loaded = sources.find(
    (e) =>
      e.phase === 'runtime-loaded' &&
      e.scene === preparation.scene &&
      ((e.inputSnapshotId === preparation.snapshotId && e.order > preparing.order) ||
        (e.snapshotId === preparation.snapshotId && e.order < preparing.order)),
  )
  const input =
    loaded &&
    restoreCommits.find((e) => e.loadId === loaded.loadId)?.inputPayload?.sceneRuntime?.[
      preparation.scene
    ]
  const saved = captured?.saved ?? input
  assert(saved, 'action restore source is not earlier capture or identity-bound load input')
  if (JSON.stringify(preparing.saved) !== JSON.stringify(saved)) {
    // A load replaces the whole scene cache. An earlier relocation cannot
    // explain a change to its clone, or to the preflight input itself.
    verifySceneMutationScope(sources, saved, preparing, (captured ?? loaded).order)
  }
  assert(
    saved.actions?.some(
      (e) =>
        e.entity === event.origin.entity &&
        JSON.stringify(e[event.origin.slot]) === JSON.stringify(event.origin.input),
    ),
    'action restoration lacks captured/input phase',
  )
}
