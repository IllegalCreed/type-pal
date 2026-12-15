import assert from 'node:assert/strict'

export function appendBounded(list, item, limit) {
  assert(list.length < limit, `evidence overflow (${limit}); refusing silent truncation`)
  list.push(item)
}
