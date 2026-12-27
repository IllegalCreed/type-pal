import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { changeRows, compact } from './suzhou-world-draws.mjs'
import { visitCommands } from './yangzhou-command-path.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { laments } from './yangzhou-laments.mjs'

const confirm = 'confirm the fully drawn story page'
const complaint = [97, 1782, [14055, 14056, 14057, 14058], 'ask', 1, 'legacy-001']
const plans = [
  [93, 1730, Array.from({ length: 27 }, (_, i) => 35655 + i)],
  [93, 1751, [13359, 35644, 35645, 35646, 13360, 35644, 35645, 35646, 13361], 'open'],
  [93, 1728, [13115, 13116, 13117, 13118]],
  complaint,
  [97, 1782, [14059, 14060, 14061], 'ask', 1, 'legacy-001', 'lament-bankruptcy'],
  complaint,
]

function history({ r, original, save }) {
  const game = r.engine === 'game',
    before = JSON.parse(original)
  assert.deepEqual(r.after, r.before)
  const kit = r.before
  assert.equal(kit.inventory['271'], 1)
  assert.deepEqual(kit.party, ['li-xiaoyao', 'lin-yueru'])
  for (const [i, w] of [before, save].entries()) {
    const s = game ? w.gs : w.world
    assert.equal(kit.money, game ? s.dwCash : s.money)
    assert.deepEqual(
      kit.inventory,
      Object.fromEntries(s.inventory.filter((t) => t.count > 0).map((t) => [t.itemId, t.count])),
    )
    assert.deepEqual(
      kit.skills,
      (game
        ? s.PlayerRolesRuntime.rgwMagic
            .map((a) => a[0])
            .filter(Boolean)
            .map(String)
        : s.learnedSkills['li-xiaoyao']
      ).toSorted(),
    )
    assert.equal(
      kit.weapon,
      game ? String(s.PlayerRolesRuntime.rgwEquipment[3][0]) : s.party[0].equipment.weapon,
    )
    if (game) {
      const npc = s.allEventObjects[1782]
      assert.deepEqual(s.partyMembers, [0, 2])
      assert.deepEqual(
        [
          npc.x,
          npc.y,
          npc.triggerMode,
          npc.triggerLabel,
          npc.sState,
          npc.facing,
          s.allEventObjects[1783].sState,
        ],
        [1408, 400, 2, 'L_14055', 2, 'down', 0],
      )
      assert.deepEqual(npc.triggerResume, i ? { ip: 14059 } : undefined)
      for (const n of [1751, 1752])
        assert.deepEqual(
          [s.allEventObjects[n].sState, s.allEventObjects[n].scriptedFrame],
          i ? [1, 1] : [2, 0],
        )
      for (let n = 1649; n <= 1658; n++)
        assert.equal(s.allEventObjects[n].sState, n === 1649 ? 2 : 0)
    } else {
      assert.deepEqual(
        s.party.map((q) => q.id),
        kit.party,
      )
      const v = s.script.behaviors.entities.s097.e1782.trigger
      assert.deepEqual(v.selection, { kind: 'use', value: 'legacy-001' })
      assert.deepEqual(
        v.cursor,
        i
          ? { behavior: 'legacy-001', at: { kind: 'stage', stage: 'lament-bankruptcy' } }
          : undefined,
      )
      assert.deepEqual(s.script.entityPos.s097.e1782, { col: 69, row: -19, height: 0 })
      assert.equal(s.script.entityState.s097.e1783, 0)
      for (const n of ['e1751', 'e1752']) assert.equal(s.script.entityState.s093[n] ?? 2, i ? 1 : 2)
      for (let n = 1649; n <= 1658; n++) {
        const d = n === 1649 ? 2 : 0
        assert.equal(s.script.entityState.s089?.[`e${n}`] ?? d, d)
      }
    }
  }
  return kit
}

export function verifyMerchantEntry(inn) {
  const stairs = changeRows(inn, ({ row }) => partyAt(row)[0]).slice(33, 45)
  for (const [j, { row }] of stairs.entries()) {
    const offset = Math.floor(j / 2) * 16 + (j % 2 ? 16 : 10)
    assert.deepEqual(partyAt(row)[0], [496 - offset, 728 - offset, 'left'])
    assert(Math.abs(row.atMs - stairs[0].row.atMs - j * 100) < 85)
  }
  for (const [j, id] of ['e1751', 'e1752'].entries()) {
    const pose = [1024 + j * 16, 624 + j * 8, 'down']
    assert.deepEqual(actorDraws(inn, id), [
      [...pose, 0],
      [...pose, 1],
    ])
  }
}
export function morningInn(id) {
  const n = Number(id.slice(1))
  if (n >= 1732 && n <= 1748) return [1740, 1745, 1746].includes(n)
  if (n === 1758 || n === 1759 || (n >= 1783 && n <= 1787)) return false
}
function figures(ctx, source, views) {
  const game = ctx.r.engine === 'game'
  const runs = visitCommands(ctx, source, interactiveRuns(ctx.story, game), plans)
  const kit = history(ctx)
  const party = views.flatMap((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))),
  )
  assert.deepEqual(
    party.map((v) => v.length),
    [87, 4, ...(ctx.fresh ? [2] : [])],
  )
  const [inn, room] = views[0].rooms
  verifyMerchantEntry(inn)
  for (const section of [room, ...(ctx.fresh ? views[1].rooms : [])])
    assert.deepEqual(actorDraws(section, 'e1782'), [[1408, 400, 'down', 0]])
  for (const [j, p] of ctx.r.pages.entries()) {
    const frame = ctx.rows.find((t) => t.id === p.sampledFrame)
    const speaker = frame.cast.find((t) => t.id === 'e1782')
    assert.deepEqual(
      [p.id, speaker.position, speaker.asset, speaker.facing, speaker.frame],
      [laments.visits[j].id, [1408, 400], 105, 'down', 0],
    )
    assert.deepEqual(partyAt(frame), [
      [1392, 408, 'up'],
      [1344, 432, 'up'],
    ])
    assert(runs[j + 3].start <= frame.atMs && frame.atMs <= runs[j + 3].pages[0])
  }
  return { shared: { kit, party }, runs, kit }
}

export function inspectLaments(ctx, source) {
  return inspectScene(ctx, source, {
    inputs: [
      ['merchant-door', 'open e1751'],
      ['ask-merchant', 'ask e1782'],
      ['lost-bundle', confirm],
      ['lost-bundle', 'ask e1782'],
      ['lost-fortune', confirm],
      ['lost-fortune', 'ask e1782'],
      ['bundle-again', confirm],
    ],
    lengths: [32, 40, 2, 3, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s093', 'e1730', [61, 30, 0]],
      ['s093', 'e1751', [71, 8, 0]],
      ['s093', 'e1728', [71, 6, 0]],
      ...Array(3).fill(['s097', 'e1782', [69, -18, 0]]),
    ],
    track: 54,
    ports: [13115],
    transferLegs: [2],
    active: morningInn,
    special: figures,
  })
}
export const lamentsSource = () =>
  sideSource(
    laments,
    laments.visits.map((v) => [v.first, v.last, v.scene]),
  )
export const compareLaments = async (g, r) =>
  compareSide(g, r, await lamentsSource(), inspectLaments)
