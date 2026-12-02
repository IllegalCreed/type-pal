import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { decodeTerminalUtf8, parseTerminalJson } from './terminal-json.mjs'
import { assertTestingBridgeReference, testingBridgeSources } from './testing-source-bridge.mjs'

export const editorCommandFormSourceBase = 'c3318a671d70e78b91bdabfbad6a8346a26de081'

const editor = 'packages/editor/src/ui/'
const route = 'docs/testing/domains/editor/commands/command-form-families/'
const catalogPath = 'docs/testing/catalog.json'
const entryId = 'editor-command-form-families'
const receipt = 'docs/tasks/cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md'

export const retiredCommandFormOracle = `${editor}command-form-family-ownership.test.ts`
const replacements = new Map([
  [`${editor}CommandForm.tsx`, { lines: '50-135' }],
  [`${editor}command-form-contract.ts`, { lines: '66-78' }],
  [
    retiredCommandFormOracle,
    {
      path: `${editor}CommandForm.dialogue-cue.test.tsx`,
      lines: '34-52',
      anchor: 'switching narration to a project actor uses an actual actor ID',
    },
  ],
  [`${editor}command-form-contract.test.ts`, { lines: '5-47' }],
])

export const isEditorCommandFormSource = (path) => replacements.has(path)

const pointer = ({ path, lines }) => `${path}:${lines}`
const sameBytes = (left, right) => Buffer.isBuffer(left) && left.equals(right)
const currentFormType = (text) =>
  text.replace('AuthorCommand/SharedAuthorCommand', 'AuthorCommand/AuthorFormCommand')

function expectedBindings(before, { readSource, readBase, readFixed }) {
  assert(
    readSource(retiredCommandFormOracle) === undefined &&
      readFixed(retiredCommandFormOracle) === undefined,
    'author form legacy oracle must remain retired',
  )
  const sources = testingBridgeSources(readSource)
  const base = testingBridgeSources(readBase)
  const previousSourceRefs = []
  const sourceRefs = before.map((old) => {
    const replacement = replacements.get(old.path)
    if (!replacement) return old
    assertTestingBridgeReference(old, base)
    const next = { ...old, ...replacement }
    const actual = sources.read(next.path)
    assert(sameBytes(actual, readFixed(next.path)), `author form source drift: ${next.path}`)
    next.sha256 = createHash('sha256').update(actual).digest('hex')
    assertTestingBridgeReference(next, sources)
    previousSourceRefs.push(old)
    return next
  })
  assert.equal(new Set(previousSourceRefs.map(({ path }) => path)).size, replacements.size)
  assert.equal(previousSourceRefs.length, replacements.size)
  assert(readSource(receipt)?.length > 0, 'author form source receipt missing')
  return {
    sourceRefs,
    history: {
      action: 'editor-author-command-form-source-rebinding',
      base: editorCommandFormSourceBase,
      date: '2026-12-02',
      evidence: receipt,
      previousSourceRefs,
      scope:
        '更新作者表单类型名、调用来源和实际回归。原结构专测保留在固定基点，原执行和出版结论不变。',
    },
  }
}

function expectedMetadata(before, { sourceRefs, history }) {
  assert.equal(before.id, entryId)
  return {
    ...before,
    sourceRefs,
    legalInputs: before.legalInputs.map(currentFormType),
    revision: { ...before.revision, history: [...before.revision.history, history] },
  }
}

function reportWithCurrentBindings(previous, inputs) {
  const meta = /<!-- testing-meta\n([\s\S]*?)\n-->/u.exec(previous)
  assert(meta, 'author form report metadata missing')
  const before = parseTerminalJson(Buffer.from(meta[1]))
  const next = expectedMetadata(before, expectedBindings(before.sourceRefs, inputs))
  let text = previous.replace(meta[1], () => JSON.stringify(next))
  for (const [index, old] of before.sourceRefs.entries()) {
    if (!replacements.has(old.path)) continue
    const ref = next.sourceRefs[index]
    const printed = old.path.endsWith('/command-form-contract.ts') ? '98-113' : old.lines
    const label = (ref) => `- \`${pointer(ref)}\`（${ref.role}；anchor \`${ref.anchor}\`）`
    const original = label({ ...old, lines: printed })
    assert(text.includes(original), `author form report anchor missing: ${original}`)
    text = text.replace(original, label(ref))
  }
  return Buffer.from(
    text.replaceAll('AuthorCommand/SharedAuthorCommand', 'AuthorCommand/AuthorFormCommand'),
  )
}

/** Check the only affected publication as a closed successor before replaying the older bridges. */
export function restoreEditorCommandFormBindings(path, bytes, inputs) {
  if (![catalogPath, `${route}report.md`, `${route}evidence.json`].includes(path)) return bytes
  const prior = inputs.readBase(path)
  if (path.endsWith('/report.md')) {
    assert.deepEqual(
      bytes,
      reportWithCurrentBindings(decodeTerminalUtf8(prior), inputs),
      'author form report changed outside its source bindings',
    )
    return prior
  }
  const before = parseTerminalJson(prior)
  const current = parseTerminalJson(bytes)
  if (path === catalogPath) {
    const entry = before.entries.find(({ id }) => id === entryId)
    assert(entry, 'author form catalog entry missing')
    const expected = expectedMetadata(entry, expectedBindings(entry.sourceRefs, inputs))
    assert.deepEqual(
      current,
      { ...before, entries: before.entries.map((row) => (row === entry ? expected : row)) },
      'author form catalog changed outside its source bindings',
    )
    return prior
  }
  const { sourceRefs, history } = expectedBindings(before.sourceRefs, inputs)
  const movedPointers = new Map(
    before.sourceRefs.map((old, index) => [pointer(old), pointer(sourceRefs[index])]),
  )
  assert.deepEqual(
    current,
    {
      ...before,
      sourceRefs,
      legalInputs: before.legalInputs.map(currentFormType),
      claims: before.claims.map((claim) => ({
        ...claim,
        evidence: claim.evidence.map((ref) => movedPointers.get(ref) ?? ref),
      })),
      history: [...before.history, history],
    },
    'author form evidence changed outside its source bindings',
  )
  return prior
}
