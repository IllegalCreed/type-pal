import ts from 'typescript'
import {
  cachedScopedValues,
  hasCanonicalNamedImport,
  hasVisibleLocalBinding,
  jsxAttribute,
  jsxTag,
  literalAttribute,
  resolveScopedValueAt,
  topLevelFunctionDefinitions,
} from './design-system-audit-ast.mjs'

// The host controls the source list. A manifest may identify a source, never supply a path to open.
const familyKeys = [
  'density',
  'fieldsLayout',
  'id',
  'kinds',
  'previewKinds',
  'privateBranch',
  'source',
  'verification',
]
const effectLists = new Map([
  ['actor/casualty-effects', 'branch.effects'],
  ['item/equipment-effects', 'equip?.effects??[]'],
  ['item/throw-effects', 'spec.effects'],
  ['item/use-effects', 'use.effects'],
  ['skill/base-effects', 'skill?.effects??[]'],
  ['skill/execution-effects', 'effects'],
])

function stringList(value) {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string' && entry.trim())
}

function familyProblems(family, index, sources) {
  const name = `effect-card families[${index}]`
  if (!family || typeof family !== 'object' || Array.isArray(family))
    return [`${name} must be an object`]
  const problems = []
  if (JSON.stringify(Object.keys(family).sort()) !== JSON.stringify(familyKeys))
    problems.push(`${name} must use exactly ${familyKeys.join(', ')}`)
  if (typeof family.id !== 'string' || !family.id.endsWith('-effects'))
    problems.push(`${name}.id must be a static *-effects adoption id`)
  if (!sources.includes(family.source) || family.source.includes('/'))
    problems.push(`${name} source must be a production TSX basename`)
  if (!['default', 'compact'].includes(family.density)) problems.push(`${name} has invalid density`)
  if (!['item', 'skill', 'equipment', 'casualty'].includes(family.fieldsLayout))
    problems.push(`${name} has invalid fieldsLayout`)
  if (!stringList(family.kinds) || !family.kinds.length)
    problems.push(`${name} must enumerate its effect kinds`)
  else if (new Set(family.kinds).size !== family.kinds.length)
    problems.push(`${name} contains duplicate kinds`)
  if (!stringList(family.previewKinds))
    problems.push(`${name} previewKinds must be an array of names`)
  if (typeof family.privateBranch !== 'boolean')
    problems.push(`${name} privateBranch must be boolean`)
  if (typeof family.verification !== 'string' || !family.verification.trim())
    problems.push(`${name} verification must be non-empty`)
  return problems
}

function descendants(root, matches) {
  const nodes = []
  function visit(node) {
    if (matches(node)) nodes.push(node)
    ts.forEachChild(node, visit)
  }
  if (root) visit(root)
  return nodes
}

function elements(root, name) {
  return descendants(
    root,
    (node) =>
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      (!name || jsxTag(node) === name),
  )
}

function prop(node, name) {
  const init = jsxAttribute(node, name)?.initializer
  return init && ts.isJsxExpression(init) ? init.expression : undefined
}

function bindingAt(name, site) {
  const value = resolveScopedValueAt(
    cachedScopedValues(site.getSourceFile()),
    name,
    site,
  )?.declaration
  return value && ts.isVariableDeclaration(value) ? value.initializer : undefined
}

function canonicalCardTag(node) {
  const name = jsxTag(node)
  const file = node.getSourceFile()
  if (hasVisibleLocalBinding(cachedScopedValues(file), name, node)) return false
  return hasCanonicalNamedImport(file, name, name, './EffectEditorCard.js')
}

