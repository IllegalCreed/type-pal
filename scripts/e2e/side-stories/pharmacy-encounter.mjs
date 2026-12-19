import { isDeepStrictEqual as equal } from 'node:util'

const hillside = 's006'
const hpPair = ({ hp, maxHP }) => [hp, maxHP]
const injured = ({ hp, maxHP }) => hp > 0 && hp < maxHP

// D commits one order. Q orders the whole party to flee, so a failed
// attempt returns to the first player of a new round, not the second slot.
function validOrders(actions, start, end, presses) {
  if (!start || !end || presses.length !== actions.length) return false
  let previousHP = start.battle.hp
  let round = start.battle.round
  let slot = 0
  for (const [index, { key, battle, atMs }] of actions.entries()) {
    const press = presses[index]
    if (
      !battle?.menu ||
      battle.slot !== slot ||
      battle.round !== round ||
      round >= 8 ||
      !equal(battle.enemies, start.battle.enemies) ||
      !equal([press.key, press.scene], [key, hillside]) ||
      !(
        atMs >= start.atMs &&
        atMs <= press.atMs &&
        press.atMs <= (actions[index + 1]?.atMs ?? end.atMs)
      )
    )
      return false
    const { hp } = battle
    if (
      hp.length !== 2 ||
      !hp.every(
        ([current, max], i) =>
          Number.isInteger(current) &&
          current > 0 &&
          current <= previousHP[i][0] &&
          max === previousHP[i][1],
      ) ||
      ((slot === 1 || index === 0) && !equal(hp, previousHP))
    )
      return false
    const flee = hp.some(([current, max]) => current < max)
    if (key !== (flee ? 'KeyQ' : 'KeyD')) return false
    previousHP = hp
    slot = flee || slot === 1 ? 0 : 1
    if (slot === 0) round++
  }
  return actions[0]?.key === 'KeyD' && actions.at(-1)?.key === 'KeyQ'
}

export function inspectInjury(record, trace, rested, wound, presses, check) {
  const { engine, report, rendered } = record
  const { start, actions = [], end } = report.injuryBattle ?? {}
  const field = engine === 'game' ? [399] : ['enemy-399']
  const startingHealth = rested?.map(hpPair)
  const afterBattle = wound?.active
  const started =
    start?.battle?.menu === true &&
    start.battle.slot === 0 &&
    start.battle.round === (engine === 'game' ? 0 : 1) &&
    equal(start.battle.enemies, field) &&
    equal(start.battle.hp, startingHealth) &&
    startingHealth?.length === 2
  check(started, 'pharmacy-encounter-start', { actual: start, field, startingHealth })

  check(
    started && validOrders(actions, start, end, presses),
    'pharmacy-missing-physical-injury-input',
    {
      presses,
      menus: actions.map(({ key, atMs, battle }) => [key, atMs, battle?.round, battle?.slot]),
    },
  )

  // A final enemy hit can still land between the order and the retreat.
  const lastHP = actions.at(-1)?.battle?.hp
  const active = afterBattle?.map(
    ({ hp, maxHP }, index) =>
      hp > 0 && hp <= (lastHP?.[index]?.[0] ?? -1) && maxHP === lastHP[index][1],
  )
  const cooldown = engine === 'game' ? -end?.cooldown : end?.cooldown
  check(
    end?.ready === true &&
      Number.isInteger(end.cooldown) &&
      cooldown > 0 &&
      cooldown <= 15 &&
      active?.length === 2 &&
      active.every(Boolean) &&
      afterBattle.some(injured) &&
      end.atMs <= wound?.atMs,
    'pharmacy-injury-not-carried-out-of-battle',
    { end, afterBattle },
  )

  const presented = rendered.frames.find(
    ({ atMs, effects }) => atMs >= start?.atMs && atMs <= end?.atMs && effects.battle,
  )
  check(presented, 'pharmacy-missing-rendered-battle')
  const native = trace.causes.filter(
    ({ scene, phase, channel, actor }) =>
      scene === hillside && phase === 'command' && channel === 'trigger' && actor === 150,
  )
  if (engine === 'game') {
    check(
      equal([start?.starts, start?.team, start?.owner, end?.starts], [1, 1, 150, 1]) &&
        equal(
          native.map(({ ip }) => ip),
          [41133, 41073, 41074],
        ) &&
        equal(native[0]?.command?.operands, [1, 41075, 41073]),
      'pharmacy-wrong-native-encounter',
      { orders: native.map(({ order, ip }) => [order, ip]) },
    )
  } else {
    // Reforge dispatches the normal hostile directly. The actual encounter contains object 399
    // and its retreat puts the live e150 in cooldown, independently of the menu key log.
    const liveHostile = trace.events.find(
      ({ scene, kind, id, state }) =>
        scene === hillside && kind === 'actor' && id === 'e150' && state?.visible,
    )
    check(liveHostile && cooldown > 0, 'pharmacy-wrong-native-encounter', { cooldown })
  }
  return {
    start,
    end,
    incoming: afterBattle,
    renderedFrame: presented?.id,
    nativeOrders: native.map(({ order }) => order),
  }
}
