import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { validateEffectCardAdoption } from '../../../scripts/design-system-audit.mjs'
import registry from './effect-card-adoption.json' with { type: 'json' }

const here = dirname(fileURLToPath(import.meta.url))
const uiRoot = join(here, '..')
const source = (name: string): string => readFileSync(join(uiRoot, name), 'utf8')

describe('effect-card adoption gate', () => {
  test('keeps the six route-live effect families bidirectional and kind-complete', () => {
    expect(validateEffectCardAdoption(registry)).toEqual([])
    expect(registry.families.map((family) => family.id)).toEqual([
      'actor/casualty-effects',
      'item/equipment-effects',
      'item/throw-effects',
      'item/use-effects',
      'skill/base-effects',
      'skill/execution-effects',
    ])
    expect(registry.families.find((family) => family.id === 'item/use-effects')).toMatchObject({
      density: 'default',
      privateBranch: true,
      kinds: expect.arrayContaining(['dieIfNotPoisoned', 'levelUp', 'placeEntityInFront']),
    })
  })

  test('requires the equipment host to mount the shared card', () => {
    const itemTab = source('ItemTab.tsx')
    const missingEquipmentOwner = itemTab
      .replace('<EffectEditorCard', '<LegacyEffectCard')
      .replace('</EffectEditorCard>', '</LegacyEffectCard>')
    expect(missingEquipmentOwner).not.toBe(itemTab)
    expect(
      validateEffectCardAdoption(registry, { 'ItemTab.tsx': missingEquipmentOwner }),
    ).toContain('item/equipment-effects has no route-live EffectEditorCard item owner')
  })
  test('forwards the stable token from the shared card to the reorder item', () => {
    const owner = source('EffectEditorCard.tsx')
    expect(
      validateEffectCardAdoption(registry, {
        'EffectEditorCard.tsx': owner.replace(
          'itemKey={props.itemKey}',
          'itemKey={props.effectKind}',
        ),
      }),
    ).toContain('EffectEditorCard must use an overlay list item with props.itemKey')
  })
  test('rejects an index in place of the occurrence key on a use effect', () => {
    const itemUseSource = source('ItemUseEffectEditor.tsx')
    const itemUseStart = itemUseSource.indexOf('family="item/use-effects"')
    expect(itemUseStart).toBeGreaterThanOrEqual(0)
    const itemUseKey = itemUseSource.indexOf('itemKey={reorderKey}', itemUseStart)
    expect(itemUseKey).toBeGreaterThan(itemUseStart)
    expect(
      validateEffectCardAdoption(registry, {
        'ItemUseEffectEditor.tsx':
          itemUseSource.slice(0, itemUseKey) +
          'itemKey={String(index)}' +
          itemUseSource.slice(itemUseKey + 'itemKey={reorderKey}'.length),
      }),
    ).toContain('item/use-effects must bind each card to its stable reorderKey')
  })
  test('checks default and responsive grip alignment and the nested full-span rule', () => {
    const editorCss = source('editor.css')
    const fullSpanStart = editorCss.indexOf('.effect-editor-card__fields > .item-effect-field-wide')
    expect(fullSpanStart).toBeGreaterThanOrEqual(0)
    const editorCssWithoutFullSpan =
      editorCss.slice(0, fullSpanStart) +
      editorCss.slice(fullSpanStart).replace(/grid-column:\s*1\s*\/\s*-1;/, '')
    const responsiveStart = editorCss.indexOf('@container effect-editor-card (max-width: 520px)')
    expect(responsiveStart).toBeGreaterThanOrEqual(0)
    const editorCssWithWrongResponsiveGrip =
      editorCss.slice(0, responsiveStart) +
      editorCss
        .slice(responsiveStart)
        .replace('var(--ds-control-height-compact)', 'var(--ds-control-height)')
    const overlayStart = editorCss.indexOf(
      '.ds-reorder-item.effect-editor-card-item[data-layout="overlay"] > .ds-reorder-item__rail',
    )
    expect(overlayStart).toBeGreaterThanOrEqual(0)
    const editorCssWithWrongOverlayGrip =
      editorCss.slice(0, overlayStart) +
      editorCss.slice(overlayStart).replace('inset-block-start: 0;', 'inset-block-start: 50%;')

    expect(
      validateEffectCardAdoption(registry, {
        'editor.css': editorCssWithWrongOverlayGrip,
      }),
    ).toContain('EffectEditorCard overlay handle is not header-aligned')
    expect(
      validateEffectCardAdoption(registry, {
        'editor.css': editorCssWithWrongResponsiveGrip,
      }),
    ).toContain('EffectEditorCard responsive overlay handle is not first-row aligned')
    expect(
      validateEffectCardAdoption(registry, {
        'editor.css': editorCssWithoutFullSpan,
      }),
    ).toContain('EffectEditorCard lost its full-span nested field contract')
  })
})

