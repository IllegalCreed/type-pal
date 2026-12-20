import type { WorldScriptState, WorldState } from '@type-pal/content'

function replaceFields<T extends WorldState | WorldScriptState>(target: T, snapshot: T) {
  // An optional field added during play must disappear when the snapshot lacks it.
  for (const key in target) if (Object.hasOwn(target, key)) delete target[key]
  Object.assign(target, snapshot)
}

/**
 * Consume a detached snapshot. Host readers retain the world, while the script
 * runtime also retains the script object that was bound when it started.
 */
export function installWorldSnapshot(
  world: WorldState,
  snapshot: WorldState,
  boundScript: WorldScriptState | undefined,
): void {
  if (boundScript && snapshot.script) {
    replaceFields(boundScript, snapshot.script)
    snapshot.script = boundScript
  }
  replaceFields(world, snapshot)
}
