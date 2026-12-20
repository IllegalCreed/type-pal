import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { validateAdoption } from '../../../scripts/design-system-audit.mjs'
import { adoptionMatrix, type Matrix, pageFor, required } from '../__tests__/adoption-registry.js'

const here = dirname(fileURLToPath(import.meta.url))

test('a missing catalogue record cannot hide a rendered shop workspace', () => {
  const matrix = adoptionMatrix()
  const missingReverseOwner = structuredClone(matrix)
  const reverseShop = pageFor(missingReverseOwner.catalogScrollOwners, 'item/shop')
  reverseShop.catalog = []
  reverseShop.scroll = reverseShop.scroll.filter((record) => record.owner !== 'DsCatalogWorkspace')
  expect(validateAdoption(missingReverseOwner)).toEqual(
    expect.arrayContaining([
      expect.stringContaining('item/shop renders unregistered catalog owner DsCatalogWorkspace'),
    ]),
  )
})

test('rejects catalog and scroll owners without live routed callsites', () => {
  const matrix = adoptionMatrix()
  const synthetic = structuredClone(matrix)
  const shop = pageFor(synthetic.catalogScrollOwners, 'item/shop')
  required(shop.catalog[0], 'shop.catalog').owner = 'DsImaginaryCatalogOwner'
  required(shop.catalog[0], 'shop.catalog').callsite = 'tag:DsImaginaryCatalogOwner'
  required(shop.scroll[0], 'shop.scroll').owner = 'DsImaginaryScrollOwner'
  required(shop.scroll[0], 'shop.scroll').callsite = 'tag:DsImaginaryScrollOwner'

  expect(validateAdoption(synthetic)).toEqual(
    expect.arrayContaining([
      'item/shop catalog owner DsImaginaryCatalogOwner is not rendered by its routed root',
      'item/shop scroll owner DsImaginaryScrollOwner is not rendered by its routed root',
    ]),
  )

  const itemSource = readFileSync(join(here, '../ItemTab.tsx'), 'utf8')
  const missingContent = itemSource
    .replace(
      '<DsObjectWorkspaceContent className="et-scroll item-workbench-scroll">',
      '<div className="et-scroll item-workbench-scroll">',
    )
    .replace('</DsObjectWorkspaceContent>', '</div>')
  expect(missingContent).not.toBe(itemSource)
  expect(validateAdoption(matrix, { 'ItemTab.tsx': missingContent })).toContain(
    'item/item scroll owner DsObjectWorkspaceContent is not rendered by its routed root',
  )
})

