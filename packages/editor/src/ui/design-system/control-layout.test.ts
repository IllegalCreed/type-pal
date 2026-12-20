import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { required } from '../__tests__/adoption-registry.js'
import { expectStyle, here, matchingRules, readUi } from '../__tests__/control-boundary.js'
import { cssRules } from '../__tests__/field-track-css.js'

import actions from './action-group-adoption.json' with { type: 'json' }

const editor = readUi('editor.css')
const primitives = readUi('design-system/primitives.css')
const recipes = readUi('design-system/recipes.css')
const tokens = readUi('design-system/tokens.css')
const formScope = readUi('design-system/form-scope.css')
const designLabCss = readUi('../design-lab/design-lab.css')
const specification = readFileSync(
  join(here, '../../../../../docs/phase2/specs/editor-design-system.md'),
  'utf8',
)

test('RF-23 exposes the label, supporting text and Design Lab examples at both sides of each breakpoint', () => {
  expectStyle(primitives, '.ds-field-group', {
    'container-name': 'ds-field-group',
    'container-type': 'inline-size',
  })
  const wide = '.ds-field-group[data-layout="responsive"][data-label-track="wide"] > .ds-field'
  const narrow = '@container ds-field-group (width < 560px)'
  expectStyle(
    primitives,
    wide,
    { 'grid-template-areas': '"label" "control"', 'row-gap': 'var(--ds-space-3)' },
    narrow,
  )
  expectStyle(
    primitives,
    `${wide}[data-support="true"]`,
    { 'grid-template-areas': '"label" "control" "support"' },
    narrow,
  )
  expectStyle(primitives, '.ds-field-group > .ds-field > [data-ds-control-id]', {
    'min-width': '0',
  })
  expectStyle(primitives, '.ds-field-group > .ds-field > :is(.ds-field__help, .ds-field__error)', {
    'grid-area': 'support',
  })
  expectStyle(
    primitives,
    '.ds-field-group > .ds-field > :is(.ds-field__label, .ds-field__label-group)',
    { 'overflow-wrap': 'break-word', 'word-break': 'normal' },
  )
  expectStyle(primitives, '.ds-field__label-group', { display: 'flex', 'min-width': '0' })
  for (const width of [479, 480, 559, 560]) {
    expectStyle(designLabCss, `.lab-field-layout-sample--${width}`, {
      'inline-size': `min(100%, ${width}px)`,
    })
  }
  expectStyle(editor, '.editor', { 'min-width': 'min(720px, 100vw)' })
})
test('locks number fields to one bounded stepper and responsive grid recipe', () => {
  expect(tokens).toContain('--ds-field-measure-short-number: 10rem;')
  expect(tokens).toContain('--ds-number-field-column-min: 12rem;')
  expect(matchingRules(primitives, '.ds-number-field > [data-ds-control-id]')).toHaveLength(1)
  expectStyle(primitives, '.ds-number-field > [data-ds-control-id]', {
    'max-width': 'var(--ds-field-measure-short-number)',
  })
  expect(matchingRules(primitives, '.ds-number-stepper')).toHaveLength(1)
  expectStyle(primitives, '.ds-number-stepper', {
    '--ds-number-stepper-button-size': 'var(--ds-control-height)',
    'min-height': 'var(--ds-number-stepper-button-size)',
    border: '0',
    'box-shadow': 'inset 0 0 0 1px var(--ds-border-control)',
    'grid-template-columns':
      'var(--ds-number-stepper-button-size) minmax(0, 1fr) var(--ds-number-stepper-button-size)',
  })
  expect(matchingRules(primitives, '.ds-number-stepper[data-size="compact"]')).toHaveLength(1)
  expectStyle(primitives, '.ds-number-stepper[data-size="compact"]', {
    '--ds-number-stepper-button-size': 'var(--ds-hit-target-compact)',
  })
  expect(matchingRules(primitives, '.ds-number-stepper__button')).toHaveLength(1)
  expectStyle(primitives, '.ds-number-stepper__button', {
    'min-height': 'var(--ds-number-stepper-button-size)',
  })
  expect(matchingRules(primitives, '.ds-number-stepper .ds-input')).toHaveLength(1)
  expectStyle(primitives, '.ds-number-stepper .ds-input', {
    background: 'transparent',
    'text-align': 'center',
  })
  expect(
    matchingRules(primitives, '.ds-number-stepper:has(.ds-input[aria-invalid="true"])'),
  ).toHaveLength(1)
  expectStyle(primitives, '.ds-number-stepper:has(.ds-input[aria-invalid="true"])', {
    'box-shadow': 'inset 0 0 0 1px var(--ds-status-danger)',
  })
  expect(
    matchingRules(primitives, '.ds-number-stepper', '@media (forced-colors: active)'),
  ).toHaveLength(1)
  expectStyle(
    primitives,
    '.ds-number-stepper',
    { outline: '1px solid ButtonText', 'outline-offset': '-1px', 'box-shadow': 'none' },
    '@media (forced-colors: active)',
  )
  expect(
    matchingRules(
      primitives,
      '.ds-number-stepper:has(.ds-input[aria-invalid="true"])',
      '@media (forced-colors: active)',
    ),
  ).toHaveLength(1)
  expectStyle(
    primitives,
    '.ds-number-stepper:has(.ds-input[aria-invalid="true"])',
    { outline: '2px solid Highlight', 'outline-offset': '-2px' },
    '@media (forced-colors: active)',
  )
  expect(
    matchingRules(
      primitives,
      '.ds-number-stepper:has(:focus-visible)',
      '@media (forced-colors: active)',
    ),
  ).toHaveLength(1)
  expectStyle(
    primitives,
    '.ds-number-stepper:has(:focus-visible)',
    { outline: '2px solid Highlight', 'outline-offset': '0' },
    '@media (forced-colors: active)',
  )
  expect(
    matchingRules(
      primitives,
      '.ds-number-stepper:has(.ds-input[aria-invalid="true"]):has(:focus-visible)',
      '@media (forced-colors: active)',
    ),
  ).toHaveLength(1)
  expectStyle(
    primitives,
    '.ds-number-stepper:has(.ds-input[aria-invalid="true"]):has(:focus-visible)',
    { outline: '2px solid Highlight', 'outline-offset': '0' },
    '@media (forced-colors: active)',
  )
  expect(matchingRules(recipes, '.ds-number-field-grid')).toHaveLength(1)
  expectStyle(recipes, '.ds-number-field-grid', {
    'grid-template-columns':
      'repeat( auto-fit, minmax(min(100%, var(--ds-number-field-column-min)), 1fr) )',
    gap: 'var(--ds-space-5)',
  })
})

