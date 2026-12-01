// @ts-nocheck -- Vitest-only Node filesystem audit; the editor bundle intentionally has no Node types.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))

function readWorkbenchComponentSources(): string {
  return [
    'catalog.tsx',
    'diagnostic-panel.tsx',
    'field-layout.tsx',
    'locator-row.tsx',
    'reference-panel.tsx',
    'workbench.tsx',
  ]
    .map((file) => readFileSync(join(here, file), 'utf8'))
    .join('\n')
}

function filesUnder(root: string): string[] {
  return readdirSync(root).flatMap((entry) => {
    const path = join(root, entry)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

const actionLabelEllipsis = /(?:…|\.\.\.)\s*$/

function propertyName(node: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) return node.text
  return undefined
}

function jsxTagName(node: ts.JsxTagNameExpression): string {
  return node.getText()
}

function isActionTag(tagName: string): boolean {
  return (
    tagName === 'button' ||
    tagName.endsWith('Button') ||
    tagName === 'DsActionLink' ||
    tagName === 'DsFilePicker' ||
    tagName === 'DsMenuItem'
  )
}

function staticTexts(node: ts.Node): Array<{ node: ts.Node; value: string }> {
  const texts: Array<{ node: ts.Node; value: string }> = []
  function visit(current: ts.Node): void {
    if (ts.isStringLiteralLike(current)) texts.push({ node: current, value: current.text })
    else if (ts.isJsxText(current)) texts.push({ node: current, value: current.getText() })
    else ts.forEachChild(current, visit)
  }
  visit(node)
  return texts
}

function splitTopLevelSelectors(selectorList: string): string[] {
  const selectors: string[] = []
  let start = 0
  let depth = 0
  for (let index = 0; index < selectorList.length; index += 1) {
    const character = selectorList[index]
    if (character === '(' || character === '[') depth += 1
    else if (character === ')' || character === ']') depth = Math.max(0, depth - 1)
    else if (character === ',' && depth === 0) {
      selectors.push(selectorList.slice(start, index).trim())
      start = index + 1
    }
  }
  selectors.push(selectorList.slice(start).trim())
  return selectors.filter(Boolean)
}

function cssRuleBodies(content: string, selector: string, atRule = ''): string[] {
  const source = content.replace(/\/\*[\s\S]*?\*\//g, '')
  const matches: string[] = []
  const normalizedSelector = selector.replace(/\s+/g, ' ').trim()

  function parse(region: string, contexts: string[]): void {
    let cursor = 0
    while (cursor < region.length) {
      const opening = region.indexOf('{', cursor)
      if (opening < 0) return
      let depth = 1
      let closing = opening + 1
      for (; closing < region.length && depth > 0; closing += 1) {
        if (region[closing] === '{') depth += 1
        else if (region[closing] === '}') depth -= 1
      }
      if (depth !== 0) throw new Error('Unbalanced CSS boundary fixture')
      const header = region.slice(cursor, opening).replace(/\s+/g, ' ').trim()
      const body = region.slice(opening + 1, closing - 1)
      if (header.startsWith('@')) parse(body, [...contexts, header])
      else if (
        contexts.join(' > ') === atRule &&
        splitTopLevelSelectors(header).some(
          (candidate) => candidate.replace(/\s+/g, ' ').trim() === normalizedSelector,
        )
      )
        matches.push(body)
      cursor = closing
    }
  }

  parse(source, [])
  return matches
}

function cssDeclaration(body: string, property: string): string | undefined {
  return body
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${property}:`))
    ?.slice(property.length + 1)
    .replace(/\s+/g, ' ')
    .trim()
}

describe('editor design-system static boundary', () => {
  test('forbids decorative ellipses at the end of action labels', () => {
    const uiRoot = join(here, '..')
    const sourcePaths = filesUnder(uiRoot).filter(
      (path) => /\.tsx?$/.test(path) && !/\.(?:test|spec)\.tsx?$/.test(path),
    )
    const violations: string[] = []

    for (const path of sourcePaths) {
      const content = readFileSync(path, 'utf8')
      const source = ts.createSourceFile(
        path,
        content,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      )
      const seen = new Set<number>()

      function record(node: ts.Node, value: string): void {
        if (!actionLabelEllipsis.test(value) || seen.has(node.pos)) return
        seen.add(node.pos)
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
        violations.push(
          `${path.slice(uiRoot.length + 1)}:${line + 1} ${JSON.stringify(value.trim())}`,
        )
      }

      function visit(node: ts.Node): void {
        if (ts.isPropertyAssignment(node) && propertyName(node.name) === 'label') {
          for (const text of staticTexts(node.initializer)) record(text.node, text.value)
        }

        if (ts.isJsxElement(node) && isActionTag(jsxTagName(node.openingElement.tagName))) {
          for (const child of node.children) {
            for (const text of staticTexts(child)) record(text.node, text.value)
          }
        } else if (ts.isJsxSelfClosingElement(node) && isActionTag(jsxTagName(node.tagName))) {
          for (const attribute of node.attributes.properties) {
            if (
              !ts.isJsxAttribute(attribute) ||
              attribute.name.text !== 'label' ||
              !attribute.initializer
            )
              continue
            for (const text of staticTexts(attribute.initializer)) record(text.node, text.value)
          }
        }

        ts.forEachChild(node, visit)
      }

      visit(source)
    }

    expect(violations).toEqual([])
  })

  test('pins every central workspace shell to the middle grid track', () => {
    const editor = readFileSync(join(here, '..', 'editor.css'), 'utf8')
    const center = cssRuleBodies(editor, '.body > :is(.center, .canvas-wrap)')

    expect(center).toHaveLength(1)
    expect(cssDeclaration(center[0]!, 'grid-column')).toBe('2')
  })

  test('locks field groups to default 96px/480 and wide 160px/560 contracts', () => {
    const tokens = readFileSync(join(here, 'tokens.css'), 'utf8')
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const designLab = readFileSync(join(here, '../../design-lab/DesignLab.tsx'), 'utf8')
    const designLabCss = readFileSync(join(here, '../../design-lab/design-lab.css'), 'utf8')
    const editor = readFileSync(join(here, '..', 'editor.css'), 'utf8')

    expect(tokens).toContain('--ds-field-label-track: 96px;')
    expect(tokens).toContain('--ds-field-label-track-wide: 160px;')
    expect(tokens).toContain('--ds-inspector-property-label-track: 60px;')
    const group = cssRuleBodies(primitives, '.ds-field-group')
    expect(group).toHaveLength(1)
    expect(cssDeclaration(group[0]!, 'container-name')).toBe('ds-field-group')
    expect(cssDeclaration(group[0]!, 'container-type')).toBe('inline-size')
    const responsive = cssRuleBodies(
      primitives,
      '.ds-field-group[data-layout="responsive"] > .ds-field',
    )
    expect(responsive).toHaveLength(1)
    expect(cssDeclaration(responsive[0]!, 'grid-template-columns')).toBe(
      'var(--ds-field-label-track) minmax(0, 1fr)',
    )
    const wideResponsive = cssRuleBodies(
      primitives,
      '.ds-field-group[data-layout="responsive"][data-label-track="wide"] > .ds-field',
    )
    expect(wideResponsive).toHaveLength(1)
    expect(cssDeclaration(wideResponsive[0]!, 'grid-template-columns')).toBe(
      'var(--ds-field-label-track-wide) minmax(0, 1fr)',
    )
    const stackedBoundary = cssRuleBodies(
      primitives,
      '.ds-field-group[data-layout="responsive"] > .ds-field',
      '@container ds-field-group (width < 480px)',
    )
    expect(stackedBoundary).toHaveLength(1)
    expect(cssDeclaration(stackedBoundary[0]!, 'grid-template-columns')).toBe('minmax(0, 1fr)')
    const wideBoundary = cssRuleBodies(
      primitives,
      '.ds-field-group[data-layout="responsive"][data-label-track="wide"] > .ds-field',
      '@container ds-field-group (width < 560px)',
    )
    expect(wideBoundary).toHaveLength(1)
    expect(cssDeclaration(wideBoundary[0]!, 'grid-template-areas')).toBe('"label" "control"')
    expect(cssDeclaration(wideBoundary[0]!, 'grid-template-columns')).toBe('minmax(0, 1fr)')
    expect(cssDeclaration(wideBoundary[0]!, 'row-gap')).toBe('var(--ds-space-3)')
    const wideSupportBoundary = cssRuleBodies(
      primitives,
      '.ds-field-group[data-layout="responsive"][data-label-track="wide"] > .ds-field[data-support="true"]',
      '@container ds-field-group (width < 560px)',
    )
    expect(wideSupportBoundary).toHaveLength(1)
    expect(cssDeclaration(wideSupportBoundary[0]!, 'grid-template-areas')).toBe(
      '"label" "control" "support"',
    )
    const control = cssRuleBodies(primitives, '.ds-field-group > .ds-field > [data-ds-control-id]')
    expect(cssDeclaration(control[0]!, 'min-width')).toBe('0')
    const support = cssRuleBodies(
      primitives,
      '.ds-field-group > .ds-field > :is(.ds-field__help, .ds-field__error)',
    )
    expect(cssDeclaration(support[0]!, 'grid-area')).toBe('support')
    const label = cssRuleBodies(
      primitives,
      '.ds-field-group > .ds-field > :is(.ds-field__label, .ds-field__label-group)',
    )
    expect(cssDeclaration(label[0]!, 'overflow-wrap')).toBe('break-word')
    expect(cssDeclaration(label[0]!, 'word-break')).toBe('normal')
    const labelGroup = cssRuleBodies(primitives, '.ds-field__label-group')
    expect(cssDeclaration(labelGroup[0]!, 'display')).toBe('flex')
    expect(cssDeclaration(labelGroup[0]!, 'min-width')).toBe('0')
    expect(designLab).toContain("'RF-23'")
    expect(designLab).toContain('<FieldLayoutFixture />')
    expect(designLab).toContain('用于验证自然换行的较长中文标签')
    expect(designLab).toContain('labelTrack="wide"')
    expect(designLab).toContain('特殊战胜利结算音乐')
    expect(designLab).toContain('required')
    expect(designLab).toContain('<DsPropertyGrid>')
    expect(designLab).toContain('<DsReadoutList>')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-field-layout-sample--480')[0]!,
        'inline-size',
      ),
    ).toBe('min(100%, 480px)')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-field-layout-sample--479')[0]!,
        'inline-size',
      ),
    ).toBe('min(100%, 479px)')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-field-layout-sample--560')[0]!,
        'inline-size',
      ),
    ).toBe('min(100%, 560px)')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-field-layout-sample--559')[0]!,
        'inline-size',
      ),
    ).toBe('min(100%, 559px)')
    expect(cssDeclaration(cssRuleBodies(editor, '.editor')[0]!, 'min-width')).toBe(
      'min(720px, 100vw)',
    )
  })

  test('locks number fields to one bounded stepper and responsive grid recipe', () => {
    const tokens = readFileSync(join(here, 'tokens.css'), 'utf8')
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    const designLab = readFileSync(join(here, '../../design-lab/DesignLab.tsx'), 'utf8')

    expect(tokens).toContain('--ds-field-measure-short-number: 10rem;')
    expect(tokens).toContain('--ds-number-field-column-min: 12rem;')
    const field = cssRuleBodies(primitives, '.ds-number-field > [data-ds-control-id]')
    expect(field).toHaveLength(1)
    expect(cssDeclaration(field[0]!, 'max-width')).toBe('var(--ds-field-measure-short-number)')
    const stepper = cssRuleBodies(primitives, '.ds-number-stepper')
    expect(stepper).toHaveLength(1)
    expect(cssDeclaration(stepper[0]!, '--ds-number-stepper-button-size')).toBe(
      'var(--ds-control-height)',
    )
    expect(cssDeclaration(stepper[0]!, 'min-height')).toBe('var(--ds-number-stepper-button-size)')
    expect(cssDeclaration(stepper[0]!, 'border')).toBe('0')
    expect(cssDeclaration(stepper[0]!, 'box-shadow')).toBe(
      'inset 0 0 0 1px var(--ds-border-control)',
    )
    expect(cssDeclaration(stepper[0]!, 'grid-template-columns')).toBe(
      'var(--ds-number-stepper-button-size) minmax(0, 1fr) var(--ds-number-stepper-button-size)',
    )
    const compactStepper = cssRuleBodies(primitives, '.ds-number-stepper[data-size="compact"]')
    expect(compactStepper).toHaveLength(1)
    expect(cssDeclaration(compactStepper[0]!, '--ds-number-stepper-button-size')).toBe(
      'var(--ds-hit-target-compact)',
    )
    const stepperButton = cssRuleBodies(primitives, '.ds-number-stepper__button')
    expect(stepperButton).toHaveLength(1)
    expect(cssDeclaration(stepperButton[0]!, 'min-height')).toBe(
      'var(--ds-number-stepper-button-size)',
    )
    const stepperInput = cssRuleBodies(primitives, '.ds-number-stepper .ds-input')
    expect(stepperInput).toHaveLength(1)
    expect(cssDeclaration(stepperInput[0]!, 'background')).toBe('transparent')
    expect(cssDeclaration(stepperInput[0]!, 'text-align')).toBe('center')
    const invalidStepper = cssRuleBodies(
      primitives,
      '.ds-number-stepper:has(.ds-input[aria-invalid="true"])',
    )
    expect(invalidStepper).toHaveLength(1)
    expect(cssDeclaration(invalidStepper[0]!, 'box-shadow')).toBe(
      'inset 0 0 0 1px var(--ds-status-danger)',
    )
    const forcedStepper = cssRuleBodies(
      primitives,
      '.ds-number-stepper',
      '@media (forced-colors: active)',
    )
    expect(forcedStepper).toHaveLength(1)
    expect(cssDeclaration(forcedStepper[0]!, 'outline')).toBe('1px solid ButtonText')
    expect(cssDeclaration(forcedStepper[0]!, 'outline-offset')).toBe('-1px')
    expect(cssDeclaration(forcedStepper[0]!, 'box-shadow')).toBe('none')
    const forcedInvalidStepper = cssRuleBodies(
      primitives,
      '.ds-number-stepper:has(.ds-input[aria-invalid="true"])',
      '@media (forced-colors: active)',
    )
    expect(forcedInvalidStepper).toHaveLength(1)
    expect(cssDeclaration(forcedInvalidStepper[0]!, 'outline')).toBe('2px solid Highlight')
    expect(cssDeclaration(forcedInvalidStepper[0]!, 'outline-offset')).toBe('-2px')
    const forcedFocusedStepper = cssRuleBodies(
      primitives,
      '.ds-number-stepper:has(:focus-visible)',
      '@media (forced-colors: active)',
    )
    expect(forcedFocusedStepper).toHaveLength(1)
    expect(cssDeclaration(forcedFocusedStepper[0]!, 'outline')).toBe('2px solid Highlight')
    expect(cssDeclaration(forcedFocusedStepper[0]!, 'outline-offset')).toBe('0')
    const forcedInvalidFocusedStepper = cssRuleBodies(
      primitives,
      '.ds-number-stepper:has(.ds-input[aria-invalid="true"]):has(:focus-visible)',
      '@media (forced-colors: active)',
    )
    expect(forcedInvalidFocusedStepper).toHaveLength(1)
    expect(cssDeclaration(forcedInvalidFocusedStepper[0]!, 'outline')).toBe('2px solid Highlight')
    expect(cssDeclaration(forcedInvalidFocusedStepper[0]!, 'outline-offset')).toBe('0')
    const grid = cssRuleBodies(recipes, '.ds-number-field-grid')
    expect(grid).toHaveLength(1)
    expect(cssDeclaration(grid[0]!, 'grid-template-columns')).toBe(
      'repeat( auto-fit, minmax(min(100%, var(--ds-number-field-column-min)), 1fr) )',
    )
    expect(cssDeclaration(grid[0]!, 'gap')).toBe('var(--ds-space-5)')
    expect(designLab).toContain("'RF-25'")
    expect(designLab).toContain('<NumberFieldFixture />')
    expect(designLab).toContain("const widths = ['1000', '720', '480', '320'] as const")
    expect(designLab).toContain(`<DsCard title={\`\${width}px 自动分列\`}`)
    expect(designLab).toContain('大型负数')
  })

  test('locks each action group density to one shared control height', () => {
    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    const businessCss = readFileSync(join(here, '..', 'editor.css'), 'utf8')
    const poison = readFileSync(join(here, '..', 'PoisonTab.tsx'), 'utf8')
    const project = readFileSync(join(here, '..', 'ProjectWorkbenchTab.tsx'), 'utf8')
    const layerStack = readFileSync(join(here, '..', 'LayerStackControls.tsx'), 'utf8')
    const spriteAction = readFileSync(join(here, '..', 'SpriteActionEditor.tsx'), 'utf8')
    const spriteDialog = readFileSync(join(here, '..', 'SpriteActionEditorDialog.tsx'), 'utf8')
    const designLab = readFileSync(join(here, '../../design-lab/DesignLab.tsx'), 'utf8')
    const designLabCss = readFileSync(join(here, '../../design-lab/design-lab.css'), 'utf8')
    const specification = readFileSync(
      join(here, '../../../../../docs/phase2/specs/editor-design-system.md'),
      'utf8',
    )
    const root = cssRuleBodies(recipes, '.ds-action-group')
    expect(root).toHaveLength(1)
    expect(cssDeclaration(root[0]!, 'display')).toBe('inline-flex')
    expect(cssDeclaration(root[0]!, 'flex')).toBe('none')
    expect(cssDeclaration(root[0]!, 'flex-wrap')).toBe('nowrap')
    expect(cssDeclaration(root[0]!, 'align-items')).toBe('center')
    expect(cssDeclaration(root[0]!, 'gap')).toBe('var(--ds-space-2)')
    expect(cssDeclaration(root[0]!, 'width')).toBe('max-content')
    expect(cssDeclaration(root[0]!, 'min-width')).toBe('max-content')
    expect(cssDeclaration(root[0]!, 'max-width')).toBeUndefined()
    const defaultIcons = cssRuleBodies(
      recipes,
      '.ds-action-group[data-density="default"] .ds-icon-button',
    )
    expect(defaultIcons).toHaveLength(1)
    for (const property of ['width', 'min-width', 'height', 'min-height'])
      expect(cssDeclaration(defaultIcons[0]!, property)).toBe('var(--ds-control-height)')
    const defaultButtons = cssRuleBodies(
      recipes,
      '.ds-action-group[data-density="default"] .ds-button',
    )
    expect(defaultButtons).toHaveLength(1)
    expect(cssDeclaration(defaultButtons[0]!, 'min-width')).toBe('var(--ds-control-height)')
    expect(cssDeclaration(defaultButtons[0]!, 'min-height')).toBe('var(--ds-control-height)')
    expect(cssDeclaration(defaultButtons[0]!, 'width')).toBeUndefined()
    expect(cssDeclaration(defaultButtons[0]!, 'height')).toBeUndefined()

    const compactIcons = cssRuleBodies(
      recipes,
      '.ds-action-group[data-density="compact"] .ds-icon-button',
    )
    expect(compactIcons).toHaveLength(1)
    for (const property of ['width', 'min-width', 'height', 'min-height'])
      expect(cssDeclaration(compactIcons[0]!, property)).toBe('var(--ds-hit-target-compact)')
    const compactButtons = cssRuleBodies(
      recipes,
      '.ds-action-group[data-density="compact"] .ds-button',
    )
    expect(compactButtons).toHaveLength(1)
    expect(cssDeclaration(compactButtons[0]!, 'min-width')).toBe('var(--ds-hit-target-compact)')
    expect(cssDeclaration(compactButtons[0]!, 'min-height')).toBe('var(--ds-hit-target-compact)')
    expect(cssDeclaration(compactButtons[0]!, 'width')).toBeUndefined()
    expect(cssDeclaration(compactButtons[0]!, 'height')).toBeUndefined()
    expect(businessCss).not.toContain('.ds-action-group')
    expect(designLab).toContain("'RF-27'")
    expect(designLab).toContain('<ActionGroupFixture />')
    expect(designLab).toContain('至少保留 1 项，当前项目不能删除。')
    expect(specification).toContain('#### DS-C.2a 同项动作组（v2.24.0）')
    expect(specification).toContain('15 组 / 24 枚移动动作；其余 18 枚移动动作按 9 个候选 surface')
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
    expect(layerStack).toContain(
      '<DsHelpTip label="图层删除规则">{MINIMUM_LAYER_REASON}</DsHelpTip>',
    )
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
    const layerList = cssRuleBodies(businessCss, '.map-layer-list')[0]!
    expect(cssDeclaration(layerList, 'container-name')).toBe('map-layer-list')
    expect(cssDeclaration(layerList, 'container-type')).toBe('inline-size')
    const layerRow = cssRuleBodies(businessCss, '.map-layer-row')[0]!
    expect(cssDeclaration(layerRow, 'grid-template-columns')).toBe('max-content minmax(0, 1fr)')
    expect(cssDeclaration(layerRow, 'min-height')).toBe('40px')
    expect(
      cssDeclaration(
        cssRuleBodies(businessCss, '.map-layer-row:has(.layer-order)')[0]!,
        'grid-template-columns',
      ),
    ).toBe('max-content minmax(96px, 1fr) max-content')
    expect(
      cssDeclaration(
        cssRuleBodies(
          businessCss,
          '.map-layer-row',
          '@container map-layer-list (width < 320px)',
        )[0]!,
        'grid-template-columns',
      ),
    ).toBe('max-content minmax(96px, 1fr)')
    expect(
      cssDeclaration(
        cssRuleBodies(
          businessCss,
          '.map-layer-row',
          '@container map-layer-list (width < 216px)',
        )[0]!,
        'grid-template-columns',
      ),
    ).toBe('minmax(0, 1fr)')
    const placementProperties = new Set([
      'align-self',
      'grid-area',
      'grid-column',
      'grid-row',
      'justify-self',
    ])
    for (const selector of ['.map-layer-header-actions', '.layer-state-actions', '.layer-order'])
      for (const body of cssRuleBodies(businessCss, selector)) {
        const properties = [...body.matchAll(/(?:^|;)\s*([a-z-]+)\s*:/g)].map((match) => match[1]!)
        expect(properties.every((property) => placementProperties.has(property))).toBe(true)
      }
    expect(cssRuleBodies(businessCss, '.ef-ops')).toHaveLength(0)
    expect(cssRuleBodies(businessCss, '.ef-row .ef-ops')).toHaveLength(0)
    expect(
      cssDeclaration(cssRuleBodies(businessCss, '.ef-row .ef-kind')[0]!, 'margin-bottom'),
    ).toBe('1px')
    const poisonActionsAt520 = cssRuleBodies(
      businessCss,
      '.ef-ops',
      '@container (max-width: 520px)',
    )[0]!
    expect(cssDeclaration(poisonActionsAt520, 'grid-column')).toBe('2')
    expect(cssDeclaration(poisonActionsAt520, 'justify-self')).toBe('end')
    expect(
      cssDeclaration(
        cssRuleBodies(businessCss, '.ef-ops', '@container (max-width: 360px)')[0]!,
        'grid-column',
      ),
    ).toBe('1 / -1')
    expect(cssRuleBodies(businessCss, '.project-entry-row-actions')).toHaveLength(0)
    const entryList = cssRuleBodies(businessCss, '.project-entry-list')[0]!
    expect(cssDeclaration(entryList, 'container-name')).toBe('project-entry-list')
    expect(cssDeclaration(entryList, 'container-type')).toBe('inline-size')
    const entryBoundary = '@container project-entry-list (width < 280px)'
    const narrowEntryContent = cssRuleBodies(
      businessCss,
      '.project-entry-item-content',
      entryBoundary,
    )[0]!
    expect(cssDeclaration(narrowEntryContent, 'grid-template-columns')).toBe('minmax(0, 1fr)')
    expect(cssDeclaration(narrowEntryContent, 'padding-block-end')).toBe('var(--ds-space-2)')
    const narrowEntryActions = cssRuleBodies(
      businessCss,
      '.project-entry-row-actions',
      entryBoundary,
    )[0]!
    expect(cssDeclaration(narrowEntryActions, 'grid-column')).toBe('1')
    expect(cssDeclaration(narrowEntryActions, 'justify-self')).toBe('end')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-action-group-sample--480')[0]!,
        'inline-size',
      ),
    ).toBe('min(100%, 480px)')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-action-group-sample--320')[0]!,
        'inline-size',
      ),
    ).toBe('min(100%, 320px)')
    expect(
      cssDeclaration(
        cssRuleBodies(designLabCss, '.lab-action-group-row', '@container (max-width: 359px)')[0]!,
        'grid-template-columns',
      ),
    ).toBe('minmax(0, 1fr)')
  })

  test('keeps the canonical form geometry and typography in one stylesheet', () => {
    const tokens = readFileSync(join(here, 'tokens.css'), 'utf8')
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const formScope = readFileSync(join(here, 'form-scope.css'), 'utf8')
    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    const editor = readFileSync(join(here, '..', 'editor.css'), 'utf8')

    expect(tokens).toMatch(/--ds-control-height:\s*36px;/)
    expect(tokens).toMatch(/--ds-control-height-compact:\s*30px;/)
    expect(tokens).toMatch(/--ds-font-body:\s*[^;]*14px\s*\/\s*20px[^;]*;/)
    expect(tokens).toMatch(/--ds-font-label:\s*[^;]*12px\s*\/\s*18px[^;]*;/)
    expect(primitives).toMatch(
      /\.ds-button,[\s\S]*?min-height:\s*var\(--ds-control-height\);[\s\S]*?font:\s*var\(--ds-font-body\);/,
    )
    expect(primitives).toMatch(
      /\.ds-button--compact\s*\{[\s\S]*?min-height:\s*var\(--ds-control-height-compact\);/,
    )
    expect(primitives).toMatch(
      /\.ds-input,[\s\S]*?min-height:\s*var\(--ds-control-height\);[\s\S]*?font:\s*var\(--ds-font-body\);/,
    )
    expect(primitives).toMatch(
      /\.ds-input--compact,[\s\S]*?min-height:\s*var\(--ds-control-height-compact\);/,
    )
    expect(primitives).toMatch(
      /\.ds-input\[type=['"]number['"]\]\s*\{[\s\S]*?appearance:\s*textfield;/,
    )
    expect(primitives).toMatch(
      /\.ds-input\[type=['"]number['"]\]::-webkit-inner-spin-button,[\s\S]*?\.ds-input\[type=['"]number['"]\]::-webkit-outer-spin-button\s*\{[\s\S]*?appearance:\s*none;/,
    )
    expect(primitives).toMatch(/\.ds-check-label,[\s\S]*?min-height:\s*var\(--ds-control-height\);/)
    expect(primitives).toMatch(
      /\.ds-check-label\s*\{[\s\S]*?border:\s*1px solid var\(--ds-border-control\);/,
    )
    expect(primitives).toMatch(
      /\.ds-check-label:has\(\.ds-check-control:checked\),[\s\S]*?background:\s*var\(--ds-action-primary-soft\);/,
    )
    expect(primitives).toMatch(
      /\.ds-check-control\s*\{[\s\S]*?width:\s*18px;[\s\S]*?height:\s*18px;[\s\S]*?appearance:\s*none;/,
    )
    expect(primitives).toMatch(/\.ds-dialog\s*\{[\s\S]*?margin:\s*auto;/)
    expect(primitives).toMatch(
      /\.ds-dialog\[open\],[\s\S]*?\.ds-drawer\[open\]\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-rows:\s*auto minmax\(0,\s*1fr\) auto;[\s\S]*?overflow:\s*hidden;/,
    )
    expect(primitives).toMatch(
      /\.ds-overlay__body\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?min-height:\s*0;[\s\S]*?overflow:\s*auto;[\s\S]*?overscroll-behavior:\s*contain;/,
    )
    const canonicalScriptBody = editor.match(/\.canonical-script-modal-body\s*\{([^}]*)\}/)?.[1]
    expect(canonicalScriptBody).toBeDefined()
    expect(canonicalScriptBody).not.toMatch(/\boverflow\s*:/)
    expect(canonicalScriptBody).not.toMatch(/\boverscroll-behavior\s*:/)
    expect(formScope).toMatch(
      /input\[type="checkbox"\]:not\(\.ds-check-control\):not\(\[role="switch"\]\)\s*\{[\s\S]*?width:\s*18px;[\s\S]*?height:\s*18px;[\s\S]*?appearance:\s*none;/,
    )
    expect(formScope).toMatch(
      /label:not\(\.ds-check-label\)[\s\S]*?:has\([\s\S]*?input\[type="checkbox"\][\s\S]*?\)\s*\{[\s\S]*?border:\s*1px solid var\(--ds-border-control\);/,
    )
    expect(recipes).toMatch(
      /\.ds-workbench-section\s*\{[\s\S]*?grid-template-rows:\s*max-content minmax\(0,\s*1fr\);/,
    )
    expect(recipes).toMatch(
      /\.ds-workbench-section__content\s*\{[\s\S]*?display:\s*grid;[\s\S]*?align-content:\s*start;[\s\S]*?gap:\s*var\(--ds-space-5\);/,
    )
    expect(recipes).toMatch(
      /\.ds-workbench-section__content\s*>\s*\.ds-button\s*\{[\s\S]*?justify-self:\s*start;/,
    )
    expect(recipes).toMatch(
      /\.ds-property-grid\s*\{[\s\S]*?display:\s*grid;[\s\S]*?gap:\s*var\(--ds-space-4\);/,
    )
  })

  test('keeps inline composer density, repeat rows, and bounded number fields on public recipes', () => {
    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const tokens = readFileSync(join(here, 'tokens.css'), 'utf8')
    const index = readFileSync(join(here, 'index.ts'), 'utf8')
    const project = readFileSync(join(here, '..', 'ProjectWorkbenchTab.tsx'), 'utf8')
    const businessCss = readFileSync(join(here, '..', 'editor.css'), 'utf8')
    const specification = readFileSync(
      join(here, '../../../../../docs/phase2/specs/editor-design-system.md'),
      'utf8',
    )

    expect(
      cssDeclaration(
        cssRuleBodies(recipes, '.ds-inline-composer__layout')[0]!,
        'grid-template-columns',
      ),
    ).toBe('minmax(0, 1fr) auto')
    const inlineBoundary = '@container ds-inline-composer (width < 480px)'
    expect(
      cssDeclaration(
        cssRuleBodies(recipes, '.ds-inline-composer__layout', inlineBoundary)[0]!,
        'grid-template-columns',
      ),
    ).toBe('minmax(0, 1fr)')
    expect(
      cssDeclaration(
        cssRuleBodies(recipes, '.ds-inline-composer__action > *', inlineBoundary)[0]!,
        'width',
      ),
    ).toBe('100%')
    expect(recipes).toMatch(
      /\.ds-repeat-row\[data-density="compact"\] :is\(\.ds-input, \.ds-select, \.ds-button\)[\s\S]*?min-height:\s*var\(--ds-control-height-compact\);/,
    )
    expect(recipes).toMatch(
      /\.ds-repeat-row\[data-density="compact"\] \.ds-check-label\s*\{[\s\S]*?min-height:\s*var\(--ds-control-height-compact\);/,
    )
    expect(recipes).toMatch(
      /\.ds-repeat-row\[data-density="default"\] \.ds-icon-button\s*\{[\s\S]*?width:\s*var\(--ds-control-height\);[\s\S]*?height:\s*var\(--ds-control-height\);/,
    )
    const repeatRowRule = cssRuleBodies(recipes, '.ds-repeat-row')[0]!
    expect(cssDeclaration(repeatRowRule, 'border')).toBe('1px solid var(--ds-border-subtle)')
    expect(cssDeclaration(repeatRowRule, 'border-radius')).toBe('var(--ds-radius-control)')
    expect(cssDeclaration(repeatRowRule, 'background')).toContain('var(--ds-surface-raised)')
    const repeatRowChildRule = recipes.match(/\.ds-repeat-row\s*>\s*\*\s*\{([^}]*)\}/)?.[1]
    expect(repeatRowChildRule).toBeDefined()
    expect(repeatRowChildRule).toMatch(/min-width:\s*0;/)
    expect(repeatRowChildRule).toMatch(/max-width:\s*100%;/)
    expect(repeatRowChildRule).toMatch(/overflow-wrap:\s*anywhere;/)
    expect(recipes).toMatch(
      /\.ds-field-measure--short-number\s*\{[\s\S]*?var\(--ds-field-measure-short-number\);/,
    )
    expect(tokens).toContain('--ds-field-measure-short-number: 10rem;')

    expect(project.match(/<DsInlineComposer\b/g) ?? []).toHaveLength(0)
    expect(project.match(/<DsAddPickerDialog\b/g)).toHaveLength(3)
    expect(project.match(/<DsRepeatRow\b/g)).toHaveLength(7)
    expect(project).toMatch(
      /className="project-inventory-actions"[\s\S]*?<DsReorderMoveButton[\s\S]*?<DsReorderMoveButton[\s\S]*?<DsIconButton/,
    )
    expect(project).toMatch(/<DsRepeatRow\s+density="default"\s+className="project-inventory-row">/)
    const inventoryActions = cssRuleBodies(businessCss, '.project-inventory-actions')
    expect(inventoryActions).toHaveLength(1)
    expect(cssDeclaration(inventoryActions[0]!, 'display')).toBe('inline-flex')
    expect(cssDeclaration(inventoryActions[0]!, 'min-width')).toBe('max-content')
    expect(cssDeclaration(inventoryActions[0]!, 'flex-wrap')).toBe('nowrap')
    expect(cssDeclaration(inventoryActions[0]!, 'gap')).toBe('var(--ds-space-2)')
    expect(cssDeclaration(inventoryActions[0]!, 'white-space')).toBe('nowrap')
    const inventoryActionsAt520 = cssRuleBodies(
      businessCss,
      '.project-inventory-row > .project-inventory-actions',
      '@container (max-width: 520px)',
    )
    expect(inventoryActionsAt520).toHaveLength(1)
    expect(cssDeclaration(inventoryActionsAt520[0]!, 'grid-column')).toBe('3')
    const inventoryActionsAt400 = cssRuleBodies(
      businessCss,
      '.project-inventory-row > .project-inventory-actions',
      '@container (max-width: 400px)',
    )
    expect(inventoryActionsAt400).toHaveLength(2)
    expect(inventoryActionsAt400.some((body) => cssDeclaration(body, 'grid-column') === '2')).toBe(
      true,
    )
    expect(
      inventoryActionsAt400.some((body) => cssDeclaration(body, 'justify-self') === 'start'),
    ).toBe(true)
    expect(project).not.toContain('className="field"')
    expect(project).not.toContain('project-field-grid')
    expect(businessCss).not.toContain('.project-field-grid')
    expect(businessCss).not.toMatch(/\.project-inventory-count\s*>\s*\.ds-field/)
    expect(project).not.toContain('project-repeat-composer')
    expect(project).not.toContain('project-repeat-row')
    expect(project).not.toContain('project-seed-row')
    expect(businessCss).not.toContain('.project-repeat-composer')
    expect(businessCss).not.toContain('.project-repeat-row')
    expect(businessCss).not.toContain('.project-seed-row')
    const poisonTickRule = cssRuleBodies(businessCss, '.ef-row')[0]!
    for (const property of ['padding', 'border', 'border-bottom', 'border-radius', 'background'])
      expect(cssDeclaration(poisonTickRule, property), `.ef-row may not override ${property}`).toBe(
        undefined,
      )
    const poisonNarrowRule = cssRuleBodies(
      businessCss,
      '.ef-row',
      '@container (max-width: 520px)',
    )[0]!
    expect(cssDeclaration(poisonNarrowRule, 'display')).toBe('grid')
    expect(cssDeclaration(poisonNarrowRule, 'grid-template-columns')).toBe('30px minmax(0, 1fr)')
    const poisonVeryNarrowFields = cssRuleBodies(
      businessCss,
      '.ef-fields',
      '@container (max-width: 360px)',
    )[0]!
    expect(cssDeclaration(poisonVeryNarrowFields, 'grid-column')).toBe('1 / -1')
    const projectCardRule = businessCss.match(/\.project-card\s*\{([^}]*)\}/)?.[1]
    expect(projectCardRule).toBeDefined()
    expect(projectCardRule).toMatch(/container-type:\s*inline-size;/)
    expect(businessCss).not.toMatch(/\.project-orphan-seed-values\s*\{[^}]*white-space:\s*nowrap/)

    expect(index).toContain("EDITOR_DESIGN_SYSTEM_VERSION = '2.24.0'")
    expect(tokens).toContain('--ds-version: "2.24.0";')
    expect(specification).toContain('Status: implemented v2.24.0')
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
    expect(primitives).toMatch(
      /\.ds-add-picker-dialog \.ds-overlay__body\s*\{[\s\S]*?overflow:\s*hidden;/,
    )
    expect(primitives).toMatch(
      /\.ds-add-picker-dialog\s*\{[\s\S]*?height:\s*min\(640px,\s*calc\(100vh - 32px\)\);/,
    )
    expect(primitives).toMatch(/\.ds-virtual-list\s*\{[\s\S]*?overflow:\s*auto;/)
  })

  test('keeps the scene shell checkboxes on the shared component', () => {
    const uiRoot = dirname(here)
    for (const file of ['App.tsx', 'MapMode.tsx', 'StampTemplateDialog.tsx']) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).toMatch(/<DsCheckbox\b/)
      expect(source, file).not.toMatch(/\btype\s*=\s*["']checkbox["']/)
    }
  })

  test('keeps script schemes as bounded object cards when reorder wraps the strip', () => {
    const uiRoot = dirname(here)
    const scriptEditor = readFileSync(join(uiRoot, 'ScriptEditor.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const specification = readFileSync(
      join(here, '../../../../../docs/phase2/specs/editor-design-system.md'),
      'utf8',
    )

    expect(scriptEditor).toMatch(
      /<DsPressable\s+className="script-scheme-card-select"\s+aria-pressed=/,
    )
    expect(scriptEditor).toContain(
      '<nav className="script-scheme-card-list" aria-label="脚本方案列表">',
    )
    const stripRule = cssRuleBodies(businessCss, '.script-scheme-card-list')[0]!
    expect(cssDeclaration(stripRule, 'display')).toBe('flex')
    expect(cssDeclaration(stripRule, 'overflow-x')).toBe('auto')
    const itemRule = cssRuleBodies(businessCss, '.script-scheme-card-list > .ds-reorder-item')[0]!
    expect(cssDeclaration(itemRule, 'flex')).toMatch(/^0 0 /)
    const selectRule = cssRuleBodies(businessCss, '.script-scheme-card-select').find(
      (rule) => cssDeclaration(rule, 'justify-content') !== undefined,
    )!
    expect(cssDeclaration(selectRule, 'justify-content')).toBe('stretch')
    expect(cssDeclaration(selectRule, 'justify-items')).toBe('start')
    expect(specification).toContain(
      '拥有独立 identity、可选择状态、对象级动作或详情任务边界的业务对象必须保留对象卡片',
    )
  })

  test('keeps item capability enablement on stable, self-describing switches', () => {
    const itemTab = readFileSync(join(dirname(here), 'ItemTab.tsx'), 'utf8')
    for (const label of ['启用装备能力', '启用使用能力', '启用投掷能力'])
      expect(itemTab).toContain(
        `<DsSwitch\n                    className="item-capability-toggle"\n                    label="${label}"`,
      )
    expect(itemTab).not.toMatch(/label=\{[^}]*\?\s*['"]已启用['"]/)
  })

  test('keeps all control tooltips on the shared portal layer instead of business positioning', () => {
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const controls = readFileSync(join(here, 'controls.tsx'), 'utf8')
    const helpTips = readFileSync(join(here, 'help-tips.tsx'), 'utf8')
    const floatingLayer = readFileSync(join(here, 'floating-layer.tsx'), 'utf8')
    const businessCss = readFileSync(join(dirname(here), 'editor.css'), 'utf8')
    expect(primitives).toMatch(
      /\.ds-tooltip__bubble\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?z-index:\s*var\(--ds-z-popover\);/,
    )
    expect(primitives).toMatch(
      /\.ds-select-popover\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?z-index:\s*var\(--ds-z-popover\);/,
    )
    expect(controls).toMatch(/export \{ DsHelpTip, DsTooltip \} from ['"]\.\/help-tips\.js['"]/)
    expect(helpTips).toMatch(
      /export function DsTooltip[\s\S]*?<DsFloatingLayer[\s\S]*?className="ds-tooltip__bubble"[\s\S]*?width="content"[\s\S]*?align="center"/,
    )
    expect(floatingLayer).toMatch(
      /export function resolveDsPortalHost\(anchor: HTMLElement \| null\): Element \{[\s\S]*?dialog\[open\][\s\S]*?role="dialog"[\s\S]*?aria-modal="true"[\s\S]*?document\.body/,
    )
    expect(floatingLayer).toContain('const portalHost = resolveDsPortalHost(anchorRef.current)')
    expect(businessCss).not.toContain('.ds-tooltip__bubble')
  })

  test('keeps layer header actions visually separated', () => {
    const businessCss = readFileSync(join(dirname(here), 'editor.css'), 'utf8')
    expect(businessCss).toMatch(/\.map-layer-panel__header\s*\{[\s\S]*?gap:\s*var\(--ds-space-3\);/)
  })

  test('keeps map and stamp on the shared tileset selector and scrolling tile grid', () => {
    const uiRoot = dirname(here)
    const businessCss = readFileSync(join(dirname(here), 'editor.css'), 'utf8')
    expect(businessCss).toMatch(
      /\.tile-palette-picker\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-rows:\s*auto minmax\(0, 1fr\);[\s\S]*?overflow:\s*hidden;/,
    )
    for (const file of ['MapMode.tsx', 'StampContentEditor.tsx']) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).toMatch(/<TilePalettePicker\b/)
      expect(source, file).not.toMatch(/<TilePickerGrid\b/)
    }
  })

  test('keeps object workspace cards content-sized inside the scrolling grid', () => {
    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    expect(recipes).toMatch(
      /\.ds-object-workspace__content\s*\{[\s\S]*?grid-auto-rows:\s*max-content;/,
    )
    expect(recipes).toMatch(
      /\.ds-object-workspace__content\s*\{[\s\S]*?flex:\s*1 1 auto;[\s\S]*?overflow:\s*auto;[\s\S]*?overscroll-behavior:\s*contain;/,
    )
    const audioWorkbench = readFileSync(join(dirname(here), 'AudioAssetWorkbench.tsx'), 'utf8')
    expect(audioWorkbench).toMatch(/<DsObjectWorkspace\b/)
    expect(audioWorkbench).not.toMatch(/<div className="audio-workspace__scroll">/)
  })

  test('keeps actor sprite frames preview-only under the outer workspace scroll owner', () => {
    const uiRoot = dirname(here)
    const actorMode = readFileSync(join(uiRoot, 'ActorMode.tsx'), 'utf8')
    const spriteFrames = readFileSync(join(uiRoot, 'SpriteFrames.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const spriteFramesCall = actorMode.match(/<SpriteFrames[\s\S]*?\/>/)?.[0] ?? ''
    const worldBinding =
      actorMode.match(/<div className="actor-world-sprite-binding">[\s\S]*?<\/div>/)?.[0] ?? ''

    expect(actorMode).toContain('在资源库编辑')
    expect(actorMode).toContain('label="行走精灵"')
    expect(actorMode).toContain('这里只更换角色引用；帧、布局与动作请在资源库编辑。')
    expect(actorMode).toContain("label: '行走精灵'")
    expect(worldBinding).not.toContain('size="compact"')
    expect(actorMode).not.toContain('aria-label="人物默认精灵"')
    expect(spriteFramesCall).not.toContain('session=')
    expect(spriteFramesCall).not.toContain('mode=')
    expect(spriteFrames).toContain('<SemanticFrameShelf')
    expect(spriteFrames).toContain('groups={worldSpriteSemanticGroups([sprite], total, sprite.id)}')
    expect(spriteFrames).toContain('presentation="embedded"')
    expect(spriteFrames).toContain('ariaLabel="四向行走与动作帧预览"')
    expect(spriteFrames).not.toMatch(/className="(?:frames-preview|dirgroup|fcell|posegroup)"/)
    expect(spriteFrames).not.toMatch(/(?:追加帧|删除末帧|点任意帧可替换|建姿势|DsFileInput)/)
    expect(spriteFrames).not.toMatch(/<(?:button|input|select|textarea)\b/)
    for (const selector of ['.frames-preview', '.dirgroup', '.fcell', '.posegroup'])
      expect(cssRuleBodies(businessCss, selector), selector).toHaveLength(0)

    const embeddedPreview = cssRuleBodies(
      businessCss,
      '.actor-frame-card .actor-world-sprite-preview',
    )
    expect(embeddedPreview).toHaveLength(1)
    expect(cssDeclaration(embeddedPreview[0]!, 'min-width')).toBe('0')
    expect(cssDeclaration(embeddedPreview[0]!, 'padding')).toBe(
      'var(--ds-space-6) var(--ds-space-7)',
    )

    const outerScroll = cssRuleBodies(businessCss, '.actor-workspace-scroll')
    expect(outerScroll).toHaveLength(1)
    expect(cssDeclaration(outerScroll[0]!, 'overflow')).toBe('auto')
    expect(cssDeclaration(outerScroll[0]!, 'container-name')).toBe('actor-workspace')
    expect(cssDeclaration(outerScroll[0]!, 'container-type')).toBe('inline-size')
    const appearanceLayout = cssRuleBodies(businessCss, '.actor-appearance-layout')
    expect(appearanceLayout).toHaveLength(1)
    expect(cssDeclaration(appearanceLayout[0]!, 'grid-template-columns')).toBe('minmax(0, 1fr)')
    expect(cssDeclaration(appearanceLayout[0]!, 'gap')).toBe('var(--ds-space-6)')
    expect(cssRuleBodies(businessCss, '.actor-world-sprite-binding__control')).toHaveLength(0)
    const actorWorkspaceBreakpoint = '@container actor-workspace (max-width: 960px)'
    for (const selector of ['.actor-dashboard-grid', '.actor-detail-grid']) {
      const responsiveLayout = cssRuleBodies(businessCss, selector, actorWorkspaceBreakpoint)
      expect(responsiveLayout, selector).toHaveLength(1)
      expect(cssDeclaration(responsiveLayout[0]!, 'grid-template-columns')).toBe('minmax(0, 1fr)')
    }
    const battleDetailLayout = cssRuleBodies(businessCss, '.actor-battle-detail-grid')
    expect(battleDetailLayout).toHaveLength(1)
    expect(cssDeclaration(battleDetailLayout[0]!, 'grid-template-columns')).toBe('minmax(0, 1fr)')
    expect(
      cssRuleBodies(businessCss, '.actor-appearance-layout', actorWorkspaceBreakpoint),
    ).toHaveLength(0)
    const responsiveWideCard = cssRuleBodies(
      businessCss,
      '.actor-card-wide',
      actorWorkspaceBreakpoint,
    )
    expect(responsiveWideCard).toHaveLength(1)
    expect(cssDeclaration(responsiveWideCard[0]!, 'grid-column')).toBe('auto')
    const preview = cssRuleBodies(businessCss, '.semantic-frame-shelf--embedded')
    expect(preview).toHaveLength(1)
    expect(cssDeclaration(preview[0]!, 'overflow')).toBe('visible')
    expect(cssDeclaration(preview[0]!, 'max-height')).toBeUndefined()
    expect(businessCss).not.toContain('.frames-scroll')
  })

  test('keeps canonical script headings content-sized above the scrolling body', () => {
    const businessCss = readFileSync(join(dirname(here), 'editor.css'), 'utf8')
    expect(businessCss).toMatch(
      /\.canonical-script-editor\s*\{[\s\S]*?grid-template-rows:\s*auto minmax\(0, 1fr\);/,
    )
    expect(businessCss).toMatch(/container:\s*canonical-script-editor \/ inline-size;/)
    expect(businessCss).toMatch(
      /@container canonical-script-editor \(max-width:\s*460px\)[\s\S]*?\.canonical-script-row-actions\s*\{[\s\S]*?position:\s*static;[\s\S]*?flex:\s*0 0 100%;/,
    )
  })

  test('owns conceptual help geometry and overlay behavior in the design system', () => {
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    expect(primitives).toMatch(
      /\.ds-help-tip\s*>\s*button\s*\{[\s\S]*?width:\s*var\(--ds-hit-target-compact\);[\s\S]*?height:\s*var\(--ds-hit-target-compact\);[\s\S]*?min-width:\s*var\(--ds-hit-target-compact\);[\s\S]*?min-height:\s*var\(--ds-hit-target-compact\);[\s\S]*?border:\s*0;/,
    )
    expect(primitives).toMatch(
      /\.ds-help-tip\s*>\s*button::before\s*\{[\s\S]*?width:\s*18px;[\s\S]*?height:\s*18px;[\s\S]*?border-radius:\s*50%;/,
    )
    expect(primitives).toMatch(
      /\.ds-help-tip\s*>\s*button:focus-visible::before\s*\{[\s\S]*?outline:\s*2px solid var\(--ds-focus-ring\);/,
    )
    expect(primitives).toMatch(
      /\.ds-help-tooltip\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?z-index:\s*var\(--ds-z-popover\);/,
    )
    expect(primitives).toMatch(
      /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.ds-help-tooltip,[\s\S]*?transition:\s*none;/,
    )
  })

  test('keeps stamp and tileset workspaces on shared object and map editing surfaces', () => {
    const uiRoot = dirname(here)
    const stampEditor = readFileSync(join(uiRoot, 'StampContentEditor.tsx'), 'utf8')
    const stampLibrary = readFileSync(join(uiRoot, 'StampLibraryTab.tsx'), 'utf8')
    const tileset = readFileSync(join(uiRoot, 'TilesetTab.tsx'), 'utf8')
    const mapMode = readFileSync(join(uiRoot, 'MapMode.tsx'), 'utf8')

    expect(stampEditor).not.toMatch(/<DsObjectHero\b/)
    expect(tileset).toMatch(/<DsObjectHero\b/)
    expect(stampLibrary).not.toMatch(/stamp-workspace-head|编辑组合内容|退出内容编辑/)
    expect(tileset).not.toMatch(/tileset-workspace-head/)
    expect(tileset).not.toMatch(/ensureMapLoaded|scanTilesetReferences/)
    expect(stampLibrary).not.toMatch(/ensureStampUsageIndexed|getStampTemplateUsageIndex/)
    expect(tileset).toMatch(/ensureMapReferencesIndexed/)
    expect(stampLibrary).toMatch(/ensureMapReferencesIndexed/)
    for (const source of [stampEditor, mapMode]) {
      expect(source).toMatch(/<LayerStackControls\b/)
      expect(source).toMatch(/<IsometricEditorCanvas\b/)
      expect(source).toMatch(/<IsometricEditorSurface\b/)
      expect(source).toMatch(/<IsometricEditorToolbar\b/)
    }
    const sharedCanvas = readFileSync(join(uiRoot, 'IsometricEditorCanvas.tsx'), 'utf8')
    expect(sharedCanvas).toMatch(/drawIsometricMapBase/)
    expect(stampEditor).not.toMatch(/drawIsometricMapBase/)
    expect(stampEditor).not.toMatch(/latticePoints\.some|for \(const point of latticePoints\)/)
    expect(mapMode).not.toMatch(/>\s*◆\s*放置组合\s*</)
  })

  test('keeps every legacy checkbox bridge selector isolated from shared controls', () => {
    const formScope = readFileSync(join(here, 'form-scope.css'), 'utf8')
    const rules = [...formScope.matchAll(/([^{}]+)\{([^{}]*)\}/g)]

    for (const rule of rules) {
      for (const selector of splitTopLevelSelectors(rule[1] ?? '')) {
        if (!selector.includes('input[type="checkbox"]')) continue
        expect(selector, selector).not.toMatch(
          /input\[type="checkbox"\](?!:not\(\.ds-check-control\):not\(\[role="switch"\]\))/,
        )
        if (!selector.includes('label') || !selector.includes(':has(')) continue
        expect(selector, selector).toContain(':not(.ds-check-label)')
        expect(selector, selector).toContain(':not(.ds-radio-label)')
        expect(selector, selector).toContain(':not(.ds-switch-label)')
      }
    }
  })

  test('keeps native checkboxes out of production editor pages', () => {
    const uiRoot = dirname(here)
    const sources = filesUnder(uiRoot).filter(
      (path) =>
        path.endsWith('.tsx') && !path.endsWith('.test.tsx') && !path.includes('/design-system/'),
    )
    const pattern = /\btype\s*=\s*["']checkbox["']/g
    const count = sources.reduce(
      (total, path) => total + (readFileSync(path, 'utf8').match(pattern)?.length ?? 0),
      0,
    )
    expect(count, 'legacy native checkbox occurrences').toBe(0)
  })

  test('does not grow remaining raw form controls while shared primitives replace them', () => {
    const uiRoot = dirname(here)
    const sources = filesUnder(uiRoot).filter(
      (path) =>
        path.endsWith('.tsx') && !path.endsWith('.test.tsx') && !path.includes('/design-system/'),
    )
    const ceilings = {
      button: 0,
      input: 0,
      textarea: 0,
      label: 29,
    } as const

    for (const [tag, ceiling] of Object.entries(ceilings)) {
      const pattern = new RegExp(`<${tag}\\b`, 'g')
      const count = sources.reduce(
        (total, path) => total + (readFileSync(path, 'utf8').match(pattern)?.length ?? 0),
        0,
      )
      expect(count, `raw <${tag}> occurrences`).toBe(ceiling)
    }
  })

  test('keeps native browser selection controls out of production editor code', () => {
    const srcRoot = dirname(dirname(here))
    const sources = filesUnder(srcRoot).filter(
      (path) =>
        (path.endsWith('.ts') || path.endsWith('.tsx')) &&
        !path.endsWith('.test.ts') &&
        !path.endsWith('.test.tsx'),
    )

    for (const path of sources) {
      const source = readFileSync(path, 'utf8')
      expect(source, path).not.toMatch(/<select\b/)
      expect(source, path).not.toMatch(/<datalist\b/)
      expect(source, path).not.toMatch(/<input\b[^>]*\blist\s*=/s)
      expect(source, path).not.toMatch(/createElement\(\s*['"](?:select|datalist)['"]/)
    }
  })

  test('keeps route-live choice overlays on shared owners and canvas-only exceptions explicit', () => {
    const uiRoot = dirname(here)
    const toolbar = readFileSync(join(uiRoot, 'IsometricEditorToolbar.tsx'), 'utf8')
    const item = readFileSync(join(uiRoot, 'ItemTab.tsx'), 'utf8')
    const map = readFileSync(join(uiRoot, 'MapMode.tsx'), 'utf8')
    const editorCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')

    expect(toolbar).toContain('aria-haspopup="listbox"')
    expect(toolbar).toContain('<DsFloatingLayer')
    expect(toolbar).not.toMatch(/document\.addEventListener\(\s*['"]pointerdown['"]/)
    expect(cssRuleBodies(editorCss, '.map-tool-option-layer')).toEqual([
      expect.stringMatching(/\bposition\s*:\s*fixed\b/),
    ])
    for (const body of cssRuleBodies(editorCss, '.map-tool-option-tray'))
      expect(body).not.toMatch(/\bposition\s*:\s*(?:absolute|fixed)\b/)

    expect(item).toMatch(/aria-haspopup="dialog"[\s\S]*?<DsDialog\b/)
    expect(map.match(/role="menu"/g)).toHaveLength(1)
    expect(map.match(/role="listbox"/g)).toHaveLength(1)
    expect(map.match(/role="alertdialog"/g)).toHaveLength(1)
    expect(map).toContain('<DsDialog')
    expect(map).not.toMatch(/<dialog\b/)
  })

  test('keeps all general-purpose choice controls on the shared floating layer', () => {
    const index = readFileSync(join(here, 'index.ts'), 'utf8')
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const formScope = readFileSync(join(here, 'form-scope.css'), 'utf8')
    const multiSelect = readFileSync(join(here, 'multi-select.tsx'), 'utf8')
    expect(index).not.toContain("'./selection.js'")
    expect(index).toContain("'./multi-select.js'")
    expect(`${primitives}\n${formScope}`).not.toMatch(/\.ds-combobox\b/)
    expect(multiSelect).toContain('<DsFloatingLayer')
  })

  test('does not keep a dormant private toolbar overflow popup contract', () => {
    const toolbar = readFileSync(join(here, 'toolbar.tsx'), 'utf8')
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    expect(toolbar).not.toContain('overflowAfter')
    expect(primitives).not.toContain('.ds-toolbar__overflow-menu')
  })

  test('keeps the canonical script workbench on design-system controls', () => {
    const uiRoot = dirname(here)
    for (const file of [
      'SharedScriptTab.tsx',
      'ScriptEditor.tsx',
      'CommandForm.tsx',
      'command-form-actor.tsx',
      'command-form-control.tsx',
      'command-form-controls.tsx',
      'command-form-dialogue.tsx',
      'command-form-world.tsx',
    ]) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).not.toMatch(/<(?:button|input|select|textarea)\b/)
      expect(source, `${file} legacy control token`).not.toMatch(
        /className\s*=\s*["'][^"']*(?:\bin\b|\bbtn\b|\bmini\b|mini-txt|pv-btn)[^"']*["']/,
      )
    }
  })

  test('keeps the migrated object workspaces free of raw form primitives', () => {
    const uiRoot = dirname(here)
    const migratedWorkspaces = [
      'SkillTab.tsx',
      'EnemyTab.tsx',
      'PoisonTab.tsx',
      'BattleSimulatorWorkbench.tsx',
      'BattleFieldTab.tsx',
      'ActorMode.tsx',
      'ShopTab.tsx',
    ]

    for (const file of migratedWorkspaces) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).not.toMatch(/<(?:input|select|textarea|label)\b/)
    }
  })

  test('keeps every canonical catalog on the shared controls recipe', () => {
    const uiRoot = dirname(here)
    const catalogFiles = [
      'MapMode.tsx',
      'TilesetTab.tsx',
      'StampLibraryTab.tsx',
      'SharedScriptTab.tsx',
      'VarsTab.tsx',
      'EventLibTab.tsx',
      'ItemTab.tsx',
      'SkillTab.tsx',
      'EnemyTab.tsx',
      'EnemyTeamTab.tsx',
      'PoisonTab.tsx',
      'BattleFieldTab.tsx',
      'WorldSpriteLibrary.tsx',
      'BattleSpriteLibrary.tsx',
      'ImageTab.tsx',
      'AudioAssetWorkbench.tsx',
      'CutsceneTab.tsx',
      'VarsTab.tsx',
    ]

    for (const file of catalogFiles) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).toMatch(/<DsCatalogControls\b/)
      expect(source, file).not.toMatch(/<DsCatalogFilter\b/)
      expect(source, file).not.toMatch(/<DsListHeader\b/)
      expect(source, file).not.toMatch(/className=["']ds-catalog-filter["']/)
      expect(source, file).not.toMatch(/\bmap-search\b/)
      expect(source, file).not.toMatch(/type=["']search["']/)

      const start = source.indexOf('<DsCatalogControls')
      const lineStart = source.lastIndexOf('\n', start) + 1
      const indent = source.slice(lineStart, start)
      const closing = source
        .slice(start)
        .match(new RegExp(`^${indent.replace(/ /g, '\\s')}\\/>`, 'm'))
      expect(closing, `${file} DsCatalogControls closing boundary`).not.toBeNull()
      const controlsSource = source.slice(start, start + (closing?.index ?? 0) + closing![0].length)
      expect(controlsSource, `${file} raw catalog control`).not.toMatch(/<(?:input|select)\b/)
    }

    const ambienceSource = readFileSync(join(uiRoot, 'AmbienceTab.tsx'), 'utf8')
    expect(ambienceSource).toMatch(/<DsCatalogRow\b/)
    expect(ambienceSource).not.toMatch(/<DsCatalogFilter\b/)
    expect(ambienceSource).not.toMatch(/className=["']ds-catalog-filter["']/)
    expect(ambienceSource).not.toMatch(/type=["']search["']/)

    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    expect(recipes).toMatch(
      /\.ds-catalog-controls__body\s*\{[\s\S]*?width:\s*100%;[\s\S]*?min-width:\s*0;[\s\S]*?box-sizing:\s*border-box;[\s\S]*?padding:/,
    )
    expect(recipes).toMatch(
      /\.ds-catalog-controls__filters\s*\{[\s\S]*?grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*9rem\),\s*1fr\)\);/,
    )

    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(businessCss).not.toMatch(/\.map-search\b/)
    for (const selector of [
      'tileset-library-tools',
      'tileset-search-field',
      'tileset-search-icon',
      'tileset-category-filter',
      'stamp-library-tools',
      'stamp-search-field',
      'stamp-search-icon',
      'stamp-filter-grid',
      'battle-sprite-filter',
      'kind-filter',
      'kchip',
      'sprite-domain-switch',
      'music-library-tools',
      'music-search-field',
      'music-search-icon',
      'cutscene-search',
      'image-kind-tabs',
      'item-catalog-tools',
      'item-filter-chips',
    ])
      expect(businessCss, selector).not.toContain(`.${selector}`)
  })

  test('keeps flat catalogs on one shared fixed-chrome scroll workspace', () => {
    const uiRoot = dirname(here)
    const flatCatalogFiles = [
      'ShopTab.tsx',
      'AmbienceTab.tsx',
      'SharedScriptTab.tsx',
      'ItemTab.tsx',
      'SkillTab.tsx',
      'EnemyTab.tsx',
      'PoisonTab.tsx',
    ]
    const production = filesUnder(uiRoot).filter(
      (path) => path.endsWith('.tsx') && !path.endsWith('.test.tsx'),
    )

    for (const file of flatCatalogFiles) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).toMatch(/<DsCatalogWorkspace\b/)
      expect(source, file).toMatch(/<DsCatalogControls\b/)
      expect(source, file).not.toMatch(/\bsprite-list\b/)
      expect(source, file).not.toMatch(/data-ds-scroll-(?:scope|owner|axis)/)
    }
    expect(
      production.filter((path) => readFileSync(path, 'utf8').includes('<DsCatalogWorkspace')),
    ).toHaveLength(8)
    expect(production.filter((path) => /\bsprite-list\b/.test(readFileSync(path, 'utf8')))).toEqual(
      [],
    )

    const shop = readFileSync(join(uiRoot, 'ShopTab.tsx'), 'utf8')
    expect(shop).toMatch(/<DsObjectWorkspace\b[\s\S]*?as="main"/)
    expect(shop).not.toMatch(/className=["'][^"']*\bds-object-workspace(?:__content)?\b/)

    const recipesCss = readFileSync(join(here, 'recipes.css'), 'utf8')
    expect(recipesCss).toMatch(
      /\.ds-catalog-workspace\[data-ds-scroll-scope="catalog"\]\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?min-height:\s*0;[\s\S]*?flex-direction:\s*column;[\s\S]*?overflow:\s*hidden;/,
    )
    expect(recipesCss).toMatch(
      /\.ds-catalog-workspace__content\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?min-height:\s*0;[\s\S]*?flex:\s*1 1 auto;[\s\S]*?overflow:\s*auto;[\s\S]*?overscroll-behavior:\s*contain;[\s\S]*?scrollbar-gutter:\s*stable;/,
    )

    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    for (const selector of [
      'shop-catalog',
      'item-catalog-list',
      'ambience-library-outliner__list',
      'canonical-shared-script-outliner .shared-list',
    ]) {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')
      const body = businessCss.match(new RegExp(`\\.${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
      expect(body, selector).not.toMatch(
        /(?:^|;)\s*(?:display|flex|min-height|overflow(?:-[xy])?)\s*:/,
      )
    }
  })

  test('keeps every migrated inspector on the canonical shared tab contract', () => {
    const uiRoot = dirname(here)
    const migratedInspectors = [
      'AmbienceTab.tsx',
      'ItemTab.tsx',
      'MapMode.tsx',
      'WorldSpriteLibrary.tsx',
      'BattleSpriteLibrary.tsx',
      'SkillTab.tsx',
      'EnemyTab.tsx',
      'PoisonTab.tsx',
      'ImageTab.tsx',
      'AudioAssetWorkbench.tsx',
      'CutsceneTab.tsx',
      'ActorMode.tsx',
      'ShopTab.tsx',
      'TilesetTab.tsx',
      'StampLibraryTab.tsx',
      'App.tsx',
    ]

    for (const file of migratedInspectors) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).toMatch(/<DsInspectorTabs\b/)
      expect(source, `${file} private inspector key handler`).not.toMatch(
        /onInspectorTabKeyDown|inspectorTabRefs/,
      )
      expect(source, `${file} manual inspector tablist`).not.toMatch(
        /role=["']tablist["'][^>]*aria-label=["'][^"']*(?:检查器|右侧面板)/,
      )
      expect(source, `${file} manual inspector tab id`).not.toMatch(
        /id=(?:["'][^"']*inspector-tab-|\{`[^`]*inspector-tab-)/,
      )
      expect(source, `${file} count embedded in inspector tab label`).not.toMatch(
        /label:\s*`(?:引用|问题|诊断)\s+\$\{/,
      )
    }

    const allUiSource = filesUnder(uiRoot)
      .filter((path) => /\.(?:css|ts|tsx)$/.test(path))
      .map((path) => readFileSync(path, 'utf8'))
      .join('\n')
    expect(allUiSource).not.toMatch(
      /\.(?:item-inspector-tabs|map-inspector-tabs|battle-inspector-tabs)\b/,
    )
  })

  test('keeps top-level object lifecycle actions out of Inspector content', () => {
    const uiRoot = dirname(here)
    const legacyInspectorActions: Record<string, readonly string[]> = {
      'WorldSpriteLibrary.tsx': [
        '<DsInspectorSection title="资源操作">',
        '删除用途定义（保留源资源）',
        '删除未使用源资源',
      ],
      'BattleSpriteLibrary.tsx': [
        '<DsInspectorSection title="资源操作">',
        '删除用途（保留源文件）',
        '删除未使用源文件',
      ],
      'ImageTab.tsx': ['image-resource-actions'],
      'CutsceneTab.tsx': ['cutscene-actions-section'],
      'TilesetTab.tsx': ['tileset-danger-action'],
      'SharedScriptTab.tsx': ['canonical-shared-danger-zone'],
      'App.tsx': ['删除此实体', '删除此落点'],
    }

    for (const [file, markers] of Object.entries(legacyInspectorActions)) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      for (const marker of markers)
        expect(source, `${file} Inspector lifecycle marker: ${marker}`).not.toContain(marker)
    }

    const expectedOwners: Record<string, RegExp> = {
      'WorldSpriteLibrary.tsx': /headerActions=\{/,
      'BattleSpriteLibrary.tsx': /<DsObjectHero[\s\S]*?actions=\{/,
      'ImageTab.tsx': /<DsObjectHero[\s\S]*?actions=\{/,
      'CutsceneTab.tsx': /<DsObjectHero[\s\S]*?actions=\{/,
      'TilesetTab.tsx': /<TilesetPreview[\s\S]*?actions=\{/,
      'SharedScriptTab.tsx': /<DsObjectHero[\s\S]*?deleteSelectedScript/,
      'App.tsx': /className="scene-outline-row-actions"[\s\S]*?deleteEntity/,
    }
    for (const [file, owner] of Object.entries(expectedOwners))
      expect(readFileSync(join(uiRoot, file), 'utf8'), `${file} lifecycle owner`).toMatch(owner)
  })

  test('keeps media lifecycle editing and confirmation on the shared contract', () => {
    const uiRoot = dirname(here)
    const helper = readFileSync(join(uiRoot, 'MediaAssetLifecycle.tsx'), 'utf8')
    for (const component of [
      'DsField',
      'DsDraftTextInput',
      'DsDialog',
      'DsReadoutList',
      'DsReadoutRow',
    ])
      expect(helper, `MediaAssetLifecycle shared ${component}`).toContain(`<${component}`)
    expect(helper).not.toMatch(/<(?:input|label|button)\b/)

    const contracts = {
      'ImageTab.tsx': [/<DsCatalogRow\b/],
      'CutsceneTab.tsx': [
        /<DsCatalogGroupList\b/,
        /<DsCatalogGroupHeader\b/,
        /<DsCatalogRow\b/,
        /<DsCatalogGroupEmpty\b/,
      ],
    } as const
    for (const [file, requirements] of Object.entries(contracts)) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} object hero`).toMatch(/<DsObjectHero\b[\s\S]*?actions=\{/)
      expect(source, `${file} shared name editor`).toMatch(/<MediaAssetNameField\b/)
      expect(source, `${file} shared lifecycle dialog`).toMatch(/<MediaAssetConfirmDialog\b/)
      expect(source, `${file} no catalog lifecycle overflow`).not.toMatch(
        /<DsCatalogControls\b[\s\S]*?overflowActions=\{/,
      )
      expect(source, `${file} no native confirm`).not.toContain('window.confirm')
      for (const requirement of requirements) expect(source, file).toMatch(requirement)
    }

    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(businessCss).not.toMatch(/\.(?:cutscene-asset-row|cutscene-group-header)\b/)
  })

  test('keeps Inspector content on one shared section, property, choice, and action grammar', () => {
    const uiRoot = dirname(here)
    const explicitContentInspectors = [
      'ActorMode.tsx',
      'BattleSpriteLibrary.tsx',
      'ItemTab.tsx',
      'ShopTab.tsx',
      'WorldSpriteLibrary.tsx',
    ]

    for (const file of explicitContentInspectors) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} shared section`).toMatch(/<DsInspectorSection\b/)
    }

    for (const file of [
      'ActorMode.tsx',
      'BattleSpriteLibrary.tsx',
      'ItemTab.tsx',
      'ShopTab.tsx',
      'WorldSpriteLibrary.tsx',
    ]) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} shared property rows`).toMatch(/<DsPropertyGrid\b/)
      expect(source, `${file} shared property rows`).toMatch(/<DsPropertyRow\b/)
    }

    const productionSource = explicitContentInspectors
      .map((file) => readFileSync(join(uiRoot, file), 'utf8'))
      .join('\n')
    expect(productionSource).not.toMatch(
      /\b(?:actor-side-nav|battle-usage-switch|battle-new-usage-menu|item-inspector-section|shop-inspector-card|sprite-action-switch)\b/,
    )

    const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
    for (const selector of [
      'ds-inspector-choice-list',
      'ds-inspector-option-row',
      'ds-inspector-actions',
      'ds-inspector-inline-empty',
      'ds-inspector-readonly',
    ])
      expect(recipes, selector).toContain(`.${selector}`)

    expect(recipes).toMatch(
      /\.ds-property-row__value > :is\(\.ds-input, \.in, \.ds-check-label\)\s*\{[\s\S]*?width:\s*100%;[\s\S]*?min-width:\s*0;/,
    )

    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(businessCss).toContain('Canonical Inspector content bridge')
    expect(businessCss).toMatch(
      /:is\(\.inspector, \.scene-entity-inspector\) \.section\s*\{[\s\S]*?padding:\s*var\(--ds-space-6\);/,
    )
    expect(businessCss).not.toMatch(
      /:is\(\.inspector, \.scene-entity-inspector\)[^{}]*\.field\s*\{/,
    )
    expect(recipes).toMatch(
      /\[data-ds-inspector-host\] \.ds-property-row\s*\{[\s\S]*?grid-template-columns:\s*var\(--ds-inspector-property-label-track\) minmax\(0, 1fr\);/,
    )
    expect(businessCss).toMatch(
      /:is\(\.inspector, \.scene-entity-inspector\) :is\(\.tool, \.btn, \.mini-txt\)\s*\{[\s\S]*?min-height:\s*var\(--ds-control-height-compact\);/,
    )

    const pageAnimationEditor = readFileSync(join(uiRoot, 'EntityPageAnimationEditor.tsx'), 'utf8')
    for (const component of ['DsPropertyRow', 'DsCheckbox', 'DsDraftNumberInput', 'DsButton'])
      expect(pageAnimationEditor, `EntityPageAnimationEditor shared ${component}`).toContain(
        `<${component}`,
      )
    expect(pageAnimationEditor).not.toMatch(/<(?:button|label|input)\b/)
  })

  test('keeps all audited Inspector reference faces on the canonical panel, list, and row contract', () => {
    const uiRoot = dirname(here)
    const referenceFaces = [
      'App.tsx',
      'MapMode.tsx',
      'TilesetTab.tsx',
      'StampLibraryTab.tsx',
      'ActorMode.tsx',
      'ItemTab.tsx',
      'SkillTab.tsx',
      'EnemyTab.tsx',
      'EnemyTeamTab.tsx',
      'PoisonTab.tsx',
      'BattleFieldTab.tsx',
      'WorldSpriteLibrary.tsx',
      'BattleSpriteLibrary.tsx',
      'ImageTab.tsx',
      'AudioAssetWorkbench.tsx',
      'CutsceneTab.tsx',
    ]

    for (const file of referenceFaces) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} reference panel`).toMatch(/<DsReferencePanel\b/)
      expect(source, `${file} reference row`).toMatch(/<DsReferenceRow\b/)
      for (const row of source.match(/<DsReferenceRow\b[\s\S]*?\/>/g) ?? [])
        expect(row, `${file} disabled fake reference action`).not.toMatch(/\bdisabled\s*=/)
    }

    const productionSource = referenceFaces
      .map((file) => readFileSync(join(uiRoot, file), 'utf8'))
      .join('\n')
    expect(productionSource).not.toMatch(
      /\b(?:actor-reference-list|battle-data-reference-list|item-reference-card|tileset-removal-refs|stamp-usage-maps|sprite-reference-link|world-sprite-reference-link|music-reference-item|entry-reference-list|bf-reference-list|map-reference-list)\b/,
    )

    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(businessCss).not.toMatch(
      /\.(?:actor-reference-list|item-reference-card|tileset-removal-refs|stamp-usage-maps|sprite-reference-link|world-sprite-reference-link|music-reference-item|entry-reference-list|bf-reference-list|map-reference-list)\b/,
    )

    const vars = readFileSync(join(uiRoot, 'VarsTab.tsx'), 'utf8')
    expect(vars).toMatch(/<DsCatalogRow\b/)
    expect(vars).toMatch(/<DsObjectHero\b/)
    expect(vars).toMatch(/<DsReferencePanel\b/)
    expect(vars).not.toMatch(/\b(?:var-head|ref-row|className="rw)\b/)

    const recipes = readWorkbenchComponentSources()
    expect(recipes).not.toMatch(/from ['"]\.\.\/core\//)
    expect(recipes).not.toMatch(/EditorState|EditorLocation|collector|Command/)
  })

  test('keeps the ambience workbench on shared object, reference, and real-preview contracts', () => {
    const uiRoot = dirname(here)
    const source = readFileSync(join(uiRoot, 'AmbienceTab.tsx'), 'utf8')
    const preview = readFileSync(join(uiRoot, 'AmbienceScenePreview.tsx'), 'utf8')

    for (const component of [
      'DsCatalogRow',
      'DsObjectHero',
      'DsWorkbenchSection',
      'DsInspectorTabs',
      'DsReferencePanel',
      'DsReferenceRow',
    ])
      expect(source, `AmbienceTab shared ${component}`).toContain(`<${component}`)

    expect(source).not.toMatch(/<table\b|\bmusic-table\b|className=["'][^"']*\bin\b/)
    expect(source).not.toMatch(/mix-blend-mode|amb-preview-(?:base|tint)|保存氛围/)
    expect(preview).toMatch(/\brenderSceneFrame\b/)
    expect(preview).toMatch(/\bcompositeAmbienceTint\b/)
  })

  test('keeps all six diagnostic faces on the public diagnostic contract', () => {
    const uiRoot = dirname(here)
    const diagnosticFaces = [
      'ProjectWorkbenchTab.tsx',
      'CutsceneTab.tsx',
      'ImageTab.tsx',
      'AudioAssetWorkbench.tsx',
      'ItemTab.tsx',
      'StampPlacementInspector.tsx',
    ]

    for (const file of diagnosticFaces) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} diagnostic panel`).toMatch(/<DsDiagnosticPanel\b/)
      expect(source, `${file} diagnostic list`).toMatch(/<DsDiagnosticList\b/)
      expect(source, `${file} diagnostic row`).toMatch(/<DsDiagnosticRow\b/)
    }

    const recipes = readWorkbenchComponentSources()
    expect(recipes).not.toMatch(
      /ProjectIssue|MigrationDiagnostic|StampPlacementIssue|EditorLocation|AssetClosureIssue/,
    )
    expect(recipes.match(/function DsLocatorRowFrame\b/g)).toHaveLength(1)
    expect(recipes.match(/<DsLocatorRowFrame\b/g)).toHaveLength(2)
    expect(recipes).not.toMatch(/<DsReference(?:Panel|Row)[^>]*\bvariant=["']diagnostic["']/)
    const diagnosticRowSource = recipes.match(
      /export function DsDiagnosticRow\b[\s\S]*?export function DsDiagnosticList\b/,
    )?.[0]
    expect(diagnosticRowSource).not.toMatch(/role=["']alert["']/)

    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(businessCss).not.toMatch(
      /\.(?:project-issue|cutscene-diagnostic|item-diagnostic|stamp-placement-problems)\b/,
    )
    const projectWorkbench = readFileSync(join(uiRoot, 'ProjectWorkbenchTab.tsx'), 'utf8')
    expect(projectWorkbench).toMatch(/<DsCatalogGroupList\b/)
    expect(projectWorkbench).toMatch(/<DsCatalogGroupHeader\b/)
    expect(projectWorkbench).not.toMatch(/className=["']project-issue/)
    expect(businessCss).toMatch(/\.cf-err\b/)

    for (const file of ['ImageTab.tsx', 'CutsceneTab.tsx']) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} dedicated diagnostic tab`).toMatch(/id:\s*['"]diagnostics['"]/)
    }

    for (const file of ['AudioAssetWorkbench.tsx']) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, `${file} inline diagnostic`).toMatch(
        /id:\s*['"]references['"][\s\S]*?<DsReferencePanel\b[\s\S]*?<DsDiagnosticPanel\b/,
      )
      expect(source, `${file} diagnostic tab`).toMatch(/id:\s*['"]diagnostics['"]/)
      expect(source, `${file} closure issue is not cf-err`).not.toMatch(
        /selectedIssues\.map\([\s\S]{0,200}<div className=["']cf-err["']/,
      )
    }
  })

  test('keeps shared reference pickers on canonical form controls', () => {
    const uiRoot = dirname(here)
    const pickerContracts = [
      ['SoundPicker.tsx', /<DsSelect\b/, /<DsControlGroup\b/],
      ['MusicPicker.tsx', /<DsSelect\b/, /<DsControlGroup\b/],
      ['BattleSpritePicker.tsx', /<DsSelect\b/, /<DsControlGroup\b/],
      ['BattleFieldPicker.tsx', /<DsSelect\b/, /<DsControlGroup\b/],
      ['ImageAssetPicker.tsx', /<DsSelect\b/, /<DsControlGroup\b/],
      ['NamedIdPicker.tsx', /<DsSelect\b/, /\bsearchable\b/],
      ['FireEffectPreview.tsx', /<DsSelect\b/, /size="compact"/],
    ] as const

    for (const [file, ...requirements] of pickerContracts) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      for (const requirement of requirements) expect(source, file).toMatch(requirement)
      expect(source, file).not.toMatch(
        /className\s*=\s*["'][^"']*(?:\bin\b|linked-value-open|btn\s+mp-play)/,
      )
    }
  })

  test('keeps battle-sound columns separated from compact control actions', () => {
    const uiRoot = dirname(here)
    const actorMode = readFileSync(join(uiRoot, 'ActorMode.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const soundGrid = cssRuleBodies(businessCss, '.actor-sound-grid')[0]

    expect(actorMode).toContain('className="actor-sound-grid"')
    expect(actorMode).not.toContain('sound-field-list actor-sound-grid')
    expect(soundGrid).toBeDefined()
    expect(cssDeclaration(soundGrid ?? '', 'gap')).toBe('var(--ds-space-5) var(--ds-space-8)')
    expect(cssRuleBodies(businessCss, '.sound-field-list')).toHaveLength(0)
  })

  test('keeps actor battle appearance on the shared read-only idle preview', () => {
    const uiRoot = dirname(here)
    const actorMode = readFileSync(join(uiRoot, 'ActorMode.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const previewCall = actorMode.match(/<BattleSpriteInlinePreview[\s\S]*?\/>/)?.[0] ?? ''
    const binding =
      actorMode.match(/<div className="actor-battle-sprite-binding">[\s\S]*?<\/div>/)?.[0] ?? ''

    expect(actorMode).toContain('className="actor-battle-appearance-preview"')
    expect(binding).toContain('label="战斗精灵"')
    expect(binding).toContain("label: '战斗精灵'")
    expect(binding).not.toContain('size="compact"')
    expect(binding).toContain('onOpenDefinition={props.onOpenDefinition}')
    expect(binding).toContain('openActionLabel="在资源库编辑"')
    const bindingCss = cssRuleBodies(businessCss, '.actor-battle-sprite-binding')
    expect(cssDeclaration(bindingCss[0]!, 'padding')).toBe('var(--ds-space-6) var(--ds-space-7)')
    expect(cssDeclaration(bindingCss[0]!, 'border-bottom')).toBe('1px solid var(--line)')
    expect(cssDeclaration(bindingCss[0]!, 'background')).toContain('var(--panel2) 72%')
    expect(previewCall).toContain('expected="player-fighter"')
    expect(previewCall).not.toMatch(
      /showAllFrames|playAllFrames|onFrameSelect|onRawAppend|onRawReplace|onRawDelete|layout="library"/,
    )
  })

  test('keeps portrait authoring on the shared section, add-picker, field, and repeat-row contracts', () => {
    const uiRoot = dirname(here)
    const source = readFileSync(join(uiRoot, 'PortraitEditor.tsx'), 'utf8')
    expect(source).toMatch(/<DsWorkbenchSection\b/)
    expect(source).toMatch(/<DsAddPickerDialog\b/)
    expect(source).toMatch(/<DsRepeatRow\b/)
    expect(source).toMatch(/<DsDraftTextField\b/)
    expect(source).toMatch(/<DsIconButton\b[\s\S]*?icon="delete"/)
    expect(source).not.toMatch(
      /className="section portrait-editor"|className="pt-row"|className="pt-name"/,
    )
  })

  test('keeps the shared-script center on the public workspace and section surfaces', () => {
    const uiRoot = dirname(here)
    const sharedScript = readFileSync(join(uiRoot, 'SharedScriptTab.tsx'), 'utf8')
    const scriptEditor = readFileSync(join(uiRoot, 'ScriptEditor.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')

    expect(sharedScript).toMatch(/<DsObjectWorkspace\b[\s\S]*?presentation="workbench"/)
    expect(scriptEditor).toMatch(/presentation === 'workbench'[\s\S]*?<DsWorkbenchSection\b/)
    expect(businessCss).not.toContain('.canonical-shared-script-editor-scroll')
    expect(cssRuleBodies(businessCss, '.canvas-wrap.data-body.shared-script-main')).toHaveLength(0)
    const embeddedEditor = cssRuleBodies(businessCss, '.canonical-script-editor--embedded')
    expect(embeddedEditor).toHaveLength(1)
    expect(cssDeclaration(embeddedEditor[0]!, 'grid-template-rows')).toBe('minmax(0, 1fr)')
  })

  test('keeps canonical command rows centered and branch metadata readable', () => {
    const uiRoot = dirname(here)
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const commandRow = cssRuleBodies(businessCss, '.canonical-script-tree .cmd-row')
    const commandRowHeight = cssRuleBodies(
      businessCss,
      '.canonical-script-tree .ds-reorder-item[data-layout="inline"] > .ds-reorder-item__content > .cmd-row',
    )
    const childHeader = cssRuleBodies(businessCss, '.canonical-command-child__header')
    const childLabel = cssRuleBodies(businessCss, '.canonical-command-child__label')
    const childCount = cssRuleBodies(businessCss, '.canonical-command-child__count')

    expect(commandRow).toHaveLength(1)
    expect(cssDeclaration(commandRow[0]!, 'align-items')).toBe('center')
    expect(commandRowHeight).toHaveLength(1)
    expect(cssDeclaration(commandRowHeight[0]!, 'min-block-size')).toBe(
      'calc(var(--ds-hit-target-compact) + var(--ds-space-5))',
    )
    expect(childHeader).toHaveLength(1)
    expect(cssDeclaration(childHeader[0]!, 'align-items')).toBe('center')
    expect(childLabel).toHaveLength(1)
    expect(cssDeclaration(childLabel[0]!, 'font')).toBe('var(--ds-font-title-sm)')
    expect(childCount).toHaveLength(1)
    expect(cssDeclaration(childCount[0]!, 'font')).toBe('var(--ds-font-caption)')
  })

  test('keeps cutscene groups separated from their list bodies without a redundant search', () => {
    const uiRoot = dirname(here)
    const cutscene = readFileSync(join(uiRoot, 'CutsceneTab.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const groupHeader = cssRuleBodies(
      businessCss,
      '.cutscene-library-section > .ds-catalog-group-header',
    )
    const assetList = cssRuleBodies(businessCss, '.cutscene-asset-list')

    expect(cutscene).not.toContain("const [filter, setFilter] = useState('')")
    expect(cutscene).not.toContain("'aria-label': '搜索过场资源'")
    expect(groupHeader).toHaveLength(1)
    expect(cssDeclaration(groupHeader[0]!, 'border-bottom')).toBe(
      '1px solid var(--ds-border-subtle)',
    )
    expect(cssDeclaration(groupHeader[0]!, 'background')).toContain('var(--ds-surface-raised)')
    expect(cssDeclaration(assetList[0]!, 'padding-block')).toBe('var(--ds-space-2)')
  })

  test('keeps workbench content inset semantic and edge-to-edge list consumers flush', () => {
    const uiRoot = dirname(here)
    const workbench = readFileSync(join(here, 'workbench.tsx'), 'utf8')
    const recipeCss = readFileSync(join(here, 'recipes.css'), 'utf8')
    const shop = readFileSync(join(uiRoot, 'ShopTab.tsx'), 'utf8')
    const scriptEditor = readFileSync(join(uiRoot, 'ScriptEditor.tsx'), 'utf8')
    const businessCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    const listContent = cssRuleBodies(
      recipeCss,
      '.ds-workbench-section__content[data-content-layout="list"]',
    )

    expect(workbench).toContain("contentLayout?: 'form' | 'list'")
    expect(listContent).toHaveLength(1)
    expect(cssDeclaration(listContent[0]!, 'padding')).toBe('0')
    expect(cssDeclaration(listContent[0]!, 'gap')).toBe('0')
    expect(shop).toMatch(/<DsWorkbenchSection\b[\s\S]*?contentLayout="list"/)
    expect(shop).toMatch(
      /<DsIconButton\b[\s\S]*?label={`下架 \${itemName}`}[\s\S]*?icon="delete"[\s\S]*?variant="danger"/,
    )
    expect(scriptEditor).toMatch(/<DsWorkbenchSection\b[^>]*contentLayout="list"/)
    for (const selector of [
      '.shop-stock-card',
      '.shop-card-head',
      '.shop-stock-remove:hover:not(:disabled)',
      '.shop-stock-actions .mini',
    ]) {
      expect(cssRuleBodies(businessCss, selector), selector).toHaveLength(0)
    }
  })

  test('keeps section-grid menu groups subordinate to their page links', () => {
    const primitives = readFileSync(join(here, 'primitives.css'), 'utf8')
    const designLab = readFileSync(join(here, '../../design-lab/DesignLab.tsx'), 'utf8')
    const sectionFlow = cssRuleBodies(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] > .ds-menu-group-flow',
    )
    const sectionGroup = cssRuleBodies(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] .ds-menu-group',
    )
    const narrowFlow = cssRuleBodies(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] > .ds-menu-group-flow',
      '@media (max-width: 559px)',
    )
    const sectionTitle = cssRuleBodies(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] .ds-menu-section-title',
    )
    const pageItem = cssRuleBodies(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] .ds-menu-item',
    )
    const currentPage = cssRuleBodies(
      primitives,
      '.ds-menu-popover[data-layout="section-grid"] .ds-menu-item[aria-current="page"]',
    )

    expect(sectionFlow).toHaveLength(1)
    expect(cssDeclaration(sectionFlow[0]!, 'column-count')).toBe('2')
    expect(cssDeclaration(sectionFlow[0]!, 'column-fill')).toBe('balance')
    expect(cssDeclaration(sectionFlow[0]!, 'column-gap')).toBe('var(--ds-space-5)')
    expect(sectionGroup).toHaveLength(1)
    expect(cssDeclaration(sectionGroup[0]!, 'margin-block-end')).toBe('var(--ds-space-3)')
    expect(cssDeclaration(sectionGroup[0]!, 'break-inside')).toBe('avoid')
    expect(narrowFlow).toHaveLength(1)
    expect(cssDeclaration(narrowFlow[0]!, 'column-count')).toBe('1')
    expect(sectionTitle).toHaveLength(1)
    expect(cssDeclaration(sectionTitle[0]!, 'color')).toBe('var(--ds-text-muted)')
    expect(cssDeclaration(sectionTitle[0]!, 'font')).toBe('var(--ds-font-caption)')
    expect(cssDeclaration(sectionTitle[0]!, 'letter-spacing')).toBe('0.04em')
    expect(pageItem).toHaveLength(1)
    expect(cssDeclaration(pageItem[0]!, 'color')).toBe('var(--ds-text-primary)')
    expect(cssDeclaration(pageItem[0]!, 'font')).toBe('var(--ds-font-title-sm)')
    expect(currentPage).toHaveLength(1)
    expect(cssDeclaration(currentPage[0]!, 'color')).toBe('var(--ds-action-primary)')
    expect(cssDeclaration(currentPage[0]!, 'font-weight')).toBe('700')
    expect(designLab).toContain("layout: 'section-grid'")
    expect(designLab).toContain("section: '战斗'")
  })

  test('keeps standalone sequence markers on the shared sequence index', () => {
    const uiRoot = dirname(here)
    const contracts = [
      ['ShopTab.tsx', 'shop-stock-order'],
      ['ProjectWorkbenchTab.tsx', 'project-party-index|project-flow-number'],
      ['CasualtyEditor.tsx', 'casualty-branch-index'],
      ['BattleSpriteLibrary.tsx', 'battle-action-stage-number'],
      ['PoisonTab.tsx', 'poison-tick-index'],
    ] as const

    for (const [file, legacyPattern] of contracts) {
      const source = readFileSync(join(uiRoot, file), 'utf8')
      expect(source, file).toMatch(/<DsSequenceIndex\b/)
      expect(source, file).not.toMatch(new RegExp(legacyPattern))
    }

    const css = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(css).not.toMatch(
      /\.(?:shop-stock-order|project-party-index|project-flow-number|stamp-slot-order|casualty-branch-index|battle-action-stage-number)\b/,
    )

    const recipesCss = readFileSync(join(uiRoot, 'design-system/recipes.css'), 'utf8')
    const sequenceRule = recipesCss.match(/\.ds-sequence-index\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(sequenceRule).toContain('min-width: var(--ds-control-height-compact)')
    expect(sequenceRule).toContain('height: var(--ds-control-height-compact)')
    expect(sequenceRule).toContain('border-radius: 999px')
    expect(sequenceRule).toContain('font: var(--ds-font-body)')
  })

  test('business styles may lay out shared controls but cannot reskin them', () => {
    const css = readFileSync(join(dirname(here), 'editor.css'), 'utf8')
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

    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const declarations = (match[2] ?? '')
        .split(';')
        .map((declaration) => declaration.trim())
        .filter(Boolean)

      for (const selector of (match[1] ?? '').split(',')) {
        const selectorWithoutExclusions = selector.replace(/:not\([^)]*\)/g, '')
        const targetsSharedControl = protectedSelectors.some((token) =>
          selectorWithoutExclusions.includes(token),
        )
        if (!targetsSharedControl) continue

        for (const declaration of declarations) {
          const property = declaration.split(':', 1)[0]?.trim()
          expect(
            forbiddenProperties.has(property),
            `${selector.trim()} must not set ${property}`,
          ).toBe(false)
        }
      }
    }
  })

  test('script editor summary styles do not leak into the shared add-command button label', () => {
    const css = readFileSync(join(dirname(here), 'editor.css'), 'utf8')
    const scriptTree = readFileSync(join(dirname(here), 'ScriptTree.tsx'), 'utf8')

    expect(css).not.toMatch(/\.canonical-script-editor-heading\s+span\s*\{/)
    expect(css).toMatch(/\.canonical-script-editor-summary\s*\{[^}]*color:\s*var\(--dim\)/s)
    expect(css).not.toMatch(/\.canonical-script-empty-add\s*\{[^}]*(?:border|background|color):/s)
    expect(scriptTree).not.toMatch(/className="tool scene-entry-add"/)
    expect(scriptTree).toMatch(/<DsButton[\s\S]*?className="scene-entry-add"/)
  })

  test('keeps retired button-style families out of production pages', () => {
    const uiRoot = dirname(here)
    const sources = filesUnder(uiRoot).filter(
      (path) =>
        path.endsWith('.tsx') && !path.endsWith('.test.tsx') && !path.includes('/design-system/'),
    )
    const ceilings = {
      in: 0,
      tool: 0,
      btn: 0,
      mini: 0,
      'mini-txt': 0,
      'pv-btn': 0,
      'item-action-button': 0,
      'mini-icon': 0,
      'media-zoom-controls': 0,
    } as const

    for (const [token, ceiling] of Object.entries(ceilings)) {
      let count = 0
      const tokenPattern = new RegExp(`(?<![\\w-])${token.replace('-', '\\-')}(?![\\w-])`, 'g')
      for (const path of sources) {
        const source = readFileSync(path, 'utf8')
        const classNames =
          source.match(/className\s*=\s*(?:"[^"]*"|'[^']*'|\{`[\s\S]*?`\}|\{"[^"]*"\})/g) ?? []
        for (const className of classNames) count += className.match(tokenPattern)?.length ?? 0
      }
      expect(count, `${token} legacy class occurrences`).toBe(ceiling)
    }
  })

  test('keeps every ItemUseEffectEditor action on shared button controls', () => {
    const source = readFileSync(join(dirname(here), 'ItemUseEffectEditor.tsx'), 'utf8')

    expect(source).toMatch(/import\s*\{[^}]*DsButton[^}]*\}/s)
    expect(source).toMatch(/<DsButton\b/)
    expect(source).not.toMatch(/<button\b/)
    expect(source).not.toMatch(/\bitem-action-button\b/)
    expect(source).not.toMatch(/className\s*=\s*["'][^"']*\bmini\b/)
  })

  test('keeps status values on the extracted module without a controls cycle', () => {
    const status = readFileSync(join(here, 'status-values.tsx'), 'utf8')
    const controls = readFileSync(join(here, 'controls.tsx'), 'utf8')
    const index = readFileSync(join(here, 'index.ts'), 'utf8')
    expect(status).toMatch(/export type DsTagTone/)
    expect(status).toMatch(/export function DsTag\b/)
    expect(status).toMatch(/export function DsReadonlyValue\b/)
    expect(status).not.toMatch(/from ['"]\.\/controls/)
    expect(controls).toMatch(/export type \{ DsTagTone \} from ['"]\.\/status-values\.js['"]/)
    expect(controls).toMatch(
      /export \{ DsReadonlyValue, DsTag \} from ['"]\.\/status-values\.js['"]/,
    )
    expect(controls).not.toMatch(/export function DsTag\b/)
    expect(controls).not.toMatch(/export function DsReadonlyValue\b/)
    expect(index).toMatch(/export \* from ['"]\.\/controls\.js['"]/)
    expect(index).not.toMatch(/status-values/)
  })

  test('keeps MapStampPalette chrome on shared controls without catalog-shell creep', () => {
    const source = readFileSync(join(dirname(here), 'MapStampPalette.tsx'), 'utf8')
    expect(source).toMatch(
      /import\s*\{[^}]*DsButton[^}]*DsSelect[^}]*DsTextInput[^}]*\}\s*from ['"]\.\/design-system\/index\.js['"]/s,
    )
    expect(source).not.toMatch(/<(?:input|select)\b/)
    expect(source).not.toMatch(/className\s*=\s*["'][^"']*(?:^|\s)(?:in|mini)(?:\s|$)/m)
    expect(source.match(/<DsPressable\b/g)).toHaveLength(1)
    expect(source).toMatch(/<DsPressable[\s\S]*?className=\{`map-stamp-card/)
    expect(source).not.toMatch(/<(?:DsCatalogControls|DsListHeader)\b/)
  })

  test('keeps the audited action families on shared controls', () => {
    const uiRoot = dirname(here)
    const contracts = [
      {
        file: 'ItemTab.tsx',
        required: [/<DsButton\b/, /<EffectEditorCard\b/],
        forbidden: [/\bitem-action-button\b/, /className\s*=\s*["'][^"']*\bmini\b/],
      },
      {
        file: 'EnemyTab.tsx',
        required: [/<DsButton\b/, /<EnemyAiRuleRow\b/],
        forbidden: [/\bpv-btn\b/, /\bcmd-ops\b/],
      },
      {
        file: 'EnemyAiRuleRow.tsx',
        required: [/<DsIconButton\b/, /<DsActionGroup\b/],
        forbidden: [/\bpv-btn\b/, /\bcmd-ops\b/],
      },
      {
        file: 'PoisonTab.tsx',
        required: [/<DsButton\b/, /<DsIconButton\b/],
        forbidden: [/className\s*=\s*["'][^"']*\b(?:tool|mini)\b/],
      },
      {
        file: 'EnemyAnimPreview.tsx',
        required: [/<DsButton\b/, /<DsTag\b/],
        forbidden: [/\bpv-btn\b/, /\bmini-txt\b/],
      },
      {
        file: 'PreviewCanvas.tsx',
        required: [/<DsToolbar\b/, /<DsSelect\b/, /<DsButton\b/],
        forbidden: [/\bpv-btn\b/, /\bpv-speed\b/, /\bmini-txt\b/],
      },
      {
        file: 'SpriteFrameWorkbench.tsx',
        required: [/<DsButton\b/, /<DsIconButton\b/],
        forbidden: [/className\s*=\s*["'][^"']*\b(?:tool|mini)\b/],
      },
      {
        file: 'ImageTab.tsx',
        required: [/<ImageWorkspacePreview\b/],
        forbidden: [/media-zoom-controls/],
      },
      {
        file: 'ImageWorkspacePreview.tsx',
        required: [/<DsZoomToolbar\b/],
        forbidden: [/media-zoom-controls/],
      },
      {
        file: 'FrameAnimationEditor.tsx',
        required: [
          /<DsZoomToolbar\b/,
          /const TIMELINE_ITEM_WIDTH = 78/,
          /draggable=\{!busy\}/,
          /\{visible\.map\(\(index\) =>/,
        ],
        forbidden: [
          /media-zoom-controls/,
          /DsReorder(?:Collection|Item|MoveButton)/,
          /fa-frame-(?:position|select|placeholder|actions)/,
        ],
      },
      {
        file: 'SceneScriptWorkspace.tsx',
        required: [/<DsTabs\b/],
        forbidden: [/\bmini-txt\b/],
      },
    ]

    for (const contract of contracts) {
      const source = readFileSync(join(uiRoot, contract.file), 'utf8')
      for (const pattern of contract.required) expect(source, contract.file).toMatch(pattern)
      for (const pattern of contract.forbidden) expect(source, contract.file).not.toMatch(pattern)
    }
    const frameCss = readFileSync(join(uiRoot, 'editor.css'), 'utf8')
    expect(cssDeclaration(cssRuleBodies(frameCss, '.fa-track')[0]!, 'height')).toBe('86px')
    const frame = cssRuleBodies(frameCss, '.fa-frame')[0]!
    expect(cssDeclaration(frame, 'grid-template-rows')).toBe('56px 16px')
    expect(cssDeclaration(frame, 'width')).toBe('72px')
    expect(cssDeclaration(frame, 'height')).toBe('76px')
    expect(cssRuleBodies(frameCss, '.fa-frame-actions')).toHaveLength(0)
    const effectCard = readFileSync(join(uiRoot, 'EffectEditorCard.tsx'), 'utf8')
    expect(effectCard).toMatch(/<DsIconButton\b/)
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
    for (const alias of aliases) {
      const match = css.match(
        new RegExp(`${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*var\\((--ds-[^)]+)\\)`),
      )
      expect(match, `${alias} must map directly to a semantic token`).not.toBeNull()
      expect(css).toMatch(
        new RegExp(`${match?.[1]?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*[^;]+;`),
      )
    }
  })

  test('does not import editor business core, content or reforge', () => {
    const sources = filesUnder(here).filter(
      (path) => /\.(ts|tsx)$/.test(path) && !path.endsWith('.test.ts'),
    )
    for (const path of sources) {
      const source = readFileSync(path, 'utf8')
      expect(source, path).not.toMatch(
        /from ['"](?:@type-pal\/(?:content|reforge)|\.\.\/\.\.\/core)/,
      )
    }
  })

  test('centralizes literal colors in tokens.css', () => {
    for (const path of filesUnder(here).filter((candidate) => candidate.endsWith('.css'))) {
      if (path.endsWith('tokens.css')) continue
      const source = readFileSync(path, 'utf8')
      expect(source, path).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    }
  })

  test('keeps list-header action markup inside the shared component', () => {
    const uiRoot = dirname(here)
    const listHeader = readFileSync(join(here, 'list-header.tsx'), 'utf8')
    expect(listHeader).toMatch(/ds-list-header__(?:action|menu)/)
    const sources = filesUnder(uiRoot).filter(
      (path) =>
        path.endsWith('.tsx') &&
        !path.endsWith('.test.tsx') &&
        !path.endsWith('design-system/controls.tsx') &&
        !path.endsWith('design-system/list-header.tsx'),
    )
    for (const path of sources) {
      const source = readFileSync(path, 'utf8')
      expect(source, path).not.toMatch(/ds-list-header__(?:action|menu)/)
      expect(source, path).not.toMatch(/catalog-action-menu/)
    }
  })

  test('keeps object-header status pills on the shared tag primitive', () => {
    const uiRoot = dirname(here)
    const sources = filesUnder(uiRoot).filter(
      (path) =>
        /\.(?:css|tsx)$/.test(path) &&
        !path.endsWith('.test.tsx') &&
        !path.includes('/design-system/'),
    )
    for (const path of sources) {
      const source = readFileSync(path, 'utf8')
      expect(source, path).not.toContain('sprite-resource-frame-count')
    }
  })

  test('keeps the stamp content draft outside persistent map and session state', () => {
    const uiRoot = dirname(here)
    const surface = readFileSync(join(uiRoot, 'StampContentEditor.tsx'), 'utf8')
    const draft = readFileSync(join(uiRoot, '../core/stamp-draft.ts'), 'utf8')
    for (const [name, source] of [
      ['StampContentEditor.tsx', surface],
      ['stamp-draft.ts', draft],
    ] as const) {
      expect(source, name).not.toMatch(/\b(?:EditSession|MapMode|MapIndexV1|ProjectMap)\b/)
      expect(source, name).not.toMatch(/\bsession\.(?:dispatch|getState|ensureMapLoaded)\b/)
    }
    expect(surface).toMatch(/<IsometricEditorCanvas\b/)
    expect(surface).toMatch(/canonicalizeStampDraft/)
  })

  test('keeps map and stamp inspector properties on one compact row recipe', () => {
    const uiRoot = dirname(here)
    const mapMode = readFileSync(join(uiRoot, 'MapMode.tsx'), 'utf8')
    const stampEditor = readFileSync(join(uiRoot, 'StampContentEditor.tsx'), 'utf8')
    const recipesCss = readFileSync(join(uiRoot, 'design-system/recipes.css'), 'utf8')
    expect(mapMode).toMatch(/className="map-properties-section" data-ds-density="compact"/)
    expect(mapMode).toContain('<DsPropertyGrid>')
    expect(stampEditor).toContain('<DsPropertyGrid>')
    expect(stampEditor).not.toContain('stamp-template-facts')
    expect(recipesCss).toMatch(
      /\.ds-property-row\s*\{[\s\S]*?min-height:\s*var\(--ds-control-height-compact\);[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\);[\s\S]*?\[data-ds-inspector-host\] \.ds-property-row\s*\{[\s\S]*?grid-template-columns:\s*var\(--ds-inspector-property-label-track\) minmax\(0, 1fr\);/,
    )
  })

  test('uses 项目 as the single product term for editor projects', () => {
    const srcRoot = dirname(dirname(here))
    const sources = filesUnder(srcRoot).filter(
      (path) =>
        (path.endsWith('.ts') || path.endsWith('.tsx')) &&
        !path.endsWith('.test.ts') &&
        !path.endsWith('.test.tsx'),
    )

    for (const path of sources) {
      expect(readFileSync(path, 'utf8'), path).not.toContain('工程')
    }
  })

  test('keeps editor authoring on the current command dialect without a lifecycle side editor', () => {
    const srcRoot = dirname(dirname(here))
    const production = filesUnder(srcRoot).filter(
      (path) =>
        (path.endsWith('.ts') || path.endsWith('.tsx')) &&
        !path.endsWith('.test.ts') &&
        !path.endsWith('.test.tsx'),
    )
    const source = production.map((path) => readFileSync(path, 'utf8')).join('\n')

    expect(
      production.some(
        (path) =>
          path.endsWith('/core/lifecycle-command-editor.ts') ||
          path.endsWith('/ui/LifecycleCommandPanel.tsx'),
      ),
    ).toBe(false)
    expect(source).not.toMatch(/\bLifecycleCommandPanel\b|lifecycle-command-editor/)
    expect(source).not.toMatch(/\bBaseAuthorCommand\b/)
  })
})
