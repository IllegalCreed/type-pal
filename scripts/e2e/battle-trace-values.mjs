export const isRecord = (value) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
export const isSafeCount = (value, minimum = 0) => Number.isSafeInteger(value) && value >= minimum
export const isText = (value) => typeof value === 'string' && value.trim().length > 0

export class BattleTraceViolation extends Error {
  constructor(domain, rule, path, expected, actual) {
    super(`${rule}: ${path}`)
    this.finding = { domain, rule, path, expected, actual }
  }
}

export function requireValue(condition, domain, rule, path, expected, actual) {
  if (!condition) throw new BattleTraceViolation(domain, rule, path, expected, actual)
}

function statuses(value, path, domain) {
  requireValue(isRecord(value), domain, 'statuses-present', path, 'active status record', value)
  for (const [name, turns] of Object.entries(value))
    requireValue(
      isText(name) && isSafeCount(turns, 1),
      domain,
      'active-status',
      path,
      'positive turns',
      value,
    )
}

function checkParticipant(unit, side, location, domain) {
  requireValue(
    isSafeCount(unit.maxHP, 1) && isSafeCount(unit.hp) && unit.hp <= unit.maxHP,
    domain,
    'unit-health',
    location,
    '0 <= hp <= positive maxHP',
    unit,
  )
  statuses(unit.statuses, `${location}.statuses`, domain)
  if (Object.hasOwn(unit, 'poisons'))
    requireValue(
      Array.isArray(unit.poisons) &&
        unit.poisons.length <= 16 &&
        unit.poisons.every((id, i) => isSafeCount(id, 1) && (i === 0 || id > unit.poisons[i - 1])),
      domain,
      'active-poisons',
      `${location}.poisons`,
      'sorted unique positive poison IDs',
      unit.poisons,
    )
  if (side === 'players')
    requireValue(
      isSafeCount(unit.maxMP) &&
        isSafeCount(unit.mp) &&
        unit.mp <= unit.maxMP &&
        isSafeCount(unit.level, 1) &&
        isSafeCount(unit.exp),
      domain,
      'player-numbers',
      location,
      'MP, maxMP, positive level and experience',
      unit,
    )
  else {
    const alive = unit.hp > 0
    requireValue(
      isText(unit.templateId) && unit.alive === alive,
      domain,
      'enemy-state',
      location,
      'template identity and alive flag matching health',
      unit,
    )
  }
}

/** Slots are addresses inside this battle, while ids distinguish declared instances. */
export function requireSnapshot(value, path, domain = 'integrity') {
  requireValue(isRecord(value), domain, 'snapshot-present', path, 'snapshot', value)
  requireValue(
    Array.isArray(value.players) && value.players.length >= 1 && value.players.length <= 3,
    domain,
    'players-present',
    `${path}.players`,
    'one to three participating players',
    value.players,
  )
  requireValue(
    Array.isArray(value.enemies) && value.enemies.length === 5,
    domain,
    'enemy-slots-present',
    `${path}.enemies`,
    'five slots including null vacancies',
    value.enemies,
  )
  const ids = new Set()
  for (const [side, entries] of [
    ['players', value.players],
    ['enemies', value.enemies],
  ])
    for (let slot = 0; slot < entries.length; slot++) {
      requireValue(
        Object.hasOwn(entries, slot),
        domain,
        'dense-slots',
        `${path}.${side}`,
        'explicit slots',
        entries,
      )
      const unit = entries[slot]
      if (side === 'enemies' && unit === null) continue
      const location = `${path}.${side}[${slot}]`
      requireValue(isRecord(unit), domain, 'unit-present', location, 'unit record', unit)
      requireValue(
        isText(unit.id) && !ids.has(unit.id) && unit.slot === slot,
        domain,
        'unit-identity',
        location,
        'unique declared id and original slot',
        unit,
      )
      ids.add(unit.id)
      checkParticipant(unit, side, location, domain)
    }
  requireValue(
    Array.isArray(value.inventory) && isSafeCount(value.money),
    domain,
    'inventory-money-present',
    path,
    'inventory and nonnegative money',
    value,
  )
  const items = new Set()
  for (const item of value.inventory) {
    requireValue(
      isRecord(item) && isText(item.itemId) && isSafeCount(item.count) && !items.has(item.itemId),
      domain,
      'inventory-entry',
      `${path}.inventory`,
      'unique itemId and nonnegative count',
      item,
    )
    items.add(item.itemId)
  }
}

export function canonicalSnapshot(value) {
  return {
    players: value.players.map(
      ({ id, slot, hp, maxHP, mp, maxMP, level, exp, statuses, poisons }) => ({
        id,
        slot,
        hp,
        maxHP,
        mp,
        maxMP,
        level,
        exp,
        statuses,
        ...(poisons?.length ? { poisons } : {}),
      }),
    ),
    enemies: value.enemies.map((unit) =>
      unit === null
        ? null
        : {
            id: unit.id,
            slot: unit.slot,
            templateId: unit.templateId,
            hp: unit.hp,
            maxHP: unit.maxHP,
            alive: unit.alive,
            statuses: unit.statuses,
            ...(unit.poisons?.length ? { poisons: unit.poisons } : {}),
          },
    ),
    inventory: value.inventory
      .map(({ itemId, count }) => ({ itemId, count }))
      .sort((a, b) => a.itemId.localeCompare(b.itemId)),
    money: value.money,
  }
}

export function moveIdentity(event) {
  return {
    turn: event.turn,
    actorId: event.actorId,
    ...(Object.hasOwn(event, 'actorSide') ? { actorSide: event.actorSide } : {}),
    kind: event.kind,
    targetId: event.targetId,
    ...(Object.hasOwn(event, 'targetSide') ? { targetSide: event.targetSide } : {}),
    ...(Object.hasOwn(event, 'itemId') ? { itemId: event.itemId } : {}),
    ...(Object.hasOwn(event, 'skillId') ? { skillId: event.skillId } : {}),
  }
}

export function requireMove(value, path, domain, origin) {
  const kind = value?.kind
  const noTarget = kind === 'defend' || kind === 'pass'
  const group = isRecord(value) && Object.hasOwn(value, 'targetSide')
  requireValue(
    isRecord(value) &&
      isSafeCount(value.turn, 1) &&
      isText(value.actorId) &&
      (['attack', 'item', 'defend', 'cast', 'coop', 'throw'].includes(kind) ||
        (origin === 'execution' && ['pass', 'attack-mate'].includes(kind))) &&
      (group
        ? !noTarget && ['player', 'enemy'].includes(value.targetSide) && value.targetId === null
        : noTarget
          ? value.targetId === null
          : isText(value.targetId)) &&
      (!Object.hasOwn(value, 'actorSide') || value.actorSide === 'enemy') &&
      (!['item', 'throw'].includes(kind) || isText(value.itemId)) &&
      (!['cast', 'coop'].includes(kind) || isText(value.skillId)),
    domain,
    'action-shape',
    path,
    'positive turn, actor, legal action and target, with itemId or skillId where required',
    value,
  )
}

export function requireRound(value, path, domain) {
  requireValue(
    isRecord(value) && isSafeCount(value.turn, 1),
    domain,
    'round-shape',
    path,
    'positive completed turn with before and after states',
    value,
  )
  requireSnapshot(value.before, `${path}.before`, domain)
  requireSnapshot(value.after, `${path}.after`, domain)
}
