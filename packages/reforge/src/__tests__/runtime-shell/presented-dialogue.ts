// Read the last submitted page. A running script may still be waiting for
// its first paint, so the runner flag alone is not a page acknowledgement.
export function presentedDialogue(): unknown {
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
  return runtime.dialogue
}
