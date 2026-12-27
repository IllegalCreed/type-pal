import type { AuthorCommand } from '@type-pal/content'
import { expect } from 'vitest'

// The wait migration predates the blocking, dialogue and pose corrections.
// Verify every replacement at its own source location. Unchanged commands
// and the original waits are still covered by both historical digests.
export function yangzhouReceiptBody(
  key: string,
  body: readonly AuthorCommand[],
): readonly unknown[] {
  const historical: unknown[] = []
  let cursor = 0
  function check(index: number, commands: object[], ...previous: object[]) {
    expect(index).toBeGreaterThanOrEqual(cursor)
    expect(body.slice(index, index + commands.length), `${key} at ${index}`).toStrictEqual(commands)
    historical.push(...body.slice(cursor, index), ...previous)
    cursor = index + commands.length
  }
  const clear = { kind: 'clearDialog' }
  const beat = { kind: 'wait', ms: 100 }
  function speech(index: number, speaker: string, ...lines: number[]) {
    const identity = { kind: 'unbound', speaker: `spk.${speaker}` }
    const rows = lines.map((id) => ({ text: `dlg.${id}` }))
    check(index, [{ kind: 'dialog', cue: { identity, rows, slot: 'top' } }], {
      cue: { rows, identity },
      kind: 'dialog',
    })
  }
  switch (key) {
    case 's079/e1500/trigger/default/initial': {
      speech(1, '巡捕', 4507, 4508, 4509)
      check(2, [clear])
      const gate = { kind: 'loadScene', scene: 's082' }
      check(
        21,
        [
          {
            ...gate,
            pos: 'current',
            transition: {
              color: 'black',
              evidenceId: 'pal-load-scene-13270',
              inMs: 0,
              kind: 'source',
              outMs: 0,
            },
          },
        ],
        gate,
      )
      break
    }
    case 's089/e1650/trigger/default/initial':
      check(0, [{ kind: 'faceEntityToParty', target: { entity: 'e1650', scene: 's089' } }, beat])
      // Keep each native pause independent of the adjacent authored move.
      for (const index of [
        4, 7, 10, 13, 16, 19, 22, 25, 28, 35, 38, 41, 44, 47, 50, 53, 56, 63, 66, 72, 83,
      ])
        check(index, [beat])
      break
    case 's093/e1738/trigger/default/initial': {
      const target = { entity: 'e1739', scene: 's093' }
      speech(2, '无赖', 4524, 4525)
      speech(4, '无赖', 4526)
      speech(6, '无赖', 4527, 4528)
      check(7, [clear])
      const rows = [{ text: 'dlg.4529' }]
      check(
        16,
        [
          { kind: 'dialog', cue: { identity: { kind: 'narration' }, rows, slot: 'top' } },
          clear,
          {
            channel: 'auto',
            kind: 'selectEntityBehavior',
            selection: { kind: 'use', value: 'default' },
            target,
          },
        ],
        { cue: { rows, identity: { kind: 'unbound', speaker: 'spk.无赖' } }, kind: 'dialog' },
      )
      check(30, [{ kind: 'takeEntity', target }])
      check(32, [clear, { kind: 'releaseEntity', target }])
      break
    }
    case 's097/e1785/trigger/default/initial': {
      const target = { entity: 'e1787', scene: 's097' }
      check(58, [clear, { kind: 'wait', ms: 200 }])
      check(
        61,
        [
          { kind: 'wait', ms: 1300 },
          { kind: 'takeEntity', target },
          { kind: 'setEntityFrame', target, frame: 2 },
        ],
        { kind: 'wait', ms: 1500 },
      )
      check(74, [{ kind: 'releaseEntity', target }])
      check(87, [clear])
      const rows = [{ speed: 16, text: 'dlg.4555' }]
      check(
        90,
        [
          {
            kind: 'dialog',
            cue: { identity: { kind: 'narration' }, portraitLayout: true, rows, slot: 'top' },
          },
          clear,
        ],
        {
          cue: {
            identity: {
              kind: 'unbound',
              portrait: { asset: 'portrait.pal.024', side: 'left' },
              speaker: 'spk.林月如',
            },
            rows,
            slot: 'top',
          },
          kind: 'dialog',
        },
      )
      check(99, [clear])
      check(113, [clear])
      break
    }
    case 's102/e1883/trigger/default/initial':
      // L16392 finishes the descent. Clear both replies before L16414
      // hands the actor to the departure routine. World ticks are 100 ms.
      check(2, [{ kind: 'wait', ms: 1200 }], { kind: 'wait', ms: 480 })
      check(4, [{ ...clear, settleParty: true }], clear)
      check(11, [clear])
      check(13, [{ kind: 'wait', ms: 800 }], { kind: 'wait', ms: 320 })
      check(15, [{ kind: 'wait', ms: 200 }], { kind: 'wait', ms: 80 })
      check(17, [{ kind: 'wait', ms: 600 }], { kind: 'wait', ms: 240 })
      break
    default:
      return body
  }
  return [...historical, ...body.slice(cursor)]
}
