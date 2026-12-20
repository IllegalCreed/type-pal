type SourceOverrides = Readonly<Record<string, string>>

export function validateAdoption(document: unknown, overrides?: SourceOverrides): string[]
export function validateEffectCardAdoption(document: unknown, overrides?: SourceOverrides): string[]
export function validateWorkspaceConnectors(overrides?: SourceOverrides): string[]

interface TextSelector {
  source: string
  condition: string
  selectorText: string
  declarations: string[]
  specificity: number[]
}
interface TextSeed extends TextSelector {
  producer: { source: string; component: string; callsite: string }
}
export function deriveTextOverflowCssCensus(overrides?: SourceOverrides): TextSelector[]
export function deriveTextOverflowAdoptionSeed(overrides?: SourceOverrides): TextSeed[]
export function validateTextOverflowAdoption(
  document: unknown,
  overrides?: SourceOverrides,
): string[]

interface RouteRoot {
  component: string
  source: string
}
interface OwnerEvidence<T> {
  components: string[]
  owners: string[]
  evidence: T[]
}
export function deriveFieldAdoptionTruth(
  overrides?: SourceOverrides,
  registryId?: string,
): Record<string, OwnerEvidence<RouteRoot>>
export function deriveOverlayAdoptionTruth(
  overrides?: SourceOverrides,
): Record<string, OwnerEvidence<RouteRoot & { kinds: string[] }>>
