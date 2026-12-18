import assert from 'node:assert/strict'

// 026 has exactly two living targets. The 017 level roll is proved by the
// native 025 predecessor. Carry its defense and magic through the equipped party.
const parts = ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory']
const gear = [
  [196, 225, 208, 168, 235, 249],
  [197, 0, 210, 170, 237, 248],
]
const bonuses = [
  [1, 2, 3, 3, 1, 2],
  [2, 0, 3, 5, 3, 0],
]
function equipped(prior, prepared, initial) {
  const roles = prior.gs?.PlayerRolesRuntime
  return initial.map((stats, i) => {
    const ids = parts.map((part, j) =>
      roles ? roles.rgwEquipment[j][i] : Number(prior.world.party[i].equipment[part] ?? 0),
    )
    assert.deepEqual(ids, gear[i])
    const defense = stats[5] + bonuses[i].reduce((sum, n) => sum + n, 0)
    const magic = stats[4] + (i ? 8 : 0)
    if (roles) {
      const effects = prior.gs.rgEquipmentEffect
      assert.deepEqual(
        effects.map((e) => e.rgwDefense[i]),
        [...bonuses[i], 0],
      )
      assert.deepEqual(
        effects.map((e) => e.rgwMagicStrength[i]),
        [0, 0, 0, 0, 0, i ? 8 : 0, 0],
      )
      assert([roles, ...effects].every((e) => e.rgwElementalResistance[4][i] === 0))
      assert.deepEqual(prior.gs.rgPlayerStatus[i], [...Array(8).fill(0), i ? 32760 : 0])
    } else {
      const p = prepared.players[i]
      assert.deepEqual([p.defense, p.magicStrength], [defense, magic])
    }
    return { defense, magic }
  })
}

// fight.c PAL_CalcBaseDamage and PAL_CalcMagicDamage. All values in this
// encounter fit SHORT. Preserve the two FLOAT products before division.
function base(attack, defense) {
  return attack > defense
    ? Math.trunc(2 * attack - 1.6 * defense + 0.5)
    : Math.max(0, Math.trunc(attack - 0.6 * defense + 0.5))
}

function cast(strength, roll, defense, power) {
  const scaled = Math.fround(strength * Math.fround(10 + roll))
  return Math.trunc(base(Math.trunc(scaled / 10), defense) / 4) + power
}

function enemyHit({ index, target, skill }, rolls, defense) {
  // enemy-454 (disk 57) alone rolls for magic 388. Enemy-443 (46)
  // attacks twice. Both are level 4, neither carries an equivalent item.
  const [selection, choice] = rolls
  assert.equal(Math.floor(selection * 2), target)
  const spell = index === 0 && Math.floor(10 * choice) < 4
  assert.equal(skill, spell ? '388' : 'attack')
  const [guard, attack, flat, item] = rolls.slice(index === 0 ? 2 : 1)
  if (spell) {
    assert.equal(rolls.length, 4)
    // Magic 93 is earth, with zero earth bonus in field 7 and zero
    // earth resistance on the target. The magic defense roll halves it.
    const divisor = Math.floor(guard * 3) === 0 ? 2 : 1
    return Math.trunc(cast(60, attack, defense, 70) / divisor)
  }
  if (Math.floor(17 * guard) >= 10) {
    assert.equal(rolls.length, index === 0 ? 3 : 2)
    return 0
  }
  assert.equal(rolls.length, index === 0 ? 6 : 5)
  assert(item >= 0 && item < 1)
  const strength = (index === 0 ? 70 : 65) + Math.floor(attack * 3)
  return Math.max(1, Math.trunc(base(strength, defense) / 2) + Math.floor(flat * 2))
}

function playerHit({ index, target }, rolls, magic) {
  const damage = cast(magic, rolls.at(-2), target ? 43 : 40, index ? 70 : 77)
  // 345 has no element. Flame 327 sees 6/4 fire resistance, then
  // applies the field's +1 fire modifier, truncating at both boundaries.
  return index ? Math.trunc((Math.trunc((damage * (target ? 6 : 4)) / 5) * 11) / 10) : damage
}

export function proveRescueHits(of, prior, initial, actions) {
  const game = Boolean(prior.gs)
  const stats = equipped(prior, of('prepared')[0], initial)
  const raw = of('action')
  const rng = of('rng')
  assert(rng.every(({ value }) => Number.isFinite(value) && value >= 0 && value < 1))
  const remaining = [420, 420]
  const referenceHp = [...remaining]
  const balance = initial.map(() => [0, 0])
  const reference = [0, 0]
  const hits = []
  const aligned = actions.map((action, i) => {
    const { turn, index, side, target, skill } = action
    const { order, before, action: command } = raw[i]
    const rolls = rng
      .filter((t) => t.order > (raw[i - 1]?.order ?? 0) && t.order < order)
      .map((t) => t.value)
    if (game)
      assert.deepEqual(
        before.map((p, j) => [p.hp - initial[j][1], p.mp - initial[j][2], p.defending]),
        balance.map((p) => [...p, false]),
      )
    if (side === 'player') {
      const value = playerHit(action, rolls, stats[index].magic)
      assert(remaining[target] > 0)
      const hpLost = Math.min(remaining[target], value)
      if (!game) assert.deepEqual(command.magicHits, [{ idx: target, value, hpLost }])
      remaining[target] -= hpLost
      // Use the same dice with Game's verified Li magic stat for comparison.
      // Ling'er's equipped magic is fixed. Both timelines must kill on the same hit.
      const comparable = playerHit(action, rolls, index === 0 ? 41 : stats[index].magic)
      referenceHp[target] = Math.max(0, referenceHp[target] - comparable)
      assert.equal(remaining[target] === 0, referenceHp[target] === 0)
      balance[index][1] -= index ? 8 : 10
      hits.push({
        order,
        turn,
        side,
        index,
        target,
        value,
        comparable,
        hpLost,
        defeated: remaining[target] === 0,
      })
    } else {
      assert.equal(side, 'enemy')
      assert(remaining[index] > 0)
      const defense = stats[target].defense
      const damage = enemyHit(action, rolls, defense)
      if (!game && skill === 'attack') {
        assert.equal(command.blocked, damage === 0)
        assert.equal(command.damage, damage || undefined)
      }
      balance[target][0] -= damage
      assert(initial[target][1] + balance[target][0] > 0, 'unexpected party casualty')
      // Only after verifying the observed hit, replay the same dice against
      // Game's proven defense. Raw native HP remains in each side's actions.
      const comparable = enemyHit(action, rolls, target ? 43 : 55)
      reference[target] -= comparable
      hits.push({ order, turn, side, index, target, defense, damage, comparable })
    }
    assert.deepEqual(action.hp, remaining, `enemy HP at action ${i + 1}`)
    assert.deepEqual(action.party, balance, `party HP/MP at action ${i + 1}`)
    return {
      ...action,
      hp: [...referenceHp],
      party: balance.map(([, mp], j) => [reference[j], mp]),
    }
  })
  assert.deepEqual(aligned.at(-1).party, [
    [-146, -50],
    [-99, -48],
  ])
  return { hits, aligned }
}
