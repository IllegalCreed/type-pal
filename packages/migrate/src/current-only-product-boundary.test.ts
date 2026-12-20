import { readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  validateCurrentManifestStartup,
  validateProjectRelativePath,
  validateSceneIndex,
} from '@type-pal/content'
import ts from 'typescript'
import { expect, test } from 'vitest'
import { moduleLiteral, productionSources } from './__tests__/production-sources.js'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const roots = [
  'packages/content/src',
  'packages/reforge/src',
  'packages/reforge/scripts',
  'packages/editor/src',
  'packages/migrate/src',
  'packages/migrate/scripts',
]

// V1 and V2 occur in independent current formats (asset catalog, transaction journal).
// Retain the retired V5 and V8+ module families. Compare SAVE values separately below.
const retiredEpoch = '(?:5|[89]|1[0-9]|2[0-2])(?![0-9])'
const epochToken = new RegExp(
  `(?:^|[/_.-])(?:v|(?:content|manifest|project|save)[-_.]?v?)${retiredEpoch}(?=$|[/_.-])`,
  'i',
)
const epochSymbol = new RegExp(
  `(?:^v|V|(?:Content|Manifest|Project|Save)V?|(?:content|manifest|project|save)v?)${retiredEpoch}`,
)

function retiredName(value: string): boolean {
  return (
    /^(?:Compat|Upgrade)|Legacy(?:Content|Manifest|Project|Save)/.test(value) ||
    epochSymbol.test(value)
  )
}

function retiredPath(path: string) {
  const normalized = path.replaceAll('\\', '/')
  return (
    epochToken.test(normalized) ||
    /(?:^|[/_.-])(?:compat|upgrade)(?=$|[/_.-])/i.test(normalized) ||
    /(?:legacy[-_.]?(?:content|manifest|project|save)|(?:content|manifest|project|save)[-_.]?legacy)/i.test(
      normalized,
    )
  )
}

function memberName(node: ts.Expression): string | undefined {
  if (ts.isIdentifier(node)) return node.text
  if (ts.isPropertyAccessExpression(node)) return node.name.text
  if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression))
    return node.argumentExpression.text
  if (ts.isParenthesizedExpression(node)) return memberName(node.expression)
  return undefined
}

function obsoleteNumber(field: ts.Expression, value: ts.Expression, saveCodec: boolean) {
  if (ts.isParenthesizedExpression(value)) return obsoleteNumber(field, value.expression, saveCodec)
  if (!ts.isNumericLiteral(value)) return false
  const name = memberName(field)
  const limit =
    name === 'contentVersion'
      ? CONTENT_VERSION
      : name === 'minimumSaveVersion' || (name === 'version' && saveCodec)
        ? CURRENT_PROJECT_MINIMUM_SAVE_VERSION
        : 0
  return +value.text > 0 && +value.text < limit
}

function oldDeclaration(node: ts.Node) {
  if (ts.isNamespaceExport(node)) return retiredName(node.name.text)
  if (ts.isExportSpecifier(node))
    return (
      retiredName(node.name.text) ||
      Boolean(node.propertyName && retiredName(node.propertyName.text))
    )
  if (
    ts.isTypeAliasDeclaration(node) ||
    ts.isInterfaceDeclaration(node) ||
    ts.isClassDeclaration(node) ||
    ts.isEnumDeclaration(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isVariableDeclaration(node)
  ) {
    return Boolean(node.name && ts.isIdentifier(node.name) && retiredName(node.name.text))
  }
  return false
}

function retiredPublisherUse(node: ts.Node): string | undefined {
  if (
    (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node)) &&
    /(?:_transitions\/|content\/migrations\/|script-v4-v5)/.test(node.text)
  )
    return 'historical output'
  if (
    ts.isIdentifier(node) &&
    /^(?:rewind|transitionSeal|extractLegacyScriptEdges|LegacySavePayload)$/i.test(node.text)
  )
    return 'old publisher'
  return undefined
}

function retiredRuntimeUse(node: ts.Node): string | undefined {
  if (ts.isIdentifier(node) && ['loadProjectFrom', 'loadAllScriptChunks'].includes(node.text))
    return 'old loader'
  if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return undefined
  const owner = memberName(node.expression)
  const property = memberName(node)
  if (owner === 'manifest' && (property === 'entryScene' || property === 'startWorld'))
    return 'top-level startup'
  if (owner === 'startWorld' && property === 'learnedSkills') return 'retired startWorld field'
  return undefined
}