describe('effect registration integrity', () => {
  test.each([
    [{ id: null }, 'id must be a static'],
    [{ kinds: null }, 'must enumerate its effect kinds'],
    [{ previewKinds: 7 }, 'previewKinds must be an array'],
    [{ source: '../ui/CasualtyEditor.tsx' }, 'source must be a production TSX basename'],
    [{ source: 'Missing.tsx' }, 'source must be a production TSX basename'],
  ] as const)('reports a malformed family without following its source %j', (patch, message) => {
    const [casualty, ...others] = registry.families
    const families = [{ ...casualty, ...patch }, ...others]
    expect(validateEffectCardAdoption({ ...registry, families }).join('\n')).toContain(message)
  })

  test.each([
    ['item/use-effects', { privateBranch: false }, 'private branch'],
    ['skill/execution-effects', { previewKinds: ['summon'] }, 'preview kinds'],
  ] as const)('requires the declared %s branches to match the consumed ones', (id, patch, message) => {
    const families = registry.families.map((family) =>
      family.id === id ? { ...family, ...patch } : family,
    )
    expect(validateEffectCardAdoption({ ...registry, families }).join('\n')).toContain(message)
  })

  test('a compact selector inside the equipment card cannot impersonate card density', () => {
    const editor = source('ItemTab.tsx')
    const card = editor.indexOf('<EffectEditorCard')
    expect(card).toBeGreaterThan(0)
    const altered =
      editor.slice(0, card) +
      editor
        .slice(card)
        .replace('density="compact"', 'density="default"')
        .replace('<DsSelect', '<DsSelect data-density="compact"')
    expect(altered).not.toBe(editor)
    expect(validateEffectCardAdoption(registry, { 'ItemTab.tsx': altered })).toContain(
      'item/equipment-effects does not consume its declared compact density',
    )
  })

  test('an obsolete comment cannot count as a second use of the real chain', () => {
    const editor = source('ItemTab.tsx')
    expect(
      validateEffectCardAdoption(registry, {
        'ItemTab.tsx': `${editor}\n// <EffectEditorChain family="item/equipment-effects">`,
      }),
    ).toEqual([])
  })

  test('the base effect chain cannot supply the execution preview', () => {
    const editor = source('SkillTab.tsx')
    const head = 'preview={effectPreview({ effect, assetBase, assetReader, battleSprites })}'
    expect(editor.split(head)).toHaveLength(2)
    expect(
      validateEffectCardAdoption(registry, { 'SkillTab.tsx': editor.replace(head, '') }),
    ).toContain('skill/execution-effects must forward preview to the card')
  })
})

test('unmounting the item use editor does not receive credit for the throw chain', () => {
  const item = source('ItemTab.tsx')
  const disconnected = item.replace('<ItemUseEffectChainEditor', '<OtherEditor')
  expect(disconnected).not.toBe(item)
  const errors = validateEffectCardAdoption(registry, { 'ItemTab.tsx': disconnected })
  expect(errors).toContain('item/use-effects has no route-live EffectEditorChain owner')
  expect(errors).not.toContain('item/throw-effects has no route-live EffectEditorChain owner')
})

test('a lookalike Provider without a React context cannot stand in for the item editor', () => {
  const item = source('ItemUseEffectEditor.tsx')
  const replacement = item.replace(
    'const ItemEffectDraftContext = createContext(',
    'const ItemEffectDraftContext = makeOtherContext(',
  )
  expect(replacement).not.toBe(item)
  const errors = validateEffectCardAdoption(registry, { 'ItemUseEffectEditor.tsx': replacement })
  expect(errors).toContain('item/throw-effects has no route-live EffectEditorChain owner')
})

test('a declared list cannot supply choices to an unbound throw selector', () => {
  const use = source('ItemUseEffectEditor.tsx')
  const empty = use.replace('options={THROW_EFFECT_KINDS}', 'options={[]}')
  expect(empty).not.toBe(use)
  expect(validateEffectCardAdoption(registry, { 'ItemUseEffectEditor.tsx': empty })).toContain(
    'item/throw-effects kind census differs from its route-live source',
  )
}, 30_000)
