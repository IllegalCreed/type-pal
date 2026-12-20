// Shipped demo data anchors after the removal of the in-engine initialWorld fixture.
import {
  buildWorld,
  effectiveStat,
  validateActors,
  validateAssetCatalog,
  validateAuthorItems,
  validateLocale,
  validateSkills,
  validateSprites,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'

import { readRegisteredProject } from './__tests__/registered-project.js'

const { manifest, defaultEntry, scenes, readContent, readJson } = readRegisteredProject('demo')
const actors = validateActors(readContent('actors'))
const assetCatalog = validateAssetCatalog(readJson(manifest.assets.catalog))
const sprites = validateSprites(readContent('sprites'), assetCatalog)
const { skills } = validateSkills(readContent('skills'))
const items = validateAuthorItems(readContent('items'))
const locale = validateLocale(readContent('locale'))

const byId = <T extends { id: string }>(entries: T[]): Record<string, T> =>
  Object.fromEntries(entries.map((entry) => [entry.id, entry]))
const skillsById = byId(skills)
const itemsById = byId(items)
const actorsById = byId(actors)
const spritesById = byId(sprites)

describe('Demo 作者数据与初始世界', () => {
  test('清单入口可解析，技能消耗、装备槽和人物形象保持原值', () => {
    expect(manifest.id).toBe('demo')
    expect(manifest.contentVersion).toBe(23)
    expect(manifest.minimumSaveVersion).toBe(12)
    expect(defaultEntry).toMatchObject({ id: 'new-game', scene: 'guijie-minju' })
    expect(scenes.map((scene) => scene.id)).toContain(defaultEntry.scene)
    expect(skillsById['296']?.name).toBe('气疗术')
    expect(skillsById['296']?.cost.mp).toBe(6)
    expect(skillsById['298']?.cost.mp).toBe(18)
    expect(skillsById['299']?.cost.mp).toBe(40)
    expect(skillsById['345']).toMatchObject({ name: '御剑术', target: 'oneEnemy' })
    expect(itemsById['208']?.equip?.slot).toBe('body')
    expect(locale['name.li-xiaoyao']).toBe('李逍遥')
    expect(actorsById['li-xiaoyao']?.spriteId).toBe('li-xiaoyao')
    expect(spritesById['li-xiaoyao']?.asset).toBe('sprite.pal.002')
    expect(actorsById.youhun?.spriteId).toBe('ghost')
    expect(spritesById.ghost?.layout).toEqual({ kind: 'directional', framesPerDir: 3 })
    expect(actorsById.youhun?.battler).toBeUndefined() // NPC 无 battler
  })

  test('默认入口只覆盖当前体力和真气，基础属性、初始仙术和背包来自工程', () => {
    const world = buildWorld(defaultEntry.startWorld, actorsById)
    const li = world.party[0]
    expect(li?.id).toBe('li-xiaoyao')
    expect(actorsById['li-xiaoyao']?.battler?.baseStats).toMatchObject({
      hp: 150,
      mp: 100,
      attack: 33,
      defense: 32,
    })
    expect(li?.hp).toBe(100)
    expect(li?.mp).toBe(30)
    expect(li?.maxHP).toBe(150)
    expect(li?.maxMP).toBe(100)
    expect(li?.attack).toBe(33)
    expect(li?.exp).toBe(0)
    expect(world.money).toBe(0)
    expect(world.learnedSkills['li-xiaoyao']).toEqual(['296', '298', '299', '345'])
    expect(world.inventory).toEqual([
      { itemId: '267', count: 1 },
      { itemId: '61', count: 2 },
      { itemId: '78', count: 1 },
    ])
  })

  test('初始装备使防御增加 9、武术增加 2', () => {
    const li = buildWorld(defaultEntry.startWorld, actorsById).party[0]
    if (!li) throw new Error('no party')
    expect(effectiveStat(li, 'defense', itemsById)).toBe(41)
    expect(effectiveStat(li, 'attack', itemsById)).toBe(35)
  })

  test('删去已学法术、消耗背包里的观音符，重新开局仍有完整的初始数据', () => {
    const start = defaultEntry.startWorld
    const world = buildWorld(start, actorsById)
    const skills = world.learnedSkills['li-xiaoyao']
    const talisman = world.inventory.find((entry) => entry.itemId === '61')
    if (!skills || !talisman) throw new Error('缺少开局仙术或观音符')
    const original = actorsById['li-xiaoyao']?.battler?.initialMagic
    expect(skills).not.toBe(original)
    expect(world.inventory).not.toBe(start.inventory)
    expect(skills.pop()).toBe('345')
    talisman.count--
    world.inventory.shift()
    expect(talisman.count).toBe(1)
    expect(original).toEqual(['296', '298', '299', '345'])
    expect(start).not.toHaveProperty('learnedSkills')
    expect(start.inventory).toHaveLength(3)
    expect(start.inventory[1]).toEqual({ itemId: '61', count: 2 })
    const fresh = buildWorld(start, actorsById)
    expect(fresh.learnedSkills['li-xiaoyao']).toEqual(['296', '298', '299', '345'])
    expect(fresh.inventory).toEqual(start.inventory)
  })
})
