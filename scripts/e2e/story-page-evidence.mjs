import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { guardedEvidenceReader } from './evidence-diagnostics.mjs'
import { readLongEvidenceArchive, writeLongEvidenceArtifact } from './long-evidence.mjs'

function readPaints(page) {
  return page.evaluate(() => JSON.stringify(window.__palacePresentation.read())).then(JSON.parse)
}

// A story may open a second page to reload its save. A failed export belongs
// to one page and one stream, not to the next page or the other recorder.
export function storyPageEvidence({
  page,
  report,
  out,
  readTrace = readLongEvidenceArchive,
  persist = writeLongEvidenceArtifact,
}) {
  const diagnostics = []
  const trace = guardedEvidenceReader({ page, read: readTrace, diagnostics })
  const paints = guardedEvidenceReader({ page, read: readPaints, diagnostics })

  async function retainRejected(snapshot) {
    const prefix = report.fragment
    if (snapshot) {
      await trace.diagnoseStatus(async () => {
        report.rejectedWorld = await snapshot()
      })
    }
    await trace.diagnose(async () => {
      report.rejectedTrace = await persist(out, `${prefix}-rejected-trace.json`, await trace.read())
    })
    if (!report.presentation) {
      await paints.diagnose(async () => {
        const rendered = await paints.read()
        if (rendered.frames.length) {
          report.rejectedPresentation = await writeEvidenceArtifact(
            out,
            `${prefix}-rejected-presentation.json`,
            rendered,
          )
        }
      })
    }
    if (diagnostics.length) report.secondaryDiagnostics = diagnostics
  }

  return { archive: trace.read, presentation: paints.read, retainRejected }
}
