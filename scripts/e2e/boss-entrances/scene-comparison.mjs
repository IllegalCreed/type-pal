import { isDeepStrictEqual } from 'node:util'
import { sha256 } from '../browser-journey.mjs'

export function difference(expected, actual, path = []) {
  if (isDeepStrictEqual(expected, actual)) return null
  if (
    expected != null &&
    actual != null &&
    typeof expected === 'object' &&
    typeof actual === 'object'
  ) {
    if (Array.isArray(expected) && Array.isArray(actual) && expected.length !== actual.length)
      return { path: [...path, 'length'], game: expected.length, reforge: actual.length }
    for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
      const failure = difference(expected[key], actual[key], [...path, key])
      if (failure) return failure
    }
  }
  return { path, game: expected, reforge: actual }
}

export function sceneChecks() {
  const issues = []
  const check = (rule, expected, actual) => {
    const issue = difference(expected, actual)
    if (issue) issues.push({ rule, ...issue })
  }
  return { issues, check }
}

// Resource order belongs to one engine's trace. Compare the actual drawn data across engines.
export function spriteDigests(resources) {
  const byOrder = new Map(resources.map((value) => [value.order, value]))
  return (order) => {
    const { width, height, pixels, opaque } = byOrder.get(order)
    return sha256(JSON.stringify([width, height, pixels, opaque]))
  }
}