function optionList(id, options, card) {
  if (!options) return undefined
  if (id === 'actor/casualty-effects') return options
  if (id === 'item/throw-effects')
    return options.getText() === 'THROW_EFFECT_KINDS'
      ? bindingAt('THROW_EFFECT_KINDS', card)
      : undefined
  if (!ts.isCallExpression(options)) return undefined
  const expression = options.expression.getText()
  if (id === 'item/use-effects') {
    const filter = bindingAt('compatibleKindsAt', card)
    if (
      expression !== 'compatibleKindsAt' ||
      !filter ||
      !ts.isArrowFunction(filter) ||
      !ts.isCallExpression(filter.body) ||
      filter.body.expression.getText() !== 'EFFECT_KINDS.filter'
    )
      return undefined
  } else if (id === 'skill/execution-effects') {
    const choices = bindingAt('availableEffectKinds', card)
    if (
      expression !== 'availableEffectKinds.map' ||
      !choices ||
      !ts.isConditionalExpression(choices) ||
      choices.whenFalse.getText() !== 'EFFECT_KINDS' ||
      !ts.isCallExpression(choices.whenTrue) ||
      choices.whenTrue.expression.getText() !== 'EFFECT_KINDS.filter'
    )
      return undefined
  } else if (expression !== 'EFFECT_KINDS.map') return undefined
  return bindingAt('EFFECT_KINDS', card)
}

function kindsFromOptions(id, card) {
  const selects = elements(prop(card, 'kindControl'), 'DsSelect')
  if (selects.length !== 1) return undefined
  const options = prop(selects[0], 'options')
  const array = optionList(id, options, card)
  if (!array || !ts.isArrayLiteralExpression(array)) return undefined
  const key = ['actor/casualty-effects', 'item/use-effects', 'item/throw-effects'].includes(id)
    ? 'value'
    : 'v'
  return array.elements.map((row) => {
    if (!ts.isObjectLiteralExpression(row)) return undefined
    const entry = row.properties.find(
      (property) => ts.isPropertyAssignment(property) && property.name.getText() === key,
    )
    return entry && ts.isStringLiteral(entry.initializer) ? entry.initializer.text : undefined
  })
}

function checkReorder(id, card, problems) {
  const key = bindingAt('reorderKey', card)
  const expr = key && ts.isNonNullExpression(key) ? key.expression : key
  const keys = expr && ts.isElementAccessExpression(expr) ? expr.expression : undefined
  if (
    prop(card, 'key')?.getText() !== 'reorderKey' ||
    prop(card, 'itemKey')?.getText() !== 'reorderKey' ||
    !keys ||
    !ts.isPropertyAccessExpression(keys) ||
    keys.name.text !== 'keys' ||
    !ts.isIdentifier(keys.expression)
  ) {
    problems.push(`${id} must bind each card to its stable reorderKey`)
    return
  }
  const handle = keys.expression.text
  const hook = bindingAt(handle, card)
  if (
    !hook ||
    !ts.isCallExpression(hook) ||
    hook.expression.getText() !== 'useDsReorderKeys' ||
    hook.arguments[0]?.getText().replace(/\s/g, '') !== effectLists.get(id) ||
    hook.arguments[1]?.getText().replace(/\s/g, '') !== '(effect)=>JSON.stringify(effect)'
  )
    problems.push(`${id} must derive reorder tokens from serializable effect identity`)
  const onRemove = prop(card, 'onRemove')
  const first =
    onRemove && ts.isArrowFunction(onRemove) && ts.isBlock(onRemove.body)
      ? onRemove.body.statements[0]
      : undefined
  if (
    !first ||
    !ts.isExpressionStatement(first) ||
    first.expression.getText() !== `${handle}.remove(${expr.argumentExpression.getText()})`
  )
    problems.push(`${id} must remove its occurrence token before deleting a card`)
  if (id === 'item/use-effects') {
    const change = bindingAt('changeKind', card)
    const retained = descendants(change, ts.isIfStatement).some(
      (branch) =>
        branch.expression.getText() === 'EXCLUSIVE_EFFECTS.has(kind)' &&
        ts.isExpressionStatement(branch.thenStatement) &&
        branch.thenStatement.expression.getText() === `${handle}.retain(index)`,
    )
    if (!retained)
      problems.push(`${id} must retain the selected token when a kind becomes exclusive`)
  }
}

