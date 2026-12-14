/** Failed full exports are not retried by best-effort failure diagnostics. The
 * caller still owns mandatory final validation/persistence on the success path. */
export function guardedEvidenceReader({ page, read, diagnostics }) {
  const failed = new WeakSet()
  const diagnose = async (operation, statusOnly) => {
    const label = statusOnly ? 'failure status' : 'failure evidence'
    try {
      const source = page()
      if (!source) diagnostics.push({ label, skipped: 'no page' })
      else if (source.isClosed()) diagnostics.push({ label, skipped: 'page closed' })
      else if (!statusOnly && failed.has(source)) {
        diagnostics.push({ label, skipped: 'export already failed' })
      } else await operation()
    } catch (error) {
      diagnostics.push({ label, error: error?.stack ?? String(error) })
    }
  }
  return {
    async read() {
      const source = page()
      try {
        return await read(source)
      } catch (error) {
        if (source) failed.add(source)
        throw error
      }
    },
    diagnose: (operation) => diagnose(operation, false),
    diagnoseStatus: (operation) => diagnose(operation, true),
  }
}
