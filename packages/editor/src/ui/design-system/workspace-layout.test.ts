import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { jsxAttribute } from '../../../scripts/design-system-audit-ast.mjs'
import { required } from '../__tests__/adoption-registry.js'
import {
  elements,
  expectStyle,
  here,
  matchingRules,
  readUi,
  singleOpening,
} from '../__tests__/control-boundary.js'
import { recursiveFiles as filesUnder, uiPath, uiRoot } from '../__tests__/field-layout-source.js'

test('pins every central workspace shell to the middle grid track', () => {
  const editor = readUi('editor.css')
  const center = matchingRules(editor, '.body > :is(.center, .canvas-wrap)')

  expect(center).toHaveLength(1)
  expectStyle(editor, '.body > :is(.center, .canvas-wrap)', { 'grid-column': '2' })
})

test('keeps script schemes as bounded object cards when reorder wraps the strip', () => {
  const scriptEditor = readUi('ScriptEditor.tsx')
  const businessCss = readUi('editor.css')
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
  expectStyle(businessCss, '.script-scheme-card-list', { display: 'flex', 'overflow-x': 'auto' })
  expectStyle(businessCss, '.script-scheme-card-list > .ds-reorder-item', { flex: /^0 0 / })
  expectStyle(businessCss, '.script-scheme-card-select', {
    'justify-content': 'stretch',
    'justify-items': 'start',
  })
  expect(specification).toContain(
    '拥有独立 identity、可选择状态、对象级动作或详情任务边界的业务对象必须保留对象卡片',
  )
})

test('keeps layer header actions visually separated', () => {
  const businessCss = readUi('editor.css')
  expectStyle(businessCss, '.map-layer-panel__header', { gap: 'var(--ds-space-3)' })
})

test('keeps map and stamp on the shared tileset selector and scrolling tile grid', () => {
  const businessCss = readUi('editor.css')
  expectStyle(businessCss, '.tile-palette-picker', {
    display: 'grid',
    'grid-template-rows': 'auto minmax(0, 1fr)',
    overflow: 'hidden',
  })
  for (const file of ['MapMode.tsx', 'StampContentEditor.tsx']) {
    const source = readUi(file)
    expect(source, file).toMatch(/<TilePalettePicker\b/)
    expect(source, file).not.toMatch(/<TilePickerGrid\b/)
  }
})

test('keeps object workspace cards content-sized inside the scrolling grid', () => {
  const recipes = readFileSync(join(here, 'recipes.css'), 'utf8')
  expectStyle(recipes, '.ds-object-workspace__content', {
    'grid-auto-rows': 'max-content',
    flex: '1 1 auto',
    overflow: 'auto',
    'overscroll-behavior': 'contain',
  })
  const audioWorkbench = readUi('AudioAssetWorkbench.tsx')
  expect(audioWorkbench).toMatch(/<DsObjectWorkspace\b/)
  expect(audioWorkbench).not.toMatch(/<div className="audio-workspace__scroll">/)
})

