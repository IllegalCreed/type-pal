import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { parseTerminalJson } from './terminal-json.mjs'
import {
  createPublicationReplay,
  testingCatalogPath,
} from './testing-published-source-bindings.mjs'
import { assertTestingBridgeReference, testingBridgeSources } from './testing-source-bridge.mjs'

const receipt = 'docs/tasks/cards/QUALITY-DOC-SOURCE-ADMISSION-1.md'
const sceneTest = 'packages/reforge/src/active-scene.test.ts'

// Each range belongs to one existing claim. The original execution and all other
// sources, including chapter one's earlier main.ts, keep their published identity.
const ranges = new Map([
  [
    'runtime-active-scene',
    new Map([
      ['packages/reforge/src/active-scene.ts', '65-94'],
      [sceneTest, '54-79'],
    ]),
  ],
  ['legacy-flat-audit', new Map([['scripts/docs/classify-testing-legacy.mjs', '24-45']])],
  ['q2-battle-foundation', new Map([['packages/content/src/rewards.ts', '271']])],
])

function updateScenePointer(claims) {
  const claim = claims.find((row) => row.id === 'runtime-active-scene-source-contract')
  assert.equal(claim?.result, 'source-backed')
  const old = `${sceneTest}:53-77`
  const index = claim.evidence.indexOf(old)
  assert(index >= 0 && index === claim.evidence.lastIndexOf(old))
  claim.evidence[index] = `${sceneTest}:54-79`
}

export function loadGovernanceSourceBindings(admission, readBase, readCurrent) {
  const before = testingBridgeSources(readBase)
  const sources = testingBridgeSources(readCurrent)
  assert(readCurrent(receipt)?.length, 'governance source receipt missing')
  const catalog = parseTerminalJson(readBase(testingCatalogPath))
  const entries = new Map()
  for (const [id, paths] of ranges) {
    const entry = catalog.entries.find((row) => row.id === id)
    assert(entry, `missing publication ${id}`)
    const previousSourceRefs = []
    const sourceRefs = entry.sourceRefs.map((ref) => {
      if (!paths.has(ref.path)) return ref
      const candidate = { ...ref, lines: paths.get(ref.path), sha256: admission.hashes[ref.path] }
      assertTestingBridgeReference(ref, before)
      assertTestingBridgeReference(candidate, sources)
      previousSourceRefs.push(ref)
      return candidate
    })
    assert.deepEqual(new Set(previousSourceRefs.map((ref) => ref.path)), new Set(paths.keys()))
    assert.equal(previousSourceRefs.length, paths.size)
    const event = {
      action: 'governance-source-rebinding',
      base: admission.baseRevision,
      date: admission.date,
      evidence: receipt,
      previousSourceRefs,
      scope: '复核分类规则、场景提交与旧动作释放、战后半恢复各自的现行来源。沿用原执行和验收边界。',
    }
    entries.set(id, { entry, sourceRefs, event })
  }

  function expectedRecord(previous, id, kind) {
    const { entry, sourceRefs, event } = entries.get(id)
    assert.equal(previous.id, id)
    assert.deepEqual(previous.sourceRefs, entry.sourceRefs)
    if (kind === 'evidence') {
      const result = structuredClone(previous)
      if (id === 'runtime-active-scene') updateScenePointer(result.claims)
      return { ...result, sourceRefs, history: [...previous.history, event] }
    }
    const revision = { ...previous.revision, history: [...previous.revision.history, event] }
    return { ...previous, sourceRefs, revision }
  }

  return {
    restore: createPublicationReplay(catalog, readBase, entries, expectedRecord),
    // Only an exact successor can reuse the previous reader for unchanged refs.
    publishedEntry(entry, path) {
      const old = entries.get(entry.id)?.entry
      if (!old || ranges.get(entry.id).has(path)) return entry
      return isDeepStrictEqual(entry, expectedRecord(old, old.id, 'catalog')) ? old : entry
    },
    assertUnchanged() {
      for (const paths of ranges.values()) {
        for (const path of paths.keys())
          assert(
            sources.read(path).equals(readCurrent(path)),
            `governance source changed during read: ${path}`,
          )
      }
    },
  }
}
