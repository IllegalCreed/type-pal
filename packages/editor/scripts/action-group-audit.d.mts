/** The CLI supplies parsed JSON. Schema failures are returned as diagnostics. */
export function validateActionGroupAdoption(
  document: unknown,
  overrides?: Readonly<Record<string, string>>,
): string[]
