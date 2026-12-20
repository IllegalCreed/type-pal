import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parseTerminalJson } from './terminal-json.mjs'
import {
  battleFoundationPublication,
  createPublicationReplay,
  reportWithoutTestingMetadata,
  testingCatalogPath,
} from './testing-published-source-bindings.mjs'
import { assertTestingBridgeReference, testingBridgeSources } from './testing-source-bridge.mjs'

const receipt = 'docs/tasks/cards/QUALITY-DOC-SOURCE-ADMISSION-1.md'
const farewellTest = 'packages/reforge/src/pal-story-corrections.test.ts'
const farewellEvent = {
  action: 'story-corrections-oracle-rebinding',
  base: 'dd1fd4bf0aed43ca33bb590c3093caa4ac19b4a1',
  date: '2026-12-19',
  evidence: 'docs/tasks/cards/QUALITY-E2E-SUZHOU-1.md',
  scope: '鬼阴坛告别专测改用共用对白观察，复核现行断言位置。保留原执行与判定。',
}
const priorFarewellHash = '3af77c502ff6f96fc7cc3184181b86793a84003184d1f1b74e6855efb9e9bf12'
const handoverEvent = {
  action: 'insect-handover-source-rebinding',
  base: '722323eb41943b45a04386d4ef383b1baaac466b',
  date: '2026-12-19',
  evidence: 'docs/tasks/cards/QUALITY-REFORGE-EXECUTION-1.md',
  scope: '交虫扣物与复谈断言补入同文件。鬼阴坛告别正文未变，原执行记录与结论保留。',
}
const formId = 'editor-command-form-families'
const formRanges = new Map([
  ['packages/editor/src/ui/CommandForm.tsx', '43-120'],
  ['packages/editor/src/ui/command-form-contract.ts', '62-73'],
])
const formEvent = {
  action: 'command-form-draft-source-rebinding',
  base: '84e65b5c5a759000517996f3038cdfce48caaa82',
  date: '2026-12-20',
  evidence: 'docs/tasks/cards/QUALITY-PAL-SCRIPT-HOSTS-1.md',
  scope: '核对指令表单的四类分派和提交时的种类与对白身份检查。保留原运行记录和判定。',
}
const sceneTest = 'packages/reforge/src/active-scene.test.ts'
const recoverySource = 'packages/content/src/rewards.ts'
const recoveryEvent = {
  action: 'reward-growth-source-rebinding',
  base: '41335ebc9236463c2bfaabc03d41a739d1beecb1',
  date: '2026-12-20',
  evidence: 'docs/tasks/cards/QUALITY-PAL-REIMPORT-1.md',
  scope: '复核战后脚本之后的半恢复。成长校验移动了函数位置，原执行与判定保留。',
  // The intervening battle tool update retained this reference from the first rebinding.
  previousSourceRefs: [
    {
      path: recoverySource,
      anchor: 'export function recoverBattleParty(',
      role: 'post-world-script-half-recovery',
      lines: '271',
      sha256: '9c0753765092ccf6e029ecb3ae63027145bd1c2153857d208be5eda88fb4bd62',
    },
  ],
}

// Each range belongs to one existing claim. The original execution and all other
// sources, including chapter one's earlier main.ts, keep their published identity.
const ranges = new Map([
  [formId, formRanges],
  [
    'runtime-active-scene',
    new Map([
      ['packages/reforge/src/active-scene.ts', '65-94'],
      [sceneTest, '54-79'],
    ]),
  ],
  ['game-script-corrections', new Map([[farewellTest, '5-5']])],
  ['legacy-flat-audit', new Map([['scripts/docs/classify-testing-legacy.mjs', '24-45']])],
  [battleFoundationPublication.id, new Map([[recoverySource, '304-309']])],
])

function updatePointer(claims, id, old, replacement) {
  const claim = claims.find((row) => row.id === `${id}-source-contract`)
  assert.equal(claim?.result, 'source-backed')
  const index = claim.evidence.indexOf(old)
  assert(index >= 0 && index === claim.evidence.lastIndexOf(old))
  claim.evidence[index] = replacement
}

function formReport(previous, pointers) {
  let text = reportWithoutTestingMetadata(previous)
  for (const [old, next] of [
    ...pointers,
    ['Last reviewed: 2026-10-15', 'Last reviewed: 2026-12-20'],
    ['现行二阶段源常量为content22/minimumSave12', '现行二阶段源常量为content23/minimumSave12'],
  ]) {
    assert(text.includes(old) && text.indexOf(old) === text.lastIndexOf(old))
    text = text.replace(old, next)
  }
  return text
}

const battleEvent = {
  action: 'battle-tool-source-rebinding',
  base: 'd0b6e340a50a0bf03a8259781b601f3b2cbf6168',
  date: '2026-12-17',
  evidence: 'docs/tasks/cards/QUALITY-E2E-BATTLE-1.md',
  scope: '按现行双端战斗工具更新来源位置和文件指纹。原执行、画面和判定保留各自版本。',
}

