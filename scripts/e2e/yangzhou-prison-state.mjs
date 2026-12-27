import assert from 'node:assert/strict'

const p = (w, game) => (game ? w.gs : w.world)
const live = (w, s, id, game, raw) =>
  game ? w.allEventObjects[id].sState : (w.script.entityState[s]?.[`e${id}`] ?? raw)
const channel = (w, s, id) => w.script.behaviors.entities[s]?.[`e${id}`]
const selection = (value) => ({ kind: 'use', value })

function checkGuards(game, w, thief, paid) {
  const innerStage = thief ? 'legacy-002' : 'recovered-001'
  if (game) {
    for (const n of [1583, 1584]) {
      const guard = w.allEventObjects[n]
      assert.equal(guard.triggerLabel, paid ? 'L_14593' : 'L_14581')
      if (paid)
        assert.deepEqual(
          [guard.x, guard.y, guard.facing],
          n === 1583 ? [1408, 944, 'left'] : [1360, 968, 'up'],
        )
    }
    assert.equal(w.allEventObjects[1682].triggerMode, paid ? 2 : 6)
    assert.deepEqual(
      w.allEventObjects[1682].triggerResume,
      paid ? { ip: thief ? 15394 : 15409 } : undefined,
    )
    assert.equal(w.allEventObjects[1680].triggerMode, paid && !thief ? 0 : 2)
    assert.equal(w.allEventObjects[1681].triggerMode, 2)
    return
  }
  for (const n of [1583, 1584]) {
    const guard = channel(w, 's084', n)
    assert.deepEqual(guard.trigger.selection, selection(paid ? 'legacy-002' : 'legacy-001'))
    if (!paid) continue
    assert.deepEqual(guard.auto.selection, selection('legacy-001'))
    assert.deepEqual(guard.auto.cursor.at, { kind: 'completed' })
    const pos = w.script.entityPos.s084[`e${n}`]
    assert.deepEqual([pos.col, pos.row], [103, n === 1583 ? 15 : 18])
  }
  const inner = channel(w, 's091', 1682)
  assert.deepEqual(
    inner?.triggerActivation,
    paid ? selection({ on: 'interact', range: 2 }) : undefined,
  )
  assert.deepEqual(
    inner?.trigger?.cursor,
    paid ? { behavior: 'default', at: { kind: 'stage', stage: innerStage } } : undefined,
  )
  assert.deepEqual(
    channel(w, 's091', 1680)?.triggerActivation,
    paid && !thief ? { kind: 'disabled' } : undefined,
  )
  assert.equal(channel(w, 's091', 1681)?.triggerActivation, undefined)
}

function checkKit(state, kit, game, thief) {
  const party = thief ? ['li-xiaoyao', 'lin-yueru'] : ['li-xiaoyao']
  assert.deepEqual(kit.party, party)
  assert.deepEqual(
    game ? state.partyMembers : state.party.map((q) => q.id),
    game ? (thief ? [0, 2] : [0]) : party,
  )
  assert.equal(kit.money, game ? state.dwCash : state.money)
  assert.deepEqual(
    kit.inventory,
    Object.fromEntries(state.inventory.filter((q) => q.count > 0).map((q) => [q.itemId, q.count])),
  )
  assert.deepEqual(
    kit.skills,
    (game
      ? state.PlayerRolesRuntime.rgwMagic
          .map((a) => a[0])
          .filter(Boolean)
          .map(String)
      : state.learnedSkills['li-xiaoyao']
    ).toSorted(),
  )
  assert.equal(
    kit.weapon,
    game ? String(state.PlayerRolesRuntime.rgwEquipment[3][0]) : state.party[0].equipment.weapon,
  )
}

export function prisonState({ r, save, original }, source) {
  const { thief, scenes } = source,
    game = r.engine === 'game'
  const before = p(JSON.parse(original), game),
    after = p(save, game)
  const states = {}
  for (const [s, scene] of Object.entries(scenes)) {
    for (const { id, sState, spriteNum } of scene.eventObjects) {
      if (!spriteNum) continue
      const a = live(before, s, id, game, sState)
      assert.equal(live(after, s, id, game, sState), a, `unstable e${id}`)
      states[`e${id}`] = a
    }
  }
  assert.deepEqual([states.e1680, states.e1681, states.e1682], thief ? [0, 1, 2] : [1, 0, 2])
  assert.deepEqual([states.e1615, states.e1616, states.e1617], Array(3).fill(thief ? 2 : 0))
  assert.deepEqual([states.e1583, states.e1584], [2, 2])
  if (thief) {
    assert.deepEqual([states.e1543, states.e1544], [2, 2])
    for (const state of [before, after]) {
      if (game) {
        const q = state.allEventObjects[1518]
        assert.deepEqual([q.triggerMode, q.triggerResume, q.autoTriggerOnce], [6, undefined, true])
      } else {
        const q = channel(state, 's081', 1518)
        assert.equal(q?.trigger?.cursor, undefined)
        assert.notEqual(q?.triggerActivation?.kind, 'disabled')
      }
    }
  }
  checkKit(before, r.before, game, thief)
  checkKit(after, r.after, game, thief)
  checkGuards(game, before, thief, false)
  checkGuards(game, after, thief, true)
  const seen = (afterVisit) => [
    [1680, !thief, afterVisit && !thief ? 0 : 2],
    [1681, thief, 2],
    [1682, true, 2],
  ]
  assert.deepEqual(r.cellBefore, seen(false))
  assert.deepEqual(r.cellAfter, seen(true))
  assert.deepEqual(r.after, { ...r.before, money: r.before.money - (thief ? 400 : 100) })
  return states
}
