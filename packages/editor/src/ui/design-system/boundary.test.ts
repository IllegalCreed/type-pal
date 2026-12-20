import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import ts from 'typescript'
import { expect, test } from 'vitest'
import { jsxAttribute } from '../../../scripts/design-system-audit-ast.mjs'
import {
  elements,
  expectStyle,
  here,
  matchingRules,
  readUi,
} from '../__tests__/control-boundary.js'
import { recursiveFiles as filesUnder, uiPath, uiRoot } from '../__tests__/field-layout-source.js'
import { cssRules } from '../__tests__/field-track-css.js'

const actionLabelEllipsis = /(?:…|\.\.\.)\s*$/

function propertyName(node: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) return node.text
  return undefined
}

function isActionTag(tagName: string): boolean {
  return (
    tagName === 'button' ||
    tagName.endsWith('Button') ||
    tagName === 'DsPressable' ||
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

test('forbids decorative ellipses at the end of action labels', () => {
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
      path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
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

      if (ts.isJsxElement(node) && isActionTag(node.openingElement.tagName.getText())) {
        for (const child of node.children) {
          for (const text of staticTexts(child)) record(text.node, text.value)
        }
      }
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        isActionTag(node.tagName.getText())
      ) {
        const label = jsxAttribute(node, 'label')?.initializer
        if (label) for (const text of staticTexts(label)) record(text.node, text.value)
      }

      ts.forEachChild(node, visit)
    }

    visit(source)
  }

  expect(violations).toEqual([])
})

