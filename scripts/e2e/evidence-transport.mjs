import assert from 'node:assert/strict'

/** Full archives cross the browser boundary in their persisted JSON representation.
 * Playwright's recursive object transport is disproportionately expensive for repeated
 * world snapshots. This changes serialization only: no fields, samples or resources are filtered.
 * Live decisions must still use small projections, not this archive export.
 */
export async function readEvidenceArchive(page, reader, { chunkRows } = {}) {
  if (chunkRows !== undefined) {
    assert(
      Number.isSafeInteger(chunkRows) && chunkRows > 0,
      'archive chunk size needs a positive integer',
    )
    const snapshot = await page.evaluateHandle((name) => {
      if (typeof window[name] !== 'function') throw new Error(`missing evidence reader: ${name}`)
      return window[name]()
    }, reader)
    try {
      const { arrays, outlineJson } = await snapshot.evaluate((archive) => {
        const arrays = []
        // Reserve each array's place in the serialized object. Literal keys such
        // as __proto__ must stay data, and JSON omits undefined scalar fields.
        const outline = Object.create(null)
        for (const [key, value] of Object.entries(archive)) {
          if (Array.isArray(value)) {
            arrays.push([key, value.length])
            outline[key] = null
          } else outline[key] = value
        }
        return { arrays, outlineJson: JSON.stringify(outline) }
      })
      const archive = JSON.parse(outlineJson)
      for (const [key, length] of arrays) {
        const values = []
        for (let start = 0; start < length; start += chunkRows) {
          const end = Math.min(start + chunkRows, length)
          const bytes = await snapshot.evaluate(
            (source, { key, start, end }) => JSON.stringify(source[key].slice(start, end)),
            { key, start, end },
          )
          const chunk = JSON.parse(bytes)
          assert(
            Array.isArray(chunk) && chunk.length === end - start,
            'archive chunk row count differs',
          )
          for (const row of chunk) values.push(row)
        }
        archive[key] = values
      }
      return archive
    } finally {
      await snapshot.dispose()
    }
  }
  const bytes = await page.evaluate((name) => {
    if (typeof window[name] !== 'function') throw new Error(`missing evidence reader: ${name}`)
    return JSON.stringify(window[name]())
  }, reader)
  return JSON.parse(bytes)
}
