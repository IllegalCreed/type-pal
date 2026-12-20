import { lstatSync, realpathSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'

export function isMigrationRelativePath(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    !isAbsolute(path) &&
    !/^[A-Za-z]:/.test(path) &&
    !path.includes('\\') &&
    !path.includes('\0') &&
    path.split('/').every((part) => part && part !== '.' && part !== '..')
  )
}

/** Check each owned component before local I/O. No lock spans this check and the open. */
export function assertMigrationFilePath(repo: string, path: string, label: string): string {
  if (!isMigrationRelativePath(path)) throw new Error(`${label} 必须是规范仓库相对路径: ${path}`)
  const parts = path.split('/')
  let current = realpathSync(repo)
  for (let index = 0; index < parts.length; index++) {
    current = resolve(current, parts[index]!)
    // lstat sees dangling links. existsSync deliberately must not precede it.
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (!stat) continue
    if (stat.isSymbolicLink()) throw new Error(`${label} 不得经过符号链接: ${path}`)
    if (index < parts.length - 1 ? !stat.isDirectory() : !stat.isFile())
      throw new Error(`${label} 路径类型无效: ${path}`)
  }
  return current
}
