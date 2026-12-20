import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { productionCensus } from '../__tests__/field-layout-census.js'
import { normalized, uiRoot } from '../__tests__/field-layout-source.js'
import {
  containsExactFieldClass,
  cssRules,
  cssTrackCensus,
  gridTrackDeclarations,
  isPotentialBusinessLabelTrack,
  productionCssRules,
  selectorClassTokens,
  trackIdentity,
} from '../__tests__/field-track-css.js'
import manifest from './field-layout-adoption.json' with { type: 'json' }

const rules = productionCssRules()
const nonForm = new Set(manifest.exceptions.nonFormTracks.map(trackIdentity))
const records = cssTrackCensus(rules, nonForm)
const businessRules = rules.filter((rule) => !rule.source.startsWith('design-system/'))

test('all business grid tracks have TSX evidence and the complete declaration census stays fixed', () => {
  expect(records.filter((record) => record.liveness !== 'live')).toEqual([])
  const snapshot = readFileSync(
    join(uiRoot, 'design-system', 'field-layout-css-census.snapshot.txt'),
    'utf8',
  )
  const lines = records.map((record) => JSON.stringify(record)).sort()
  expect(`${lines.join('\n')}\n`).toBe(snapshot)
})

test('public label tracks have exactly one owner including wide, readout and responsive overrides', () => {
  const tokenDeclarations = rules.flatMap((rule) =>
    rule.declarations
      .filter((entry) =>
        /^--ds-(?:field-label-track(?:-wide)?|inspector-property-label-track)$/.test(
          entry.property,
        ),
      )
      .map((entry) => ({
        source: rule.source,
        selector: rule.selector,
        atRule: rule.atRules.join(' > '),
        ...entry,
      })),
  )
  expect(tokenDeclarations).toEqual([
    {
      source: 'design-system/tokens.css',
      selector: ':root',
      atRule: '',
      property: '--ds-field-label-track',
      value: '96px',
    },
    {
      source: 'design-system/tokens.css',
      selector: ':root',
      atRule: '',
      property: '--ds-field-label-track-wide',
      value: '160px',
    },
    {
      source: 'design-system/tokens.css',
      selector: ':root',
      atRule: '',
      property: '--ds-inspector-property-label-track',
      value: '60px',
    },
  ])

  const governedPublicTracks = records
    .filter((record) =>
      /\.ds-(?:field(?:\b|-)|property-(?:grid|row)\b|readout-(?:list|row)\b)/.test(record.selector),
    )
    .map(trackIdentity)
    .sort()
  expect(governedPublicTracks).toEqual(
    [
      'design-system/primitives.css|root|.ds-field--inline|grid-template-columns|auto minmax(0, 1fr)',
      'design-system/primitives.css|root|.ds-field-group[data-layout="responsive"] > .ds-field|grid-template-columns|var(--ds-field-label-track) minmax(0, 1fr)',
      'design-system/primitives.css|root|.ds-field-group[data-layout="responsive"][data-label-track="wide"] > .ds-field|grid-template-columns|var(--ds-field-label-track-wide) minmax(0, 1fr)',
      'design-system/primitives.css|root|.ds-field-group[data-layout="stacked"] > .ds-field|grid-template-columns|minmax(0, 1fr)',
      'design-system/primitives.css|@container ds-field-group (width < 480px)|.ds-field-group[data-layout="responsive"] > .ds-field|grid-template-columns|minmax(0, 1fr)',
      'design-system/primitives.css|@container ds-field-group (width < 560px)|.ds-field-group[data-layout="responsive"][data-label-track="wide"] > .ds-field|grid-template-columns|minmax(0, 1fr)',
      'design-system/recipes.css|root|.ds-property-row|grid-template-columns|minmax(0, 1fr)',
      'design-system/recipes.css|root|[data-ds-inspector-host] .ds-property-row|grid-template-columns|var(--ds-inspector-property-label-track) minmax(0, 1fr)',
      'design-system/recipes.css|root|.ds-readout-row|grid-template-columns|var(--ds-field-label-track) minmax(0, 1fr)',
      'design-system/recipes.css|@container ds-readout-list (width < 480px)|.ds-readout-row|grid-template-columns|minmax(0, 1fr)',
    ].sort(),
  )

  const inspector = trackIdentity(manifest.exceptions.inspectorTrack)
  expect(records.filter((record) => trackIdentity(record) === inspector)).toHaveLength(1)
})