test('locks each action group density to one shared control height', () => {
  const poison = readUi('PoisonTab.tsx')
  const project = readUi('ProjectWorkbenchTab.tsx')
  const layerStack = readUi('LayerStackControls.tsx')
  const spriteAction = readUi('SpriteActionEditor.tsx')
  const spriteDialog = readUi('SpriteActionEditorDialog.tsx')
  expect(matchingRules(recipes, '.ds-action-group')).toHaveLength(1)
  expectStyle(recipes, '.ds-action-group', {
    display: 'inline-flex',
    flex: 'none',
    'flex-wrap': 'nowrap',
    'align-items': 'center',
    gap: 'var(--ds-space-2)',
    width: 'max-content',
    'min-width': 'max-content',
    'max-width': undefined,
  })

  for (const [density, size] of Object.entries({
    default: 'var(--ds-control-height)',
    compact: 'var(--ds-hit-target-compact)',
  })) {
    const group = `.ds-action-group[data-density="${density}"]`
    const minimum = { 'min-width': size, 'min-height': size }
    expectStyle(recipes, `${group} .ds-icon-button`, { ...minimum, width: size, height: size })
    expectStyle(recipes, `${group} .ds-button`, { ...minimum, width: undefined, height: undefined })
  }
  expect(editor).not.toContain('.ds-action-group')
  expect(specification).toContain('#### DS-C.2a 同项动作组（v2.24.0）')
  const { groups, adoptedMoveButtons, rawMoveButtons, candidateSurfaces } = actions.baseline
  expect(specification.split('## 真值与约束')[0]).toContain(
    `当前正式采用 ${groups} 组、${adoptedMoveButtons} 枚移动动作，其他 ${rawMoveButtons} 枚分属 ${candidateSurfaces} 个候选区域`,
  )
  expect(poison).toContain('<DsActionGroup density="compact" className="ef-ops">')
  expect(project).toContain(
    '<DsActionGroup density="compact" className="project-entry-row-actions">',
  )
  for (const fingerprint of [
    'className="map-layer-header-actions"',
    'className="layer-state-actions"',
    'className="layer-order"',
  ])
    expect(layerStack).toContain(`<DsActionGroup density="compact" ${fingerprint}>`)
  expect(layerStack).not.toMatch(/<DsIconButton\b[^>]*\bsize=/)
  expect(layerStack).toContain(`label={\`图层可见：\${layer.name}\`}`)
  expect(layerStack).toContain(`label={\`图层锁定：\${layer.name}\`}`)
  expect(layerStack).toContain('<DsHelpTip label="图层删除规则">{MINIMUM_LAYER_REASON}</DsHelpTip>')
  expect(layerStack).toContain('data-layer-id={layer.id}')
  expect(layerStack).toContain(`aria-label={\`选择图层：\${layer.name}（\${layer.id}）\`}`)
  expect(spriteAction).toContain(
    '<DsActionGroup density="compact" className="sprite-action-current-actions">',
  )
  expect(spriteAction).toContain(
    '<DsActionGroup density="compact" className="sprite-action-step-buttons">',
  )
  expect(spriteAction).not.toMatch(/sprite-action-catalog-(?:actions|content)/)
  expect(spriteAction).not.toContain('asset/sprite-action-definitions')
  expect(spriteAction).not.toMatch(/className="icon-only danger-action"|>\s*×\s*</)
  expect(spriteDialog).toContain('className="sprite-action-dialog"')
  expect(spriteDialog).toContain('title="放弃新动作？"')
  expectStyle(editor, '.map-layer-list', {
    'container-name': 'map-layer-list',
    'container-type': 'inline-size',
  })
  expectStyle(editor, '.map-layer-row', {
    'grid-template-columns': 'max-content minmax(0, 1fr)',
    'min-height': '40px',
  })
  expectStyle(editor, '.map-layer-row:has(.layer-order)', {
    'grid-template-columns': 'max-content minmax(96px, 1fr) max-content',
  })
  expectStyle(
    editor,
    '.map-layer-row',
    { 'grid-template-columns': 'max-content minmax(96px, 1fr)' },
    '@container map-layer-list (width < 320px)',
  )
  expectStyle(
    editor,
    '.map-layer-row',
    { 'grid-template-columns': 'minmax(0, 1fr)' },
    '@container map-layer-list (width < 216px)',
  )
  const placementProperties = new Set([
    'align-self',
    'grid-area',
    'grid-column',
    'grid-row',
    'justify-self',
  ])
  for (const rule of cssRules(editor)) {
    if (
      !['.map-layer-header-actions', '.layer-state-actions', '.layer-order'].includes(rule.selector)
    )
      continue
    for (const declaration of rule.declarations)
      expect(placementProperties, rule.selector).toContain(declaration.property)
  }
  expect(matchingRules(editor, '.ef-ops')).toHaveLength(0)
  expect(matchingRules(editor, '.ef-row .ef-ops')).toHaveLength(0)
  expectStyle(editor, '.ef-row .ef-kind', { 'margin-bottom': '1px' })
  expectStyle(
    editor,
    '.ef-ops',
    { 'grid-column': '2', 'justify-self': 'end' },
    '@container (max-width: 520px)',
  )
  expectStyle(editor, '.ef-ops', { 'grid-column': '1 / -1' }, '@container (max-width: 360px)')
  expect(matchingRules(editor, '.project-entry-row-actions')).toHaveLength(0)
  expectStyle(editor, '.project-entry-list', {
    'container-name': 'project-entry-list',
    'container-type': 'inline-size',
  })
  const entryBoundary = '@container project-entry-list (width < 280px)'
  expectStyle(
    editor,
    '.project-entry-item-content',
    { 'grid-template-columns': 'minmax(0, 1fr)', 'padding-block-end': 'var(--ds-space-2)' },
    entryBoundary,
  )
  expectStyle(
    editor,
    '.project-entry-row-actions',
    { 'grid-column': '1', 'justify-self': 'end' },
    entryBoundary,
  )
  expectStyle(designLabCss, '.lab-action-group-sample--480', { 'inline-size': 'min(100%, 480px)' })
  expectStyle(designLabCss, '.lab-action-group-sample--320', { 'inline-size': 'min(100%, 320px)' })
  expectStyle(
    designLabCss,
    '.lab-action-group-row',
    { 'grid-template-columns': 'minmax(0, 1fr)' },
    '@container (max-width: 359px)',
  )
})