function checkBranches(family, card, live, problems) {
  const { id } = family
  const kind = prop(card, 'effectKind')
  const usesPrivate = Boolean(
    kind &&
      ts.isConditionalExpression(kind) &&
      kind.condition.getText() === 'privateScript' &&
      ts.isStringLiteral(kind.whenTrue) &&
      kind.whenTrue.text === 'author-private-script',
  )
  const editor = elements(card.parent, 'ItemPrivateScriptBodyEditor').some(live)
  if (usesPrivate !== family.privateBranch || editor !== family.privateBranch)
    problems.push(`${id} private branch does not match the registered card`)

  const preview = prop(card, 'preview')
  const helper = topLevelFunctionDefinitions(card.getSourceFile()).get('effectPreview')
  if (
    helper &&
    (!preview || !ts.isCallExpression(preview) || preview.expression.getText() !== 'effectPreview')
  )
    problems.push(`${id} must forward preview to the card`)
  const kinds = []
  for (const branch of helper?.body.statements ?? []) {
    if (!ts.isIfStatement(branch) || !ts.isBinaryExpression(branch.expression)) continue
    const { left, operatorToken, right } = branch.expression
    if (
      left.getText() === 'effect.kind' &&
      operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
      ts.isStringLiteral(right) &&
      elements(branch.thenStatement, 'BattleSpriteInlinePreview').length
    )
      kinds.push(right.text)
  }
  if (
    JSON.stringify(kinds) !== JSON.stringify(family.previewKinds) ||
    kinds.some((kind) => !family.kinds.includes(kind))
  )
    problems.push(`${id} preview kinds differ from its route-live source`)
}

function checkFamily(family, chain, collection, live, problems) {
  const { id } = family
  if (!chain || !live(chain) || chain.getSourceFile().fileName !== family.source) {
    problems.push(`${id} has no route-live EffectEditorChain owner`)
    return
  }
  if (
    !collection ||
    !live(collection) ||
    !elements(chain.parent, 'DsReorderCollection').includes(collection)
  ) {
    problems.push(`${id} is not the declared DsReorderCollection adoption owner`)
    return
  }
  const cards = elements(collection.parent, 'EffectEditorCard').filter(live)
  if (cards.length !== 1) {
    problems.push(
      cards.length
        ? `${id} has multiple card owners`
        : `${id} has no route-live EffectEditorCard item owner`,
    )
    return
  }
  const [card] = cards
  if (!canonicalCardTag(card) || !canonicalCardTag(chain))
    problems.push(`${id} must import the canonical EffectEditorCard and EffectEditorChain`)
  if (literalAttribute(card, 'density') !== family.density)
    problems.push(`${id} does not consume its declared ${family.density} density`)
  if (literalAttribute(card, 'fieldsLayout') !== family.fieldsLayout)
    problems.push(`${id} does not consume fieldsLayout ${family.fieldsLayout}`)
  const kinds = kindsFromOptions(id, card)
  if (JSON.stringify(kinds) !== JSON.stringify(family.kinds))
    problems.push(`${id} kind census differs from its route-live source`)
  checkReorder(id, card, problems)
  checkBranches(family, card, live, problems)
}

