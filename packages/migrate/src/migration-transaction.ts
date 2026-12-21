import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import { sha256 } from './migration-hash.js'
import { assertMigrationFilePath } from './migration-path.js'

const CONTROL_REL = '.type-pal-migrate'
const JOURNAL_REL = `${CONTROL_REL}/pal-journal.json`

function stagingPath(transactionId: string, index: number): string {
  return `${CONTROL_REL}/transactions/${transactionId}/stage/${String(index).padStart(6, '0')}`
}

interface TransactionChangeBase {
  target: string
  content?: string
  /** catalog 发布前必须仍满足的磁盘闭包；会持久化进 journal 供恢复路径复核。 */
  preconditions?: readonly TransactionPrecondition[]
}

export type TransactionChange = TransactionChangeBase &
  (
    | { scope: 'project' | 'catalog'; expectedPreviousHash: string | null }
    | { scope: 'baseline'; expectedPreviousHash?: never }
  )

export interface TransactionPrecondition {
  target: string
  hash: string
}

interface JournalOperation {
  kind: 'write' | 'delete'
  target: string
  scope: TransactionChange['scope']
  staged?: string
  hash?: string
  previousHash: string | null
  preconditions?: TransactionPrecondition[]
}

interface JournalV2 {
  version: 2
  id: string
  operations: JournalOperation[]
}

export interface TransactionOptions {
  afterOperation?: (operation: JournalOperation, index: number) => void
}

