import { useCallback, useRef, useState } from 'react'

export type DsReorderStrategy = 'insert' | 'swap'

export interface DsReorderIntent {
  adoptionId: string
  scopeKey: string
  sourceKey: string
  targetKey: string
  fromIndex: number
  toIndex: number
  placement: 'before' | 'after'
  input: 'pointer' | 'keyboard' | 'button'
}

export interface DsReorderKeysController {
  keys: string[]
  move(intent: Pick<DsReorderIntent, 'fromIndex' | 'toIndex'>, strategy?: DsReorderStrategy): void
  remove(index: number): void
  /** Keep one occurrence token when a business rule replaces the whole chain with that item. */
  retain(index: number): void
  /** Drop every occurrence token after an external history/object replacement makes identity unknowable. */
  reset(): void
}

export function reorderDsItems<T>(
  items: readonly T[],
  intent: Pick<DsReorderIntent, 'fromIndex' | 'toIndex'>,
  strategy: DsReorderStrategy = 'insert',
  equal: (left: T, right: T) => boolean = Object.is,
): readonly T[] {
  if (
    intent.fromIndex === intent.toIndex ||
    intent.fromIndex < 0 ||
    intent.toIndex < 0 ||
    intent.fromIndex >= items.length ||
    intent.toIndex >= items.length
  )
    return items
  const next = [...items]
  if (strategy === 'swap') {
    ;[next[intent.fromIndex], next[intent.toIndex]] = [
      next[intent.toIndex]!,
      next[intent.fromIndex]!,
    ]
  } else {
    const [moved] = next.splice(intent.fromIndex, 1)
    if (moved === undefined) return items
    next.splice(intent.toIndex, 0, moved)
  }
  return next.every((item, index) => equal(item, items[index]!)) ? items : next
}

/** Compare the serialized order of editor records. Blobs and file transfers require identity. */
export function sameDsSerializableValue<T>(left: T, right: T): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

type Identity = string | number | undefined
interface Occurrence<T> {
  item: T
  identity: Identity
  key: string
}

// Map treats +0 and -0 as equal. Exact item matches use Object.is like reorderDsItems.
const negativeZero = Symbol('negative zero')
function exactKey(item: unknown): unknown {
  return Object.is(item, -0) ? negativeZero : item
}

function matchOccurrences<T>(
  previous: readonly Occurrence<T>[],
  items: readonly T[],
  identities: readonly Identity[],
): Array<Occurrence<T> | undefined> {
  const unused = new Set(previous)
  const assigned = new Array<Occurrence<T> | undefined>(items.length)
  const matches = new Map<unknown, Occurrence<T>[]>()
  const unique = new Map<Identity, Occurrence<T> | null>()
  // Reserve matches in appearance order. Reversing once allows a constant-time pop per duplicate.
  for (let i = previous.length - 1; i >= 0; i--) {
    const entry = previous[i]!
    const value = exactKey(entry.item)
    const bucket = matches.get(value)
    if (bucket) bucket.push(entry)
    else matches.set(value, [entry])
    if (entry.identity !== undefined)
      unique.set(entry.identity, unique.has(entry.identity) ? null : entry)
  }

  const assign = (index: number, entry: Occurrence<T> | undefined) => {
    if (entry && unused.delete(entry)) assigned[index] = entry
  }
  items.forEach((item, index) => {
    assign(index, matches.get(exactKey(item))?.pop())
  })

  // A semantic ID only identifies a cloned item when unambiguous on both sides.
  const seen = new Set<Identity>()
  for (const id of identities) {
    if (seen.has(id)) unique.delete(id)
    seen.add(id)
  }
  identities.forEach((id, index) => {
    if (assigned[index]) return
    const entry = unique.get(id)
    if (entry && entry.identity === id) assign(index, entry)
  })
  const remaining = unused.values()
  items.forEach((_item, index) => {
    if (assigned[index]) return
    assign(index, previous[index])
    if (!assigned[index]) assign(index, remaining.next().value)
  })
  return assigned
}

/**
 * Stable editor-local tokens for ordered values that do not own schema IDs.
 * Object identity is preserved across ordinary array moves; an optional identity keeps tokens stable
 * across immutable record replacement. No token is serialized.
 */
export function useDsReorderKeys<T>(
  items: readonly T[],
  identity: (item: T) => Identity = () => undefined,
): DsReorderKeysController {
  const stateRef = useRef<readonly Occurrence<T>[]>([])
  const nextIdRef = useRef(1)
  const [, setResetVersion] = useState(0)
  const itemIdentities = items.map((item) => identity(item))
  const assigned = matchOccurrences(stateRef.current, items, itemIdentities)
  const next = items.map((item, itemIndex) => {
    const matched = assigned[itemIndex]
    return {
      item,
      identity: itemIdentities[itemIndex],
      key: matched?.key ?? `reorder-${nextIdRef.current++}`,
    }
  })
  stateRef.current = next
  const move = useCallback(
    (
      intent: Pick<DsReorderIntent, 'fromIndex' | 'toIndex'>,
      strategy: DsReorderStrategy = 'insert',
    ) => {
      stateRef.current = reorderDsItems(stateRef.current, intent, strategy)
    },
    [],
  )
  const remove = useCallback((index: number) => {
    if (index < 0 || index >= stateRef.current.length) return
    const current = [...stateRef.current]
    current.splice(index, 1)
    stateRef.current = current
  }, [])
  const retain = useCallback((index: number) => {
    const entry = stateRef.current[index]
    stateRef.current = entry ? [entry] : []
  }, [])
  const reset = useCallback(() => {
    stateRef.current = []
    setResetVersion((version) => version + 1)
  }, [])
  return { keys: next.map((entry) => entry.key), move, remove, retain, reset }
}
