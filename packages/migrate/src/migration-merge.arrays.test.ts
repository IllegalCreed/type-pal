import { describe, expect, test } from 'vitest'
import { jsonAbsent, jsonPresent, mergeManagedFile } from './migration-merge.js'

describe('mergeManagedFile · tilesets 路径的身份分派', () => {
  const file = 'content/tilesets.json'
  test('根缺席仍按 id 合并共同新增与双方独有项', () => {
    expect(
      mergeManagedFile(
        file,
        jsonAbsent(),
        jsonPresent([{ id: 'a' }, { id: 'b' }]),
        jsonPresent([{ id: 'a' }, { id: 'c' }]),
      ),
    ).toEqual({
      value: { present: true, value: [{ id: 'a' }, { id: 'c' }, { id: 'b' }] },
      conflicts: [],
    })
  })

  test('同 id 双改只冲突该字段，未改项完整保留', () => {
    expect(
      mergeManagedFile(
        file,
        jsonPresent([{ id: 'a', v: 1 }, { id: 'b' }]),
        jsonPresent([{ id: 'a', v: 2 }, { id: 'b' }]),
        jsonPresent([{ id: 'a', v: 3 }, { id: 'b' }]),
      ),
    ).toEqual({
      value: { present: true, value: [{ id: 'a', v: 2 }, { id: 'b' }] },
      conflicts: [
        {
          file,
          path: '/@string:a/v',
          type: 'value',
          base: { present: true, value: 1 },
          ours: { present: true, value: 2 },
          theirs: { present: true, value: 3 },
        },
      ],
    })
  })

  test('根缺席仍拒绝重复 id，并保留作者输入与三侧诊断', () => {
    expect(
      mergeManagedFile(
        file,
        jsonAbsent(),
        jsonPresent([{ id: 'a' }, { id: 'a' }]),
        jsonPresent([{ id: 'a' }]),
      ),
    ).toEqual({
      value: { present: true, value: [{ id: 'a' }, { id: 'a' }] },
      conflicts: [
        {
          file,
          path: '/',
          type: 'invalid-identity',
          // Missing identity arrays use a logical empty base here, not a physical file snapshot.
          base: { present: true, value: [] },
          ours: { present: true, value: [{ id: 'a' }, { id: 'a' }] },
          theirs: { present: true, value: [{ id: 'a' }] },
        },
      ],
    })
  })
})

test('raw role refresh preserves author ordering and an inserted custom role', () => {
  const a = { id: 'a', name: 'A' },
    b = { id: 'b', name: 'B' },
    custom = { id: 'guest', name: 'Guest' }
  const changed = { ...a, name: 'new' }
  expect(
    mergeManagedFile(
      'content/actors.json',
      jsonPresent([a, b]),
      jsonPresent([b, custom, a]),
      jsonPresent([changed, b]),
    ),
  ).toEqual({
    value: jsonPresent([b, custom, changed]),
    conflicts: [],
  })
})

test('duplicate ids in all three versions are still invalid', () => {
  const duplicate = jsonPresent([
    { id: 1, items: [] },
    { id: 1, items: [] },
  ])
  const result = mergeManagedFile('content/shops.json', duplicate, duplicate, duplicate)
  expect(result.conflicts).toEqual([
    {
      file: 'content/shops.json',
      path: '/',
      type: 'invalid-identity',
      base: duplicate,
      ours: duplicate,
      theirs: duplicate,
    },
  ])
})

test('incompatible role ordering changes conflict before a write', () => {
  const actors = (ids: string[]) => jsonPresent(ids.map((id) => ({ id })))
  const base = actors(['a', 'b', 'c']),
    ours = actors(['b', 'a', 'c']),
    theirs = actors(['a', 'c', 'b'])
  expect(mergeManagedFile('content/actors.json', base, ours, theirs)).toEqual({
    value: ours,
    conflicts: [
      { file: 'content/actors.json', path: '/', type: 'array-order', base, ours, theirs },
    ],
  })
})