function safeRel(path: string): string {
  if (isAbsolute(path) || path.split('/').some((part) => part === '..'))
    throw new Error(`事务目标必须是仓库内相对路径: ${path}`)
  return path.replace(/^\.\//, '')
}

const HASH_RE = /^[a-f0-9]{64}$/
const TRANSACTION_ID_RE = /^[a-f0-9]{16}$/

function strictRepoRel(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\\'))
    throw new Error(`迁移事务 journal ${label} 路径无效`)
  if (isAbsolute(value) || value.startsWith('./'))
    throw new Error(`迁移事务 journal ${label} 必须是规范仓库相对路径`)
  const parts = value.split('/')
  if (parts.some((part) => part === '' || part === '.' || part === '..'))
    throw new Error(`迁移事务 journal ${label} 不得越界: ${value}`)
  return value
}

function assertNoSymlinkPath(repo: string, relativePath: string, label: string): void {
  assertMigrationFilePath(repo, relativePath, `迁移事务 journal ${label}`)
}

function assertScopeTarget(
  scope: unknown,
  target: string,
): asserts scope is JournalOperation['scope'] {
  if (scope === 'project') {
    // A journal may outlive the version that staged it. Neither a stale journal
    // nor a malformed baseline can re-author scenes, scripts or startup settings.
    if (
      !/^projects\/pal\/content\/(?:(?:actors|shops|tilesets)|maps\/(?:index|map-\d{3}))\.json$/.test(
        target,
      ) &&
      !target.startsWith('projects/pal/assets/migrated/')
    )
      throw new Error(`project scope 目标越界: ${target}`)
    return
  }
  if (scope === 'baseline') {
    if (!target.startsWith('packages/migrate/baselines/pal/'))
      throw new Error(`baseline scope 目标越界: ${target}`)
    return
  }
  if (scope === 'catalog') {
    if (target !== 'projects/pal/assets/index.json')
      throw new Error(`catalog scope 目标必须是固定 catalog: ${target}`)
    return
  }
  throw new Error(`迁移事务 journal scope 无效: ${String(scope)}`)
}

/** 恢复路径不信任磁盘 journal：全量验证完才允许写入或清理。 */
function validateJournal(repo: string, raw: unknown): JournalV2 {
  if (!raw || typeof raw !== 'object') throw new Error('迁移事务 journal 格式无效')
  const candidate = raw as Partial<JournalV2>
  if (candidate.version !== 2 || !TRANSACTION_ID_RE.test(candidate.id ?? ''))
    throw new Error('迁移事务 journal 版本或 id 无效')
  if (!Array.isArray(candidate.operations)) throw new Error('迁移事务 journal 操作表无效')
  const id = candidate.id!
  const targets = new Set<string>()
  const operations: JournalOperation[] = candidate.operations.map((rawOperation, index) => {
    if (!rawOperation || typeof rawOperation !== 'object')
      throw new Error(`迁移事务 journal 操作 ${index} 无效`)
    const input = rawOperation as Partial<JournalOperation>
    const target = strictRepoRel(input.target, `operations[${index}].target`)
    assertScopeTarget(input.scope, target)
    assertNoSymlinkPath(repo, target, `operations[${index}].target`)
    if (targets.has(target)) throw new Error(`迁移事务 journal 包含重复目标: ${target}`)
    targets.add(target)
    if (input.kind !== 'write' && input.kind !== 'delete')
      throw new Error(`迁移事务 journal 操作 kind 无效: ${target}`)
    if (input.previousHash !== null && !HASH_RE.test(input.previousHash ?? ''))
      throw new Error(`迁移事务 journal previousHash 无效: ${target}`)
    const expectedStaged = stagingPath(id, index)
    if (input.kind === 'write') {
      if (!HASH_RE.test(input.hash ?? ''))
        throw new Error(`迁移事务 journal write hash 无效: ${target}`)
      const staged = strictRepoRel(input.staged, `operations[${index}].staged`)
      if (staged !== expectedStaged) throw new Error(`迁移事务 journal staging 路径不符: ${target}`)
      assertNoSymlinkPath(repo, staged, `operations[${index}].staged`)
    } else if (input.staged !== undefined || input.hash !== undefined) {
      throw new Error(`迁移事务 journal delete 不得携带 staging/hash: ${target}`)
    }
    if (input.preconditions !== undefined && !Array.isArray(input.preconditions))
      throw new Error(`迁移事务 journal preconditions 无效: ${target}`)
    if (input.scope !== 'catalog' && input.preconditions?.length)
      throw new Error(`只有 catalog 操作可以携带前置条件: ${target}`)
    const preconditions = input.preconditions?.map((rawPrecondition, preconditionIndex) => {
      if (!rawPrecondition || typeof rawPrecondition !== 'object')
        throw new Error(`迁移事务 journal precondition 无效: ${target}`)
      const precondition = rawPrecondition as Partial<TransactionPrecondition>
      const preconditionTarget = strictRepoRel(
        precondition.target,
        `operations[${index}].preconditions[${preconditionIndex}].target`,
      )
      if (!preconditionTarget.startsWith('projects/pal/'))
        throw new Error(`catalog 前置条件目标越界: ${preconditionTarget}`)
      if (!HASH_RE.test(precondition.hash ?? ''))
        throw new Error(`catalog 前置条件 hash 无效: ${preconditionTarget}`)
      assertNoSymlinkPath(repo, preconditionTarget, 'catalog precondition')
      return { target: preconditionTarget, hash: precondition.hash! }
    })
    return {
      kind: input.kind,
      target,
      scope: input.scope,
      previousHash: input.previousHash!,
      ...(input.kind === 'write' ? { staged: input.staged!, hash: input.hash! } : {}),
      ...(preconditions ? { preconditions } : {}),
    }
  })
  const journal: JournalV2 = { version: 2, id, operations }
  validateCatalogOrdering(operations)
  return journal
}

function syncFile(path: string): void {
  const fd = openSync(path, 'r')
  try {
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

function syncDir(path: string): void {
  const fd = openSync(path, 'r')
  try {
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

function targetMatches(repo: string, operation: JournalOperation): boolean {
  const target = resolve(repo, operation.target)
  if (operation.kind === 'delete') return !existsSync(target)
  return existsSync(target) && sha256(readFileSync(target)) === operation.hash
}

function validateCatalogOrdering(operations: readonly JournalOperation[]): void {
  const catalogTarget = 'projects/pal/assets/index.json'
  const catalogs = operations.filter(
    (operation) => operation.scope === 'catalog' || operation.target === catalogTarget,
  )
  if (catalogs.length > 1) throw new Error('迁移事务只能包含一个 catalog 操作')
  const catalog = catalogs[0]
  if (!catalog) return
  if (catalog.scope !== 'catalog' || catalog.target !== catalogTarget)
    throw new Error('catalog 操作必须使用 catalog scope 与固定目标')
  if (catalog.kind !== 'write') throw new Error('catalog 操作只能写入，不能删除')
  if (operations.at(-1) !== catalog) throw new Error('catalog 操作必须是事务最后一项')
  if (!catalog.preconditions?.length) throw new Error('catalog 操作缺资源闭包前置条件')
}

function assertPreviousTarget(repo: string, operation: JournalOperation): void {
  const target = resolve(repo, operation.target)
  const actual = existsSync(target) ? sha256(readFileSync(target)) : null
  if (actual !== operation.previousHash)
    throw new Error(`事务目标在提交窗口被修改: ${operation.target}`)
}

function assertPlannedTarget(repo: string, change: TransactionChange): void {
  if (change.scope === 'baseline') return
  const target = resolve(repo, change.target)
  const actual = existsSync(target) ? sha256(readFileSync(target)) : null
  if (actual !== change.expectedPreviousHash)
    throw new Error(`事务目标已偏离规划快照: ${change.target}`)
}

function assertPreconditions(repo: string, operation: JournalOperation): void {
  for (const precondition of operation.preconditions ?? []) {
    const target = resolve(repo, precondition.target)
    if (!existsSync(target) || sha256(readFileSync(target)) !== precondition.hash)
      throw new Error(`catalog 发布前资源闭包不符: ${precondition.target}`)
  }
}

function applyJournal(repo: string, journal: JournalV2, options: TransactionOptions = {}): void {
  validateCatalogOrdering(journal.operations)
  journal.operations.forEach((operation, index) => {
    const target = resolve(repo, operation.target)
    assertPreconditions(repo, operation)
    if (!targetMatches(repo, operation)) {
      assertPreviousTarget(repo, operation)
      if (operation.kind === 'delete') {
        unlinkSync(target)
        syncDir(dirname(target))
      } else {
        const staged = resolve(repo, operation.staged!)
        if (!existsSync(staged) || sha256(readFileSync(staged)) !== operation.hash)
          throw new Error(`事务恢复缺少有效 staging: ${operation.target}`)
        mkdirSync(dirname(target), { recursive: true })
        renameSync(staged, target)
        syncFile(target)
        syncDir(dirname(target))
      }
    }
    options.afterOperation?.(operation, index)
  })
  for (const operation of journal.operations) {
    if (!targetMatches(repo, operation)) throw new Error(`事务提交后哈希不符: ${operation.target}`)
  }
}

function cleanup(repo: string, journal: JournalV2): void {
  const journalPath = resolve(repo, JOURNAL_REL)
  if (existsSync(journalPath)) unlinkSync(journalPath)
  rmSync(resolve(repo, CONTROL_REL, 'transactions', journal.id), { recursive: true, force: true })
}

export function recoverMigrationTransaction(repo: string): boolean {
  const journalPath = resolve(repo, JOURNAL_REL)
  if (!existsSync(journalPath)) return false
  assertNoSymlinkPath(repo, JOURNAL_REL, 'journal')
  const journal = validateJournal(repo, JSON.parse(readFileSync(journalPath, 'utf8')))
  applyJournal(repo, journal)
  cleanup(repo, journal)
  return true
}

export function hasPendingMigrationTransaction(repo: string): boolean {
  return existsSync(resolve(repo, JOURNAL_REL))
}

export function commitMigrationTransaction(
  repo: string,
  changes: readonly TransactionChange[],
  options: TransactionOptions = {},
): void {
  assertNoSymlinkPath(repo, JOURNAL_REL, 'journal')
  if (existsSync(resolve(repo, JOURNAL_REL)))
    throw new Error('存在未恢复迁移事务；请先调用 recoverMigrationTransaction')
  assertNoSymlinkPath(repo, `${JOURNAL_REL}.tmp`, 'journal temporary')
  const normalized = changes.map((change) => ({
    ...change,
    target: safeRel(change.target),
    ...(change.preconditions
      ? {
          preconditions: change.preconditions.map((precondition) => ({
            target: safeRel(precondition.target),
            hash: precondition.hash,
          })),
        }
      : {}),
  }))
  if (new Set(normalized.map((change) => change.target)).size !== normalized.length)
    throw new Error('迁移事务包含重复目标')
  for (const change of normalized) {
    assertNoSymlinkPath(repo, change.target, 'target')
    if (change.scope !== 'baseline') {
      if (!Object.hasOwn(change, 'expectedPreviousHash'))
        throw new Error(`事务工程操作缺规划 expectedPreviousHash: ${change.target}`)
      if (change.expectedPreviousHash !== null && !HASH_RE.test(change.expectedPreviousHash ?? ''))
        throw new Error(`事务 expectedPreviousHash 无效: ${change.target}`)
      assertPlannedTarget(repo, change)
    } else if (Object.hasOwn(change, 'expectedPreviousHash'))
      throw new Error(`baseline 操作不能携带 expectedPreviousHash: ${change.target}`)
    if (change.preconditions?.some((precondition) => !/^[a-f0-9]{64}$/.test(precondition.hash)))
      throw new Error(`事务前置条件 hash 无效: ${change.target}`)
    if (change.scope !== 'catalog' && change.preconditions?.length)
      throw new Error(`只有 catalog 操作可以携带前置条件: ${change.target}`)
  }
  validateCatalogOrdering(
    normalized.map((change) => ({
      kind: change.content === undefined ? 'delete' : 'write',
      target: change.target,
      scope: change.scope,
      previousHash: null,
      ...(change.preconditions ? { preconditions: [...change.preconditions] } : {}),
    })),
  )
  for (const change of normalized) assertScopeTarget(change.scope, change.target)
  const id = sha256(
    JSON.stringify(
      normalized.map((change) => ({
        target: change.target,
        scope: change.scope,
        hash: change.content === undefined ? null : sha256(change.content),
        expectedPreviousHash: change.expectedPreviousHash,
        preconditions: change.preconditions,
      })),
    ),
  ).slice(0, 16)
  // Reject every existing staging path before the first mkdir/write, not after staging.
  normalized.forEach((change, index) => {
    if (change.content !== undefined) assertNoSymlinkPath(repo, stagingPath(id, index), 'staging')
  })
  const operations: JournalOperation[] = normalized.map((change, index) => {
    const target = resolve(repo, change.target)
    assertPlannedTarget(repo, change)
    const previousHash =
      change.scope !== 'baseline'
        ? change.expectedPreviousHash
        : existsSync(target)
          ? sha256(readFileSync(target))
          : null
    if (change.content === undefined)
      return { kind: 'delete', target: change.target, scope: change.scope, previousHash }
    const staged = stagingPath(id, index)
    const full = resolve(repo, staged)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, change.content)
    syncFile(full)
    return {
      kind: 'write',
      target: change.target,
      scope: change.scope,
      staged,
      hash: sha256(change.content),
      previousHash,
      ...(change.preconditions ? { preconditions: [...change.preconditions] } : {}),
    }
  })
  validateCatalogOrdering(operations)
  const journal: JournalV2 = { version: 2, id, operations }
  validateJournal(repo, journal)
  const control = resolve(repo, CONTROL_REL)
  mkdirSync(control, { recursive: true })
  const journalPath = resolve(repo, JOURNAL_REL)
  const temporary = `${journalPath}.tmp`
  writeFileSync(temporary, `${JSON.stringify(journal, null, 2)}\n`)
  syncFile(temporary)
  renameSync(temporary, journalPath)
  syncDir(control)
  applyJournal(repo, journal, options)
  cleanup(repo, journal)
}
