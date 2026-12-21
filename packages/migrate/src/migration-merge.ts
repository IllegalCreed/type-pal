import { isDeepStrictEqual } from 'node:util'
import { validateAssetCatalog } from '@type-pal/content'
import type { MigrationJson } from './migration-files.js'

export interface VersionedJson {
  present: boolean
  value?: MigrationJson
}

export interface MergeConflict {
  file: string
  path: string
  type: 'value' | 'add-add' | 'delete-modify' | 'array-order' | 'invalid-identity'
  base: VersionedJson
  ours: VersionedJson
  theirs: VersionedJson
}

export interface FileMergeResult {
  value: VersionedJson
  conflicts: MergeConflict[]
}

type Node = VersionedJson
const absent = (): Node => ({ present: false })
const present = (value: MigrationJson): Node => ({ present: true, value })
const cloneNode = (node: Node): Node =>
  node.present ? present(structuredClone(node.value!)) : absent()
const same = (left: Node, right: Node): boolean =>
  left.present === right.present &&
  (!left.present || left.value === right.value || isDeepStrictEqual(left.value, right.value))
const isObject = (node: Node): node is Node & { value: Record<string, MigrationJson> } =>
  node.present && !!node.value && typeof node.value === 'object' && !Array.isArray(node.value)
const isArray = (node: Node): node is Node & { value: MigrationJson[] } =>
  node.present && Array.isArray(node.value)
const escapePointer = (value: string): string => value.replaceAll('~', '~0').replaceAll('/', '~1')

function isIdentityList(file: string, path: string): boolean {
  if (file === 'content/maps/index.json') return path === '/maps'
  return (
    path === '' &&
    (file === 'content/actors.json' ||
      file === 'content/shops.json' ||
      file === 'content/tilesets.json')
  )
}

function conflict(
  file: string,
  path: string,
  type: MergeConflict['type'],
  base: Node,
  ours: Node,
  theirs: Node,
): MergeConflict {
  return {
    file,
    path: path || '/',
    type,
    base: cloneNode(base),
    ours: cloneNode(ours),
    theirs: cloneNode(theirs),
  }
}

interface MergeContext {
  file: string
  conflicts: MergeConflict[]
}

function mergeAtomicNode(
  base: Node,
  ours: Node,
  theirs: Node,
  path: string,
  ctx: MergeContext,
): Node {
  if (same(ours, base)) return cloneNode(theirs)
  if (same(theirs, base)) return cloneNode(ours)
  if (same(ours, theirs)) return cloneNode(ours)

  if (!ours.present || !theirs.present) {
    ctx.conflicts.push(
      conflict(ctx.file, path, base.present ? 'delete-modify' : 'add-add', base, ours, theirs),
    )
    return cloneNode(ours)
  }
  if (!base.present) {
    ctx.conflicts.push(conflict(ctx.file, path, 'add-add', base, ours, theirs))
    return cloneNode(ours)
  }
  ctx.conflicts.push(conflict(ctx.file, path, 'value', base, ours, theirs))
  return cloneNode(ours)
}

function mergeObject(base: Node, ours: Node, theirs: Node, path: string, ctx: MergeContext): Node {
  const baseObject = isObject(base) ? base.value : {}
  const oursObject = (ours.value ?? {}) as Record<string, MigrationJson>
  const theirsObject = (theirs.value ?? {}) as Record<string, MigrationJson>
  const keys = new Set([
    ...Object.keys(theirsObject),
    ...Object.keys(oursObject),
    ...Object.keys(baseObject),
  ])
  const value: Record<string, MigrationJson> = {}
  for (const key of keys) {
    const childPath = `${path}/${escapePointer(key)}`
    const merged = mergeNode(
      Object.hasOwn(baseObject, key) ? present(baseObject[key]!) : absent(),
      Object.hasOwn(oursObject, key) ? present(oursObject[key]!) : absent(),
      Object.hasOwn(theirsObject, key) ? present(theirsObject[key]!) : absent(),
      childPath,
      ctx,
    )
    // JSON names such as __proto__ must be own data fields, without invoking inherited setters.
    if (merged.present)
      Object.defineProperty(value, key, {
        value: merged.value!,
        enumerable: true,
        configurable: true,
        writable: true,
      })
  }
  return present(value)
}

function identity(value: MigrationJson): string | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const id = value.id
  if (typeof id !== 'string' && typeof id !== 'number') return undefined
  return `${typeof id}:${id}`
}

