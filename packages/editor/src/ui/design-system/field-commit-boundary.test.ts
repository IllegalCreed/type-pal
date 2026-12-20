import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'
import {
  hasDraftControl,
  isTestFile,
  readFieldSources,
  sourceDeclaresControlOwner,
  type Violation,
  verificationTestPaths,
  violationsInSource,
} from '../../../scripts/design-system-field-commits.mjs'
import { required } from '../__tests__/adoption-registry.js'
import { EDITOR_MODULES } from '../editor-navigation.js'
import adoption from './field-commit-adoption.json' with { type: 'json' }

const uiRoot = dirname(dirname(fileURLToPath(import.meta.url)))
test('field verification accepts package-local integration tests but rejects cross-package paths', () => {
  expect(
    verificationTestPaths('ActorMode.test.tsx + ../../scripts/battle-simulator-ui.test.tsx'),
  ).toEqual([
    join(uiRoot, 'ActorMode.test.tsx'),
    join(uiRoot, '../../scripts/battle-simulator-ui.test.tsx'),
  ])
  expect(() => verificationTestPaths('../../../reforge/src/other.test.ts')).toThrow('escapes')
})

interface AllowlistEntry extends Violation {
  owner: string
  reason: string
  verification: string
  removalCondition: string
}
const production = readFieldSources()
const adoptedFiles = new Set(adoption.pages.flatMap((page) => page.productionFiles ?? []))
const sourceFor = (file: string) => required(production.get(file), file)

function evidence(verification: string) {
  const paths = verificationTestPaths(verification)
  expect(paths.length, verification).toBeGreaterThan(0)
  for (const path of paths) expect(isTestFile(path), path).toBe(true)
}

function ownedFile(files: string[], owner: string) {
  const matches = files.filter((file) => sourceDeclaresControlOwner(sourceFor(file), owner))
  expect(matches, `${owner} must belong to exactly one file`).toHaveLength(1)
  return required(matches[0], owner)
}

function aggregateOwners() {
  const owners = new Map<string, Set<string>>()
  for (const page of adoption.pages) {
    for (const transaction of page.transactions ?? []) {
      if (transaction.kind !== 'aggregate-draft') continue
      const files = required(transaction.files, transaction.id)
      for (const owner of required(transaction.controlOwners, transaction.id)) {
        const file = ownedFile(files, owner)
        const local = owners.get(file) ?? new Set<string>()
        local.add(owner)
        owners.set(file, local)
      }
    }
  }
  return owners
}

function violationKey(value: Violation): string {
  return `${value.file}:${value.line}:${value.rule}`
}

describe('editor field draft/commit static boundary', () => {
  test('covers every registered page exactly once with a real v2 transaction inventory', () => {
    expect(adoption.version).toBe(2)
    const registered = EDITOR_MODULES.flatMap((module) =>
      module.subpages.map((subpage) => `${module.id}/${subpage.id}`),
    ).sort()
    const inventoried = adoption.pages.map((page) => page.registry).sort()
    expect(inventoried).toEqual(registered)
    expect(new Set(inventoried).size).toBe(inventoried.length)

    for (const page of adoption.pages) {
      if (page.status === 'not-applicable') {
        expect(required(page.reason, page.registry).trim()).not.toBe('')
        expect(page).not.toHaveProperty('productionFiles')
        expect(page).not.toHaveProperty('transactions')
        continue
      }
      expect(page.status).toBe('adopted')
      const files = required(page.productionFiles, page.registry)
      expect(files.length, page.registry).toBeGreaterThan(0)
      expect(new Set(files).size, page.registry).toBe(files.length)
      for (const file of files) sourceFor(file)
      const transactions = required(page.transactions, page.registry)
      expect(transactions.length, page.registry).toBeGreaterThan(0)
      expect(new Set(transactions.map(({ id }) => id)).size, page.registry).toBe(
        transactions.length,
      )
      for (const transaction of transactions) {
        const label = `${page.registry}/${transaction.id}`
        expect(['field-draft', 'aggregate-draft']).toContain(transaction.kind)
        expect(transaction.id.trim()).not.toBe('')
        expect(transaction.fields.length, label).toBeGreaterThan(0)
        expect(new Set(transaction.fields).size, label).toBe(transaction.fields.length)
        for (const field of transaction.fields) expect(field.trim(), label).not.toBe('')
        evidence(transaction.verification)
        if (transaction.kind !== 'aggregate-draft') {
          if (transaction.owner) ownedFile(files, transaction.owner)
          continue
        }
        const ownerFiles = required(transaction.files, label)
        expect(ownerFiles.length, label).toBeGreaterThan(0)
        for (const file of ownerFiles) expect(files, label).toContain(file)
        ownedFile(ownerFiles, required(transaction.owner, label))
        const controls = required(transaction.controlOwners, label)
        expect(controls.length, label).toBeGreaterThan(0)
        expect(new Set(controls).size, label).toBe(controls.length)
      }
    }
  })

  test('binds every production DsDraft control file to an adopted registry page', () => {
    const unowned = [...production].filter(
      ([file, source]) => hasDraftControl(source) && !adoptedFiles.has(file),
    )
    expect(unowned.map(([file]) => file)).toEqual([])
  })

  test('consumes evidence-bound allowlist entries and rejects direct or local callback writes', () => {
    const allowlistKeys = [
      'file',
      'line',
      'rule',
      'owner',
      'reason',
      'verification',
      'removalCondition',
    ]
    const allowed = new Set<string>()
    const entries: AllowlistEntry[] = adoption.allowlist
    for (const entry of entries) {
      expect(Object.keys(entry).sort()).toEqual([...allowlistKeys].sort())
      expect(production.has(entry.file), entry.file).toBe(true)
      expect(Number.isInteger(entry.line) && entry.line > 0).toBe(true)
      for (const key of ['owner', 'reason', 'verification', 'removalCondition'] as const)
        expect(entry[key].trim(), `${entry.file}:${entry.line} ${key}`).not.toBe('')
      evidence(entry.verification)
      const key = violationKey(entry)
      expect(allowed.has(key), `duplicate allowlist ${key}`).toBe(false)
      allowed.add(key)
    }

    const owners = aggregateOwners()
    const failures = [...production].flatMap(([file, source]) =>
      violationsInSource(source, file, adoptedFiles.has(file), owners.get(file) ?? new Set()),
    )
    const unexpected = failures.filter((failure) => {
      const key = violationKey(failure)
      return !allowed.delete(key)
    })
    expect(unexpected).toEqual([])
    expect([...allowed], 'stale allowlist entries').toEqual([])
  })

  test('scopes aggregate exemptions to their declaring function and file', () => {
    const source = fixture(`
        const AggregateOwner = (props) => <DsTextInput onChange={() => props.onChange()} />
        const OutsideOwner = (props) => <DsTextInput onChange={() => props.onChange()} />
        const DirectOwner = (session) => <DsTextInput onChange={() => session.dispatch()} />
        function Nested(props){
          function AggregateOwner() {return <DsTextInput onChange={props.onChange}/>}
          return <AggregateOwner/>
        }`)
    expect(
      violationsInSource(
        source,
        'fixture.tsx',
        true,
        new Set(['AggregateOwner', 'DirectOwner']),
      ).map(({ line }) => line),
    ).toEqual([3, 4, 6])
    expect(
      sourceDeclaresControlOwner(
        fixture(`// const PretendOwner = () => null
            const text = 'function PretendOwner() {}'`),
        'PretendOwner',
      ),
    ).toBe(false)
  })
})

