import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import {
  deriveFieldAdoptionTruth,
  deriveOverlayAdoptionTruth,
  validateAdoption,
} from '../../../scripts/design-system-audit.mjs'
import { adoptionMatrix, pageFor, required } from '../__tests__/adoption-registry.js'
import { EDITOR_MODULES } from '../editor-navigation.js'
import allowlist from './design-system-allowlist.json' with { type: 'json' }

const here = dirname(fileURLToPath(import.meta.url))

test('binds every registered subpage to exactly one adoption record', () => {
  const matrix = adoptionMatrix()
  const registered = EDITOR_MODULES.flatMap((module) =>
    module.subpages.map((subpage) => `${module.id}/${subpage.id}`),
  ).sort()
  const adopted = matrix.pages.map((page) => page.registry).sort()

  expect(matrix.version).toBe(4)
  expect(matrix.catalogScrollOwners).toHaveLength(32)
  expect(matrix.overlayExceptions).toHaveLength(7)
  expect(matrix.workspaceLegacyExceptions).toHaveLength(0)
  expect(adopted).toEqual(registered)
  expect(new Set(adopted).size).toBe(adopted.length)
  expect(matrix.pages).toHaveLength(32)
  const scrollRecords = matrix.catalogScrollOwners.flatMap((page) => page.scroll)
  expect(scrollRecords).toHaveLength(112)
  expect(
    scrollRecords.filter((record) => record.owner === 'DsObjectWorkspaceContent'),
  ).toHaveLength(24)
  for (const page of matrix.pages) {
    expect(page.status).toBe('adopted')
    expect(Object.keys(page.owners).sort()).toEqual([
      'action',
      'catalog',
      'field',
      'overlay',
      'scroll',
    ])
  }
})

