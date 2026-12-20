import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

export function productionSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : productionSources(path)
    return entry.isFile() &&
      /\.(?:[mc]?[jt]s|[jt]sx)$/.test(entry.name) &&
      !/\.(?:spec|test)\./.test(entry.name)
      ? [path]
      : []
  })
}

// Only syntax that names a module. A path in a diagnostic or a comment is not a dependency.
export function moduleLiteral(node: ts.Node): string | undefined {
  let value: ts.Node | undefined
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) value = node.moduleSpecifier
  else if (ts.isExternalModuleReference(node)) value = node.expression
  else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
    value = node.argument.literal
  else if (
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
  )
    value = node.arguments[0]
  return value && ts.isStringLiteralLike(value) ? value.text : undefined
}