test('rejects duplicate live owner occurrences and owner-role impersonation', () => {
  const matrix = adoptionMatrix()
  const shopSource = readFileSync(join(here, '../ShopTab.tsx'), 'utf8')
  const duplicateWorkspace = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      <DsCatalogWorkspace label="重复目录" header={<div />}><div /></DsCatalogWorkspace>\n      <DsCatalogWorkspace',
  )
  expect(duplicateWorkspace).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': duplicateWorkspace })).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2',
      ),
      expect.stringContaining(
        'item/shop renders unregistered scroll owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2',
      ),
    ]),
  )

  const deadDuplicate = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {false && <DsCatalogWorkspace label="死分支" header={<div />}><div /></DsCatalogWorkspace>}\n      <DsCatalogWorkspace',
  )
  expect(deadDuplicate).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': deadDuplicate })).toEqual([])

  const repeatedOwner = shopSource.replace(
    '  return (\n    <>',
    `  const repeatedOwner = (
    <DsCatalogWorkspace label="重复目录" header={<div />}>
      <div />
    </DsCatalogWorkspace>
  )
  return (
    <>
      {repeatedOwner}
      {repeatedOwner}`,
  )
  expect(repeatedOwner).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': repeatedOwner })).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3',
      ),
      expect.stringContaining(
        'item/shop renders unregistered scroll owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3',
      ),
    ]),
  )

  const emptyMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[].map(() => <DsCatalogWorkspace label="空映射" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  expect(emptyMap).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': emptyMap })).toEqual([])

  const repeatedMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[1, 2].map((value) => <DsCatalogWorkspace key={value} label="重复映射" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  const repeatedMapProblems = validateAdoption(matrix, { 'ShopTab.tsx': repeatedMap })
  expect(repeatedMapProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2',
      ),
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3',
      ),
    ]),
  )

  const spreadMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[...([1, 2] as const)].map((value) => <DsCatalogWorkspace key={value} label="展开映射" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  const spreadMapProblems = validateAdoption(matrix, { 'ShopTab.tsx': spreadMap })
  expect(spreadMapProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2'),
      expect.stringContaining('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3'),
    ]),
  )

  const moduleTupleMap = shopSource
    .replace(
      'export function ShopTab',
      'const STATIC_OWNER_ITEMS = [1, 2] as const\n\nexport function ShopTab',
    )
    .replace(
      '    <>\n      <DsCatalogWorkspace',
      '    <>\n      {STATIC_OWNER_ITEMS.map((value) => <DsCatalogWorkspace key={value} label="常量映射" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
    )
  const moduleTupleProblems = validateAdoption(matrix, { 'ShopTab.tsx': moduleTupleMap })
  expect(moduleTupleProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2'),
      expect.stringContaining('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3'),
    ]),
  )

  const conditionalMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[false, true].map((show) => show ? <DsCatalogWorkspace label="条件映射" header={<div />}><div /></DsCatalogWorkspace> : null)}\n      <DsCatalogWorkspace',
  )
  const conditionalMapProblems = validateAdoption(matrix, { 'ShopTab.tsx': conditionalMap })
  expect(conditionalMapProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2',
      ),
    ]),
  )
  expect(conditionalMapProblems.join('\n')).not.toContain(
    'ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3',
  )

  const sparseMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {([, 1] as const).map((_value, index) => index === 1 ? <DsCatalogWorkspace label="稀疏映射" header={<div />}><div /></DsCatalogWorkspace> : null)}\n      <DsCatalogWorkspace',
  )
  const sparseMapProblems = validateAdoption(matrix, { 'ShopTab.tsx': sparseMap })
  expect(sparseMapProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2',
      ),
    ]),
  )
  expect(sparseMapProblems.join('\n')).not.toContain('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3')

  const ignoredThisArg = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[1].map(() => null, () => <DsCatalogWorkspace label="thisArg" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  expect(validateAdoption(matrix, { 'ShopTab.tsx': ignoredThisArg })).toEqual([])

  const callbackArrayArgument = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[1, 2].map((_value, _index, all) => all === undefined ? null : <DsCatalogWorkspace label="数组参数" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  const callbackArrayProblems = validateAdoption(matrix, {
    'ShopTab.tsx': callbackArrayArgument,
  })
  expect(callbackArrayProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2'),
      expect.stringContaining('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3'),
    ]),
  )

  const dynamicMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {shops.map((candidate) => <DsCatalogWorkspace key={candidate.id} label="动态映射" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  expect(validateAdoption(matrix, { 'ShopTab.tsx': dynamicMap })).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop cannot prove catalog/scroll owner cardinality for dynamic map at ShopTab.tsx@ShopTab:',
      ),
    ]),
  )

  const dynamicFlatMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {shops.flatMap((candidate) => [<DsCatalogWorkspace key={candidate.id} label="动态平铺" header={<div />}><div /></DsCatalogWorkspace>])}\n      <DsCatalogWorkspace',
  )
  expect(validateAdoption(matrix, { 'ShopTab.tsx': dynamicFlatMap })).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop cannot prove catalog/scroll owner cardinality for dynamic flatMap at ShopTab.tsx@ShopTab:',
      ),
    ]),
  )

  const branchOwner = shopSource.replace(
    '  return (\n    <>',
    `  const branchOwner = (
    <DsCatalogWorkspace label="互斥目录" header={<div />}><div /></DsCatalogWorkspace>
  )
  return (
    <>
      {shop ? branchOwner : branchOwner}`,
  )
  const branchProblems = validateAdoption(matrix, { 'ShopTab.tsx': branchOwner })
  expect(branchProblems).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'item/shop renders unregistered catalog owner DsCatalogWorkspace at ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@2',
      ),
    ]),
  )
  expect(branchProblems.join('\n')).not.toContain('ShopTab.tsx@ShopTab#tag:DsCatalogWorkspace@3')

  const recursiveOwner = shopSource.replace(
    '  return (\n    <>',
    `  const RecursiveOwner = () => (
    <>{shop ? <DsCatalogWorkspace label="递归目录" header={<div />}><div /></DsCatalogWorkspace> : <RecursiveOwner />}</>
  )
  return (
    <>
      <RecursiveOwner />`,
  )
  expect(validateAdoption(matrix, { 'ShopTab.tsx': recursiveOwner })).toContain(
    'item/shop cannot prove catalog/scroll owner cardinality through recursive render ShopTab.tsx@RecursiveOwner',
  )

  const twelveMap = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((value) => <DsCatalogWorkspace key={value} label="十二项" header={<div />}><div /></DsCatalogWorkspace>)}\n      <DsCatalogWorkspace',
  )
  const twelveOccurrences = validateAdoption(matrix, { 'ShopTab.tsx': twelveMap })
    .filter((problem) => problem.includes('unregistered catalog owner DsCatalogWorkspace'))
    .map((problem) => Number(problem.match(/#tag:DsCatalogWorkspace@(\d+)/)?.[1]))
  expect(twelveOccurrences).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])

  const notApplicable = structuredClone(matrix)
  const naShop = pageFor(notApplicable.catalogScrollOwners, 'item/shop')
  required(naShop.catalog[0], 'naShop.catalog').owner = 'N/A: 伪装成没有目录。'
  expect(validateAdoption(notApplicable)).toEqual(
    expect.arrayContaining([
      'item/shop catalog N/A owner must bind a non-governed intrinsic evidence callsite',
      expect.stringContaining('item/shop renders unregistered catalog owner DsCatalogWorkspace'),
    ]),
  )

  const fakeCustomScroll = structuredClone(matrix)
  const customShop = pageFor(fakeCustomScroll.catalogScrollOwners, 'item/shop')
  const catalogScroll = required(
    customShop.scroll.find((record) => record.region === 'catalog'),
    'shop catalog scroll',
  )
  Object.assign(catalogScroll, {
    owner: 'custom:.shop-workbench',
    source: 'ShopTab.tsx',
    component: 'ShopTab',
    callsite: 'class:shop-workbench',
  })
  expect(validateAdoption(fakeCustomScroll)).toEqual(
    expect.arrayContaining([
      'item/shop scroll custom owner custom:.shop-workbench has no live vertical overflow contract',
      expect.stringContaining('item/shop renders unregistered scroll owner DsCatalogWorkspace'),
    ]),
  )

  const globallyKnownCustomOwner = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      <div className="tree" />\n      <DsCatalogWorkspace',
  )
  expect(globallyKnownCustomOwner).not.toBe(shopSource)
  expect(validateAdoption(matrix, { 'ShopTab.tsx': globallyKnownCustomOwner })).toContain(
    'item/shop renders unregistered live custom scroll owner ShopTab.tsx@ShopTab#tree@1',
  )

  const editorCss = readFileSync(join(here, '../editor.css'), 'utf8')
  const previouslyUnknownCustomOwner = shopSource.replace(
    '    <>\n      <DsCatalogWorkspace',
    '    <>\n      <div className="future-scroll-owner" />\n      <DsCatalogWorkspace',
  )
  expect(previouslyUnknownCustomOwner).not.toBe(shopSource)
  expect(
    validateAdoption(matrix, {
      'ShopTab.tsx': previouslyUnknownCustomOwner,
      'editor.css': `${editorCss}\n.future-scroll-owner { overflow-y: auto; }\n`,
    }),
  ).toContain(
    'item/shop renders unregistered live custom scroll owner ShopTab.tsx@ShopTab#future-scroll-owner@1',
  )

  const wrongRole = structuredClone(matrix)
  const wrongRoleShop = pageFor(wrongRole.catalogScrollOwners, 'item/shop')
  Object.assign(required(wrongRoleShop.catalog[0], 'wrongRoleShop.catalog'), {
    owner: 'DsObjectWorkspaceContent',
    source: 'ShopTab.tsx',
    component: 'ShopTab',
    callsite: 'tag:DsObjectWorkspaceContent',
  })
  expect(validateAdoption(wrongRole)).toContain(
    'item/shop catalog owner DsObjectWorkspaceContent does not support the catalog role',
  )
}, 30_000)