test('closes every raw object workspace debt behind one real owner per source', () => {
  for (const source of [
    'ProjectWorkbenchTab.tsx',
    'BattleSpriteLibrary.tsx',
    'VarsTab.tsx',
    'SpriteResourceViewer.tsx',
    'EnemyTeamTab.tsx',
    'BattleFieldTab.tsx',
  ]) {
    const text = readFileSync(join(here, '..', source), 'utf8')
    expect(text, source).not.toMatch(/['"`]ds-object-workspace(?:__content)?\b/)
    expect(text.match(/<DsObjectWorkspace\b/g), source).toHaveLength(1)
  }
})

test('derives every field and overlay owner from the live route graph', () => {
  const matrix = adoptionMatrix()
  const fieldTruth = deriveFieldAdoptionTruth()
  const overlayTruth = deriveOverlayAdoptionTruth()
  for (const page of matrix.pages) {
    const expected = required(fieldTruth[page.registry], page.registry)
    const expectedOverlay = required(overlayTruth[page.registry], page.registry)
    expect(expected, page.registry).toBeDefined()
    expect(expectedOverlay, `${page.registry} overlay truth`).toBeDefined()
    expect(page.components, `${page.registry} component closure`).toEqual(
      [...new Set([...expected.components, ...expectedOverlay.components])].sort(),
    )
    const owners = page.owners.field.startsWith('N/A:')
      ? []
      : page.owners.field
          .split('+')
          .map((owner) => owner.trim())
          .filter(Boolean)
          .sort()
    expect(owners, `${page.registry} field owners`).toEqual(expected.owners)
    expect(page.ownerEvidence.field, `${page.registry} routed evidence`).toEqual(expected.evidence)
    expect(page.ownerEvidence.overlay, `${page.registry} overlay routed evidence`).toEqual(
      expectedOverlay.evidence,
    )
    expect(page.owners.overlay, `${page.registry} overlay owners`).toBe(
      expectedOverlay.owners.length
        ? expectedOverlay.owners.join(' + ')
        : 'N/A: no route-live anchored popup or modal',
    )
  }
}, 15_000)

test('fails loud for private popups, forged owners, and stale overlay exceptions', () => {
  const matrix = adoptionMatrix()

  const toolbarSource = readFileSync(join(here, '../IsometricEditorToolbar.tsx'), 'utf8')
  const privateListbox = toolbarSource
    .replace('<DsFloatingLayer', '<div')
    .replace('</DsFloatingLayer>', '</div>')
  expect(privateListbox).not.toBe(toolbarSource)
  expect(validateAdoption(matrix, { 'IsometricEditorToolbar.tsx': privateListbox })).toContain(
    'IsometricEditorToolbar.tsx@ToolOptionTray renders private listbox without DsFloatingLayer or an evidence-bound exception',
  )

  const forgedOwner = structuredClone(matrix)
  pageFor(forgedOwner.pages, 'map/tileset').owners.overlay = 'DsDialog + DsFloatingLayer'
  expect(validateAdoption(forgedOwner)).toContain(
    'map/tileset overlay owner must be DsFloatingLayer; received DsDialog + DsFloatingLayer',
  )

  const staleException = structuredClone(matrix)
  required(
    staleException.overlayExceptions.find((entry) => entry.id === 'map-canvas-context-menu'),
    'map-canvas-context-menu',
  ).callsite = 'class:missing-canvas-menu'
  expect(validateAdoption(staleException)).toContain(
    'stale overlay exception map-canvas-context-menu: MapMode.tsx@MapMode#class:missing-canvas-menu@1',
  )
}, 30_000)

test('rejects prose-only adoption truth, forged reserved markers, and legacy drift', () => {
  const matrix = adoptionMatrix()
  const { catalogScrollOwners: omitted, ...proseOnly } = matrix
  expect(omitted.length).toBeGreaterThan(0)
  expect(validateAdoption(proseOnly)).toEqual([
    'design-system-adoption.json must contain { version: 4, catalogScrollOwners: [], overlayExceptions: [], workspaceLegacyExceptions: [], pages: [] }',
  ])

  const shopSource = readFileSync(join(here, '../ShopTab.tsx'), 'utf8')
  const forgedWorkspace = shopSource.replace(
    'className="outliner data-outliner shop-outliner"',
    'className="outliner data-outliner shop-outliner ds-object-workspace"',
  )
  expect(forgedWorkspace).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': forgedWorkspace })).toEqual(
    expect.arrayContaining([
      expect.stringContaining('unregistered raw workspace marker ShopTab.tsx#'),
    ]),
  )

  const forgedConcatenatedWorkspace = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    "    <>\n      <div className={'ds-' + 'object-workspace'} />\n      <DsCatalogWorkspace",
  )
  expect(validateAdoption(matrix, { 'ShopTab.tsx': forgedConcatenatedWorkspace })).toEqual(
    expect.arrayContaining([
      expect.stringContaining('unregistered raw workspace marker ShopTab.tsx#'),
    ]),
  )

  const forgedConcatenatedCatalog = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    "    <>\n      <div className={'ds-' + 'catalog-workspace'} />\n      <DsCatalogWorkspace",
  )
  expect(validateAdoption(matrix, { 'ShopTab.tsx': forgedConcatenatedCatalog })).toContain(
    'ShopTab.tsx uses reserved raw class ds-catalog-workspace',
  )

  const forgedSpread = shopSource.replace(
    '  return (\n    <>',
    "  const forgedProps = { className: 'ds-object-workspace', 'data-ds-scroll-owner': 'catalog' }\n  return (\n    <>\n      <div {...forgedProps} />",
  )
  const spreadProblems = validateAdoption(matrix, { 'ShopTab.tsx': forgedSpread })
  expect(spreadProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining('unregistered raw workspace marker ShopTab.tsx#'),
      'ShopTab.tsx uses reserved raw marker data-ds-scroll-owner',
    ]),
  )

  const unknownSpread = shopSource.replace(
    '  return (\n    <>',
    '  const runtimeProps = getRuntimeProps()\n  return (\n    <>\n      <div {...runtimeProps} />',
  )
  expect(unknownSpread).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': unknownSpread })).toContain(
    'ShopTab.tsx uses an unverified intrinsic JSX spread; reserved design-system classes and markers must be statically auditable',
  )

  const dynamicClassName = shopSource.replace(
    '  return (\n    <>',
    "  const forgedClass = () => 'ds-catalog-workspace'\n  return (\n    <>\n      <div className={forgedClass()} />",
  )
  expect(dynamicClassName).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': dynamicClassName })).toContain(
    'ShopTab.tsx uses an unverified dynamic intrinsic className; reserved design-system classes must be statically auditable',
  )

  const dynamicKnownSpread = shopSource.replace(
    '  return (\n    <>',
    "  const forgedClass = () => 'ds-catalog-workspace'\n  const forgedProps = { className: forgedClass() }\n  return (\n    <>\n      <div {...forgedProps} />",
  )
  expect(dynamicKnownSpread).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': dynamicKnownSpread })).toContain(
    'ShopTab.tsx uses an unverified dynamic intrinsic className; reserved design-system classes must be statically auditable',
  )

  const staleLegacy = {
    ...matrix,
    workspaceLegacyExceptions: [
      {
        id: 'stale-workspace-vars',
        source: 'VarsTab.tsx',
        selectors: [{ selector: 'main.ds-object-workspace', count: 1 }],
        registries: ['story/vars'],
        reason: '用于证明已清零 legacy 记录不能回流。',
        verification: '静态 AST 必须发现 selector 已不存在。',
        removalCondition: '本记录必须保持不存在。',
        debtCard:
          'docs/tasks/archive/done/ED-WORKSPACE-ADOPTION-DEBT-1-editor-workspace-owner-adoption.md',
      },
    ],
  }
  expect(validateAdoption(staleLegacy)).toContain(
    'workspace legacy selector VarsTab.tsx#main.ds-object-workspace expected 1, rendered 0',
  )
}, 15_000)