// Pin the ordered replacements (including role, anchor, line and full-file SHA)
// separately from the candidate catalog. Two callers moved to new modules.
function battleTools(catalog, currentCatalog, before, sources) {
  const { id } = battleFoundationPublication
  const entry = catalog.entries.find((row) => row.id === id)
  const successor = currentCatalog.entries.find((row) => row.id === id)
  assert(entry && successor, 'battle publication missing')
  const isTool = (ref) => ref.path.startsWith('scripts/e2e/battle-')
  const refs = successor.sourceRefs.filter(isTool)
  assert.equal(
    createHash('sha256').update(JSON.stringify(refs)).digest('hex'),
    'b7bdd10ea5f94a02702096127beed3e525f36e89259577bb0ca8779b4f7830a9',
    'unexpected battle tool projection',
  )
  const previousSourceRefs = []
  const previous = new Set()
  const current = new Set()
  let index = 0
  const sourceRefs = entry.sourceRefs.map((ref) => {
    if (!isTool(ref)) return ref
    const candidate = refs[index++]
    assert.equal(candidate.role, ref.role)
    assertTestingBridgeReference(ref, before)
    assertTestingBridgeReference(candidate, sources)
    if (!isDeepStrictEqual(candidate, ref)) previousSourceRefs.push(ref)
    previous.add(ref.path)
    current.add(candidate.path)
    return candidate
  })
  assert.equal(index, refs.length)
  return { sourceRefs, previous, current, event: { ...battleEvent, previousSourceRefs } }
}

export function loadGovernanceSourceBindings(admission, readBase, readCurrent) {
  const before = testingBridgeSources(readBase)
  const sources = testingBridgeSources(readCurrent)
  assert(readCurrent(receipt)?.length, 'governance source receipt missing')
  const catalog = parseTerminalJson(readBase(testingCatalogPath))
  assert(readCurrent(battleEvent.evidence)?.length, 'battle tool source receipt missing')
  assert(readCurrent(recoveryEvent.evidence)?.length, 'battle recovery source receipt missing')
  const tools = battleTools(
    catalog,
    parseTerminalJson(readCurrent(testingCatalogPath)),
    before,
    sources,
  )
  assert(readCurrent(farewellEvent.evidence)?.length, 'story oracle receipt missing')
  const checkedPaths = new Set(tools.current)
  const entries = new Map()
  for (const [id, paths] of ranges) {
    const entry = catalog.entries.find((row) => row.id === id)
    assert(entry, `missing publication ${id}`)
    const previousSourceRefs = []
    const battle = id === battleFoundationPublication.id
    const sourceRefs = (battle ? tools.sourceRefs : entry.sourceRefs).map((ref) => {
      if (!paths.has(ref.path)) return ref
      const candidate = { ...ref, lines: paths.get(ref.path), sha256: admission.hashes[ref.path] }
      assertTestingBridgeReference(ref, before)
      assertTestingBridgeReference(candidate, sources)
      checkedPaths.add(candidate.path)
      previousSourceRefs.push(ref)
      return candidate
    })
    assert.deepEqual(new Set(previousSourceRefs.map((ref) => ref.path)), new Set(paths.keys()))
    assert.equal(previousSourceRefs.length, paths.size)
    if (id === formId) {
      assert(readCurrent(formEvent.evidence)?.length, 'command form receipt missing')
      const pointers = previousSourceRefs.map(({ path, lines }) => [
        `${path}:${lines}`,
        `${path}:${paths.get(path)}`,
      ])
      entries.set(id, {
        entry,
        sourceRefs,
        pointers,
        events: [{ ...formEvent, previousSourceRefs }],
        expectedReportText: formReport(readBase(`docs/testing/${entry.canonical}`), pointers),
      })
      continue
    }
    if (id === 'game-script-corrections') {
      assert(readCurrent(handoverEvent.evidence)?.length, 'handover source receipt missing')
      const prior = sourceRefs.find((ref) => ref.path === farewellTest)
      assert(prior)
      entries.set(id, {
        entry,
        sourceRefs,
        events: [
          { ...farewellEvent, previousSourceRefs },
          { ...handoverEvent, previousSourceRefs: [{ ...prior, sha256: priorFarewellHash }] },
        ],
      })
      continue
    }
    const event = {
      action: 'governance-source-rebinding',
      base: admission.baseRevision,
      date: admission.date,
      evidence: receipt,
      previousSourceRefs,
      scope: '复核分类规则、场景提交与旧动作释放、战后半恢复各自的现行来源。沿用原执行和验收边界。',
    }
    const events = battle ? [event, tools.event, recoveryEvent] : [event]
    entries.set(id, { entry, sourceRefs, events })
  }

  function expectedRecord(previous, id, kind) {
    const { entry, sourceRefs, events } = entries.get(id)
    assert.equal(previous.id, id)
    assert.deepEqual(previous.sourceRefs, entry.sourceRefs)
    if (kind === 'evidence') {
      const result = structuredClone(previous)
      if (id === 'runtime-active-scene')
        updatePointer(result.claims, id, `${sceneTest}:53-77`, `${sceneTest}:54-79`)
      if (id === formId)
        for (const [old, next] of entries.get(id).pointers)
          updatePointer(result.claims, id, old, next)
      return { ...result, sourceRefs, history: [...previous.history, ...events] }
    }
    const revision = { ...previous.revision, history: [...previous.revision.history, ...events] }
    return { ...previous, sourceRefs, revision }
  }

  return {
    restore: createPublicationReplay(catalog, readBase, entries, expectedRecord),
    // Earlier publications compare these specific callers against their own Git bytes.
    priorSource(path) {
      return formRanges.has(path) || path === farewellTest || tools.previous.has(path)
        ? before.read(path)
        : undefined
    },
    // Only an exact successor can reuse the previous reader for unchanged refs.
    publishedEntry(entry, path) {
      const old = entries.get(entry.id)?.entry
      if (
        !old ||
        ranges.get(entry.id).has(path) ||
        (entry.id === battleFoundationPublication.id && tools.current.has(path))
      )
        return entry
      return isDeepStrictEqual(entry, expectedRecord(old, old.id, 'catalog')) ? old : entry
    },
    assertUnchanged() {
      for (const path of checkedPaths) {
        assert(
          sources.read(path).equals(readCurrent(path)),
          `governance source changed during read: ${path}`,
        )
      }
    },
  }
}