test('keeps the canonical form geometry and typography in one stylesheet', () => {
  expectStyle(tokens, ':root', {
    '--ds-control-height': '36px',
    '--ds-control-height-compact': '30px',
    '--ds-font-body': /14px\s*\/\s*20px/,
    '--ds-font-label': /12px\s*\/\s*18px/,
  })
  for (const selector of ['.ds-button', '.ds-input']) {
    expectStyle(primitives, selector, {
      'min-height': 'var(--ds-control-height)',
      font: 'var(--ds-font-body)',
    })
    expectStyle(primitives, `${selector}--compact`, {
      'min-height': 'var(--ds-control-height-compact)',
    })
  }
  expectStyle(primitives, '.ds-input[type="number"]', { appearance: 'textfield' })
  for (const name of ['inner', 'outer'])
    expectStyle(primitives, `.ds-input[type="number"]::-webkit-${name}-spin-button`, {
      appearance: 'none',
    })
  expectStyle(primitives, '.ds-check-label', {
    'min-height': 'var(--ds-control-height)',
    border: '1px solid var(--ds-border-control)',
  })
  expectStyle(primitives, '.ds-check-label:has(.ds-check-control:checked)', {
    background: 'var(--ds-action-primary-soft)',
  })
  const box = { width: '18px', height: '18px', appearance: 'none' }
  expectStyle(primitives, '.ds-check-control', box)
  const native = 'input[type="checkbox"]:not(.ds-check-control):not([role="switch"])'
  expectStyle(formScope, `.ds-form-scope ${native}`, box)
  expectStyle(
    formScope,
    `.ds-form-scope label:not(.ds-check-label):not(.ds-radio-label):not(.ds-switch-label):has( > ${native} )`,
    { border: '1px solid var(--ds-border-control)' },
  )
  expectStyle(primitives, '.ds-dialog', { margin: 'auto' })
  for (const pane of ['.ds-dialog[open]', '.ds-drawer[open]']) {
    expectStyle(primitives, pane, {
      display: 'grid',
      'grid-template-rows': 'auto minmax(0, 1fr) auto',
      overflow: 'hidden',
    })
  }
  expectStyle(primitives, '.ds-overlay__body', {
    'min-width': '0',
    'min-height': '0',
    overflow: 'auto',
    'overscroll-behavior': 'contain',
  })
  expectStyle(editor, '.canonical-script-modal-body', {
    overflow: undefined,
    'overscroll-behavior': undefined,
  })
  expectStyle(recipes, '.ds-workbench-section', {
    'grid-template-rows': 'max-content minmax(0, 1fr)',
  })
  expectStyle(recipes, '.ds-workbench-section__content', {
    display: 'grid',
    'align-content': 'start',
    gap: 'var(--ds-space-5)',
  })
  expectStyle(recipes, '.ds-workbench-section__content > .ds-button', { 'justify-self': 'start' })
  expectStyle(recipes, '.ds-property-grid', { display: 'grid', gap: 'var(--ds-space-4)' })
})

