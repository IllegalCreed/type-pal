/** Diagnostics must not replace the error that made the actual case fail. */
export async function finalizeJourneyEvidence(options) {
  const { diagnose, verifySources, secondary } = options
  // A rejected browser evaluation may carry null or undefined.
  const failed = Object.hasOwn(options, 'failure')
  for (const [label, operation] of [
    ...(failed ? [['failure trace', diagnose]] : []),
    ['source stability', verifySources],
  ]) {
    try {
      await operation()
    } catch (error) {
      if (!failed) throw error
      secondary({ label, error: error?.stack ?? String(error) })
    }
  }
}
