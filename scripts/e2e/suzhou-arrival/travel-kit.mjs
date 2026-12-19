import { isDeepStrictEqual as equal } from 'node:util'
import { BAG, IRON_SWORD, SCROLL, SCROLL_SKILLS, TRAVEL_GOODS } from '../suzhou-arrival-route.mjs'

const partyNames = ['li-xiaoyao', 'zhao-linger']

function savedKit(payload, engine) {
  if (engine === 'game') {
    const { PlayerRolesRuntime: roles, dwCash, inventory, partyMembers } = payload.gs
    return {
      money: dwCash,
      inventory: Object.fromEntries(
        inventory.filter(({ count }) => count > 0).map(({ itemId, count }) => [itemId, count]),
      ),
      party: partyMembers.map((role) => partyNames[role] ?? String(role)),
      skills: roles.rgwMagic
        .map((row) => row[0])
        .filter(Boolean)
        .map(String)
        .sort(),
      weapon: String(roles.rgwEquipment[3][0]),
    }
  }
  const { money, inventory, party, learnedSkills } = payload.world
  return {
    money,
    inventory: Object.fromEntries(inventory.map(({ itemId, count }) => [itemId, count])),
    party: party.map(({ id }) => id),
    skills: [...(learnedSkills['li-xiaoyao'] ?? [])].sort(),
    weapon: party.find(({ id }) => id === 'li-xiaoyao')?.equipment.weapon ?? null,
  }
}

function alterInventory(inventory, changes) {
  const amended = { ...inventory }
  for (const [item, delta] of Object.entries(changes)) {
    const count = (amended[item] ?? 0) + delta
    if (count > 0) amended[item] = count
    else delete amended[item]
  }
  return amended
}

function legalMenuNavigation(event, engine) {
  const { before, after, panel, item, key } = event
  if (!before.active) return key === 'Escape' && after.active && after.panel === null
  if (before.panel === panel) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[key]
    const target = before.items.indexOf(item)
    return (
      before.phase === 'list' &&
      after.phase === 'list' &&
      after.panel === panel &&
      target >= 0 &&
      Number.isInteger(offset) &&
      equal(before.items, after.items) &&
      Math.sign(offset) === Math.sign(target - before.cursor) &&
      after.cursor === before.cursor + offset
    )
  }
  const level = before.levels?.at(-1)
  if (!level) return false
  const target =
    engine === 'game'
      ? level.ids.includes('5')
        ? '5'
        : panel === 'equip'
          ? '22'
          : '23'
      : level.ids.includes('item')
        ? 'item'
        : panel
  if (!level.ids.includes(target)) return false
  if (key === 'Enter') return level.ids[level.cursor] === target && after.active
  const next = after.levels.at(-1)
  return (
    key === 'ArrowDown' &&
    after.panel === null &&
    equal(level.ids, next?.ids) &&
    next.cursor === (level.cursor + 1) % level.ids.length
  )
}

function inspectMenuEvidence(report, step, panel, inputs, frames, issue) {
  const { id, item, selected, selectedFrame, previewFrame, committedFrame, confirmedAtMs } = step
  const game = report.engine === 'game'
  const navigated = (report.menuInputs ?? []).filter((e) => e.item === item && e.panel === panel)
  const dispatched = inputs.filter(
    ({ reason }) => reason === `navigate to ${item} in the native ${panel} panel`,
  )
  const first = navigated[0]
  const sameStep = (event, index) =>
    event.key === dispatched[index]?.key &&
    event.dispatchedAtMs >= report.storyBounds.startAtMs &&
    event.dispatchedAtMs <= dispatched[index].atMs &&
    dispatched[index].atMs < (navigated[index + 1]?.dispatchedAtMs ?? selectedFrame.atMs) &&
    !equal(event.before, event.after) &&
    legalMenuNavigation(event, report.engine) &&
    (!index || equal(navigated[index - 1].after, event.before))
  if (
    !first ||
    first.before.active ||
    first.key !== 'Escape' ||
    dispatched.length !== navigated.length ||
    !navigated.every(sameStep) ||
    !equal(navigated.at(-1).after, selected)
  )
    issue('missing-actual-menu-input-state-transitions', { id, dispatched, navigated }, id)

  const menuDraw = (marker, expected) => {
    const paint = marker?.menu
    const priorAt = frames[(marker?.frameId ?? 0) - 1]?.atMs ?? -Infinity
    return (
      paint &&
      paint.atMs > priorAt &&
      paint.atMs <= marker.atMs &&
      Object.entries(expected).every(([key, value]) => equal(paint[key], value))
    )
  }
  const cursor = selected.cursor
  const row = Math.floor(cursor / 3)
  const source = game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList'
  const marker = [40 + 100 * (cursor % 3), 22 + 18 * (game ? Math.min(row, 4) : row)]
  if (!menuDraw(selectedFrame, { source, panel, phase: 'list', item, cursor, marker }))
    issue(
      'selected-inventory-focus-not-actually-painted',
      { id, expected: { item, cursor, marker }, drawn: selectedFrame?.menu },
      id,
    )

  const confirmation = inputs.find(
    ({ reason }) =>
      reason === (panel === 'use' ? `use item ${item}` : 'equip the iron sword on Li Xiaoyao'),
  )
  if (
    !(confirmedAtMs <= confirmation?.atMs && confirmedAtMs >= (previewFrame ?? selectedFrame).atMs)
  )
    issue('item-confirmation-detached-from-painted-menu', { id, confirmedAtMs, confirmation }, id)
  if (panel === 'equip') {
    const layout = {
      source: game ? 'Game:drawEquipPickRole' : 'Reforge:drawEquipPickRole',
      panel: 'equip',
      phase: 'pick-role',
      wearer: game ? 0 : partyNames[0],
      marker: [15, 108],
    }
    if (
      !menuDraw(previewFrame, { ...layout, item, weapon: step.before.weapon }) ||
      !menuDraw(committedFrame, { ...layout, item: step.before.weapon, weapon: item })
    )
      issue(
        'wearer-or-weapon-swap-not-actually-painted',
        { id, layout, preview: previewFrame?.menu, committed: committedFrame?.menu },
        id,
      )
  }
}