test('keeps inline composer density, repeat rows, and bounded number fields on public recipes', () => {
  const index = readFileSync(join(here, 'index.ts'), 'utf8')
  const project = readUi('ProjectWorkbenchTab.tsx')

  expectStyle(recipes, '.ds-inline-composer__layout', {
    'grid-template-columns': 'minmax(0, 1fr) auto',
  })
  const inlineBoundary = '@container ds-inline-composer (width < 480px)'
  expectStyle(
    recipes,
    '.ds-inline-composer__layout',
    { 'grid-template-columns': 'minmax(0, 1fr)' },
    inlineBoundary,
  )
  expectStyle(recipes, '.ds-inline-composer__action > *', { width: '100%' }, inlineBoundary)

  for (const selector of [':is(.ds-input, .ds-select, .ds-button)', '.ds-check-label']) {
    expectStyle(recipes, `.ds-repeat-row[data-density="compact"] ${selector}`, {
      'min-height': 'var(--ds-control-height-compact)',
    })
  }
  expectStyle(recipes, '.ds-repeat-row[data-density="default"] .ds-icon-button', {
    width: 'var(--ds-control-height)',
    height: 'var(--ds-control-height)',
  })
  expectStyle(recipes, '.ds-repeat-row', {
    border: '1px solid var(--ds-border-subtle)',
    'border-radius': 'var(--ds-radius-control)',
    background: /var\(--ds-surface-raised\)/,
  })
  expectStyle(recipes, '.ds-repeat-row > *', {
    'min-width': '0',
    'max-width': '100%',
    'overflow-wrap': 'anywhere',
  })
  expectStyle(recipes, '.ds-field-measure--short-number', {
    'max-width': 'var(--ds-field-measure-short-number)',
  })
  expect(project.match(/<DsInlineComposer\b/g) ?? []).toHaveLength(0)
  expect(project.match(/<DsAddPickerDialog\b/g)).toHaveLength(3)
  expect(project.match(/<DsRepeatRow\b/g)).toHaveLength(7)
  expect(project).toMatch(
    /className="project-inventory-actions"[\s\S]*?<DsReorderMoveButton[\s\S]*?<DsReorderMoveButton[\s\S]*?<DsIconButton/,
  )
  expect(project).toMatch(/<DsRepeatRow\s+density="default"\s+className="project-inventory-row">/)
  expect(matchingRules(editor, '.project-inventory-actions')).toHaveLength(1)
  expectStyle(editor, '.project-inventory-actions', {
    display: 'inline-flex',
    'min-width': 'max-content',
    'flex-wrap': 'nowrap',
    gap: 'var(--ds-space-2)',
    'white-space': 'nowrap',
  })
  expect(
    matchingRules(
      editor,
      '.project-inventory-row > .project-inventory-actions',
      '@container (max-width: 520px)',
    ),
  ).toHaveLength(1)
  expectStyle(
    editor,
    '.project-inventory-row > .project-inventory-actions',
    { 'grid-column': '3' },
    '@container (max-width: 520px)',
  )
  const query = '@container (max-width: 400px)'
  const child = '.project-inventory-row > .project-inventory-actions'
  expect(matchingRules(editor, child, query)).toHaveLength(2)
  expectStyle(editor, child, { 'grid-column': '2', 'justify-self': 'start' }, query)
  expect(project).not.toContain('className="field"')
  expect(project).not.toContain('project-field-grid')
  expect(editor).not.toContain('.project-field-grid')
  expect(editor).not.toMatch(/\.project-inventory-count\s*>\s*\.ds-field/)
  expect(project).not.toContain('project-repeat-composer')
  expect(project).not.toContain('project-repeat-row')
  expect(project).not.toContain('project-seed-row')
  expect(editor).not.toContain('.project-repeat-composer')
  expect(editor).not.toContain('.project-repeat-row')
  expect(editor).not.toContain('.project-seed-row')
  expectStyle(editor, '.ef-row', {
    padding: undefined,
    border: undefined,
    'border-bottom': undefined,
    'border-radius': undefined,
    background: undefined,
  })
  expectStyle(
    editor,
    '.ef-row',
    { display: 'grid', 'grid-template-columns': '30px minmax(0, 1fr)' },
    '@container (max-width: 520px)',
  )
  expectStyle(editor, '.ef-fields', { 'grid-column': '1 / -1' }, '@container (max-width: 360px)')
  expectStyle(editor, '.project-card', { 'container-type': 'inline-size' })
  expect(editor).not.toMatch(/\.project-orphan-seed-values\s*\{[^}]*white-space:\s*nowrap/)

  expect(index).toContain("EDITOR_DESIGN_SYSTEM_VERSION = '2.24.0'")
  expect(tokens).toContain('--ds-version: "2.24.0";')
  expect(specification).toMatch(/^Status: current$/m)
  expect(specification).toContain('> Status: implemented v2.24.0')
  expect(specification).toContain('ED-PROJECT-STARTUP-IA-1（v2.11.0）')
  expect(specification).toContain('ED-REORDER-DRAG-1（v2.12.0）')
  expect(specification).toContain('ED-ADD-PICKER-DIALOG-1（v2.13.0）')
  expect(specification).toContain('ED-FIELD-LAYOUT-1（v2.14.0、v2.19.0）')
  expect(specification).toContain('ED-TEXT-OVERFLOW-1（v2.18.0）')
  expect(specification).toContain('ED-FIELD-LABEL-TRACK-WIDE-1（v2.21.0）')
  expect(specification).toContain('ED-ACTION-GROUP-SPEC-1（v2.22.0）')
  expect(specification).toContain('ED-ACTION-GROUP-ADOPTION-3（v2.23.0）')
  expect(specification).toContain('ED-SPRITE-ACTION-MODAL-1（v2.24.0）')
  expect(specification).toContain('唯一长流程')
  expect(specification).toContain('| RF-28 |')
  expect(specification).toContain('DS-C.5b Checkbox、Switch 与状态按钮语义边界')
  expectStyle(primitives, '.ds-add-picker-dialog .ds-overlay__body', { overflow: 'hidden' })
  expectStyle(primitives, '.ds-add-picker-dialog', { height: 'min(640px, calc(100vh - 32px))' })
  expectStyle(primitives, '.ds-virtual-list', { overflow: 'auto' })
})

