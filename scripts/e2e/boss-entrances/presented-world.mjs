/**
 * The foreground observer keeps only changes to the submitted world. A render
 * can repeat that view, but cannot reach back past a newer draw. A scene hook
 * can arrive after the first submission, so bind before slicing visits.
 */
export function bindPresentedWorld(events) {
  const bindings = new Map()
  let current
  for (const event of events) {
    if (event.kind === 'world-drawn') current = event
    if (
      event.kind === 'world-render' &&
      current &&
      current.scene === event.scene &&
      current.order < event.order &&
      event.view === current.order
    )
      bindings.set(event, current)
  }
  return bindings
}
