import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { jsxAttribute } from '../../../scripts/design-system-audit-ast.mjs'
import { required } from '../__tests__/adoption-registry.js'
import {
  elements,
  expectStyle,
  here,
  readUi,
  singleOpening,
} from '../__tests__/control-boundary.js'
import { recursiveFiles as filesUnder, uiRoot } from '../__tests__/field-layout-source.js'
import { cssRules } from '../__tests__/field-track-css.js'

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

test('keeps every migrated inspector on the canonical shared tab contract', () => {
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
    const source = readUi(file)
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
    const source = readUi(file)
    for (const marker of markers)
      expect(source, `${file} Inspector lifecycle marker: ${marker}`).not.toContain(marker)
  }

  for (const [page, tag, property] of [
    ['WorldSpriteLibrary.tsx', 'SpriteResourceViewer', 'headerActions'],
    ['BattleSpriteLibrary.tsx', 'DsObjectHero', 'actions'],
    ['ImageTab.tsx', 'DsObjectHero', 'actions'],
    ['CutsceneTab.tsx', 'DsObjectHero', 'actions'],
    ['TilesetTab.tsx', 'TilesetPreview', 'actions'],
    ['SharedScriptTab.tsx', 'DsObjectHero', 'actions'],
  ] as const) {
    const action = required(jsxAttribute(singleOpening(page, tag), property), page)
    expect(action.initializer, page).toBeDefined()
    if (page === 'SharedScriptTab.tsx') expect(action.getText()).toContain('deleteSelectedScript')
  }
  const actions = elements('App.tsx', 'span').filter(
    (node) =>
      jsxAttribute(node, 'className')?.initializer?.getText() === '"scene-outline-row-actions"',
  )
  expect(actions.some((node) => node.parent.getText().includes('deleteEntity('))).toBe(true)
})

test('keeps media lifecycle editing and confirmation on the shared contract', () => {
  const helper = readUi('MediaAssetLifecycle.tsx')
  for (const component of [
    'DsField',
    'DsDraftTextInput',
    'DsDialog',
    'DsReadoutList',
    'DsReadoutRow',
  ])
    expect(elements('MediaAssetLifecycle.tsx', component).length, component).toBeGreaterThan(0)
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
    const source = readUi(file)
    expect(source, `${file} shared name editor`).toMatch(/<MediaAssetNameField\b/)
    expect(source, `${file} shared lifecycle dialog`).toMatch(/<MediaAssetConfirmDialog\b/)
    expect(
      jsxAttribute(singleOpening(file, 'DsCatalogControls'), 'overflowActions'),
      file,
    ).toBeUndefined()
    expect(source, `${file} no native confirm`).not.toContain('window.confirm')
    for (const requirement of requirements) expect(source, file).toMatch(requirement)
  }

  const businessCss = readUi('editor.css')
  expect(businessCss).not.toMatch(/\.(?:cutscene-asset-row|cutscene-group-header)\b/)
})

test('keeps Inspector content on one shared section, property, choice, and action grammar', () => {
  const explicitContentInspectors = [
    'ActorMode.tsx',
    'BattleSpriteLibrary.tsx',
    'ItemTab.tsx',
    'ShopTab.tsx',
    'WorldSpriteLibrary.tsx',
  ]

  for (const file of explicitContentInspectors) {
    const source = readUi(file)
    expect(source, `${file} shared section`).toMatch(/<DsInspectorSection\b/)
    expect(source, `${file} shared property rows`).toMatch(/<DsPropertyGrid\b/)
    expect(source, `${file} shared property rows`).toMatch(/<DsPropertyRow\b/)
  }

  const productionSource = explicitContentInspectors.map((file) => readUi(file)).join('\n')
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

  expectStyle(recipes, '.ds-property-row__value > :is(.ds-input, .in, .ds-check-label)', {
    width: '100%',
    'min-width': '0',
  })
  const editor = readUi('editor.css')
  const bridge = ':is(.inspector, .scene-entity-inspector)'
  expectStyle(editor, `${bridge} .section`, { padding: 'var(--ds-space-6)' })
  for (const rule of cssRules(editor).filter((rule) => rule.selector.includes(bridge))) {
    expect(rule.selector).not.toMatch(/\.(?:field|tool|btn|mini-txt)(?![\w-])/)
  }

  const pageAnimationEditor = readUi('EntityPageAnimationEditor.tsx')
  for (const component of ['DsPropertyRow', 'DsCheckbox', 'DsDraftNumberInput', 'DsButton'])
    expect(pageAnimationEditor, `EntityPageAnimationEditor shared ${component}`).toContain(
      `<${component}`,
    )
  expect(pageAnimationEditor).not.toMatch(/<(?:button|label|input)\b/)
})

