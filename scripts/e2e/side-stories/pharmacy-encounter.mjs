import { isDeepStrictEqual as equal } from 'node:util'

const hillside = 's006'
const injury = 'natural-hillside-encounter-to-produce-injury'
const hpPair = ({ hp, maxHP }) => [hp, maxHP]
const injured = ({ hp, maxHP }) => hp > 0 && hp < maxHP

export function inspectInjury(record, trace, rested, wound, check) {
  const { engine, report, rendered } = record
  const { start, actions = [], end } = report.injuryBattle ?? {}
  const field = engine === 'game' ? [399] : ['enemy-399']
  const startingHealth = rested?.map(hpPair)
  const afterBattle = wound?.active
  const started =
    start?.battle?.menu &&
    equal(start.battle.enemies, field) &&
    equal(start.battle.hp, startingHealth) &&
    startingHealth?.length === 2
  check(started, 'pharmacy-encounter-start', { actual: start, field, startingHealth })

  const keyLog = report.actions.filter(({ phase, kind }) => phase === injury && kind === 'press')
  const menuKeys = actions.map(({ key }) => key)
  const firstFlee = actions.find(({ key }) => key === 'KeyQ')
  const selected = firstFlee?.battle?.hp?.map(([hp, maxHP]) => ({ hp, maxHP }))
  check(
    menuKeys[0] === 'KeyD' &&
      selected?.some(injured) &&
      menuKeys.every((key) => key === 'KeyD' || key === 'KeyQ') &&
      equal(
        keyLog.map(({ key }) => key),
        menuKeys,
      ) &&
      actions.every(({ battle }) => battle?.menu && equal(battle.enemies, field)),
    'pharmacy-missing-physical-injury-input',
    { menuKeys, firstFlee },
  )

  const active = afterBattle?.map(
    ({ hp, maxHP }, index) =>
      hp > 0 && hp <= (selected?.[index]?.hp ?? -1) && maxHP === selected[index].maxHP,
  )
  const cooldown = engine === 'game' ? -end?.cooldown : end?.cooldown
  check(
    end?.ready &&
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