test('business pages cannot reintroduce label tracks through classes or the grid shorthand', () => {
  const census = productionCensus()
  expect(businessRules.filter((rule) => containsExactFieldClass(rule.selector))).toEqual([])
  expect(
    businessRules.filter(
      (rule) =>
        /\.ds-(?:field-group|field|property-grid|property-row|readout-list|readout-row)\b/.test(
          rule.selector,
        ) && gridTrackDeclarations(rule).length,
    ),
  ).toEqual([])
  const groupLayoutProperties = new Set([
    'align-items',
    'column-gap',
    'display',
    'gap',
    'grid',
    'grid-auto-columns',
    'grid-auto-flow',
    'grid-auto-rows',
    'grid-template-areas',
    'grid-template-columns',
    'grid-template-rows',
    'justify-items',
    'row-gap',
  ])

  const groupClassLayoutOverrides = businessRules.flatMap((rule) => {
    const target = rule.selector.split(/[\s>+~]+/).at(-1) ?? ''
    const classes = selectorClassTokens(target)
    if (!census.fieldGroupBusinessClasses.some((token) => classes.includes(token))) return []
    return rule.declarations
      .filter((entry) => groupLayoutProperties.has(entry.property))
      .map((entry) => `${rule.selector}:${entry.property}`)
  })
  expect(groupClassLayoutOverrides).toEqual([])
  const unreviewed = records.filter(
    (record) =>
      !record.source.startsWith('design-system/') &&
      isPotentialBusinessLabelTrack(record.selector, record) &&
      !nonForm.has(trackIdentity(record)),
  )
  expect(unreviewed).toEqual([])
})

test('a declared exception matches exactly one rule in its source and retired selectors stay retired', () => {
  expect(nonForm.size).toBe(manifest.exceptions.nonFormTracks.length)
  for (const key of nonForm) {
    expect(
      records.filter((record) => trackIdentity(record) === key),
      key,
    ).toHaveLength(1)
  }
  for (const record of manifest.retiredPrivateTracks) {
    expect(record.source).toBe('editor.css')
    const matching = rules.filter(
      (rule) => rule.source === record.source && rule.selector === normalized(record.selector),
    )
    expect(matching.flatMap(gridTrackDeclarations), record.selector).toEqual([])
    if (record.selectorPolicy === 'must-be-absent') expect(matching, record.selector).toEqual([])
  }
})

test('potential label columns include shorthand and minmax tracks', () => {
  const fixtureRules = cssRules(
    '.entry-settings { grid-template-columns: 72px 1fr; } .shorthand { grid: auto / 84px 1fr; }',
  )
  expect(fixtureRules.flatMap(gridTrackDeclarations)).toEqual([
    { property: 'grid-template-columns', value: '72px 1fr' },
    { property: 'grid', value: 'auto / 84px 1fr' },
  ])
  expect(
    fixtureRules.flatMap((rule) =>
      gridTrackDeclarations(rule).filter((declaration) =>
        isPotentialBusinessLabelTrack(rule.selector, declaration),
      ),
    ),
  ).toHaveLength(2)
  expect(
    isPotentialBusinessLabelTrack('.entry-row', {
      property: 'grid-template-columns',
      value: '72px minmax(0, 1fr) auto',
    }),
  ).toBe(true)
  expect(
    isPotentialBusinessLabelTrack('.entry-row', {
      property: 'grid-template-columns',
      value: 'minmax(72px, 96px) minmax(0, 1fr)',
    }),
  ).toBe(true)

  expect(
    isPotentialBusinessLabelTrack('.entry-row', {
      property: 'grid-template-columns',
      value: '1fr 2fr',
    }),
  ).toBe(false)
})
test('legacy class selectors count in compounds and selector pseudo-classes', () => {
  expect(
    [
      '.item-field',
      '.field-group',
      '[title=".field"]',
      '.choice.field:hover',
      ':is(.field, .row)',
    ].filter(containsExactFieldClass),
  ).toEqual(['.choice.field:hover', ':is(.field, .row)'])
})

test('CSS declaration collection preserves case-insensitive grid names after imports', () => {
  expect(
    cssRules(
      '@import "./base.css"; .group {GRID-template-columns:60px 1fr; content:";grid: auto"; grid: auto / 72px 1fr;}',
    ).flatMap(gridTrackDeclarations),
  ).toEqual([
    { property: 'grid-template-columns', value: '60px 1fr' },
    { property: 'grid', value: 'auto / 72px 1fr' },
  ])
})