test('owns conceptual help geometry and overlay behavior in the design system', () => {
  const hit = 'var(--ds-hit-target-compact)'
  expectStyle(primitives, '.ds-help-tip > button', {
    width: hit,
    height: hit,
    'min-width': hit,
    'min-height': hit,
    border: '0',
  })
  expectStyle(primitives, '.ds-help-tip > button::before', {
    width: '18px',
    height: '18px',
    'border-radius': '50%',
  })
  expectStyle(primitives, '.ds-help-tip > button:focus-visible::before', {
    outline: '2px solid var(--ds-focus-ring)',
  })
  for (const selector of ['.ds-help-tooltip', '.ds-tooltip__bubble', '.ds-select-popover']) {
    expectStyle(primitives, selector, { position: 'fixed', 'z-index': 'var(--ds-z-popover)' })
  }
  expectStyle(
    primitives,
    '.ds-help-tooltip',
    { transition: 'none' },
    '@media (prefers-reduced-motion: reduce)',
  )
})

test('keeps section-grid menu groups subordinate to their page links', () => {
  const designLab = readFileSync(join(here, '../../design-lab/DesignLab.tsx'), 'utf8')
  expect(
    matchingRules(primitives, '.ds-menu-popover[data-layout="section-grid"] > .ds-menu-group-flow'),
  ).toHaveLength(1)
  expectStyle(primitives, '.ds-menu-popover[data-layout="section-grid"] > .ds-menu-group-flow', {
    'column-count': '2',
    'column-fill': 'balance',
    'column-gap': 'var(--ds-space-5)',
  })
  expect(
    matchingRules(primitives, '.ds-menu-popover[data-layout="section-grid"] .ds-menu-group'),
  ).toHaveLength(1)
  expectStyle(primitives, '.ds-menu-popover[data-layout="section-grid"] .ds-menu-group', {
    'margin-block-end': 'var(--ds-space-3)',
    'break-inside': 'avoid',
  })
  expect(
    matchingRules(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] > .ds-menu-group-flow',
      '@media (max-width: 559px)',
    ),
  ).toHaveLength(1)
  expectStyle(
    primitives,
    '.ds-menu-popover[data-layout="section-grid"] > .ds-menu-group-flow',
    { 'column-count': '1' },
    '@media (max-width: 559px)',
  )
  expect(
    matchingRules(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] .ds-menu-section-title',
    ),
  ).toHaveLength(1)
  expectStyle(primitives, '.ds-menu-popover[data-layout="section-grid"] .ds-menu-section-title', {
    color: 'var(--ds-text-muted)',
    font: 'var(--ds-font-caption)',
    'letter-spacing': '0.04em',
  })
  expect(
    matchingRules(primitives, '.ds-menu-popover[data-layout="section-grid"] .ds-menu-item'),
  ).toHaveLength(1)
  expectStyle(primitives, '.ds-menu-popover[data-layout="section-grid"] .ds-menu-item', {
    color: 'var(--ds-text-primary)',
    font: 'var(--ds-font-title-sm)',
  })
  expect(
    matchingRules(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] .ds-menu-item[aria-current="page"]',
    ),
  ).toHaveLength(1)
  expectStyle(
    primitives,
    '.ds-menu-popover[data-layout="section-grid"] .ds-menu-item[aria-current="page"]',
    { color: 'var(--ds-action-primary)', 'font-weight': '700' },
  )
  expect(designLab).toContain("layout: 'section-grid'")
  expect(designLab).toContain("section: '战斗'")
})

