import { appendBounded } from './opening-policy.mjs'

/** The first dump is the checkpoint. A post-resume dump only describes the resumed world. */
export async function recordJourneySnapshot({ page, report, label, snapshot, diagnose }) {
  const started = Date.now()
  const before = await snapshot()
  try {
    const value = await page.evaluate(() => window.__tpE2e.dumpSave())
    const after = await snapshot()
    report.saveBarriers ??= []
    appendBounded(report.saveBarriers, { label, elapsedMs: Date.now() - started, before, after }, 4)
    return value
  } catch (error) {
    const failure = { label, elapsedMs: Date.now() - started }
    report.saveBarrierFailure = failure
    try {
      await diagnose(failure)
    } catch (diagnosticError) {
      report.secondaryDiagnostics ??= []
      report.secondaryDiagnostics.push({
        label: 'save barrier',
        error: diagnosticError?.stack ?? String(diagnosticError),
      })
    }
    throw error
  }
}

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
