import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import {
  cachedScopedValues,
  hasVisibleLocalBinding,
  resolveScopedValueAt,
} from '../../../scripts/design-system-audit-ast.mjs'

export const uiRoot = dirname(dirname(fileURLToPath(import.meta.url)))
export function uiPath(file: string): string {
  return relative(uiRoot, file).split(sep).join('/')
}

export const watchedComponents = new Set([
  'DsFieldGroup',
  'DsWorkbench',
  'DsInspectorHost',
  'DsInspectorPortal',
  'DsInspectorTabs',
  'DsPropertyGrid',
  'DsPropertyRow',
])

export function isLayoutFieldComponent(name: string): boolean {
  return /^Ds[A-Za-z0-9]*Field$/.test(name)
}

export function officialDesignSystemBindings(
  sourceFile: ts.SourceFile,
  source: string,
): Map<string, string> {
  const bindings = new Map<string, string>()
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !statement.moduleSpecifier.text.startsWith('.')
    )
      continue
    const target = join(dirname(source), statement.moduleSpecifier.text)
      .split(sep)
      .join('/')
      .replace(/\.(?:[cm]?[jt]sx?)$/, '')
    for (const element of namedImports(statement)) {
      const imported = element.propertyName?.text ?? element.name.text
      const isOfficial =
        target === 'design-system/index' ||
        (target === 'design-system/controls' &&
          (imported === 'DsFieldGroup' || isLayoutFieldComponent(imported))) ||
        (target === 'design-system/workbench' &&
          imported !== 'DsFieldGroup' &&
          watchedComponents.has(imported))
      if (isOfficial) bindings.set(element.name.text, imported)
    }
  }
  return bindings
}

export function namedImports(statement: ts.ImportDeclaration) {
  const clause = statement.importClause
  if (
    !clause ||
    clause.isTypeOnly ||
    !clause.namedBindings ||
    !ts.isNamedImports(clause.namedBindings)
  )
    return []
  return clause.namedBindings.elements.filter((element) => !element.isTypeOnly)
}

export function portalNames(sourceFile: ts.SourceFile): Set<string> {
  const names = new Set<string>()
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== 'react-dom'
    )
      continue
    for (const element of namedImports(statement))
      if ((element.propertyName?.text ?? element.name.text) === 'createPortal')
        names.add(element.name.text)
  }
  return names
}

export function localInitializer(identifier: ts.Identifier) {
  const binding = resolveScopedValueAt(
    cachedScopedValues(identifier.getSourceFile()),
    identifier.text,
    identifier,
  )
  const declaration = binding?.declaration
  return declaration && ts.isVariableDeclaration(declaration) && ts.isIdentifier(declaration.name)
    ? declaration.initializer
    : undefined
}

export function assertOfficialDesignSystemTag(
  opening: ts.JsxOpeningLikeElement,
  sourceFile: ts.SourceFile,
  source: string,
  officialBindings: Map<string, string>,
  localBindings: ReturnType<typeof cachedScopedValues>,
): void {
  const tag = opening.tagName.getText(sourceFile)
  if (!watchedComponents.has(tag) && !isLayoutFieldComponent(tag)) return
  if (officialBindings.get(tag) === tag && !hasVisibleLocalBinding(localBindings, tag, opening))
    return
  const line = sourceFile.getLineAndCharacterOfPosition(opening.getStart(sourceFile)).line + 1
  throw new Error(`${source}:${line}: ${tag} must resolve to its canonical design-system export`)
}

export function recursiveFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(root, entry.name)
      return entry.isDirectory() ? recursiveFiles(path) : [path]
    })
    .sort()
}

export function isProductionTsx(file: string): boolean {
  const source = uiPath(file)
  return (
    file.endsWith('.tsx') &&
    !/(?:^|\/)(?:__tests__|fixtures?)(?:\/|$)/.test(source) &&
    !/\.(?:test|spec|stories|fixture)\.tsx$/.test(source)
  )
}

export function normalized(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function layoutSource(source: string, text: string) {
  return ts.createSourceFile(source, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

// Share immutable syntax trees within this suite. Override only the mutated module.
let initialSources: ReadonlyMap<string, ts.SourceFile> | undefined
export function productionSources(
  overrides: Record<string, string> = {},
): ReadonlyMap<string, ts.SourceFile> {
  initialSources ??= new Map(
    recursiveFiles(uiRoot)
      .filter((file) => isProductionTsx(file) && !uiPath(file).startsWith('design-system/'))
      .map((file) => {
        const source = uiPath(file)
        return [source, layoutSource(source, readFileSync(file, 'utf8'))]
      }),
  )
  if (!Object.keys(overrides).length) return initialSources
  const sources = new Map(initialSources)
  for (const [source, text] of Object.entries(overrides)) {
    if (!sources.has(source)) throw new Error(`Unknown layout source: ${source}`)
    sources.set(source, layoutSource(source, text))
  }
  return sources
}

export const componentAliasTarget = (node: ts.Expression): string | undefined => {
  let expression = node
  while (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isTypeAssertionExpression(expression) ||
    ts.isNonNullExpression(expression)
  )
    expression = expression.expression
  if (ts.isIdentifier(expression)) return expression.text
  if (
    ts.isCallExpression(expression) &&
    expression.arguments.length === 1 &&
    expression.arguments[0]
  ) {
    const callee = expression.expression
    const isMemo =
      (ts.isIdentifier(callee) && ['memo', 'forwardRef'].includes(callee.text)) ||
      (ts.isPropertyAccessExpression(callee) && ['memo', 'forwardRef'].includes(callee.name.text))
    if (isMemo) return componentAliasTarget(expression.arguments[0])
  }
  return undefined
}
