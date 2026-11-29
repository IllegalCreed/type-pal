type SourceOverrides = Readonly<Record<string, string>>

export function validateAdoption(document: unknown, overrides?: SourceOverrides): string[]
export function validateEffectCardAdoption(document: unknown, overrides?: SourceOverrides): string[]
export function validateWorkspaceConnectors(overrides?: SourceOverrides): string[]
