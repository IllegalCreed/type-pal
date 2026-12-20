/** JSON file publication contract, independent of any source converter. */
export type MigrationJson =
  | null
  | boolean
  | number
  | string
  | MigrationJson[]
  | { [key: string]: MigrationJson }
export interface MigrationFileSet {
  files: Map<string, MigrationJson>
  managedFiles: Set<string>
}

/** Narrow only the JSON container. Each loader checks the fields it actually consumes. */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