function identityMaps(values: MigrationJson[]):
  | {
      map: Map<string, MigrationJson>
      order: string[]
    }
  | undefined {
  const map = new Map<string, MigrationJson>()
  const order: string[] = []
  for (const value of values) {
    const id = identity(value)
    if (!id || map.has(id)) return undefined
    map.set(id, value)
    order.push(id)
  }
  return { map, order }
}

// A new source record may be appended without relocating the author's records.
// Independent reorderings of existing records are ambiguous and require review.
function changedOrder(base: string[], side: string[]): boolean {
  const original = new Set(base)
  const retained = new Set(side)
  return !isDeepStrictEqual(
    base.filter((id) => retained.has(id)),
    side.filter((id) => original.has(id)),
  )
}

function mergeIdentityArray(
  base: Node & { value: MigrationJson[] },
  ours: Node & { value: MigrationJson[] },
  theirs: Node & { value: MigrationJson[] },
  path: string,
  ctx: MergeContext,
): Node {
  const baseState = identityMaps(base.value)
  const oursState = identityMaps(ours.value)
  const theirsState = identityMaps(theirs.value)
  if (!baseState || !oursState || !theirsState) {
    ctx.conflicts.push(conflict(ctx.file, path, 'invalid-identity', base, ours, theirs))
    return cloneNode(ours)
  }
  if (
    changedOrder(baseState.order, oursState.order) &&
    changedOrder(baseState.order, theirsState.order) &&
    !isDeepStrictEqual(oursState.order, theirsState.order)
  ) {
    ctx.conflicts.push(conflict(ctx.file, path, 'array-order', base, ours, theirs))
    return cloneNode(ours)
  }
  const ids = new Set([...baseState.order, ...oursState.order, ...theirsState.order])
  const merged = new Map<string, Node>()
  for (const id of ids) {
    merged.set(
      id,
      mergeNode(
        baseState.map.has(id) ? present(baseState.map.get(id)!) : absent(),
        oursState.map.has(id) ? present(oursState.map.get(id)!) : absent(),
        theirsState.map.has(id) ? present(theirsState.map.get(id)!) : absent(),
        `${path}/@${escapePointer(id)}`,
        ctx,
      ),
    )
  }
  const sourceOrderChanged = changedOrder(baseState.order, theirsState.order)
  const order =
    sourceOrderChanged || theirsState.order.some((id) => !baseState.map.has(id))
      ? new Set([...theirsState.order, ...oursState.order])
      : new Set([...oursState.order, ...theirsState.order])
  return present(
    [...order].flatMap((id) => {
      const value = merged.get(id)
      return value?.present ? [value.value!] : []
    }),
  )
}

function mergeNode(base: Node, ours: Node, theirs: Node, path: string, ctx: MergeContext): Node {
  if (ctx.file === 'assets/index.json' && /^\/assets\/[^/]+$/.test(path) && isObject(ours)) {
    const oursOrigin = (ours.value.origin as { kind?: unknown } | undefined)?.kind
    const theirsOrigin = isObject(theirs)
      ? (theirs.value.origin as { kind?: unknown } | undefined)?.kind
      : undefined
    // 一旦作者接管 AssetId，整条记录成为作者所有；迁移侧字段不能再逐项拼入。
    if (oursOrigin === 'authored' && theirsOrigin !== 'authored') return cloneNode(ours)
  }

  if (isArray(ours) && isArray(theirs) && isIdentityList(ctx.file, path)) {
    if (isArray(base)) return mergeIdentityArray(base, ours, theirs, path, ctx)
    if (!base.present)
      return mergeIdentityArray({ present: true, value: [] }, ours, theirs, path, ctx)
  }
  if (isObject(base) && isObject(ours) && isObject(theirs))
    return mergeObject(base, ours, theirs, path, ctx)

  return mergeAtomicNode(base, ours, theirs, path, ctx)
}

export function mergeManagedFile(
  file: string,
  base: VersionedJson,
  ours: VersionedJson,
  theirs: VersionedJson,
): FileMergeResult {
  const conflicts: MergeConflict[] = []
  const value = mergeNode(base, ours, theirs, '', {
    file,
    conflicts,
  })
  if (file === 'assets/index.json' && value.present)
    validateAssetCatalog(value.value, 'MG2 assets/index.json target')
  return { value, conflicts }
}

export const jsonPresent = present
export const jsonAbsent = absent
