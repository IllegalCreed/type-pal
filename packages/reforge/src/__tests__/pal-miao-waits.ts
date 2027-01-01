import type { AuthorCommand } from '@type-pal/content'
import { expect } from 'vitest'

// Pin the added cues at their authored offsets before walking the old
// receipt. The caller checks the complete body at both historical clocks.
const gap = { kind: 'wait', ms: 60 }
const clear = { kind: 'clearDialog' }

export function miaoReceiptBody(key: string, current: readonly AuthorCommand[]) {
  const [scene, entity] = key.split('/')
  if (!scene || !entity) throw new Error(key)
  const target = { scene, entity }
  const face = { kind: 'faceEntityToParty', target }
  const stand = { kind: 'setEntityFrame', target, frame: 0 }
  const take = { kind: 'takeEntity', target }
  const release = { kind: 'releaseEntity', target }
  const changes = new Map<number, unknown>()
  function inserted(at: number, expected: object) {
    expect(current[at], key).toStrictEqual(expected)
    changes.set(at, undefined)
  }
  function gaps(...indices: number[]) {
    for (const index of indices) inserted(index, gap)
  }
  function aligned(...indices: number[]) {
    for (const index of indices) {
      const wait = current[index]
      if (wait?.kind !== 'wait') throw new Error(key)
      const { alignWorldCadence, ...original } = wait
      expect(alignWorldCadence).toBe(true)
      changes.set(index, original)
    }
  }
  function upper(...indices: number[]) {
    for (const index of indices) {
      const page = current[index]
      if (page?.kind !== 'dialog') throw new Error(key)
      const { slot, ...cue } = page.cue
      expect(slot).toBe('top')
      changes.set(index, { ...page, cue })
    }
  }

  switch (key) {
    case 's175/e2896/trigger/default/initial': {
      inserted(0, face)
      gaps(4)
      inserted(7, clear)
      aligned(8, 11, 13)
      const walk = current[9]
      if (walk?.kind !== 'repeat') throw new Error(key)
      const beat = { kind: 'wait', ms: 100 }
      expect(walk.body.slice(1)).toStrictEqual([{ ...beat, alignWorldCadence: true }])
      changes.set(9, { ...walk, body: [walk.body[0], beat] })
      break
    }
    case 's175/e2897/trigger/default/initial':
    case 's175/e2898/trigger/default/initial':
      inserted(0, face)
      aligned(3, 16)
      upper(4, 7)
      gaps(6)
      inserted(10, clear)
      inserted(17, { kind: 'setEntityState', state: 0, target: { scene, entity: 'e2898' } })
      break
    case 's175/e2908/trigger/default/initial':
      inserted(0, face)
      inserted(2, { ...clear, settleParty: true })
      gaps(
        8,
        11,
        14,
        19,
        41,
        44,
        51,
        55,
        60,
        63,
        66,
        71,
        76,
        79,
        85,
        90,
        93,
        97,
        100,
        104,
        107,
        111,
        117,
      )
      inserted(28, clear)
      aligned(29)
      break
    case 's184/e3013/trigger/default/initial':
      gaps(19, 24, 28, 32, 36, 39, 42, 49, 52, 55, 58, 61, 64, 69, 75, 79)
      break
    case 's190/e3197/trigger/default/initial': {
      inserted(0, face)
      upper(2)
      inserted(3, clear)
      gaps(7, 10, 15, 18, 22, 25, 28, 31, 34, 37, 40)
      const walk = current[12]
      if (walk?.kind !== 'repeat') throw new Error(key)
      expect(walk.body.slice(2)).toStrictEqual([gap])
      changes.set(12, { ...walk, body: walk.body.slice(0, 2) })
      break
    }
    case 's192/e3300/trigger/default/initial':
      inserted(2, clear)
      break
    case 's206/e3484/trigger/default/initial':
    case 's206/e3485/trigger/default/initial':
    case 's207/e3505/trigger/default/initial':
    case 's207/e3506/trigger/default/initial':
    case 's207/e3510/trigger/default/initial':
    case 's209/e3573/trigger/default/initial':
    case 's209/e3574/trigger/default/initial':
      inserted(0, face)
      inserted(1, stand)
      gaps(5)
      if (scene === 's207') upper(3, 6)
      break
    case 's208/e3553/trigger/default/initial':
      inserted(0, face)
      inserted(1, stand)
      upper(3)
      gaps(5, 8, 14, 17, 23)
      inserted(10, take)
      inserted(21, release)
      break
    case 's214/e3647/trigger/default/initial':
    case 's214/e3648/trigger/default/initial':
      inserted(0, take)
      inserted(1, face)
      inserted(2, stand)
      gaps(5, 8)
      inserted(10, clear)
      inserted(12, { kind: 'setEntityFacing', target, facing: 'down' })
      inserted(13, release)
      if (entity === 'e3647') {
        upper(3)
        // Keep portrait spacing without ever showing Li's portrait for a guard.
        const page = current[9]
        if (page?.kind !== 'dialog') throw new Error(key)
        const identity = { kind: 'unbound', speaker: 'spk.白苗士兵' }
        expect(page.cue).toStrictEqual({ identity, rows: page.cue.rows, portraitLayout: true })
        const portrait = { asset: 'portrait.pal.001', side: 'right' }
        changes.set(9, {
          ...page,
          cue: {
            identity: { kind: identity.kind, portrait, speaker: identity.speaker },
            rows: page.cue.rows,
          },
        })
      }
      break
    case 's183/onEnter/default/initial':
      gaps(0, 3, 6, 9, 20, 29, 32, 39, 42, 47, 50, 55, 65, 79, 82)
      inserted(13, clear)
      inserted(24, clear)
      expect(current[92]).toStrictEqual({ kind: 'loadScene', scene: 's182', pos: 'current' })
      changes.set(92, { kind: 'loadScene', scene: 's182' })
      break
    default:
      return undefined
  }
  return current.flatMap((op, index) => {
    if (!changes.has(index)) return [op]
    const old = changes.get(index)
    return old === undefined ? [] : [old]
  })
}
