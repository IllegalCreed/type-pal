import type ts from 'typescript'

export function verificationTestPaths(text: string): string[]
export function isTestFile(path: string): boolean
export function readFieldSources(): Map<string, ts.SourceFile>
export function sourceDeclaresControlOwner(source: ts.SourceFile, owner: string): boolean
export function hasDraftControl(source: ts.SourceFile): boolean
export interface Violation {
  file: string
  line: number
  rule: 'continuous-onchange-project-mutation'
}
export function violationsInSource(
  source: ts.SourceFile,
  file: string,
  enforceIndirect: boolean,
  aggregateControlOwners: ReadonlySet<string>,
): Violation[]