test('keeps the scene shell checkboxes on the shared component', () => {
  for (const file of ['App.tsx', 'MapMode.tsx', 'StampTemplateDialog.tsx']) {
    const source = readUi(file)
    expect(source, file).toMatch(/<DsCheckbox\b/)
    expect(source, file).not.toMatch(/\btype\s*=\s*["']checkbox["']/)
  }
})

test('item capability switches retain their identity when turned on', () => {
  const toggles = elements('ItemTab.tsx', 'DsSwitch').filter(
    (node) =>
      jsxAttribute(node, 'className')?.initializer?.getText() === '"item-capability-toggle"',
  )
  expect(toggles.map((node) => jsxAttribute(node, 'label')?.initializer?.getText())).toEqual([
    '"启用装备能力"',
    '"启用使用能力"',
    '"启用投掷能力"',
  ])
  expect(readUi('ItemTab.tsx')).not.toMatch(/label=\{[^}]*\?\s*['"]已启用['"]/)
})
test('keeps all control tooltips on the shared portal layer instead of business positioning', () => {
  const controls = readFileSync(join(here, 'controls.tsx'), 'utf8')
  const helpTips = readFileSync(join(here, 'help-tips.tsx'), 'utf8')
  const floatingLayer = readFileSync(join(here, 'floating-layer.tsx'), 'utf8')
  const businessCss = readUi('editor.css')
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

test('every legacy checkbox bridge selector excludes the shared label and switch families', () => {
  const selectors = cssRules(readUi('design-system/form-scope.css'))
    .map((rule) => rule.selector)
    .filter((selector) => selector.includes('input[type="checkbox"]'))
  expect(selectors.length).toBeGreaterThan(0)
  for (const selector of selectors) {
    expect(selector).not.toMatch(
      /input\[type="checkbox"\](?!:not\(\.ds-check-control\):not\(\[role="switch"\]\))/,
    )
    if (selector.includes('label') && selector.includes(':has(')) {
      for (const label of ['.ds-check-label', '.ds-radio-label', '.ds-switch-label'])
        expect(selector).toContain(`:not(${label})`)
    }
  }
})

test('business pages use shared controls and keep raw label counts local to their owners', () => {
  const rawLabels: Record<string, number> = {}
  for (const path of filesUnder(uiRoot)) {
    if (!path.endsWith('.tsx') || path.endsWith('.test.tsx') || path.includes('/design-system/'))
      continue
    const page = uiPath(path)
    for (const tag of ['button', 'input', 'select', 'textarea'])
      expect(elements(page, tag).length, `${page} <${tag}>`).toBe(0)
    const count = elements(page, 'label').length
    if (count) rawLabels[page] = count
  }
  expect(rawLabels).toEqual({
    'App.tsx': 9,
    'BattleSpriteLibrary.tsx': 2,
    'CasualtyEditor.tsx': 2,
    'ItemTab.tsx': 3,
    'ScriptEditor.tsx': 4,
    'SharedScriptTab.tsx': 2,
    'StampTemplateDialog.tsx': 3,
    'command-form-controls.tsx': 1,
  })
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
  const toolbar = readUi('IsometricEditorToolbar.tsx')
  const item = readUi('ItemTab.tsx')
  const map = readUi('MapMode.tsx')
  const editorCss = readUi('editor.css')

  expect(toolbar).toContain('aria-haspopup="listbox"')
  expect(toolbar).toContain('<DsFloatingLayer')
  expect(toolbar).not.toMatch(/document\.addEventListener\(\s*['"]pointerdown['"]/)
  expectStyle(editorCss, '.map-tool-option-layer', { position: 'fixed' })
  const tray = matchingRules(editorCss, '.map-tool-option-tray')
  expect(tray.length).toBeGreaterThan(0)
  for (const rule of tray)
    for (const { property, value } of rule.declarations)
      if (property === 'position') expect(value).not.toMatch(/^(?:absolute|fixed)/)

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
    const source = readUi(file)
    expect(source, file).not.toMatch(/<(?:button|input|select|textarea)\b/)
    expect(source, `${file} legacy control token`).not.toMatch(
      /className\s*=\s*["'][^"']*(?:\bin\b|\bbtn\b|\bmini\b|mini-txt|pv-btn)[^"']*["']/,
    )
  }
})

test('keeps the migrated object workspaces free of raw form primitives', () => {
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
    const source = readUi(file)
    expect(source, file).not.toMatch(/<(?:input|select|textarea|label)\b/)
  }
})

test('keeps every ItemUseEffectEditor action on shared button controls', () => {
  const source = readUi('ItemUseEffectEditor.tsx')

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
  expect(controls).toMatch(/export \{ DsReadonlyValue, DsTag \} from ['"]\.\/status-values\.js['"]/)
  expect(controls).not.toMatch(/export function DsTag\b/)
  expect(controls).not.toMatch(/export function DsReadonlyValue\b/)
  expect(index).toMatch(/export \* from ['"]\.\/controls\.js['"]/)
  expect(index).not.toMatch(/status-values/)
})

test('keeps MapStampPalette chrome on shared controls without catalog-shell creep', () => {
  const source = readUi('MapStampPalette.tsx')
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
    const source = readUi(contract.file)
    for (const pattern of contract.required) expect(source, contract.file).toMatch(pattern)
    for (const pattern of contract.forbidden) expect(source, contract.file).not.toMatch(pattern)
  }
  const frameCss = readUi('editor.css')
  expectStyle(frameCss, '.fa-track', { height: '86px' })
  expectStyle(frameCss, '.fa-frame', {
    'grid-template-rows': '56px 16px',
    width: '72px',
    height: '76px',
  })
  expect(matchingRules(frameCss, '.fa-frame-actions')).toHaveLength(0)
  const effectCard = readUi('EffectEditorCard.tsx')
  expect(effectCard).toMatch(/<DsIconButton\b/)
})

test('does not import editor business core, content or reforge', () => {
  const sources = filesUnder(here).filter(
    (path) => /\.(ts|tsx)$/.test(path) && !path.endsWith('.test.ts'),
  )
  for (const path of sources) {
    const source = readFileSync(path, 'utf8')
    expect(source, path).not.toMatch(/from ['"](?:@type-pal\/(?:content|reforge)|\.\.\/\.\.\/core)/)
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