test('keeps the editor root outside every focus-driven scroll chain', () => {
  const css = readFileSync(join(here, '../editor.css'), 'utf8')
  const editorRule = css.match(/\.editor\s*\{[\s\S]*?\n\}/)?.[0]
  expect(editorRule).toContain('overflow: clip')
  expect(editorRule).not.toContain('overflow: hidden')
})

test('keeps legitimate native and dynamic geometry behind public boundaries', () => {
  const controls = readFileSync(join(here, 'controls.tsx'), 'utf8')
  const uploader = readFileSync(join(here, '../SpriteUploadWizard.tsx'), 'utf8')

  expect(controls).toContain(
    "export { DsColorInput, DsFileInput, DsFilePicker, DsRangeInput } from './native-inputs.js'",
  )
  expect(readFileSync(join(here, 'native-inputs.tsx'), 'utf8')).toContain(
    'export const DsFileInput',
  )
  expect(readFileSync(join(here, 'native-inputs.tsx'), 'utf8')).toContain(
    'export const DsFilePicker',
  )
  expect(controls).toContain("export { DsActionLink, DsButton, DsPressable } from './buttons.js'")
  expect(readFileSync(join(here, 'buttons.tsx'), 'utf8')).toContain('export const DsPressable')
  expect(uploader).toMatch(
    /style=\{\{ width: frame\.width \* 2, height: frame\.height \* 2, imageRendering: 'pixelated' \}\}/,
  )
  expect(allowlist.entries).toHaveLength(2)
  for (const entry of allowlist.entries)
    expect(Object.keys(entry).sort()).toEqual([
      'file',
      'line',
      'owner',
      'reason',
      'removalCondition',
      'rule',
      'verification',
    ])
})

const matrix = adoptionMatrix()
test.each([
  [{ components: 1 }, 'components must be non-empty'],
  [{ components: ['../ui/App.tsx'] }, 'component must be a production TSX path'],
  [{ registry: 'constructor' }, 'stale registry page: constructor'],
])(
  'reports a malformed page without resolving other sources %j',
  (patch, message) => {
    const [first, ...others] = matrix.pages
    const problems = validateAdoption({ ...matrix, pages: [{ ...first, ...patch }, ...others] })
    expect(problems.join('\n')).toContain(message)
  },
  30_000,
)