function fixture(text: string) {
  return ts.createSourceFile('fields.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}
function failureLines(text: string) {
  return violationsInSource(fixture(text), 'fields.tsx', true, new Set()).map(({ line }) => line)
}

test('follows a field handler in its own component even with another handler of the same name', () => {
  expect(
    failureLines(`
function Write({session}) {
  const change = event => session.dispatch(event.target.value)
  return <DsTextField onChange={change} />
}
function Draft({setDraft}) {
  const change = event => setDraft(event.target.value)
  return <DsTextField onChange={change} />
}`),
  ).toEqual([4])
})

test('a dormant local declaration and a shadowed handler cannot turn draft edits into writes', () => {
  expect(
    failureLines(`
function change() { session.dispatch() }
function Draft({change,setDraft}) {
  return <><DsTextInput onChange={e => { function later(){ session.dispatch() }; setDraft(e.target.value) }} />
    <textarea onChange={change} /></>
}`),
  ).toEqual([])
})

test('detects dispatch through property references and calls, but permits discrete changes', () => {
  expect(
    failureLines(`
const change = session.dispatch
const Field = () => <>
  <input onChange={session.dispatch}/>
  <DsTextField onChange={change}/>
  <DsNumberField onChange={e => session["dispatch"](e.target.value)} />
  <input type="checkbox" onChange={change} />
</>`),
  ).toEqual([4, 5, 6])
})

test('a variable with the registered name is insufficient to own aggregate controls', () => {
  expect(sourceDeclaresControlOwner(fixture('const CommandForm = 1'), 'CommandForm')).toBe(false)
})

test('a backup filename cannot borrow a test as evidence', () => {
  expect(verificationTestPaths('ActorMode.test.tsx.bak')).toEqual([])
})

test('the named draft must be declared by its registered component', () => {
  const source = fixture(
    'function Wrong(){ const [draft] = useState(0) } function Right(){ const text="draft" }',
  )
  expect(sourceDeclaresControlOwner(source, 'Right.draft')).toBe(false)
  expect(sourceDeclaresControlOwner(source, 'Wrong.draft')).toBe(true)
})

test('follows a recursive local callback through a destructured alias without looping', () => {
  expect(
    failureLines(`
function Editor({session}) {
  const {dispatch: send} = session
  const proxy=send
  function loop(n) { if (n) loop(n-1); else proxy(n) }
  return <DsNumberField onChange={e => loop(e.target.valueAsNumber)} />
}`),
  ).toEqual([6])
})

test('an effective spread handler counts, but an explicit local override replaces it', () => {
  expect(
    failureLines(`
const write = { onChange: (e) => session.dispatch(e.target.value) }
const Row = ({ local }) => <>
  <input {...write}/>
  <input {...write} onChange={local}/>
  <input onChange={local} {...write}/>
  <input onChange={session.dispatch.bind(session)}/>
  <input onChange={session.dispatch} {...{onChange: undefined}}/>
</>`),
  ).toEqual([4, 6, 7])
})

test('only an actual DsField child supplies field metadata without a change handler', () => {
  const imported = "import {DsField} from './design-system/index.js'"
  const field = '<DsField label="帧数">{field=><DsNumberInput {...field}/>}</DsField>'
  expect(failureLines(`${imported}; const Form=()=>${field}`)).toEqual([])
  expect(() => failureLines(`${imported}; const Form=({DsField})=>${field}`)).toThrow(
    'Unresolved field spread',
  )
})
