/** A failed proof obligation is not a runtime exception or a successful empty comparison. */
export class TraceObligation extends Error {
  constructor(status, rule, expected, actual) {
    super(rule)
    this.status = status
    this.rule = rule
    this.expected = expected
    this.actual = actual
  }
}

export function requireTrace(condition, rule, expected, actual, status = 'rejected') {
  if (!condition) throw new TraceObligation(status, rule, expected, actual)
}

/** Deterministic labelled transition conformance: s[i+1] = delta(s[i], event[i]).
 * Unknown labels/initial evidence never imply stuttering. Models must declare the alphabet.
 * The first failing prefix is returned with its pre-state and source event (a replay witness).
 */
export function checkTransitionTrace(model, events) {
  let state = structuredClone(model.initial)
  let index = 0
  try {
    requireTrace(Array.isArray(events), 'trace-present', 'event array', events, 'unknown')
    for (const event of events) {
      const transition = Object.hasOwn(model.transitions, event.type)
        ? model.transitions[event.type]
        : undefined
      requireTrace(
        transition,
        'alphabet-closed',
        Object.keys(model.transitions),
        event.type,
        'unknown',
      )
      // Do not allow a failing transition to alter the witness pre-state.
      // A model may explicitly copy its mutable bookkeeping while sharing immutable
      // evidence entries. It must preserve the same failed-transition isolation.
      state = transition(model.copyState ? model.copyState(state) : structuredClone(state), event)
      index++
    }
    model.accept(state)
    return { status: 'proved', model: model.id, checked: index, final: state }
  } catch (error) {
    if (!(error instanceof TraceObligation)) throw error
    return {
      status: error.status,
      model: model.id,
      checked: index,
      witness: {
        index,
        event: events?.[index] ?? null,
        before: state,
        rule: error.rule,
        expected: error.expected,
        actual: error.actual,
      },
    }
  }
}
