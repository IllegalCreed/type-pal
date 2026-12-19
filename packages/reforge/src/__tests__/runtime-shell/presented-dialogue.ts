// Read the last submitted page. A running script may still be waiting for
// its first paint, so the runner flag alone is not a page acknowledgement.
function lastDraw() {
  const protocol: unknown = Reflect.get(window, '__tpObserve')
  if (
    !protocol ||
    typeof protocol !== 'object' ||
    !('readRuntime' in protocol) ||
    typeof protocol.readRuntime !== 'function'
  )
    throw new Error('real runtime observation missing')
  const runtime: unknown = protocol.readRuntime()
  if (!runtime || typeof runtime !== 'object' || !('dialogue' in runtime))
    throw new Error('real runtime dialogue observation missing')
  return runtime
}

export function presentedDialogue() {
  const { dialogue } = lastDraw()
  if (dialogue === null) return null
  if (!dialogue || typeof dialogue !== 'object' || !('slot' in dialogue) || !('phase' in dialogue))
    throw new Error('invalid delivered dialogue')
  return dialogue
}
export function visibleDialogue() {
  const runtime = lastDraw()
  if (!('dialogueSlots' in runtime) || !Array.isArray(runtime.dialogueSlots))
    throw new Error('real runtime dialogue slots missing')
  const slots: readonly unknown[] = runtime.dialogueSlots
  return slots.map((slot) => {
    if (
      !slot ||
      typeof slot !== 'object' ||
      !('presentationId' in slot) ||
      typeof slot.presentationId !== 'number'
    )
      throw new Error('missing slot presentation identity')
    return slot
  })
}
