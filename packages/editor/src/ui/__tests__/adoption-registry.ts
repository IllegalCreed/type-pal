import registry from '../design-system/design-system-adoption.json' with { type: 'json' }

export function required<T>(value: T | undefined | null, label: string): T {
  if (value == null) throw new Error(`Missing design-system fixture: ${label}`)
  return value
}

export function pageFor<T extends { registry: string }>(pages: readonly T[], id: string): T {
  return required(
    pages.find((page) => page.registry === id),
    id,
  )
}

type ScrollRecord = {
  owner: string
  axis: string
  region: string
  component: string
  source: string
  callsite: string
  reason: string
  verification: string
  variant?: string
  condition?: string
  nestedWithin?: string
  boundaryKind?: string
  occurrence?: number
}
type PageOwners = { registry: string; scroll: ScrollRecord[]; catalog: ScrollRecord[] }
export type Matrix = Omit<typeof registry, 'catalogScrollOwners'> & {
  catalogScrollOwners: PageOwners[]
}

// Mutations target individual route or CSS claims. Never share a modified registry between cases.
export function adoptionMatrix(): Matrix {
  return structuredClone(registry)
}