test('checks effective CSS cascade, responsive conditions, axes, and bounded nesting', () => {
  const matrix = adoptionMatrix()
  const shopSource = readFileSync(join(here, '../ShopTab.tsx'), 'utf8')
  const editorCss = readFileSync(join(here, '../editor.css'), 'utf8')
  const record = (
    token: string,
    region: string,
    extra: Partial<Matrix['catalogScrollOwners'][number]['scroll'][number]> = {},
  ) => ({
    region,
    axis: 'y',
    owner: `custom:.${token}`,
    source: 'ShopTab.tsx',
    component: 'ShopTab',
    callsite: `class:${token}`,
    reason: '滚动合同反例测试。',
    verification: '由本测试注入的 route-live DOM 与 CSS 证明。',
    ...extra,
  })
  const shopScroll = (candidate: Matrix) =>
    pageFor(candidate.catalogScrollOwners, 'item/shop').scroll

  const itemSource = readFileSync(join(here, '../ItemTab.tsx'), 'utf8')
  const forgedInlineDialog = itemSource
    .replace('<DsDialog', '<div')
    .replace('</DsDialog>', '</div>')
  expect(forgedInlineDialog).not.toBe(itemSource)
  expect(validateAdoption(matrix, { 'ItemTab.tsx': forgedInlineDialog })).toContain(
    'item/item scroll owner custom:.item-icon-browser-grid at overlay.icon-browser.options is nested on axis y inside DsObjectWorkspaceContent at main without a bounded subviewport',
  )

  const missingWideCondition = structuredClone(matrix)
  const casualtyOwners = pageFor(missingWideCondition.catalogScrollOwners, 'actor/workspace').scroll
  for (const owner of casualtyOwners.filter((candidate) => candidate.variant === 'casualty-wide'))
    delete owner.condition
  expect(validateAdoption(missingWideCondition)).toEqual(
    expect.arrayContaining([
      'actor/workspace scroll custom owner custom:.casualty-branch-panel has no live vertical overflow contract',
      'actor/workspace scroll custom owner custom:.casualty-branch-editor has no live vertical overflow contract',
    ]),
  )

  const missingNarrowOwner = structuredClone(matrix)
  const missingNarrowPage = pageFor(missingNarrowOwner.catalogScrollOwners, 'actor/workspace')
  missingNarrowPage.scroll = missingNarrowPage.scroll.filter(
    (owner) => owner.variant !== 'casualty-narrow',
  )
  expect(validateAdoption(missingNarrowOwner)).toContain(
    'actor/workspace renders unregistered live custom scroll owner CasualtyEditor.tsx@CasualtyEditor#casualty-workbench@1 under @media (max-width: 1120px)',
  )

  const invalidCondition = structuredClone(matrix)
  required(
    pageFor(invalidCondition.catalogScrollOwners, 'actor/workspace').scroll.find(
      (owner) => owner.variant === 'casualty-wide',
    ),
    'casualty-wide',
  ).condition = 'wide viewport'
  expect(validateAdoption(invalidCondition)).toEqual(
    expect.arrayContaining([
      expect.stringContaining('.condition must be default or a CSS at-rule condition'),
    ]),
  )

  const invalidSource = shopSource
    .replace(
      '    <>\n      <DsCatalogWorkspace',
      `    <>
      <div className="future-ancestor-owner" />
      <div className="future-pseudo-owner" />
      <div className="future-media-owner" />
      <div className="future-media-list-hole" />
      <div className="future-implied-media-owner" />
      <div className="future-partial-media-owner" />
      <div
        className={
          shop
            ? 'future-conditional-hole active'
            : 'future-conditional-hole inactive'
        }
      />
      <div className="future-inline-owner" style={{ overflowY: 'hidden' }} />
      <div
        className="future-dynamic-inline-owner"
        style={{ overflowY: shop ? 'auto' : 'hidden' }}
      />
      <div className={shop ? 'future-cap-1-a' : 'future-cap-1-b'}>
        <div className={shop ? 'future-cap-2-a' : 'future-cap-2-b'}>
          <div className={shop ? 'future-cap-3-a' : 'future-cap-3-b'}>
            <div className={shop ? 'future-cap-4-a' : 'future-cap-4-b'}>
              <div className={shop ? 'future-cap-5-a' : 'future-cap-5-b'}>
                <div className={shop ? 'future-cap-6-a' : 'future-cap-6-b'}>
                  <div className={shop ? 'future-cap-7-a' : 'future-cap-7-b'}>
                    <div className={shop ? 'future-cap-8-a' : 'future-cap-8-b'}>
                      <div className={shop ? 'future-cap-9-a' : 'future-cap-9-b'}>
                        <div className="future-cap-owner" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        className={
          \`future-single-cap-owner \${shop ? 'future-single-1-a' : 'future-single-1-b'} \${shop ? 'future-single-2-a' : 'future-single-2-b'} \${shop ? 'future-single-3-a' : 'future-single-3-b'} \${shop ? 'future-single-4-a' : 'future-single-4-b'} \${shop ? 'future-single-5-a' : 'future-single-5-b'} \${shop ? 'future-single-6-a' : 'future-single-6-b'}\`
        }
      />
      <div className={shop ? 'future-parent-a' : 'future-parent-b'}>
        <div className="future-union-owner" />
      </div>
      <div className={shop ? 'future-correlated-parent-a' : 'future-correlated-parent-b'}>
        <div className={shop ? 'future-correlated-child-x' : 'future-correlated-child-y'} />
      </div>
      <div className="future-overlap-parent">
        <div className="future-overlap-child" />
      </div>
      <DsCatalogWorkspace`,
    )
    .replace(
      '            <div ref={stockSectionRef} tabIndex={-1}>',
      `
            <div className="future-nested-owner" />
            <div className="future-fake-bounded-owner" />
            <div className="future-percent-bounded-owner" />
            <div ref={stockSectionRef} tabIndex={-1}>`,
    )
  expect(invalidSource).not.toBe(shopSource)
  const invalid = structuredClone(matrix)
  shopScroll(invalid).push(
    record('future-ancestor-owner', 'main.ancestor-probe'),
    record('future-pseudo-owner', 'main.pseudo-probe'),
    record('future-media-owner', 'main.media-probe'),
    record('future-media-list-hole', 'main.media-list-probe'),
    record('future-implied-media-owner', 'main.media-implied-probe', {
      condition: '@media (min-width: 600px)',
    }),
    record('future-partial-media-owner', 'main.media-partial-probe', {
      condition: '@media (min-width: 600px)',
    }),
    record('future-conditional-hole', 'main.media-variant-hole-probe', {
      condition: '@media (min-width: 600px)',
    }),
    record('future-inline-owner', 'main.inline-probe'),
    record('future-dynamic-inline-owner', 'main.dynamic-inline-probe'),
    record('future-cap-owner', 'main.variant-cap-probe'),
    record('future-single-cap-owner', 'main.single-variant-cap-probe'),
    record('future-union-owner', 'main.union-probe'),
    record('future-correlated-child-y', 'main.correlated-probe'),
    record('future-overlap-parent', 'main.overlap', {
      condition: '@media (min-width: 600px)',
    }),
    record('future-overlap-child', 'main.overlap.child', {
      condition: '@media (max-width: 1000px)',
    }),
    record('future-nested-owner', 'main.nested', { variant: 'forged-independent' }),
    record('future-fake-bounded-owner', 'main.fake-boundary', {
      nestedWithin: 'main',
      boundaryKind: 'bounded-subviewport',
    }),
    record('future-percent-bounded-owner', 'main.percent-boundary', {
      nestedWithin: 'main',
      boundaryKind: 'bounded-subviewport',
    }),
  )
  const invalidImage = required(
    pageFor(invalid.catalogScrollOwners, 'asset/image').scroll.find(
      (candidate) => candidate.owner === 'custom:.image-preview-stage',
    ),
    'image preview scroll',
  )
  expect(invalidImage.axis).toBe('both')
  const invalidGoverned = required(
    shopScroll(invalid).find((candidate) => candidate.owner === 'DsCatalogWorkspace'),
    'shop workspace',
  )
  invalidGoverned.axis = 'both'
  invalidGoverned.condition = '@media (max-width: 1px)'
  const invalidProblems = validateAdoption(invalid, {
    'ShopTab.tsx': invalidSource,
    'editor.css': `${editorCss}
.never-present-ancestor .future-ancestor-owner { overflow-y: auto; }
.future-pseudo-owner { overflow-y: auto; }
.future-pseudo-owner:not(.active) { overflow-y: hidden; }
.future-media-owner { overflow-y: hidden; }
@media (max-width: 711px) { .future-media-owner { overflow-y: auto; } }
.future-media-list-hole { overflow-y: auto; }
@media (max-width: 500px), (min-width: 1000px) {
  .future-media-list-hole { overflow-y: hidden; }
}
.future-implied-media-owner, .future-partial-media-owner { overflow-y: hidden; }
@media (min-width: 600px) {
  .future-implied-media-owner, .future-partial-media-owner { overflow-y: auto; }
}
@media (min-width: 500px) { .future-implied-media-owner { overflow-y: hidden; } }
@media (max-width: 1000px) { .future-partial-media-owner { overflow-y: hidden; } }
.future-conditional-hole { overflow-y: hidden; }
@media (min-width: 600px) { .future-conditional-hole.active { overflow-y: auto; } }
.future-inline-owner, .future-dynamic-inline-owner { overflow-y: auto; }
.future-cap-owner { overflow-y: auto; }
.future-single-cap-owner { overflow-y: auto; }
.future-parent-a.future-parent-b .future-union-owner { overflow-y: auto; }
.future-correlated-parent-a .future-correlated-child-y { overflow-y: auto; }
.future-overlap-parent, .future-overlap-child { overflow-y: hidden; }
@media (min-width: 600px) { .future-overlap-parent { overflow-y: auto; } }
@media (max-width: 1000px) { .future-overlap-child { overflow-y: auto; } }
.future-nested-owner { overflow-y: auto; }
.future-fake-bounded-owner { max-height: var(--unknown); overflow-y: auto; }
.future-percent-bounded-owner { max-height: calc(100% - 1rem); overflow-y: auto; }
.image-preview-stage { overflow-x: hidden; overflow-y: auto; }
`,
  })
  expect(invalidProblems).toEqual(
    expect.arrayContaining([
      'item/shop scroll custom owner custom:.future-ancestor-owner has no live vertical overflow contract',
      'item/shop scroll custom owner custom:.future-pseudo-owner has no live vertical overflow contract',
      'item/shop scroll custom owner custom:.future-media-owner has no live vertical overflow contract',
      'item/shop scroll custom owner custom:.future-media-list-hole has no live vertical overflow contract',
      'item/shop scroll custom owner custom:.future-implied-media-owner has no live vertical overflow contract under @media (min-width: 600px)',
      'item/shop scroll custom owner custom:.future-partial-media-owner has no live vertical overflow contract under @media (min-width: 600px)',
      'item/shop scroll custom owner custom:.future-conditional-hole has no live vertical overflow contract under @media (min-width: 600px)',
      'item/shop scroll custom owner custom:.future-inline-owner has no live vertical overflow contract',
      'item/shop scroll custom owner custom:.future-dynamic-inline-owner has a dynamic inline style that can override its scroll contract',
      'item/shop scroll custom owner custom:.future-cap-owner cannot prove CSS class variants because its routed element path exceeds 256 combinations',
      'item/shop scroll custom owner custom:.future-single-cap-owner cannot prove CSS class variants because its routed element path exceeds 256 combinations',
      'item/shop scroll custom owner custom:.future-union-owner has no live vertical overflow contract',
      'item/shop scroll custom owner custom:.future-correlated-child-y relies on an unprovable cross-element class variant correlation',
      'item/shop renders unregistered live custom scroll owner ShopTab.tsx@ShopTab#future-media-owner@1 under @media (max-width: 711px)',
      'item/shop governed scroll owner DsCatalogWorkspace declares unsupported axis both',
      expect.stringContaining('.condition is only supported for custom CSS owners'),
      'item/shop scroll owner custom:.future-overlap-child at main.overlap.child is nested on axis y inside custom:.future-overlap-parent at main.overlap without a bounded subviewport',
      'item/shop scroll owner custom:.future-nested-owner at main.nested is nested on axis y inside DsObjectWorkspaceContent at main without a bounded subviewport',
      'item/shop scroll owner custom:.future-fake-bounded-owner declares a bounded subviewport without a finite block-size contract',
      'item/shop scroll owner custom:.future-percent-bounded-owner declares a bounded subviewport without a finite block-size contract',
      'asset/image scroll custom owner custom:.image-preview-stage declares axis both without a live horizontal overflow contract',
    ]),
  )

  const validSource = shopSource
    .replace(
      '    <>\n      <DsCatalogWorkspace',
      `    <>
      <div className="future-media-owner" />
      <div className="future-real-ancestor">
        <div className="future-real-descendant-owner" />
      </div>
      <div className="future-active-owner active" />
      <DsCatalogWorkspace`,
    )
    .replace(
      '            <div ref={stockSectionRef} tabIndex={-1}>',
      '            <div className="future-bounded-owner" />\n            <div ref={stockSectionRef} tabIndex={-1}>',
    )
  const valid = structuredClone(matrix)
  shopScroll(valid).push(
    record('future-media-owner', 'main.media-probe', {
      condition: '@media (max-width: 711px)',
    }),
    record('future-real-descendant-owner', 'main.ancestor-positive'),
    record('future-active-owner', 'main.pseudo-positive'),
    record('future-bounded-owner', 'main.bounded', {
      nestedWithin: 'main',
      boundaryKind: 'bounded-subviewport',
    }),
  )
  const shopOwners = pageFor(valid.pages, 'item/shop').owners
  shopOwners.scroll +=
    ' + custom:.future-active-owner + custom:.future-bounded-owner + custom:.future-media-owner + custom:.future-real-descendant-owner'
  expect(
    validateAdoption(valid, {
      'ShopTab.tsx': validSource,
      'editor.css': `${editorCss}
.future-media-owner { overflow-y: hidden; }
@media (max-width: 711px) { .future-media-owner { overflow-y: auto; } }
.future-real-ancestor .future-real-descendant-owner { overflow-y: auto; }
.future-active-owner { overflow-y: auto; }
.future-active-owner:not(.active) { overflow-y: hidden; }
.future-bounded-owner { max-height: 10rem; height: auto; overflow-y: auto; }
`,
    }),
  ).toEqual([])
}, 60_000)

