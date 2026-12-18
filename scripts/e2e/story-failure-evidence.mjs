import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { guardedEvidenceReader } from './evidence-diagnostics.mjs'
import { readLongEvidenceArchive, writeLongEvidenceArtifact } from './long-evidence.mjs'

// A restore can replace the page mid-journey. A failed export belongs to that
// page only. A secondary read or write must never replace the journey error.
export function storyEvidenceReader({ page, report, out }) {
  const reader = guardedEvidenceReader({
    page,
    read: readLongEvidenceArchive,
    diagnostics: report.secondaryDiagnostics,
  })
  async function collectFailure({ snapshot, presentation, escapeTrace, battleTrace }) {
    const prefix = report.fragment
    await reader.diagnoseStatus(async () => {
      report.rejectedWorld = await snapshot()
    })
    if (escapeTrace && !report.escapeTrace)
      await reader.diagnoseStatus(async () => {
        const battle = await escapeTrace()
        if (battle.events.length)
          report.escapeTrace = await writeEvidenceArtifact(
            out,
            `${prefix}-rejected-escape.json`,
            battle,
          )
      })
    if (battleTrace && !report.battleTrace)
      await reader.diagnoseStatus(async () => {
        const battle = await battleTrace()
        if (battle.events.length)
          report.rejectedBattle = await writeEvidenceArtifact(
            out,
            `${prefix}-rejected-battle.json`,
            battle,
          )
      })
    // A single saved trace describes the first page, not a failed fresh restore.
    if ((report.contextTraces?.length ?? 0) < 2)
      await reader.diagnose(async () => {
        report.rejectedTrace = await writeLongEvidenceArtifact(
          out,
          `${prefix}-rejected-trace.json`,
          await reader.read(),
        )
      })
    if (!report.presentation)
      await reader.diagnoseStatus(async () => {
        const rendered = await presentation()
        if (rendered.frames.length)
          report.rejectedPresentation = await writeEvidenceArtifact(
            out,
            `${prefix}-rejected-presentation.json`,
            rendered,
          )
      })
  }
  return { archive: reader.read, collectFailure }
}
