import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// PAL equipment script operands number these six slots from 11, in display order.
export const slots = ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory']
export const actors = ['li-xiaoyao', 'zhao-linger', 'lin-yueru', 'wu-hou', 'anu', 'gai-luojiao']

export const normalizedRole = (id) => (typeof id === 'number' ? id : actors.indexOf(id))

export const catalogueSources = {
  scripts: 'data/extracted/events/all.json',
  gameItems: 'data/extracted/data/items.json',
  palItems: 'projects/pal/content/items.json',
  assetIndex: 'projects/pal/assets/index.json',
}

export async function readEquipmentTables(source) {
  return Object.fromEntries(
    await Promise.all(
      Object.entries(source).map(async ([name, path]) => [
        name,
        JSON.parse(await readFile(new URL(`../../${path}`, import.meta.url), 'utf8')),
      ]),
    ),
  )
}

export function equipmentCatalogue({ gameItems, scripts, palItems }) {
  const raw = gameItems.filter(({ flags }) => flags.equipable)
  const definitions = palItems.filter(({ equip }) => equip)
  const authored = new Map(definitions.map(({ id, equip }) => [id, equip]))
  assert.equal(raw.length, 106)
  assert.equal(authored.size, definitions.length, 'duplicate authored equipment')
  assert.deepEqual(raw.map(({ id }) => String(id)).sort(), [...authored.keys()].sort())
  const commands = scripts.segments.find(({ name }) => name === 'all').commands
  return new Map(
    raw.map(({ id, flags, scriptOnEquip }) => {
      const equip = authored.get(String(id))
      const slot = slots.indexOf(equip.slot)
      assert(slot >= 0, `unrecognized equipment slot for ${id}`)
      const roles = actors.flatMap((_, index) => (flags.equipableBy[index] ? [index] : []))
      assert.deepEqual(roles.map((index) => actors[index]).sort(), [...equip.equipableBy].sort())
      const first = commands[scriptOnEquip]
      assert.deepEqual([first.opcode, ...first.operands], [0x18, slot + 11, id, 0])
      const effects = []
      for (let ip = scriptOnEquip + 1; commands[ip].op !== 'end'; ip++) {
        assert(ip - scriptOnEquip <= 8, `unrecognized equipment program ${id}`)
        const { opcode, operands } = commands[ip]
        effects.push([opcode, ...operands])
      }
      return [
        String(id),
        {
          id: String(id),
          slot: equip.slot,
          roles,
          scriptOnEquip,
          effects,
          authored: equip.effects,
        },
      ]
    }),
  )
}