test('keeps actor sprite frames preview-only under the outer workspace scroll owner', () => {
  const actorMode = readUi('ActorMode.tsx')
  const spriteFrames = readUi('SpriteFrames.tsx')
  const businessCss = readUi('editor.css')
  const spriteFramesCall = singleOpening('ActorMode.tsx', 'SpriteFrames')
  const worldBinding = elements('ActorMode.tsx', 'div').find(
    (node) =>
      jsxAttribute(node, 'className')?.initializer?.getText() === '"actor-world-sprite-binding"',
  )
  expect(actorMode).toContain('在资源库编辑')
  expect(actorMode).toContain('label="行走精灵"')
  expect(actorMode).toContain('这里只更换角色引用；帧、布局与动作请在资源库编辑。')
  expect(actorMode).toContain("label: '行走精灵'")
  expect(required(worldBinding, 'actor preview binding').parent.getText()).not.toContain(
    'size="compact"',
  )
  expect(actorMode).not.toContain('aria-label="人物默认精灵"')
  for (const attribute of ['session', 'mode'])
    expect(jsxAttribute(spriteFramesCall, attribute)).toBeUndefined()
  expect(jsxAttribute(spriteFramesCall, 'sprite')?.initializer?.getText()).toBe('{sprite}')
  expect(spriteFrames).toContain('<SemanticFrameShelf')
  expect(spriteFrames).toContain('groups={worldSpriteSemanticGroups([sprite], total, sprite.id)}')
  expect(spriteFrames).toContain('presentation="embedded"')
  expect(spriteFrames).toContain('ariaLabel="四向行走与动作帧预览"')
  expect(spriteFrames).not.toMatch(/className="(?:frames-preview|dirgroup|fcell|posegroup)"/)
  expect(spriteFrames).not.toMatch(/(?:追加帧|删除末帧|点任意帧可替换|建姿势|DsFileInput)/)
  expect(spriteFrames).not.toMatch(/<(?:button|input|select|textarea)\b/)
  for (const selector of ['.frames-preview', '.dirgroup', '.fcell', '.posegroup'])
    expect(matchingRules(businessCss, selector), selector).toHaveLength(0)

  expect(matchingRules(businessCss, '.actor-frame-card .actor-world-sprite-preview')).toHaveLength(
    1,
  )
  expectStyle(businessCss, '.actor-frame-card .actor-world-sprite-preview', {
    'min-width': '0',
    padding: 'var(--ds-space-6) var(--ds-space-7)',
  })

  expect(matchingRules(businessCss, '.actor-workspace-scroll')).toHaveLength(1)
  expectStyle(businessCss, '.actor-workspace-scroll', {
    overflow: 'auto',
    'container-name': 'actor-workspace',
    'container-type': 'inline-size',
  })
  expect(matchingRules(businessCss, '.actor-appearance-layout')).toHaveLength(1)
  expectStyle(businessCss, '.actor-appearance-layout', {
    'grid-template-columns': 'minmax(0, 1fr)',
    gap: 'var(--ds-space-6)',
  })
  expect(matchingRules(businessCss, '.actor-world-sprite-binding__control')).toHaveLength(0)
  const actorWorkspaceBreakpoint = '@container actor-workspace (max-width: 960px)'
  for (const selector of ['.actor-dashboard-grid', '.actor-detail-grid']) {
    const responsiveLayout = matchingRules(businessCss, selector, actorWorkspaceBreakpoint)
    expect(responsiveLayout, selector).toHaveLength(1)
    expectStyle(
      businessCss,
      selector,
      { 'grid-template-columns': 'minmax(0, 1fr)' },
      actorWorkspaceBreakpoint,
    )
  }
  expect(matchingRules(businessCss, '.actor-battle-detail-grid')).toHaveLength(1)
  expectStyle(businessCss, '.actor-battle-detail-grid', {
    'grid-template-columns': 'minmax(0, 1fr)',
  })
  expect(
    matchingRules(businessCss, '.actor-appearance-layout', actorWorkspaceBreakpoint),
  ).toHaveLength(0)
  expect(matchingRules(businessCss, '.actor-card-wide', actorWorkspaceBreakpoint)).toHaveLength(1)
  expectStyle(businessCss, '.actor-card-wide', { 'grid-column': 'auto' }, actorWorkspaceBreakpoint)
  expect(matchingRules(businessCss, '.semantic-frame-shelf--embedded')).toHaveLength(1)
  expectStyle(businessCss, '.semantic-frame-shelf--embedded', {
    overflow: 'visible',
    'max-height': undefined,
  })
  expect(businessCss).not.toContain('.frames-scroll')
})

