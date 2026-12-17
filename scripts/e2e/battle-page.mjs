import { resolve } from 'node:path'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

function readBattleTrace(page) {
  return page.evaluate(() => globalThis.__battleEvidence?.read())
}

/** The journey owns the browser context. Each case owns its page and one immutable trace. */
export async function recordBattlePage(
  { page, out, runId, result, artifact, readTrace = readBattleTrace },
  play,
) {
  const failures = []
  async function collect() {
    const trace = await readTrace(page)
    if (!trace) throw new Error(`${runId}: missing battle trace`)
    const payload = artifact ? await artifact(trace) : trace
    result.trace = await writeEvidenceArtifact(out, `${runId}-trace.json`, payload)
    return trace
  }

  // Equipment checks need the trace before capture ends. Reuse that export even if it
  // failed: a second read could capture a different frame or retry an exclusive write.
  let exporting
  const saveTrace = () => (exporting ??= collect())
  try {
    await play(saveTrace)
  } catch (error) {
    failures.push(error)
  }
  let trace
  try {
    trace = await saveTrace()
  } catch (error) {
    if (!failures.includes(error)) failures.push(error)
  }
  try {
    await page.close()
  } catch (error) {
    failures.push(error)
  }
  if (failures.length) throw battlePageFailure(runId, failures)
  return trace
}

function battlePageFailure(runId, failures) {
  if (failures.length === 1) return failures[0]
  // Browser journey reports serialize the stack without traversing AggregateError.errors.
  const details = failures.map((error) => error?.stack ?? String(error))
  return new AggregateError(failures, `${runId}: ${details.join('\n')}`, { cause: failures[0] })
}

// A failed last read must not skip a separate trace export or page close.
// Run in registration order, keeping each cause in the serialized journey stack.
export async function withBattleCleanup(label, action, ...steps) {
  const failures = []
  let result
  try {
    result = await action()
  } catch (error) {
    failures.push(error)
  }
  for (const step of steps) {
    try {
      await step()
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length) throw battlePageFailure(label, failures)
  return result
}

// Matrix runners keep incomplete traces for diagnosis and report bad cases together.
// A failed export or close interrupts the matrix even if the route already failed.
export async function recordBattleCase(options, failures, play) {
  const { page, out, runId, result } = options
  const routeErrors = []
  try {
    return await recordBattlePage(options, async () => {
      try {
        await play()
      } catch (error) {
        routeErrors.push(error)
        result.failure = String(error)
        failures.push(`${runId}: ${result.failure}`)
        try {
          await page.screenshot({ path: resolve(out, `${runId}-failure.png`) })
        } catch (screenshotError) {
          result.screenshotFailure = String(screenshotError)
        }
      }
    })
  } catch (error) {
    throw battlePageFailure(runId, [...routeErrors, error])
  }
}
