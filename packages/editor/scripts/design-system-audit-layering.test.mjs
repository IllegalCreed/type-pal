import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, vi } from 'vitest'
import {
  deriveFieldAdoptionTruth,
  evaluateAllowlist as facadeEvaluateAllowlist,
  validateAllowlist as facadeValidateAllowlist,
  validateWorkspaceConnectors,
} from './design-system-audit.mjs'
import { cssElementScrollContracts } from './design-system-audit-css.mjs'
import { createDesignSystemAuditReport } from './design-system-audit-report.mjs'
import {
  evaluateAllowlist as directEvaluateAllowlist,
  validateAllowlist as directValidateAllowlist,
} from './design-system-audit-rules.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const validJsonPath = join(here, '../src/ui/design-system/design-system-allowlist.json')

test('the facade preserves the pure allowlist policy exports', () => {
  expect(facadeValidateAllowlist).toBe(directValidateAllowlist)
  expect(facadeEvaluateAllowlist).toBe(directEvaluateAllowlist)
})

test('the CSS fact layer treats the scroll keyword as a bounded vertical owner', () => {
  const metadata = {
    source: 'Probe.tsx',
    component: 'Probe',
    tag: 'div',
    attributes: {},
    attributeNames: [],
    classes: ['panel'],
    classVariants: [['panel']],
    classVariantsTruncated: false,
    inlineScrollStyle: { declarations: [], uncertain: false },
    position: 1,
    elementSite: 'target',
    ancestorSites: [],
  }
  const contracts = cssElementScrollContracts(
    metadata,
    new Map([['target', metadata]]),
    '.panel { overflow-y: scroll; max-height: 24px; }',
  )
  expect(contracts).toHaveLength(1)
  expect(contracts[0]).toMatchObject({
    bounded: true,
    y: { scroll: true, selector: '.panel', value: 'scroll' },
  })
})

test('scroll owners follow each ancestor and target variant without leaking the previous classes', () => {
  const parent = { tag: 'section', classVariants: [['open'], []] }
  const target = {
    tag: 'div',
    elementSite: 'body',
    ancestorSites: ['panel'],
    classVariants: [['active'], []],
  }
  const rules = `
    section.open > :is(div, span).active { overflow-y: auto }
    section.open > div:not([class]) { overflow-y: hidden }
    section:not([class]) > div.active { overflow-y: scroll }
    section > button.active { overflow-y: visible }
  `
  const scenarios = cssElementScrollContracts(target, new Map([['panel', parent]]), rules)
  expect(scenarios.map(({ y }) => y.value)).toEqual(['auto', 'hidden', 'scroll', undefined])
})

function reportPorts(overrides = {}) {
  return {
    paths: {
      actionGroup: validJsonPath,
      adoption: validJsonPath,
      allowlist: validJsonPath,
      effectCard: validJsonPath,
      textOverflow: validJsonPath,
    },
    collectViolations: vi.fn(() => []),
    deriveTextOverflowAdoptionSeed: vi.fn(() => []),
    evaluateAllowlist: vi.fn(() => ({
      active: ['Example.tsx:7:native-button'],
      problems: [],
      stale: [],
      unapproved: [],
    })),
    productionSourceCount: vi.fn(() => 3),
    validateActionGroupAdoption: vi.fn(() => []),
    validateAdoption: vi.fn(() => []),
    validateEffectCardAdoption: vi.fn(() => []),
    validateTextOverflowAdoption: vi.fn(() => []),
    ...overrides,
  }
}

test('the report layer owns gate output and exit codes through narrow ports', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const passing = createDesignSystemAuditReport(reportPorts())
    expect(passing.runDesignSystemGate()).toBe(0)
    expect(log).toHaveBeenCalledWith(
      'design-system gate passed: 3 files, 1 evidence-bound exceptions',
    )

    const collectViolations = vi.fn(() => [])
    const failing = createDesignSystemAuditReport(
      reportPorts({
        collectViolations,
        validateAdoption: vi.fn(() => ['synthetic adoption drift']),
      }),
    )
    expect(failing.runDesignSystemGate()).toBe(2)
    expect(error).toHaveBeenCalledWith('adoption: synthetic adoption drift')
    expect(collectViolations).not.toHaveBeenCalled()
  } finally {
    log.mockRestore()
    error.mockRestore()
  }
})

test('initial-state workspace is traversed as a governed field root', () => {
  const truth = deriveFieldAdoptionTruth({}, 'scene/initial-states')
  expect(truth['scene/initial-states'].evidence).toEqual([
    { source: 'InitialStateWorkspace.tsx', component: 'InitialStateWorkspace' },
  ])
  expect(truth['scene/initial-states'].components).toContain('SceneInitialStateEditor.tsx')
  expect(truth['scene/initial-states'].owners).toContain('DsDraftNumberInput')
  expect(Object.keys(truth)).toEqual(['scene/initial-states'])
  for (const registryId of ['scene/initial-state', ''])
    expect(() => deriveFieldAdoptionTruth({}, registryId)).toThrow(
      'Field registry must identify one registered subpage',
    )
})

test.each([
  'missing branch',
  'wrong component',
  'wrong map guard',
  'extra guard exemption',
])('workspace route rejects %s', (fault) => {
  const app = readFileSync(join(here, '../src/ui/App.tsx'), 'utf8')
  let changed
  let expected
  if (fault === 'missing branch') {
    const branch =
      /activeSubpage\.kind === 'initial-state' \? \([\s\S]*?\) : activeSubpage\.kind === 'simulator'/
    expect(branch.test(app)).toBe(true)
    changed = app.replace(branch, "activeSubpage.kind === 'simulator'")
    expected = 'App.tsx has no canonical initial-state/simulator/map/actor/project/data route chain'
  } else if (fault === 'wrong component') {
    changed = app.replace('<InitialStateWorkspace', '<BattleSimulatorWorkbench')
    expected = 'App.tsx initial-state must render the canonical InitialStateWorkspace'
  } else if (fault === 'wrong map guard') {
    changed = app.replace(
      "activeSubpage.kind === 'map' && scene",
      "activeSubpage.kind === 'map' && objectTargetMissing",
    )
    expected = 'App.tsx has no canonical initial-state/simulator/map/actor/project/data route chain'
  } else {
    changed = app.replace(
      "!scene && activeSubpage.kind !== 'project' && activeSubpage.kind !== 'initial-state'",
      "!scene && activeSubpage.kind !== 'project' && activeSubpage.kind !== 'initial-state' && activeSubpage.kind !== 'actor'",
    )
    expected = 'App.tsx has a non-continuing path before its canonical rendered root'
  }
  expect(changed).not.toBe(app)
  expect(validateWorkspaceConnectors({ 'App.tsx': changed })).toEqual([expected])
})
