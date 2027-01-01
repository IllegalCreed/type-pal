import assert from 'node:assert/strict'
import { encountersForMap } from './tower-fights.mjs'

// Map -> battlefield, music, their original setters, first owner and count.
// First entry from s192 into s185 precedes the phoenix. s189 and s190
// retain L27547 until the Wood Taoist changes the battlefield.
const maps = {
  192: [16, 41, 27683, 27684, 3306, 6],
  185: [16, 41, 27683, 27684, 3122, 8],
  184: [41, 39, 26636, 26637, 3014, 13],
  180: [47, 39, 27547, 27548, 2961, 9],
  189: [47, 39, 27547, 27548, 3162, 25],
  190: [47, 37, 27547, 27551, 3198, 12],
  179: [25, 41, 27679, 27681, 0, 0],
  201: [35, 38, 28862, 28865, 3363, 19],
  212: [35, 38, 28862, 28865, 3587, 19],
}
const passable = [2965, 2969, 3199, 3200, 3202, 3203, 3205, 3206]
function candidates(scene) {
  assert(Number.isInteger(scene) && scene in maps)
  const [, , , , first, count] = maps[scene]
  const list = encountersForMap(scene, passable)
  assert.deepEqual(
    Object.keys(list).map(Number),
    Array.from({ length: count }, (_, i) => first + i),
  )
  return list
}

export function forestFights(scene, gameParty, afterQilin = false) {
  const list = candidates(scene)
  assert.deepEqual(
    gameParty,
    [[0], [4, 0], [0, 4]].find((a) => a.join() === gameParty.join()),
  )
  if (afterQilin) assert.equal(scene, 201)
  const [field, fightTrack] = maps[scene]
  return {
    roles: gameParty.map((id) => (id === 0 ? 'li-xiaoyao' : 'anu')),
    gameParty: gameParty.slice(),
    field: { [scene]: field },
    fightTrack: afterQilin ? 37 : fightTrack,
    encounters: Object.values(list).map((b) => b.row),
  }
}

export function forestContract(source) {
  const { spec, commands, fieldSounds, ambient } = source
  const { fights } = spec
  const scenes = Object.keys(fights.field ?? {}).map(Number)
  if (!scenes.some((n) => n in maps)) return
  assert.equal(scenes.length, 1)
  assert(Array.isArray(fieldSounds) && ambient instanceof Set)
  const [n] = scenes
  // L29973 applies only while walking out on the same visit. Reentry at
  // either level restores L28865 before the first hostile can approach.
  const afterQilin = n === 201 && spec.fragment.startsWith('240-walk-out-')
  assert.deepEqual(fights, forestFights(n, fights.gameParty, afterQilin))
  const [field, initialTrack, fieldIp, initialIp, , count] = maps[n]
  const track = afterQilin ? 37 : initialTrack
  const trackIp = afterQilin ? 29973 : initialIp
  for (const [ip, opcode, value] of [
    [fieldIp, 74, field],
    [trackIp, 69, track],
  ]) {
    assert.deepEqual([commands[ip].opcode, commands[ip].operands], [opcode, [value, 0, 0]])
  }
  const scene = `s${n}`
  const map = source.definitions[scene]
  if (n === 201) {
    assert.deepEqual(
      [map.battleFieldId, map.battleMusic, map.battleMusicStage],
      [
        field,
        'music.pal.037',
        { entity: 'e3353', behavior: 'default', stage: 'initial', otherwise: 'music.pal.038' },
      ],
    )
  } else if (count) {
    assert.deepEqual(
      [map.battleFieldId, map.battleMusic],
      [field, `music.pal.${String(track).padStart(3, '0')}`],
    )
  }
  const list = candidates(n)
  for (const {
    row: [, owner, ip, team],
    kind,
  } of Object.values(list)) {
    assert.deepEqual([commands[ip].opcode, commands[ip].operands], [7, [team, 41075, 41073]])
    assert.deepEqual(commands[ip + 1], { op: 'goto', to: 'L_41127', frameDelay: 0 })
    const entity = map.entities.find((q) => q.id === `e${owner}`)
    assert.equal(entity.collide ?? false, !passable.includes(owner))
    if (kind === 'hostile') {
      const { enemyTeamId, onVictory, onPlayerFlee } = entity.hostile
      assert.deepEqual(
        [enemyTeamId, onVictory, onPlayerFlee],
        [`team-${team}`, { kind: 'hide', ticks: 800 }, { kind: 'suspend', ticks: 15 }],
      )
    } else {
      assert([3162, 3185].includes(owner))
      const [battle, hide] = entity.behaviors.trigger.default.flow.stages[0].body
      assert.deepEqual(
        [battle.kind, battle.enemyTeamId, hide],
        [
          'startBattle',
          `team-${team}`,
          { kind: 'hideEntity', target: { scene, entity: entity.id }, ticks: 800 },
        ],
      )
    }
  }
  return { list, passable }
}

export function forestHeroes(save, fights) {
  if (save.gs) assert.deepEqual(save.gs.partyMembers, fights.gameParty)
  else
    assert.deepEqual(
      save.world.party.map((p) => p.id),
      fights.roles,
    )
}

// Both resting and wounded frames have these dimensions in the original
// battle sprites. The weapon can replace Anu's actor default.
export function forestPlayers(source, team) {
  const positions =
    team.length === 1
      ? [[240, 170]]
      : [
          [200, 176],
          [256, 152],
        ]
  return team.map(({ id, equipment }, i) => {
    const anu = id === 'anu'
    const actor = source.actors.find((a) => a.id === id)
    const weapon = source.items.find((v) => v.id === equipment.weapon)
    const overrides = weapon?.equip.effects.filter((e) => e.kind === 'battleSprite') ?? []
    const armed = anu && [179, 185, 187, 188].includes(Number(equipment.weapon))
    assert.equal(actor.battler.battleSprite, anu ? 'player-fighter-4' : 'player-fighter-0')
    assert.deepEqual(
      overrides.map((q) => q.byActor[id]),
      armed ? ['player-fighter-7'] : [],
    )
    return anu ? [armed ? 7 : 4, ...positions[i], 74, 86] : [0, ...positions[i], 57, 66]
  })
}