const comparisons = new Set(['===', '!==', '==', '!=', '<', '>', '<=', '>='])
function violations(path: string, source: string) {
  const findings: string[] = []
  const migration = path.startsWith('packages/migrate/')
  const saveCodec = path.startsWith('packages/reforge/src/save/')
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest)
  function inspect(node: ts.Node): string | undefined {
    const module = moduleLiteral(node)
    if (module && (retiredPath(module) || (!migration && module.endsWith('/loader.js'))))
      return 'retired module'
    if (oldDeclaration(node)) return 'retired symbol'
    if (
      ts.isBinaryExpression(node) &&
      comparisons.has(node.operatorToken.getText(file)) &&
      (obsoleteNumber(node.left, node.right, saveCodec) ||
        obsoleteNumber(node.right, node.left, saveCodec))
    )
      return 'retired version'
    return migration ? retiredPublisherUse(node) : retiredRuntimeUse(node)
  }
  function visit(node: ts.Node): void {
    const reason = inspect(node)
    if (reason) {
      const { line } = file.getLineAndCharacterOfPosition(node.getStart(file))
      findings.push(`${path}:${line + 1}: ${reason}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return findings
}

test.each([
  'demo',
  'e2e-own',
  'pal',
])('%s publishes only current, scene-indexed entry points', (id) => {
  const dir = join(repoRoot, 'projects', id)
  const raw: unknown = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const { manifest } = validateCurrentManifestStartup(raw)
  const scenes = manifest.content.scenes
  if (!scenes) throw new Error(`${id}: manifest 缺 content.scenes`)
  const indexPath = validateProjectRelativePath(
    `${scenes.replace(/\/$/, '')}/index.json`,
    'content.scenes index',
  )
  const index = validateSceneIndex(
    JSON.parse(readFileSync(join(dir, indexPath), 'utf8')),
    indexPath,
  )
  validateCurrentManifestStartup(
    raw,
    index.scenes.map((s) => s.id),
    `projects/${id}/manifest.json`,
  )
  expect(manifest.contentVersion).toBe(23)
  expect(manifest.minimumSaveVersion).toBe(12)
  expect(raw).not.toHaveProperty('entryScene')
  expect(raw).not.toHaveProperty('startWorld')
  for (const entry of manifest.entryPoints)
    expect(entry.startWorld).not.toHaveProperty('learnedSkills')
})

for (const root of roots) {
  // Parsing the entire editor AST under V8 coverage can exceed Vitest's default five seconds.
  const options = root === 'packages/editor/src' ? { timeout: 10_000 } : {}
  test(`${root} has only current product and publication code`, options, () => {
    const paths = productionSources(join(repoRoot, root))
    expect(paths.length, root).toBeGreaterThan(0)
    const actual = paths.flatMap((path) => {
      const rel = relative(repoRoot, path).split(sep).join('/')
      if (retiredPath(rel)) return [rel]
      return violations(rel, readFileSync(path, 'utf8'))
    })
    expect(actual, actual.join('\n')).toEqual([])
  })
}

test.each([
  ['content18-parser.ts', true],
  ['content-22/manifest.ts', true],
  ['v18/transform.ts', true],
  ['project-v9-compat.ts', true],
  ['legacy-dialog.ts', false],
  ['current-project.ts', false],
  ['content23.ts', false],
  ['scene-index-v1.ts', false],
  ['src\\\\v20\\\\old.ts', true],
] as const)('retired module path %s', (path, expected) => expect(retiredPath(path)).toBe(expected))

test.each([
  ["import(\n './v18/code.js'\n)", 'retired module'],
  ["export * from './content22-parser.js'", 'retired module'],
  ["require('./project-v9-compat.js')", 'retired module'],
  ['export class Content18Parser {}', 'retired symbol'],
  ['const v18Migration = {}', 'retired symbol'],
  ['enum ContentV18 {}', 'retired symbol'],
  ['export {\n read as Content22Parser\n}', 'retired symbol'],
  ['if(22===project.contentVersion)fallback()', 'retired version'],
  ['data.minimumSaveVersion<=11', 'retired version'],
  ["manifest['entryScene']", 'top-level startup'],
  ['slot.version === 11', 'retired version'],
] as const)('detects %s', (source, reason) => {
  const path = 'packages/reforge/src/save/open.ts'
  expect(violations(path, source)).toEqual([expect.stringContaining(reason)])
})
test('version guard ignores data, comments, longer names and current checks', () => {
  expect(
    violations(
      'packages/editor/src/save.ts',
      `// manifest.entryScene
 const message = "contentVersion === 20"
 const done = record.version === 1 && save.minimumSaveVersion === 12 && project.contentVersion === 23
 interface AssetCatalogV1 {}\n interface JournalV2 {}\n const Save120 = true`,
    ),
  ).toEqual([])
})
