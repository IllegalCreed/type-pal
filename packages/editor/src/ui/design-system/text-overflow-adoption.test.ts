import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import {
  deriveTextOverflowAdoptionSeed,
  deriveTextOverflowCssCensus,
  validateTextOverflowAdoption,
} from '../../../scripts/design-system-audit.mjs'

import manifest from './text-overflow-adoption.json' with { type: 'json' }

const here = dirname(fileURLToPath(import.meta.url))
const uiRoot = join(here, '..')

function registry() {
  return structuredClone(manifest)
}

function entryFor(document: typeof manifest, selector: string) {
  const entry = document.entries.find((row) => row.selectorText === selector)
  if (!entry) throw new Error(`Missing fixture ${selector}`)
  return entry
}

describe('text-overflow adoption gate', () => {
  test('keeps the CSSOM selector-arm inventory and route-live registry bidirectional', () => {
    const document = registry()
    const census = deriveTextOverflowCssCensus()
    expect(validateTextOverflowAdoption(document)).toEqual([])
    expect(document.entries).toHaveLength(census.length)
    expect(
      new Set(
        document.entries.map((entry) => `${entry.source}|${entry.condition}|${entry.selectorText}`),
      ).size,
    ).toBe(document.entries.length)
    expect(new Set(census.map((entry) => entry.condition))).toEqual(new Set(['default']))
    const draft = deriveTextOverflowAdoptionSeed()
    expect(draft.filter((row) => !row.producer.callsite)).toEqual([])
    expect(
      draft.map((entry) => `${entry.source}|${entry.condition}|${entry.selectorText}`),
    ).toEqual(census.map((entry) => `${entry.source}|${entry.condition}|${entry.selectorText}`))
  }, 30_000)

  test('fails closed for an unregistered arm, stale registry, declaration drift, and duplicate registry', () => {
    const document = registry()
    const removed = { ...document, entries: document.entries.slice(1) }
    expect(validateTextOverflowAdoption(removed).join('\n')).toContain(
      'unregistered text-overflow CSS selector',
    )

    const stale = structuredClone(document)
    stale.entries.push({
      ...entryFor(stale, '.ds-tag'),
      selectorText: '.stale-text-overflow-owner',
    })
    expect(validateTextOverflowAdoption(stale).join('\n')).toContain('stale text-overflow registry')

    const drift = structuredClone(document)
    entryFor(drift, '.ds-tag').declarations = ['text-overflow:ellipsis']
    expect(validateTextOverflowAdoption(drift).join('\n')).toContain(
      'declaration signature is stale',
    )

    const duplicate = structuredClone(document)
    duplicate.entries.push(structuredClone(entryFor(duplicate, '.ds-tag')))
    expect(validateTextOverflowAdoption(duplicate).join('\n')).toContain(
      'duplicate text-overflow registry',
    )
  }, 30_000)

  test('detects duplicate CSS arms instead of silently folding them into a Map', () => {
    const document = registry()
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const problems = validateTextOverflowAdoption(document, {
      'design-system/primitives.css': `${primitives}\n.ds-overflow-text { text-overflow: ellipsis; white-space: nowrap; }`,
    })
    expect(problems.join('\n')).toContain('duplicate text-overflow CSS selector')
  })

  test('rejects ellipsis on command labels and fake informational disclosure', () => {
    const command = registry()
    const commandEntry = entryFor(command, '.ds-readonly-value')
    commandEntry.policy = 'command-label'
    commandEntry.contentKind = 'command'
    commandEntry.reveal = 'none'
    expect(validateTextOverflowAdoption(command).join('\n')).toContain(
      'command-label must not use text-overflow:ellipsis',
    )

    const informational = registry()
    const overflow = entryFor(informational, '.ds-overflow-text')
    overflow.reveal = 'aria-label'
    expect(validateTextOverflowAdoption(informational).join('\n')).toContain('reveal is invalid')
  }, 30_000)

  test('rejects a route-unreachable producer and policies that require CSS removal', () => {
    const unreachable = registry()
    entryFor(unreachable, '.ds-tag').producer = {
      source: 'Unreachable.tsx',
      component: 'Unreachable',
      callsite: 'class:unreachable',
    }
    expect(validateTextOverflowAdoption(unreachable).join('\n')).toContain(
      'producer is not reachable from a registered editor route',
    )

    for (const policy of ['wrap-required', 'stale-css']) {
      const invalid = registry()
      entryFor(invalid, '.ds-tag').policy = policy
      expect(validateTextOverflowAdoption(invalid).join('\n')).toContain(
        `${policy} must be fixed in CSS instead of registered`,
      )
    }
  }, 30_000)

  test('accepts compact tokens and structural nowrap without disclosure', () => {
    const document = registry()
    expect(document.entries.some((entry) => entry.policy === 'compact-token')).toBe(true)
    expect(document.entries.some((entry) => entry.policy === 'structural-nowrap')).toBe(true)
    expect(
      document.entries
        .filter((entry) => ['compact-token', 'structural-nowrap'].includes(entry.policy))
        .every((entry) => entry.reveal === 'none'),
    ).toBe(true)
  })

  test('keeps selection summaries disclosure out of per-row observers', () => {
    const document = registry()
    const selectionEntries = document.entries.filter(
      (entry) => entry.policy === 'selection-summary',
    )
    expect(selectionEntries.length).toBeGreaterThan(0)
    expect(
      selectionEntries.every((entry) => ['lazy', 'selected-detail'].includes(entry.reveal)),
    ).toBe(true)

    for (const [source, count] of Object.entries({
      'WorldSpriteLibrary.tsx': 3,
      'BattleSpriteLibrary.tsx': 3,
      'ActorMode.tsx': 1,
      'SpriteActionEditor.tsx': 1,
    }))
      expect(
        readFileSync(join(uiRoot, source), 'utf8').match(/<DsOverflowText\b/g) ?? [],
        source,
      ).toHaveLength(count)
    for (const source of [
      'catalog.tsx',
      'diagnostic-panel.tsx',
      'field-layout.tsx',
      'locator-row.tsx',
      'reference-panel.tsx',
      'workbench.tsx',
      'add-picker.tsx',
      'multi-select.tsx',
      'virtual-list.tsx',
      'virtual-listbox.tsx',
    ])
      expect(readFileSync(join(here, source), 'utf8'), source).not.toContain('<DsOverflowText')
    for (const source of ['virtual-list.tsx', 'virtual-listbox.tsx', 'virtual-window.ts'])
      expect(
        readFileSync(join(here, source), 'utf8').match(/new ResizeObserver\b/g) ?? [],
        source,
      ).toHaveLength(source === 'virtual-window.ts' ? 1 : 0)
  })

  test('keeps Design Lab and reforge debug CSS outside the production registry', () => {
    const sources = new Set(registry().entries.map((entry) => entry.source))
    expect([...sources].some((source) => source.includes('design-lab'))).toBe(false)
    expect([...sources].some((source) => source.includes('reforge'))).toBe(false)
  })

  test('keeps separate narrow and wide CSS selectors for the disclosure fixture', () => {
    const designLabCss = readFileSync(join(here, '../../design-lab/design-lab.css'), 'utf8')
    expect(designLabCss).toContain('.lab-overflow-value--narrow')
    expect(designLabCss).toContain('.lab-overflow-value--wide')
  })
})

