import type { ActorDef } from '../actor.js'
import { validateActors } from '../validate.js'

export function battleRewardActor(expTable: number[] | null = [0, 10, 20, 100], id = 'hero') {
  const definition = {
    id,
    name: `name.${id}`,
    spriteId: `sprite.${id}`,
    battler: {
      baseStats: {
        level: 1,
        hp: 40,
        maxHP: 100,
        mp: 10,
        maxMP: 30,
        attack: 30,
        magicAttack: 25,
        defense: 20,
        speed: 40,
        luck: 30,
      },
      initialEquipment: {},
      initialMagic: [],
      battleSprite: `battle.${id}`,
      ...(expTable === null ? {} : { leveling: { expTable } }),
    },
  } satisfies ActorDef
  validateActors([definition])
  return definition
}