export function inspectItems(report, origin, terminal, keys, frames, issue) {
  const { engine, gear } = report
  const before = savedKit(origin, engine)
  const bag = {
    ...before,
    money: before.money + 500,
    inventory: alterInventory(before.inventory, { ...TRAVEL_GOODS, [BAG]: -1 }),
  }
  const scroll = {
    ...bag,
    skills: [...bag.skills, ...SCROLL_SKILLS].sort(),
    inventory: alterInventory(bag.inventory, { [SCROLL]: -1 }),
  }
  const sword = {
    ...scroll,
    weapon: IRON_SWORD,
    inventory: alterInventory(scroll.inventory, { [IRON_SWORD]: -1, [scroll.weapon]: 1 }),
  }
  const expectedEnd = { ...sword, party: partyNames }
  if (
    before.inventory[BAG] !== 1 ||
    before.weapon !== '166' ||
    before.inventory[IRON_SWORD] ||
    before.inventory[SCROLL] ||
    SCROLL_SKILLS.some((skill) => before.skills.includes(skill)) ||
    !equal(before.party, ['li-xiaoyao'])
  )
    issue('wrong-travel-kit-at-restore', { before })
  const edges = [
    ['open-bag', BAG, 'use', before, bag],
    ['learn-scroll', SCROLL, 'use', bag, scroll],
    ['equip-iron-sword', IRON_SWORD, 'equip', scroll, sword],
  ]
  const navigation = report.menuInputs ?? []
  const ordered = edges.flatMap(([, item, panel]) =>
    navigation.filter((event) => event.item === item && event.panel === panel),
  )
  if (!equal(navigation, ordered)) issue('unbound-travel-menu-input', {})
  if (gear.length !== edges.length)
    issue('missing-item-operation-records', { recorded: gear.length })
  for (const [index, [id, item, panel, start, end]] of edges.entries()) {
    const step = gear[index]
    if (!step || !equal([step.id, step.item, step.before, step.after], [id, item, start, end])) {
      issue('wrong-native-item-settlement', { id, step, expected: { item, start, end } }, id)
      continue
    }
    const selectPhase = panel === 'use' ? `select-${id}` : id
    const actualInputs = keys.filter(
      ({ type, phase }) => type === 'keydown' && phase === selectPhase,
    )
    if (actualInputs.some((event) => event.scene !== 's002' || event.scope !== 'story'))
      issue('item-input-outside-aunt-room', { id, actualInputs }, id)
    const selection = step.selected
    const useKey = actualInputs.find(({ reason }) => reason === `use item ${item}`)
    const previewKey = actualInputs.find(
      ({ reason }) => reason === 'open iron sword wearer confirmation',
    )
    const committedKey = actualInputs.find(
      ({ reason }) => reason === 'equip the iron sword on Li Xiaoyao',
    )
    const expectedWearer = engine === 'game' ? 0 : partyNames[0]
    const frameAt = (marker) => {
      const frame = frames[marker?.frameId]
      return frame?.painted && frame.atMs === marker.atMs && frame.world?.scene === 's002'
        ? frame.atMs
        : NaN
    }
    const selectedAt = frameAt(step.selectedFrame)
    if (
      selection?.panel !== panel ||
      selection.phase !== 'list' ||
      !selection.active ||
      selection.items[selection.cursor] !== item ||
      !(selectedAt < (useKey ?? previewKey)?.atMs)
    )
      issue(
        'selection-not-bound-to-native-menu-and-key',
        { id, selection, actualInputs, selectedAt },
        id,
      )
    if (panel === 'equip') {
      const previewAt = frameAt(step.previewFrame)
      const committedAt = frameAt(step.committedFrame)
      if (
        !equal(
          [step.preview?.panel, step.preview?.phase, step.preview?.selected, step.preview?.wearer],
          ['equip', 'pick-role', item, expectedWearer],
        ) ||
        !(
          previewKey?.atMs < previewAt &&
          previewAt < committedKey?.atMs &&
          committedKey.atMs < committedAt
        ) ||
        !actualInputs.some(({ key, atMs }) => key === 'Escape' && atMs > committedAt)
      )
        issue('equipment-preview-or-commit-not-bound-to-native-key', {
          step,
          actualInputs,
          previewAt,
          committedAt,
        })
    }
    inspectMenuEvidence(report, step, panel, actualInputs, frames, issue)
  }
  const saved = savedKit(terminal, engine)
  if (!equal(saved, expectedEnd) || !equal(report.endKit, expectedEnd))
    issue('travel-kit-not-persisted-at-suzhou', {
      saved,
      reported: report.endKit,
      expected: expectedEnd,
    })
  return {
    opening: before,
    terminal: saved,
    operations: gear.map(({ id, item, selectedFrame, previewFrame, committedFrame }) => ({
      id,
      item,
      selectedFrame,
      previewFrame,
      committedFrame,
    })),
  }
}