test.each([
  [{ scroll: 1 }, 'catalogScrollOwners[0].scroll must be non-empty'],
  [
    { scroll: [{ ...matrix.catalogScrollOwners[0]?.scroll[0], owner: 7 }] },
    'catalogScrollOwners[0].scroll[0].owner must be non-empty',
  ],
])(
  'reports a malformed scroll entry %j',
  (patch, message) => {
    const [first, ...others] = matrix.catalogScrollOwners
    const problems = validateAdoption({
      ...matrix,
      catalogScrollOwners: [{ ...first, ...patch }, ...others],
    })
    expect(problems).toContain(message)
  },
  30_000,
)

test.each([
  [{ source: '../ui/MapMode.tsx' }, 'source must be a production TSX path'],
  [{ registries: 2 }, 'registries must be a non-empty array'],
  [{ kind: 'inline' }, 'kind does not match its registered callsite kind'],
])(
  'binds overlay exceptions to the actual source and kind %j',
  (patch, message) => {
    const [first, ...others] = matrix.overlayExceptions
    const problems = validateAdoption({
      ...matrix,
      overlayExceptions: [{ ...first, ...patch }, ...others],
    })
    expect(problems).toContain(`overlayExceptions[0].${message}`)
  },
  30_000,
)

test('unrelated nonempty page summaries cannot claim the scene tree or commands', () => {
  const [first, ...others] = matrix.pages
  const owners = {
    ...first?.owners,
    catalog: 'DsVirtualList',
    scroll: 'DsCatalogWorkspace',
    action: 'DsNonexistent',
  }
  const problems = validateAdoption({ ...matrix, pages: [{ ...first, owners }, ...others] })
  for (const role of ['catalog', 'scroll', 'action'])
    expect(problems.join('\n')).toContain(`scene/workspace ${role} owner summary`)
}, 30_000)

test('the shop header and the rows both render their fields', () => {
  const shop = readFileSync(join(here, '../ShopTab.tsx'), 'utf8')
  const both = shop
    .replace('  DsCatalogRow,', '  DsCatalogRow, DsReadonlyValue, DsTextInput,')
    .replace('{tabBar}', '{tabBar}<DsTextInput value="header" readOnly />')
    .replace('{shops.map((x) => (', '<DsReadonlyValue>Rows</DsReadonlyValue>{shops.map((x) => (')
  expect(both).toContain('value="header"')
  expect(both).toContain('<DsReadonlyValue>Rows')
  const problems = validateAdoption(matrix, { 'ShopTab.tsx': both })
  for (const owner of ['DsTextInput', 'DsReadonlyValue'])
    expect(problems).toContain(`item/shop renders unregistered field/control owner ${owner}`)
}, 30_000)

test('a listbox outside its floating layer cannot borrow a sibling popup', () => {
  const toolbar = readFileSync(join(here, '../IsometricEditorToolbar.tsx'), 'utf8')
  const misplaced = toolbar.replace(
    '</DsFloatingLayer>',
    '</DsFloatingLayer><div role="listbox" aria-label="Detached options" />',
  )
  expect(misplaced).not.toBe(toolbar)
  expect(validateAdoption(matrix, { 'IsometricEditorToolbar.tsx': misplaced })).toContain(
    'IsometricEditorToolbar.tsx@ToolOptionTray renders private listbox without DsFloatingLayer or an evidence-bound exception',
  )
}, 30_000)

test('overlay geometry is checked per CSS selector even without a trailing semicolon', () => {
  const css = readFileSync(join(here, '../editor.css'), 'utf8')
  const problems = validateAdoption(matrix, {
    'editor.css': `${css}
 @media (max-width:800px){
  .map-canvas-context-menu,.sibling-popup-menu{position:fixed;}
  .hidden-tray{position:absolute}
 }
 /* .comment-dialog{position:fixed;} */
 `,
  })
  expect(problems).toEqual([
    'editor.css has unregistered private overlay geometry: .sibling-popup-menu',
    'editor.css has unregistered private overlay geometry: .hidden-tray',
  ])
}, 30_000)
