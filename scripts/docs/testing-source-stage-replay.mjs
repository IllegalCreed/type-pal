import assert from 'node:assert/strict'

/**
 * Replay pinned stages from newest to oldest. Each stage validates its source
 * against the view left by its successors, while document bytes unwind separately.
 */
export function composeTestingSourceStages(readCurrent, loadedStages) {
  let read = readCurrent
  const undo = []

  for (const { stage, candidate, base, readDocumentSource } of loadedStages.toReversed()) {
    const readSuccessor = read
    const inputs = {
      readSource: readDocumentSource ?? readSuccessor,
      readBase: base.read,
      readFixed: candidate.read,
    }
    undo.push((path, bytes) => stage.restore(path, bytes, inputs))
    read = (path) => {
      const live = readSuccessor(path)
      if (!stage.isSource(path)) return live
      assert(
        live?.equals(candidate.read(path)),
        typeof stage.drift === 'function' ? stage.drift(path) : stage.drift,
      )
      return base.read(path)
    }
  }

  return {
    read,
    restore(path, bytes) {
      return undo.reduce((current, restore) => restore(path, current), bytes)
    },
  }
}
