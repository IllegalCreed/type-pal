import type ts from 'typescript'

interface Binding {
  scope: ts.Node
  declaration: ts.Node
}
type Bindings = ReadonlyMap<string, readonly Binding[]>
export function cachedScopedValues(source: ts.SourceFile): Bindings
export function resolveScopedValueAt(
  bindings: Bindings,
  name: string,
  usage: ts.Node,
): Binding | undefined
export function hasVisibleLocalBinding(bindings: Bindings, name: string, usage: ts.Node): boolean
export function jsxAttribute(
  node: ts.JsxOpeningLikeElement,
  name: string,
): ts.JsxAttribute | undefined
export function jsxClassValueTokens(initializer: ts.JsxAttributeValue | undefined): string[]
export function enclosingNamedComponent(node: ts.Node): string | undefined
