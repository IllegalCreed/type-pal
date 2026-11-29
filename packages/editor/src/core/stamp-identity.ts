/** The supplied identity namespace decides whether the normalized stem is already taken. */
export function nextAuthoredStampId(
  preferred: string,
  fallback: string,
  taken: Pick<ReadonlySet<string>, 'has'>,
): string {
  const stem =
    preferred
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .replace(/[^\p{Letter}\p{Number}-]+/gu, '-')
      .replace(/^-+|-+$/g, '') || fallback
  if (!taken.has(stem)) return stem
  for (let suffix = 2; ; suffix++) {
    const candidate = `${stem}-${suffix}`
    if (!taken.has(candidate)) return candidate
  }
}