test('business styles may lay out shared controls but cannot reskin them', () => {
  const css = readUi('editor.css')
  const protectedSelectors = [
    '.ds-input',
    '.ds-select',
    '.ds-textarea',
    '.ds-check-control',
    '.ds-check-label',
    '.ds-field__label',
    '.ds-button',
    '.ds-icon-button',
    '.ds-tag',
    '.ds-toolbar-button',
  ]
  const forbiddenProperties = new Set([
    'height',
    'min-height',
    'max-height',
    'padding',
    'padding-block',
    'padding-inline',
    'border',
    'border-width',
    'border-color',
    'border-radius',
    'background',
    'background-color',
    'color',
    'font',
    'font-size',
    'font-family',
    'font-weight',
    'line-height',
    'font-variant',
    'font-variant-numeric',
    'font-feature-settings',
    'letter-spacing',
    'text-transform',
    'text-decoration',
    'accent-color',
    'appearance',
    'box-shadow',
    'outline',
    'outline-offset',
    'opacity',
    'cursor',
  ])

  for (const { selector, declarations } of cssRules(css)) {
    const withoutExclusions = selector.replace(/:not\([^)]*\)/g, '')
    if (!protectedSelectors.some((token) => withoutExclusions.includes(token))) continue
    for (const { property } of declarations)
      expect(forbiddenProperties, selector).not.toContain(property)
  }
})
test('keeps all 15 legacy aliases explicit and resolved to semantic tokens', () => {
  const css = readFileSync(join(here, 'tokens.css'), 'utf8')
  const aliases = [
    '--bg',
    '--panel',
    '--panel2',
    '--panel3',
    '--line',
    '--fg',
    '--dim',
    '--faint',
    '--accent',
    '--acc',
    '--warn',
    '--err',
    '--ok',
    '--mono',
    '--sans',
  ]

  const definitions = matchingRules(css, ':root').flatMap((rule) => rule.declarations)
  for (const alias of aliases) {
    const matches = definitions.filter((entry) => entry.property === alias)
    expect(matches, alias).toHaveLength(1)
    const token = required(/^var\((--ds-[-a-z0-9]+)\)$/.exec(matches[0]?.value ?? '')?.[1], alias)
    expect(
      definitions.some((entry) => entry.property === token && entry.value.length > 0),
      token,
    ).toBe(true)
  }
})
