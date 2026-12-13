import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'

export function installTravelDrawWitness() {
  let last
  globalThis.__recordTravelDraw = (detail) => {
    last = { ...detail, atMs: performance.now() }
  }
  globalThis.__readTravelDraw = () => last ?? null
}

function gameTravelMenu() {
  const stack = window.__tpgs.menuStack
  const top = stack.at(-1)
  if (!top) return { active: false }
  const { kind, state } = top
  const levels = stack
    .filter((entry) => entry.state.selection)
    .map(({ state: { selection } }) => ({
      ids: selection.items.map(({ id }) => String(id)),
      cursor: selection.cursor,
    }))
  if (kind !== 'inventory' && kind !== 'equip') return { active: true, levels, panel: null }
  const list = kind === 'equip' ? state.list : state
  return {
    active: true,
    levels,
    panel: kind === 'equip' ? 'equip' : 'use',
    phase: state.phase,
    cursor: list.cursor,
    items: list.inventory.map(({ itemId }) => String(itemId)),
    selected: state.selectedItemId === undefined ? null : String(state.selectedItemId),
    wearer: kind === 'equip' ? state.partyMembers[state.playerCursor] : null,
  }
}

function gameTravelKit() {
  const gs = window.__tpgs
  const roles = gs.PlayerRolesRuntime
  return {
    money: gs.dwCash,
    inventory: gs.inventory.filter(({ count }) => count > 0),
    party: gs.partyMembers,
    skills: roles.rgwMagic
      .map((row) => row[0])
      .filter((id) => id !== 0)
      .map(String),
    weapon: String(roles.rgwEquipment[3][0]),
  }
}

function reforgeTravelKit() {
  const { inventory, money, learnedSkills, party } = window.__rfWorld
  const leader = party.find(({ id }) => id === 'li-xiaoyao')
  return {
    money,
    inventory,
    party: party.map(({ id }) => id),
    skills: learnedSkills['li-xiaoyao'] ?? [],
    weapon: leader?.equipment.weapon ?? null,
  }
}

export function readTravelMenu(page, engine) {
  return page.evaluate(engine === 'game' ? gameTravelMenu : () => window.__observeTravelMenu())
}

export async function readTravelKit(page, engine) {
  const kit = await page.evaluate(engine === 'game' ? gameTravelKit : reforgeTravelKit)
  const roles = ['li-xiaoyao', 'zhao-linger']
  return {
    ...kit,
    party: engine === 'game' ? kit.party.map((id) => roles[id] ?? String(id)) : kit.party,
    inventory: Object.fromEntries(
      kit.inventory.map(({ itemId, count }) => [String(itemId), count]),
    ),
    skills: kit.skills.toSorted(),
  }
}

export async function selectTravelItem({ page, engine, press, until, panel, item, record }) {
  const read = () => readTravelMenu(page, engine)
  for (let inputs = 0; inputs < 80; inputs++) {
    const before = await read()
    let key = 'Escape'
    if (before.panel === panel) {
      assert.equal(before.phase, 'list')
      const target = before.items.indexOf(item)
      assert(target >= 0, `item ${item} absent from the native ${panel} panel`)
      const distance = target - before.cursor
      if (distance === 0) return before
      if (distance >= 3) key = 'ArrowDown'
      else if (distance <= -3) key = 'ArrowUp'
      else key = distance > 0 ? 'ArrowRight' : 'ArrowLeft'
    } else if (before.active) {
      assert.equal(before.panel, null, 'unexpected native item panel')
      const level = before.levels.at(-1)
      assert(level, 'menu did not expose native selection')
      const wanted =
        engine === 'game'
          ? level.ids.includes('5')
            ? '5'
            : panel === 'use'
              ? '23'
              : '22'
          : level.ids.includes('item')
            ? 'item'
            : panel
      assert(level.ids.includes(wanted), `menu lacks ${wanted}`)
      key = level.ids[level.cursor] === wanted ? 'Enter' : 'ArrowDown'
    }
    const dispatchedAtMs = await page.evaluate(() => performance.now())
    await press(key, `navigate to ${item} in the native ${panel} panel`)
    const after = await until(read, (next) => !equal(before, next), `menu accepts ${key}`, 5000)
    record({ item, panel, key, dispatchedAtMs, before, after })
  }
  throw new Error(`native ${panel} panel did not reach ${item}`)
}
