import ts from 'typescript'
import { describe, expect, test } from 'vitest'
import { required } from '../__tests__/adoption-registry.js'
import {
  forbiddenDesignSystemOwnerAliases,
  governedInlineStyleViolations,
  hasExactClassToken,
  inspectorShellCallsite,
  productionCensus,
  staticFieldGroupLabelTrack,
  unsafePropertyGridPortals,
} from '../__tests__/field-layout-census.js'
import { layoutSource } from '../__tests__/field-layout-source.js'
import manifest from './field-layout-adoption.json' with { type: 'json' }

function openingFrom(jsx: string, tag = 'DsFieldGroup') {
  const source = layoutSource('fixture.tsx', `export function Fixture(){return (${jsx})}`)
  function find(node: ts.Node): ts.JsxOpeningLikeElement | undefined {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText(source) === tag
    )
      return node
    return ts.forEachChild(node, find)
  }
  return { opening: required(find(source), tag), source }
}

function rows<T extends { source: string; component: string }>(entries: T[]) {
  return [...entries].sort(
    (a, b) =>
      a.source.localeCompare(b.source) ||
      a.component.localeCompare(b.component) ||
      JSON.stringify(a, Object.keys(a).sort()).localeCompare(
        JSON.stringify(b, Object.keys(b).sort()),
      ),
  )
}
describe('field layout adoption gate', () => {
  test('closes over every production field group, inline exception, and detached Inspector owner', () => {
    const census = productionCensus()

    expect(manifest.version).toBe(1)
    expect(census.rawFieldClasses).toEqual([])
    expect(census.inlineLayoutStyles).toEqual([])
    expect(census.invalidInspectorShells).toEqual([])
    expect(census.unsafeInspectorPortals).toEqual([])
    expect(rows(census.groups)).toEqual(rows(manifest.adoptions))
    expect(
      manifest.adoptions
        .filter((entry) => entry.labelTrack === 'wide')
        .map((entry) => `${entry.source}@${entry.component}`),
    ).toEqual(['ProjectWorkbenchTab.tsx@RoleBindings'])

    expect(rows(census.inlineFields)).toEqual(
      rows(
        manifest.exceptions.inlineFields.map(
          ({ source, component, fieldComponent, label, className }) => ({
            source,
            component,
            fieldComponent,
            label,
            className,
          }),
        ),
      ),
    )
    expect(rows(census.detachedPropertyGrids)).toEqual(
      rows(
        manifest.exceptions.inspectorOwners.map(({ source, component, propertyGrids }) => ({
          source,
          component,
          propertyGrids,
        })),
      ),
    )
    expect(rows(census.businessInspectorHosts)).toEqual(rows(manifest.exceptions.inspectorHosts))
    expect(rows(census.businessInspectorTabs)).toEqual(rows(manifest.exceptions.inspectorTabs))
  })

  test('a main-area class cannot authorize Inspector tabs', () => {
    const tabs = '<DsInspectorTabs id="x" label="x" items={[]} activeId="x" onChange={()=>{}}/>'
    for (const attr of [
      '',
      'className="main-inspector-preview"',
      'className="inspector"',
      'className={false?"inspector":"main"}',
    ]) {
      const { opening, source } = openingFrom(`<main ${attr}>${tabs}</main>`, 'DsInspectorTabs')
      expect(inspectorShellCallsite(opening, source)).toBe(false)
    }
    const real = openingFrom(`<DsWorkbench inspector={${tabs}}/>`, 'DsInspectorTabs')
    expect(inspectorShellCallsite(real.opening, real.source)).toBe(true)
  })

  test('tracks aliases and disallows a plain DOM portal even under an Inspector host', () => {
    const localAliases = ts.createSourceFile(
      'local-aliases.tsx',
      `import { DsInspectorTabs, DsPropertyGrid, DsPropertyRow } from './design-system/index.js'
       const Tabs = DsInspectorTabs
       const GridAlias = DsPropertyGrid
       const RowAlias = GridAlias
       const MemoTabs = memo(DsInspectorTabs)
       const MemoGrid = React.memo(DsPropertyGrid)
       export function Unsafe() { return <MemoTabs items={[{ panel: <MemoGrid><RowAlias /></MemoGrid> }]} /> }`,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    expect(forbiddenDesignSystemOwnerAliases(localAliases)).toEqual(
      [
        'DsPropertyGrid as GridAlias',
        'DsPropertyGrid as MemoGrid',
        'DsPropertyGrid as RowAlias',
        'DsInspectorTabs as Tabs',
        'DsInspectorTabs as MemoTabs',
      ].sort(),
    )

    const portal = ts.createSourceFile(
      'unsafe-portal.tsx',
      `import { createPortal } from 'react-dom'
       const grid = <DsPropertyGrid><DsPropertyRow label="x">x</DsPropertyRow></DsPropertyGrid>
       export function Unsafe() { return <DsInspectorHost className="inspector">{createPortal(grid, document.body)}</DsInspectorHost> }`,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    expect(unsafePropertyGridPortals(portal, 'unsafe-portal.tsx')).toEqual(['unsafe-portal.tsx:3'])
  })

  test('requires exact, evidence-bearing records for every governed exception', () => {
    expect(
      new Set(manifest.adoptions.map((entry) => `${entry.source}@${entry.component}`)).size,
    ).toBe(manifest.adoptions.length)
    expect(
      new Set(manifest.retiredPrivateTracks.map((entry) => `${entry.source}@${entry.selector}`))
        .size,
    ).toBe(manifest.retiredPrivateTracks.length)

    for (const entry of manifest.adoptions) {
      expect(Object.keys(entry).sort()).toEqual(
        entry.labelTrack === 'wide'
          ? ['component', 'labelTrack', 'responsive', 'source', 'stacked']
          : ['component', 'responsive', 'source', 'stacked'],
      )
      if (entry.labelTrack !== undefined) expect(entry.labelTrack).toBe('wide')
      expect(entry.responsive + entry.stacked).toBeGreaterThan(0)
    }
    for (const entry of manifest.exceptions.inlineFields) {
      expect(Object.keys(entry).sort()).toEqual([
        'className',
        'component',
        'fieldComponent',
        'label',
        'owner',
        'reason',
        'removalCondition',
        'responsiveEvidence',
        'source',
      ])
    }
    for (const entry of manifest.exceptions.inspectorOwners) {
      expect(Object.keys(entry).sort()).toEqual([
        'component',
        'host',
        'owner',
        'propertyGrids',
        'reason',
        'removalCondition',
        'responsiveEvidence',
        'source',
      ])
      expect(Object.keys(entry.host).sort()).toEqual(['component', 'kind', 'source'])
      expect(['business-shell', 'public-inspector-portal', 'public-inspector-tabs']).toContain(
        entry.host.kind,
      )
      if (entry.host.kind === 'business-shell')
        expect(manifest.exceptions.inspectorHosts).toContainEqual({
          source: entry.host.source,
          component: entry.host.component,
        })
      else
        expect(manifest.exceptions.inspectorTabs).toContainEqual({
          source: entry.host.source,
          component: entry.host.component,
        })
    }
    expect(Object.keys(manifest.exceptions.inspectorTrack).sort()).toEqual([
      'owner',
      'property',
      'reason',
      'removalCondition',
      'responsiveEvidence',
      'selector',
      'source',
      'value',
    ])
    for (const entry of manifest.exceptions.nonFormTracks)
      expect(Object.keys(entry).sort()).toEqual([
        'atRule',
        'owner',
        'property',
        'reason',
        'removalCondition',
        'responsiveEvidence',
        'selector',
        'source',
        'value',
      ])
    for (const entry of [
      ...manifest.exceptions.inlineFields,
      ...manifest.exceptions.inspectorOwners,
      manifest.exceptions.inspectorTrack,
    ]) {
      expect(entry.owner).toBe('card:ED-FIELD-LAYOUT-1')
      expect(entry.reason.length).toBeGreaterThan(10)
      expect(entry.responsiveEvidence.length).toBeGreaterThan(10)
      expect(entry.removalCondition.length).toBeGreaterThan(10)
    }
    const layerTrackIdentities = new Set([
      '|.map-layer-row|max-content minmax(0, 1fr)',
      '|.map-layer-row:has(.layer-order)|max-content minmax(96px, 1fr) max-content',
      '@container map-layer-list (width < 320px)|.map-layer-row|max-content minmax(96px, 1fr)',
      '@container map-layer-list (width < 320px)|.map-layer-row:has(.layer-order)|max-content minmax(96px, 1fr)',
    ])
    const spriteActionTrackIdentities = new Set([
      '|.sprite-action-editor-layout|280px minmax(0, 1fr)',
      '@container sprite-action-detail (width < 520px)|.sprite-action-step|48px minmax(0, 1fr)',
    ])
    for (const entry of manifest.exceptions.nonFormTracks) {
      const identity = `${entry.atRule}|${entry.selector}|${entry.value}`
      expect(entry.owner).toBe(
        layerTrackIdentities.has(identity)
          ? 'card:ED-ACTION-GROUP-ADOPTION-3'
          : spriteActionTrackIdentities.has(identity)
            ? 'card:ED-SPRITE-ACTION-MODAL-1'
            : 'card:ED-FIELD-LAYOUT-1',
      )
      expect(entry.reason.length).toBeGreaterThan(10)
      expect(entry.responsiveEvidence.length).toBeGreaterThan(10)
      expect(entry.removalCondition.length).toBeGreaterThan(10)
    }
    expect(
      manifest.exceptions.nonFormTracks.filter(
        (entry: { owner: string }) => entry.owner === 'card:ED-ACTION-GROUP-ADOPTION-3',
      ),
    ).toHaveLength(4)
    expect(
      manifest.exceptions.nonFormTracks.filter(
        (entry: { owner: string }) => entry.owner === 'card:ED-SPRITE-ACTION-MODAL-1',
      ),
    ).toHaveLength(2)
    for (const entry of manifest.retiredPrivateTracks) {
      expect(Object.keys(entry).sort()).toEqual([
        'disposition',
        'evidence',
        'formerValues',
        'owner',
        'reason',
        'removalCondition',
        'replacement',
        'selector',
        'selectorPolicy',
        'source',
      ])
      expect(entry.owner).toBe('card:ED-FIELD-LAYOUT-1')
      expect(entry.formerValues.length).toBeGreaterThan(0)
      expect(entry.reason.length).toBeGreaterThan(10)
      expect(entry.evidence.length).toBeGreaterThan(10)
      expect(entry.removalCondition.length).toBeGreaterThan(10)
    }
  })

  test('keeps DsFieldGroup labelTrack a static default-or-wide enum', () => {
    for (const [jsx, expected] of new Map([
      ['<DsFieldGroup />', 'default'],
      ['<DsFieldGroup labelTrack="default" />', 'default'],
      ['<DsFieldGroup labelTrack="wide" />', 'wide'],
    ])) {
      const { opening, source } = openingFrom(jsx)
      expect(staticFieldGroupLabelTrack(opening, source, 'label-track-fixture.tsx')).toBe(expected)
    }
    for (const jsx of [
      '<DsFieldGroup labelTrack={track} />',
      '<DsFieldGroup labelTrack={160} />',
      '<DsFieldGroup labelTrack="narrow" />',
    ]) {
      const { opening, source } = openingFrom(jsx)
      expect(() => staticFieldGroupLabelTrack(opening, source, 'label-track-fixture.tsx')).toThrow()
    }
  })

  test('recognizes exact legacy class tokens without matching compound names', () => {
    const source = ts.createSourceFile(
      'fixture.tsx',
      '<><div className={`field active`} /><div className={ok ? "item-field" : "field"} /><div className="item-field field-group" /></>',
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    const attributes: ts.JsxAttribute[] = []
    function visit(node: ts.Node): void {
      if (ts.isJsxAttribute(node) && node.name.getText(source) === 'className')
        attributes.push(node)
      ts.forEachChild(node, visit)
    }
    visit(source)
    expect(attributes.map((attribute) => hasExactClassToken(attribute, 'field'))).toEqual([
      true,
      true,
      false,
    ])
  })

  test('catches main and wide track overrides in direct and referenced style objects', () => {
    const inlineStyleSource = ts.createSourceFile(
      'inline-style-fixture.tsx',
      `
        const labelWidth = 72
        const badTrack = { gridTemplateColumns: \`${`\${labelWidth}`}px minmax(0, 1fr)\` }
        export function Fixture() {
          return <>
            <div style={badTrack} />
            <div style={{ '--ds-field-label-track': \`${`\${labelWidth}`}px\` }} />
            <div style={{ '--ds-field-label-track-wide': \`${`\${labelWidth}`}px\` }} />
          </>
        }
      `,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )
    expect(governedInlineStyleViolations(inlineStyleSource, 'inline-style-fixture.tsx')).toEqual([
      'inline-style-fixture.tsx:3:gridTemplateColumns',
      'inline-style-fixture.tsx:7:--ds-field-label-track',
      'inline-style-fixture.tsx:8:--ds-field-label-track-wide',
    ])
  })
})

test('body portals cannot borrow a safe declaration from another component', () => {
  const source = ts.createSourceFile(
    'layout.tsx',
    `import { createPortal } from 'react-dom'
function Escaped(){
  const row=<DsPropertyGrid/>
  return createPortal(row,document.body)
}
function Text(){
  const row='plain'
  return createPortal(row,document.body)
}`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  expect(unsafePropertyGridPortals(source, 'layout.tsx')).toEqual(['layout.tsx:4'])
})

test('inline tracks resolve at the style attribute, including literal computed keys', () => {
  const source = ts.createSourceFile(
    'layout.tsx',
    `
function Escaped() {
  const style = { gridTemplateColumns: '4rem 1fr' }
  return <div style={style}/>
}
function Text(){
  const style = { color:'red' }
  return <div style={style}/>
}
const Override=()=> <div style={{['--ds-field-label-track']: '20px'}}/>`,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  expect(governedInlineStyleViolations(source, 'layout.tsx')).toEqual([
    'layout.tsx:3:gridTemplateColumns',
    'layout.tsx:10:--ds-field-label-track',
  ])
})