test('keeps all audited Inspector reference faces on the canonical panel, list, and row contract', () => {
  const referenceFaces = [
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

  const sceneRows = 'SceneReferenceList.tsx'
  const scenePanels = elements('App.tsx', 'DsReferencePanel')
  const sceneLists = elements('App.tsx', 'SceneReferenceList')
  expect(scenePanels).toHaveLength(3)
  expect(sceneLists).toHaveLength(3)
  expect(
    sceneLists.map((node) => jsxAttribute(node, 'label')?.initializer?.getText()).sort(),
  ).toEqual(['"实体引用"', '"外部引用"', '"脚本引用"'].sort())
  for (const panel of scenePanels)
    expect(sceneLists.filter((list) => list.parent === panel.parent)).toHaveLength(1)
  singleOpening(sceneRows, 'DsReferenceList')
  for (const file of referenceFaces)
    expect(elements(file, 'DsReferencePanel').length, file).toBeGreaterThan(0)
  for (const file of [...referenceFaces, sceneRows]) {
    const rows = elements(file, 'DsReferenceRow')
    expect(rows.length, file).toBeGreaterThan(0)
    for (const row of rows) expect(jsxAttribute(row, 'disabled'), file).toBeUndefined()
  }

  const productionSource = [...referenceFaces, 'App.tsx', sceneRows]
    .map((file) => readUi(file))
    .join('\n')
  expect(productionSource).not.toMatch(
    /\b(?:actor-reference-list|battle-data-reference-list|item-reference-card|tileset-removal-refs|stamp-usage-maps|sprite-reference-link|world-sprite-reference-link|music-reference-item|entry-reference-list|bf-reference-list|map-reference-list)\b/,
  )

  const businessCss = readUi('editor.css')
  expect(businessCss).not.toMatch(
    /\.(?:actor-reference-list|item-reference-card|tileset-removal-refs|stamp-usage-maps|sprite-reference-link|world-sprite-reference-link|music-reference-item|entry-reference-list|bf-reference-list|map-reference-list)\b/,
  )

  const vars = readUi('VarsTab.tsx')
  expect(vars).toMatch(/<DsCatalogRow\b/)
  expect(vars).toMatch(/<DsObjectHero\b/)
  expect(vars).toMatch(/<DsReferencePanel\b/)
  expect(vars).not.toMatch(/\b(?:var-head|ref-row|className="rw)\b/)

  const recipes = readWorkbenchComponentSources()
  expect(recipes).not.toMatch(/from ['"]\.\.\/core\//)
  expect(recipes).not.toMatch(/EditorState|EditorLocation|collector|Command/)
})

test('keeps the ambience workbench on shared object, reference, and real-preview contracts', () => {
  const source = readUi('AmbienceTab.tsx')
  const preview = readUi('AmbienceScenePreview.tsx')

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
  const diagnosticFaces = [
    'ProjectWorkbenchTab.tsx',
    'CutsceneTab.tsx',
    'ImageTab.tsx',
    'AudioAssetWorkbench.tsx',
    'ItemTab.tsx',
    'StampPlacementInspector.tsx',
  ]

  for (const file of diagnosticFaces) {
    const source = readUi(file)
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
  expect(required(diagnosticRowSource, 'DsDiagnosticRow')).not.toMatch(/role=["']alert["']/)

  const businessCss = readUi('editor.css')
  expect(businessCss).not.toMatch(
    /\.(?:project-issue|cutscene-diagnostic|item-diagnostic|stamp-placement-problems)\b/,
  )
  const projectWorkbench = readUi('ProjectWorkbenchTab.tsx')
  expect(projectWorkbench).toMatch(/<DsCatalogGroupList\b/)
  expect(projectWorkbench).toMatch(/<DsCatalogGroupHeader\b/)
  expect(projectWorkbench).not.toMatch(/className=["']project-issue/)
  expect(businessCss).toMatch(/\.cf-err\b/)

  for (const file of ['ImageTab.tsx', 'CutsceneTab.tsx']) {
    const source = readUi(file)
    expect(source, `${file} dedicated diagnostic tab`).toMatch(/id:\s*['"]diagnostics['"]/)
  }

  {
    const file = 'AudioAssetWorkbench.tsx'
    const source = readUi(file)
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
    const source = readUi(file)
    for (const requirement of requirements) expect(source, file).toMatch(requirement)
    expect(source, file).not.toMatch(
      /className\s*=\s*["'][^"']*(?:\bin\b|linked-value-open|btn\s+mp-play)/,
    )
  }
})

test('keeps map and stamp inspector properties on one compact row recipe', () => {
  const mapMode = readUi('MapMode.tsx')
  const stampEditor = readUi('StampContentEditor.tsx')
  const recipesCss = readUi('design-system/recipes.css')
  expect(mapMode).toMatch(/className="map-properties-section" data-ds-density="compact"/)
  expect(mapMode).toContain('<DsPropertyGrid>')
  expect(stampEditor).toContain('<DsPropertyGrid>')
  expect(stampEditor).not.toContain('stamp-template-facts')
  expectStyle(recipesCss, '.ds-property-row', { 'min-height': 'var(--ds-control-height-compact)' })
})