function checkCardOwner(file, live, problems) {
  const body = topLevelFunctionDefinitions(file).get('EffectEditorCard')?.body
  const nodes = elements(body).filter(live)
  const item = nodes.find((n) => jsxTag(n) === 'DsReorderItem')
  if (
    !item ||
    literalAttribute(item, 'as') !== 'li' ||
    literalAttribute(item, 'layout') !== 'overlay' ||
    prop(item, 'itemKey')?.getText() !== 'props.itemKey'
  )
    problems.push('EffectEditorCard must use an overlay list item with props.itemKey')
  const header = nodes.find((n) => literalAttribute(n, 'data-effect-editor-header') === 'true')
  const panel = nodes.find((n) => literalAttribute(n, 'className') === 'effect-editor-card__body')
  if (!header || !panel || header.pos >= panel.pos)
    problems.push('EffectEditorCard header must precede its parameter body')
  if (!nodes.some((n) => literalAttribute(n, 'data-effect-editor-fields') === 'true'))
    problems.push('EffectEditorCard is missing its fields')
  if (!nodes.some((n) => jsxTag(n) === 'DsIconButton' && literalAttribute(n, 'size') === 'compact'))
    problems.push('EffectEditorCard requires compact delete action')
}
function checkLayout(css, problems) {
  const editorCss = css.replace(/\/\*[\s\S]*?\*\//g, '')
  if (
    !/\.ds-reorder-item\.effect-editor-card-item\[data-layout="overlay"\]\s*>\s*\.ds-reorder-item__rail\s*\{[^}]*inset-block-start:\s*0[^}]*block-size:\s*calc\([^)]*var\(--ds-control-height\)/.test(
      editorCss,
    ) ||
    !/\.effect-editor-card-item\[data-layout="overlay"\]:has\([\s\S]*?data-density="compact"[\s\S]*?\.ds-reorder-item__rail\s*\{[^}]*block-size:\s*calc\([^)]*var\(--ds-control-height-compact\)/.test(
      editorCss,
    )
  )
    problems.push('EffectEditorCard overlay handle is not header-aligned')
  const responsiveHandleRule = editorCss.match(
    /@container effect-editor-card \(max-width: 520px\)\s*\{[\s\S]*?\.ds-reorder-item\.effect-editor-card-item\[data-layout="overlay"\]\s*>\s*\.ds-reorder-item__rail\s*\{([^}]*)\}/,
  )
  if (
    !responsiveHandleRule ||
    !/block-size:\s*calc\([^)]*var\(--ds-control-height-compact\)/.test(responsiveHandleRule[1])
  )
    problems.push('EffectEditorCard responsive overlay handle is not first-row aligned')
  const fullSpanRule = editorCss.match(
    /\.effect-editor-card__fields\s*>\s*\.item-effect-field-wide[^{]*\{([^}]*)\}/,
  )
  if (!fullSpanRule || !/grid-column:\s*1\s*\/\s*-1/.test(fullSpanRule[1]))
    problems.push('EffectEditorCard lost its full-span nested field contract')
  if (/skill-effect-card|item-effect-row-head/.test(editorCss))
    problems.push('stale private effect-card CSS remains after shared owner adoption')
}

/** Require both a unique declaration in production JSX and a path from an editor route. */
export function auditEffectCards(document, { sources, read, parse, sites }) {
  if (
    document?.version !== 1 ||
    document.owner !== 'EffectEditorCard' ||
    !Array.isArray(document.families)
  )
    return [
      'effect-card-adoption.json must contain { version: 1, owner: "EffectEditorCard", families: [] }',
    ]
  const problems = document.families.flatMap((family, index) =>
    familyProblems(family, index, sources),
  )
  if (problems.length) return problems
  const ids = new Set(document.families.map((family) => family.id))
  if (ids.size !== document.families.length) problems.push('duplicate effect-card family')
  const chains = new Map()
  const collections = new Map()
  for (const source of sources) {
    const content = read(source)
    if (!content.includes('EffectEditorChain') && !content.includes('adoptionId')) continue
    for (const node of elements(parse(source, content))) {
      const chain = jsxTag(node) === 'EffectEditorChain'
      if (!chain && jsxTag(node) !== 'DsReorderCollection') continue
      const id = literalAttribute(node, chain ? 'family' : 'adoptionId')
      if (!chain && !id?.endsWith('-effects')) continue
      if (!ids.has(id)) problems.push(`unregistered effect-card family ${id ?? '(dynamic)'}`)
      const owners = chain ? chains : collections
      if (owners.has(id))
        problems.push(`effect-card family ${id} must have exactly one ${jsxTag(node)} owner`)
      owners.set(id, node)
    }
  }
  const routes = sites(sources)
  for (const family of document.families) {
    const locations = routes.get(family.id.split('/')[0])
    const live = (node) => locations?.get(node.getSourceFile().fileName)?.has(node.getStart())
    checkFamily(family, chains.get(family.id), collections.get(family.id), live, problems)
  }
  const file = 'EffectEditorCard.tsx'
  const liveOwner = (node) =>
    [...routes.values()].some((route) => route.get(file)?.has(node.getStart()))
  checkCardOwner(parse(file, read(file)), liveOwner, problems)
  checkLayout(read('editor.css'), problems)
  return problems
}