test('keeps canonical script headings content-sized above the scrolling body', () => {
  const css = readUi('editor.css')
  expectStyle(css, '.canonical-script-editor', {
    'grid-template-rows': 'auto minmax(0, 1fr)',
    container: 'canonical-script-editor / inline-size',
  })
  expectStyle(
    css,
    '.canonical-script-row-actions',
    { position: 'static', flex: '0 0 100%' },
    '@container canonical-script-editor (max-width: 460px)',
  )
})
test('keeps stamp and tileset workspaces on shared object and map editing surfaces', () => {
  const stampEditor = readUi('StampContentEditor.tsx')
  const stampLibrary = readUi('StampLibraryTab.tsx')
  const tileset = readUi('TilesetTab.tsx')
  const mapMode = readUi('MapMode.tsx')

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
  const sharedCanvas = readUi('IsometricEditorCanvas.tsx')
  expect(sharedCanvas).toMatch(/drawIsometricMapBase/)
  expect(stampEditor).not.toMatch(/drawIsometricMapBase/)
  expect(stampEditor).not.toMatch(/latticePoints\.some|for \(const point of latticePoints\)/)
  expect(mapMode).not.toMatch(/>\s*◆\s*放置组合\s*</)
})

test('keeps every canonical catalog on the shared controls recipe', () => {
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
    'BattleSimulatorWorkbench.tsx',
    'AmbienceTab.tsx',
    'ShopTab.tsx',
  ]

  for (const file of catalogFiles) {
    const source = readUi(file)
    singleOpening(file, 'DsCatalogControls')
    expect(source, file).not.toMatch(/<DsCatalogFilter\b/)
    expect(source, file).not.toMatch(/<DsListHeader\b/)
    expect(source, file).not.toMatch(/className=["']ds-catalog-filter["']/)
    expect(source, file).not.toMatch(/\bmap-search\b/)
    expect(source, file).not.toMatch(/type=["']search["']/)
  }
  expect(elements('AmbienceTab.tsx', 'DsCatalogRow').length).toBeGreaterThan(0)
  const recipes = readUi('design-system/recipes.css')
  expectStyle(recipes, '.ds-catalog-controls__body', {
    width: '100%',
    'min-width': '0',
    'box-sizing': 'border-box',
    padding: 'var(--ds-space-4) var(--ds-space-5)',
  })
  expectStyle(recipes, '.ds-catalog-controls__filters', {
    'grid-template-columns': 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))',
  })
  const businessCss = readUi('editor.css')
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
  const flatCatalogFiles = [
    'ShopTab.tsx',
    'AmbienceTab.tsx',
    'SharedScriptTab.tsx',
    'ItemTab.tsx',
    'SkillTab.tsx',
    'EnemyTab.tsx',
    'PoisonTab.tsx',
    'BattleSimulatorWorkbench.tsx',
  ]
  const production = filesUnder(uiRoot).filter(
    (path) => path.endsWith('.tsx') && !path.endsWith('.test.tsx'),
  )

  for (const file of flatCatalogFiles) {
    const source = readUi(file)
    expect(source, file).toMatch(/<DsCatalogWorkspace\b/)
    expect(source, file).toMatch(/<DsCatalogControls\b/)
    expect(source, file).not.toMatch(/\bsprite-list\b/)
    expect(source, file).not.toMatch(/data-ds-scroll-(?:scope|owner|axis)/)
  }
  expect(
    production
      .filter((file) => elements(uiPath(file), 'DsCatalogWorkspace').length > 0)
      .map(uiPath)
      .sort(),
  ).toEqual(flatCatalogFiles.sort())
  expect(production.filter((path) => /\bsprite-list\b/.test(readFileSync(path, 'utf8')))).toEqual(
    [],
  )

  const shop = readUi('ShopTab.tsx')
  expect(shop).toMatch(/<DsObjectWorkspace\b[\s\S]*?as="main"/)
  expect(shop).not.toMatch(/className=["'][^"']*\bds-object-workspace(?:__content)?\b/)

  const recipesCss = readFileSync(join(here, 'recipes.css'), 'utf8')
  expectStyle(recipesCss, '.ds-catalog-workspace[data-ds-scroll-scope="catalog"]', {
    'min-width': '0',
    'min-height': '0',
    'flex-direction': 'column',
    overflow: 'hidden',
  })
  expectStyle(recipesCss, '.ds-catalog-workspace__content', {
    'min-width': '0',
    'min-height': '0',
    flex: '1 1 auto',
    overflow: 'auto',
    'overscroll-behavior': 'contain',
    'scrollbar-gutter': 'stable',
  })

  const businessCss = readUi('editor.css')
  for (const selector of [
    'shop-catalog',
    'item-catalog-list',
    'ambience-library-outliner__list',
    'canonical-shared-script-outliner .shared-list',
  ]) {
    for (const rule of matchingRules(businessCss, `.${selector}`)) {
      for (const { property } of rule.declarations)
        expect(property, selector).not.toMatch(/^(?:display|flex|min-height|overflow(?:-[xy])?)$/)
    }
  }
})

test('keeps battle-sound columns separated from compact control actions', () => {
  const actorMode = readUi('ActorMode.tsx')
  const businessCss = readUi('editor.css')
  expect(actorMode).toContain('className="actor-sound-grid"')
  expect(actorMode).not.toContain('sound-field-list actor-sound-grid')
  expectStyle(businessCss, '.actor-sound-grid', { gap: 'var(--ds-space-5) var(--ds-space-8)' })
  expect(matchingRules(businessCss, '.sound-field-list')).toHaveLength(0)
})

test('keeps actor battle appearance on the shared read-only idle preview', () => {
  const actorMode = readUi('ActorMode.tsx')
  const businessCss = readUi('editor.css')
  const previewCall = actorMode.match(/<BattleSpriteInlinePreview[\s\S]*?\/>/)?.[0] ?? ''
  const binding =
    actorMode.match(/<div className="actor-battle-sprite-binding">[\s\S]*?<\/div>/)?.[0] ?? ''

  expect(actorMode).toContain('className="actor-battle-appearance-preview"')
  expect(binding).toContain('label="战斗精灵"')
  expect(binding).toContain("label: '战斗精灵'")
  expect(binding).not.toContain('size="compact"')
  expect(binding).toContain('onOpenDefinition={props.onOpenDefinition}')
  expect(binding).toContain('openActionLabel="在资源库编辑"')
  expectStyle(businessCss, '.actor-battle-sprite-binding', {
    padding: 'var(--ds-space-6) var(--ds-space-7)',
    'border-bottom': '1px solid var(--line)',
    background: /var\(--panel2\) 72%/,
  })
  expect(previewCall).toContain('expected="player-fighter"')
  expect(previewCall).not.toMatch(
    /showAllFrames|playAllFrames|onFrameSelect|onRawAppend|onRawReplace|onRawDelete|layout="library"/,
  )
})

test('keeps portrait authoring on the shared section, add-picker, field, and repeat-row contracts', () => {
  const source = readUi('PortraitEditor.tsx')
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
  const sharedScript = readUi('SharedScriptTab.tsx')
  const scriptEditor = readUi('ScriptEditor.tsx')
  const businessCss = readUi('editor.css')

  expect(sharedScript).toMatch(/<DsObjectWorkspace\b[\s\S]*?presentation="workbench"/)
  expect(scriptEditor).toMatch(/presentation === 'workbench'[\s\S]*?<DsWorkbenchSection\b/)
  expect(businessCss).not.toContain('.canonical-shared-script-editor-scroll')
  expect(matchingRules(businessCss, '.canvas-wrap.data-body.shared-script-main')).toHaveLength(0)
  expect(matchingRules(businessCss, '.canonical-script-editor--embedded')).toHaveLength(1)
  expectStyle(businessCss, '.canonical-script-editor--embedded', {
    'grid-template-rows': 'minmax(0, 1fr)',
  })
})

test('keeps canonical command rows centered and branch metadata readable', () => {
  const businessCss = readUi('editor.css')
  expectStyle(businessCss, '.canonical-script-tree .cmd-row', { 'align-items': 'center' })
  expectStyle(
    businessCss,
    '.canonical-script-tree .ds-reorder-item[data-layout="inline"] > .ds-reorder-item__content > .cmd-row',
    { 'min-block-size': 'calc(var(--ds-hit-target-compact) + var(--ds-space-5))' },
  )
  expectStyle(businessCss, '.canonical-command-child__header', { 'align-items': 'center' })
  expectStyle(businessCss, '.canonical-command-child__label', { font: 'var(--ds-font-title-sm)' })
  expectStyle(businessCss, '.canonical-command-child__count', { font: 'var(--ds-font-caption)' })
})

test('keeps cutscene groups separated from their list bodies without a redundant search', () => {
  const cutscene = readUi('CutsceneTab.tsx')
  const businessCss = readUi('editor.css')
  expect(cutscene).not.toContain("const [filter, setFilter] = useState('')")
  expect(cutscene).not.toContain("'aria-label': '搜索过场资源'")
  expectStyle(businessCss, '.cutscene-library-section > .ds-catalog-group-header', {
    'border-bottom': '1px solid var(--ds-border-subtle)',
    background: /var\(--ds-surface-raised\)/,
  })
  expectStyle(businessCss, '.cutscene-asset-list', { 'padding-block': 'var(--ds-space-2)' })
})

test('keeps workbench content inset semantic and edge-to-edge list consumers flush', () => {
  const workbench = readFileSync(join(here, 'workbench.tsx'), 'utf8')
  const recipeCss = readFileSync(join(here, 'recipes.css'), 'utf8')
  const shop = readUi('ShopTab.tsx')
  const scriptEditor = readUi('ScriptEditor.tsx')
  const businessCss = readUi('editor.css')
  expect(workbench).toContain("contentLayout?: 'form' | 'list'")
  expectStyle(recipeCss, '.ds-workbench-section__content[data-content-layout="list"]', {
    padding: '0',
    gap: '0',
  })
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
    expect(matchingRules(businessCss, selector), selector).toHaveLength(0)
  }
})

test('keeps standalone sequence markers on the shared sequence index', () => {
  const contracts = [
    ['ShopTab.tsx', 'shop-stock-order'],
    ['ProjectWorkbenchTab.tsx', 'project-party-index|project-flow-number'],
    ['CasualtyEditor.tsx', 'casualty-branch-index'],
    ['BattleSpriteLibrary.tsx', 'battle-action-stage-number'],
    ['PoisonTab.tsx', 'poison-tick-index'],
  ] as const

  for (const [file, legacyPattern] of contracts) {
    const source = readUi(file)
    expect(source, file).toMatch(/<DsSequenceIndex\b/)
    expect(source, file).not.toMatch(new RegExp(legacyPattern))
  }

  const css = readUi('editor.css')
  expect(css).not.toMatch(
    /\.(?:shop-stock-order|project-party-index|project-flow-number|stamp-slot-order|casualty-branch-index|battle-action-stage-number)\b/,
  )

  const recipesCss = readUi('design-system/recipes.css')
  const sequenceRule = recipesCss.match(/\.ds-sequence-index\s*\{([^}]*)\}/)?.[1] ?? ''
  expect(sequenceRule).toContain('min-width: var(--ds-control-height-compact)')
  expect(sequenceRule).toContain('height: var(--ds-control-height-compact)')
  expect(sequenceRule).toContain('border-radius: 999px')
  expect(sequenceRule).toContain('font: var(--ds-font-body)')
})

test('script editor summary styles do not leak into the shared add-command button label', () => {
  const css = readUi('editor.css')
  const scriptEditor = readUi('ScriptEditor.tsx')

  expect(css).not.toMatch(/\.canonical-script-editor-heading\s+span\s*\{/)
  expect(css).toMatch(/\.canonical-script-editor-summary\s*\{[^}]*color:\s*var\(--dim\)/s)
  expect(css).not.toMatch(/\.canonical-script-empty-add\s*\{[^}]*(?:border|background|color):/s)
  expect(scriptEditor).not.toMatch(/className="tool canonical-script-empty-add"/)
  expect(scriptEditor).toMatch(/<DsButton\b[^>]*className="canonical-script-empty-add"/)
})

test('keeps the stamp content draft outside persistent map and session state', () => {
  const surface = readUi('StampContentEditor.tsx')
  const draft = readUi('../core/stamp-draft.ts')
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