test('requires every Inspector and canonical object workspace owner to be explicitly linked', () => {
  const matrix = adoptionMatrix()
  const missingInspector = structuredClone(matrix)
  const shop = pageFor(missingInspector.catalogScrollOwners, 'item/shop')
  shop.scroll = shop.scroll.filter((record) => record.owner !== 'DsInspectorTabs')
  expect(validateAdoption(missingInspector)).toEqual(
    expect.arrayContaining([
      expect.stringContaining('item/shop renders unregistered scroll owner DsInspectorTabs'),
    ]),
  )

  const missingProjectOwner = structuredClone(matrix)
  const overview = pageFor(missingProjectOwner.catalogScrollOwners, 'project/overview')
  overview.scroll = overview.scroll.filter((record) => record.owner !== 'DsObjectWorkspaceContent')
  expect(validateAdoption(missingProjectOwner)).toEqual(
    expect.arrayContaining([
      expect.stringContaining(
        'project/overview renders unregistered scroll owner DsObjectWorkspaceContent',
      ),
    ]),
  )

  const fakeException = structuredClone(matrix)
  pageFor(fakeException.pages, 'story/vars').status = 'exception'
  expect(validateAdoption(fakeException)).toContain('story/vars status must be adopted')
}, 15_000)

test.each([
  ['max-height:40px;max-block-size:none', ''],
  ['height:40px;block-size:auto', ''],
  ['max-height:40px', '@media (max-width:600px) { .nested-stock {max-height:none} }'],
])(
  'a nested list must retain its bound after the cascade: %s %s',
  (style, responsive) => {
    const matrix = adoptionMatrix()
    const owner = pageFor(matrix.pages, 'item/shop')
    owner.owners.scroll += ' + custom:.nested-stock'
    const page = pageFor(matrix.catalogScrollOwners, 'item/shop')
    page.scroll.push({
      region: 'main.nested',
      axis: 'y',
      owner: 'custom:.nested-stock',
      source: 'ShopTab.tsx',
      component: 'ShopTab',
      callsite: 'class:nested-stock',
      nestedWithin: 'main',
      boundaryKind: 'bounded-subviewport',
      reason: 'Child list inside the shop body',
      verification: 'ShopTab fixture with two independently scrollable regions',
    })
    const source = readFileSync(join(here, '../ShopTab.tsx'), 'utf8')
    const css = readFileSync(join(here, '../editor.css'), 'utf8')
    const shop = source.replace(
      '<div ref={stockSectionRef}',
      '<div className="nested-stock" /><div ref={stockSectionRef}',
    )
    expect(shop).not.toBe(source)
    const validate = (rules: string) =>
      validateAdoption(matrix, {
        'ShopTab.tsx': shop,
        'editor.css': `${css}\n.nested-stock {overflow-y:auto;${rules}} ${responsive}`,
      })
    expect(validate('max-block-size:30px!important;max-height:none')).toEqual([])
    expect(validate(style)).toContain(
      'item/shop scroll owner custom:.nested-stock declares a bounded subviewport without a finite block-size contract',
    )
  },
  30_000,
)

test.each([
  [
    'conditional rendering',
    '({ enabled: true, ...{ extra: true } }).enabled && <div className="shop-overrun" />',
  ],
  ['returned member', '({ ...{ item: <div className="shop-overrun" /> } }).item'],
  ['overwritten member', '({ item:null, ...{ item:<div className="shop-overrun" /> } }).item'],
])(
  'the live shop cannot hide a scroll region behind an object spread: %s',
  (_kind, element) => {
    const original = readFileSync(join(here, '../ShopTab.tsx'), 'utf8')
    const css = readFileSync(join(here, '../editor.css'), 'utf8')
    const probe = original.replace('<DsCatalogWorkspace', `{${element}}<DsCatalogWorkspace`)
    expect(probe).not.toBe(original)
    const matrix = adoptionMatrix()
    expect(
      validateAdoption(matrix, {
        'ShopTab.tsx': probe,
        'editor.css': `${css}\n.shop-overrun { overflow-y:auto }`,
      }),
    ).toContain(
      'item/shop renders unregistered live custom scroll owner ShopTab.tsx@ShopTab#shop-overrun@1',
    )
  },
  30_000,
)
