import assert from 'node:assert/strict'
import ts from 'typescript'
import { instrumentInnTrace } from './inn-trace-plugin.mjs'
import { instrumentKitchenTrace } from './kitchen-trace-plugin.mjs'
import { instrumentMealTrace } from './meal-trace-plugin.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { storyTraceSource } from './story-trace-source.mjs'

const reforgeMain = 'packages/reforge/src/main.ts'

function wireReadDiagnosticHandoff(code) {
  const snapshot = 'function captureCurrentSavePayload(): StoredSavePayload {'
  return replaceOnce(
    code,
    snapshot,
    `globalThis.__readChapterDiagnosticHandoff = () => {
    const document = performance.timeOrigin;
    if (!runtimeObservationReady || runner || pendingOnEnter || pendingTouchTrigger.pending ||
        presentation.busy() || menus.active || battleHost.active ||
        !scriptRuntime?.coordinator.canReadSnapshot())
      return { status: 'busy', document };
    const began = performance.now();
    try {
      const payload = globalThis.__liveCausality.readDiagnosticSnapshot(captureCurrentSavePayload);
      return { status: 'captured', payload, document, atMs: began, durationMs: performance.now() - began };
    } catch (error) {
      return { status: 'failed', document, error: String(error) };
    }
  };
  ${snapshot}`,
  )
}

const profiles = [
  ['001', instrumentOpeningTrace],
  ['002', instrumentInnTrace],
  ['003', instrumentKitchenTrace],
  ['004', instrumentMealTrace],
]
const nativePersistenceTaps = {
  'packages/game/src/shell/bootstrap.ts': [['__errandGameRestored', 'gameRestore']],
  'packages/game/src/core/save/api.ts': [
    ['__errandGameSaving', 'saveCapture'],
    ['__errandGameSaved', 'saveCompleted'],
  ],
  [reforgeMain]: [['__errandRestoreCommitted', 'reforgeRestore']],
}

function replaceOnce(code, anchor, replacement) {
  assert.equal(code.split(anchor).length, 2, `continuous probe anchor changed: ${anchor}`)
  return code.replace(anchor, replacement)
}

function projection(code) {
  const tree = ts.createSourceFile(reforgeMain, code, ts.ScriptTarget.Latest, true)
  assert.deepEqual(tree.parseDiagnostics, [], 'continuous projection source has a parse error')
  const declarations = []
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === '__openingPoint')
      declarations.push(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  assert.equal(declarations.length, 1, 'continuous projection requires one native hook')
  const { body } = declarations[0]
  return { start: body.getStart(tree) + 1, statements: body.getText(tree) }
}

/** Reuse each driver's actual projection with one set of native source call sites. */
function wireContinuousChapterProbes(source, path, result) {
  if (!result) return result
  let { code } = result
  for (const [tap, method] of nativePersistenceTaps[path] ?? [])
    code = replaceOnce(code, `globalThis.${tap}?.(`, `globalThis.__chapterPersistence?.${method}(`)
  if (path === reforgeMain) {
    const { start } = projection(code)
    const dispatch = profiles.map(([fragment, instrument]) => {
      const { statements } = projection(instrument(source, path).code)
      return `if (globalThis.__continuousStoryFragment === '${fragment}') ${statements.slice(0, -1)}\nreturn;\n}`
    })
    code = `${code.slice(0, start)}\n${dispatch.join('\n')}\n${code.slice(start)}`
    const snapshot = 'function captureCurrentSavePayload(): StoredSavePayload {'
    code = replaceOnce(
      code,
      snapshot,
      `globalThis.__readChapterSceneRuntime = () => captureCurrentSavePayload().sceneRuntime;\n  ${snapshot}`,
    )
    code = replaceOnce(
      code,
      'function doSave(slotId: SlotId, thumb: Blob | Promise<Blob>): Promise<void> {',
      'function doSave(slotId: SlotId, thumb: Blob | Promise<Blob>, __sceneAutosave = false): Promise<void> {',
    )
    const nativeAutosave = "doSave('auto', captureThumbnail(canvas))"
    assert.equal(code.split(nativeAutosave).length, 3, 'native scene autosave callers changed')
    code = code.replaceAll(nativeAutosave, "doSave('auto', captureThumbnail(canvas), true)")
    code = replaceOnce(
      code,
      'const thumbReady = Promise.resolve(thumb)',
      'const __chapterSave = globalThis.__chapterPersistence?.saveCapture(slotId, __sceneAutosave);\n    const thumbReady = Promise.resolve(thumb)',
    )
    code = replaceOnce(
      code,
      'await saveStore.putSlot(meta, prepared.payload, capturedThumb)',
      'await saveStore.putSlot(meta, prepared.payload, capturedThumb);\n      globalThis.__chapterPersistence?.saveCompleted(__chapterSave)',
    )
  }
  // The fragment's regular observer owns the callback names and their payloads.
  code = code.replaceAll(
    /globalThis\.__errand([A-Z]\w*)\?\.\(/gu,
    (_, hook) => `globalThis.__chapterObservationHook?.('${hook}')?.(`,
  )
  return { ...result, code }
}

export function withContinuousChapterProbes(probe) {
  return {
    ...probe,
    transform(source, id) {
      const path = storyTraceSource(id)
      if (!path) return null
      // The wrapped main.ts observer and the persistence taps must see the same host.
      const result = wireContinuousChapterProbes(
        source,
        path,
        probe.transform(source, id.split('?', 1)[0]),
      )
      if (path === reforgeMain && result)
        return { ...result, code: wireReadDiagnosticHandoff(result.code) }
      return result
    },
  }
}
