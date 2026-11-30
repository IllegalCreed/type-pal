import { describe, expect, test } from 'vitest'
import { binarySnapshotSignature } from './binary-signature.js'
import { diffFiles } from './project-io.js'

describe('project file diff', () => {
  test('signatures include unchanged entries and the write set includes only new or changed paths', async () => {
    const prev = new Map([
      ['same.json', `${JSON.stringify({ v: 1 }, null, 2)}\n`],
      ['changed.json', `${JSON.stringify({ v: 1 }, null, 2)}\n`],
      ['blob.rle', await binarySnapshotSignature(new ArrayBuffer(4))],
    ])
    const sameBytes = new ArrayBuffer(4)
    const changedBytes = new ArrayBuffer(4)
    new Uint8Array(changedBytes).fill(7)
    const computed = new Map<string, string>()
    const diff = await diffFiles(
      prev,
      {
        'same.json': { v: 1 },
        'changed.json': { v: 2 },
        'blob.rle': sameBytes,
        'new.bin': changedBytes,
      },
      computed,
    )
    expect(diff.write.sort()).toEqual(['changed.json', 'new.bin'])
    expect(computed.get('same.json')).toBe(prev.get('same.json'))
    expect(computed.get('blob.rle')).toBe(await binarySnapshotSignature(sameBytes))
    expect(computed.get('new.bin')).toBe(await binarySnapshotSignature(changedBytes))
    expect(diff.remove).toEqual([])
  })

  test('verbatim text stays unchanged and obsolete paths are removed', async () => {
    const copyThrough = '  raw map text with  { odd spacing }\n'
    const prev = new Map([
      ['content/maps/unloaded.json', copyThrough],
      ['content/maps/gone.json', '{}\n'],
    ])
    const diff = await diffFiles(prev, { 'content/maps/unloaded.json': copyThrough })
    expect(diff.write).toEqual([])
    expect(diff.remove).toEqual(['content/maps/gone.json'])
    const rewritten = await diffFiles(new Map(), { 'content/maps/unloaded.json': copyThrough })
    expect(rewritten.write).toEqual(['content/maps/unloaded.json'])
  })

  test('equal-length but different binary files still enter the write set', async () => {
    const a = new ArrayBuffer(8)
    const b = new ArrayBuffer(8)
    new Uint8Array(b).fill(1)
    const prev = new Map([['assets/a.rle', await binarySnapshotSignature(a)]])
    expect((await diffFiles(prev, { 'assets/a.rle': b })).write).toEqual(['assets/a.rle'])
  })
})
