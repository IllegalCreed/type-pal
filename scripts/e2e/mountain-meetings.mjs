import assert from 'node:assert/strict'

// Fill each null only after a separately reviewed Game and Reforge walk.
// One array per leg. Entries are [event number, one-based committed step].
// An empty leg [] is a positive assertion that there were no contacts.
const meetings = {
  '084': [
    [
      [1890, 28],
      [1893, 99],
    ],
  ],
  '084-scouts': [
    [
      [1890, 28],
      [1893, 99],
    ],
    [],
    [],
  ],
  '084-alone': [
    [
      [1890, 43],
      [1893, 114],
    ],
    [],
  ],
  '085': [
    [
      [1894, 43],
      [1895, 54],
      [1901, 55],
      [1899, 70],
      [1900, 86],
      [1903, 132],
    ],
  ],
  '086': [
    [
      [1849, 19],
      [1851, 22],
      [1855, 85],
      [1857, 103],
    ],
  ],
  '086-plank': [
    [
      [1865, 63],
      [1867, 118],
    ],
  ],
  '087': [[], []],
  '092': [
    [
      [1932, 74],
      [1933, 82],
      [1934, 102],
      [1936, 142],
      [1950, 249],
      [1954, 288],
      [1953, 291],
      [1943, 357],
      [1948, 407],
      [1946, 471],
      [1940, 522],
    ],
  ],
}
export function fieldContacts(fragment) {
  assert(Object.hasOwn(meetings, fragment), fragment)
  return meetings[fragment] ?? undefined
}
export function retainedEnemies(fragments) {
  return fragments.flatMap(
    (fragment) => fieldContacts(fragment)?.flatMap((leg) => leg.map(([n]) => n)) ?? [],
  )
}
export function requiredContacts(spec) {
  const earlier = spec.priorFields ?? []
  for (const id of [spec.fragment, ...earlier])
    assert(fieldContacts(id), `review and declare both recordings for ${id}`)
  const contacts = fieldContacts(spec.fragment)
  assert.equal(contacts.length, spec.walks.length)
  return contacts
}
