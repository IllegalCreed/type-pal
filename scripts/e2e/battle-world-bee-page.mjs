import { withBattleCleanup } from './battle-page.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

// Escape appends a cooldown witness to the frozen combat trace. A save starts
// its own action range on the same page, so seal combat before that first key.
export async function recordBeePage({ page, out, capture, report, result, readTrace }, play) {
  const { label, actionRange } = result
  let trace
  let reading = false
  async function evidence() {
    reading = true
    trace = await readTrace(page)
    return trace
  }

  let exporting = false
  async function seal() {
    exporting = true
    actionRange.end = report.actions.length
    const frozen = trace ?? (await evidence())
    if (!frozen) throw new Error(`${label}: missing battle trace`)
    result.raw = await writeEvidenceArtifact(out, `${label}-trace.json`, frozen)
    return frozen
  }

  async function finishTrace() {
    actionRange.end ??= report.actions.length
    // A failed read or exclusive write must not be retried on a later frame.
    if (exporting || (reading && !trace)) return
    await seal()
  }
  await withBattleCleanup(
    label,
    () => withBattleCleanup(label, () => play({ evidence, seal }), finishTrace),
    async () => {
      if (!capture.enabled) await page.close()
    },
  )
}