describe('text registry evidence', () => {
  test.each([
    [
      'the wrong selector',
      { callsite: 'class:ds-readonly-value', component: 'DsReadonlyValue' },
      'selector',
    ],
    ['a sibling component', { component: 'DsReadonlyValue' }, 'class owner'],
  ] as const)(
    'rejects borrowing a live class from %s',
    (_, change, reason) => {
      const copy = registry()
      const row = entryFor(copy, '.ds-tag')
      Object.assign(row.producer, change)
      expect(validateTextOverflowAdoption(copy).join('\n')).toContain(`.producer ${reason}`)
    },
    30000,
  )

  test('an unused component in a route file cannot vouch for a business selector', () => {
    const copy = registry()
    const row = entryFor(copy, '.valbar .msg')
    const source = row.producer.source
    row.producer.component = 'UnusedBanner'
    const code = readFileSync(join(uiRoot, source), 'utf8')
    expect(
      validateTextOverflowAdoption(copy, {
        [source]: `${code}\nfunction UnusedBanner(){return <div className="valbar msg"/>}`,
      }).join('\n'),
    ).toContain('not reachable from a registered editor route')
  }, 30000)

  test('a string outside a class attribute cannot replace the rendered tag', () => {
    const source = 'design-system/status-values.tsx'
    const original = readFileSync(join(uiRoot, source), 'utf8')
    const code = original.replace(
      "className={classes('ds-tag',",
      "title='ds-tag' className={classes('other',",
    )
    expect(code).not.toEqual(original)
    expect(validateTextOverflowAdoption(registry(), { [source]: code }).join('\n')).toContain(
      '.producer class owner',
    )
  }, 30000)

  test.each([
    [
      { verification: 'design-system/overflow-text.test.tsx#vitest' },
      '.verification marker is stale',
    ],
    [{ verification: null }, '.verification must be non-empty'],
    [
      { producer: { source: null, component: 'DsTag', callsite: 'class:ds-tag' } },
      '.producer.source must be non-empty',
    ],
    [{ declarations: null }, '.declarations must be a non-empty array'],
    [{ contentKind: 'command' }, '.contentKind does not match'],
    [
      { verification: '../ui/design-system/text-overflow-adoption.test.ts#vitest' },
      '.verification must use',
    ],
  ] as const)(
    'reports the invalid registry field %j',
    (patch, reason) => {
      const copy = registry()
      Object.assign(entryFor(copy, '.ds-tag'), patch)
      expect(validateTextOverflowAdoption(copy).join('\n')).toContain(reason)
    },
    30000,
  )
})
