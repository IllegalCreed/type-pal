import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { toGamePixel } from '../battle-scripted-defeat-scenario.mjs'

const raw = JSON.parse(await readFile(new URL('./dragon-world-source.json', import.meta.url)))
const { scene, field, entry: owner } = raw
const gameScene = Number(scene.slice(1)) + 1
const actorId = Number(owner.slice(1))
const start = [60, 30]
const direction = 'up'
const roles = raw.roles
const nativeRoles = raw.roleIds
const outfits = ['sprite-534', 'sprite-532', 'sprite-533']
const expectedAppearance = roles.map((role, index) => [role, outfits[index]])
const diskRoles = JSON.parse(
  await readFile(new URL('../../../data/extracted/data/player-roles.json', import.meta.url)),
).roles
const hiddenLevels = nativeRoles.map((id) => diskRoles[id].level)
assert.deepEqual(hiddenLevels, [5, 1, 3])

const growthPools = {
  maxHP: 'rgHealthExp',
  maxMP: 'rgMagicExp',
  attack: 'rgAttackExp',
  magicAttack: 'rgMagicPowerExp',
  defense: 'rgDefenseExp',
  speed: 'rgDexterityExp',
  luck: 'rgFleeExp',
}

// Two rounds of defense exercise the collapse trigger with a deterministic third-round win.
const stats = [
  { attack: 8000, speed: 900 },
  { attack: 520, speed: 850 },
  { attack: 420, speed: 800 },
].map(({ attack, speed }) => ({
  level: 35,
  hp: 1600,
  maxHP: 1600,
  mp: 100,
  maxMP: 100,
  attack,
  defense: 320,
  speed,
  magicAttack: 20,
  luck: 32,
}))
const gameFields = {
  rgwLevel: 'level',
  rgwHP: 'hp',
  rgwMaxHP: 'maxHP',
  rgwMP: 'mp',
  rgwMaxMP: 'maxMP',
  rgwAttackStrength: 'attack',
  rgwDefense: 'defense',
  rgwDexterity: 'speed',
  rgwMagicStrength: 'magicAttack',
  rgwFleeRate: 'luck',
}

export const battleStart = {
  scene,
  field,
  owner,
  gameScene,
  actorId,
  start,
  direction,
  roles,
  nativeRoles,
  stats,
  enemy: raw.enemy,
}

export const appearance = (world) =>
  world.party.map(({ template, appearance }) => [template, appearance?.spriteId ?? null])

// The combat stats are fixed for the fight. Hidden growth keeps each role’s native level.
export function prepareGameSave(canonical) {
  const payload = JSON.parse(canonical)
  const gs = payload.gs
  assert.equal(gs.wNumScene, gameScene)
  for (const table of [gs.npcs, gs.allEventObjects]) {
    for (const row of raw.actors) {
      const actor = table.find((item) => item.id === row.id)
      assert.deepEqual(
        [actor.x, actor.y, actor.sState, actor.triggerMode],
        [row.x, row.y, row.state, row.triggerMode],
      )
      if (row.id !== actorId) actor.sState = 0
    }
  }
  const [x, y] = toGamePixel(start)
  gs.party = { x, y, facing: direction }
  gs.camera = { x: x - 160, y: y - 112 }
  gs.trail = Array.from({ length: 5 }, (_, i) => ({ x: x - 16 * i, y: y + 8 * i, dir: direction }))
  gs.partyMembers = nativeRoles
  for (const [slot, roleId] of nativeRoles.entries()) {
    for (const [field, name] of Object.entries(gameFields))
      gs.PlayerRolesRuntime[field][roleId] = stats[slot][name]
    for (const item of gs.PlayerRolesRuntime.rgwEquipment) item[roleId] = 0
    for (const magic of gs.PlayerRolesRuntime.rgwMagic) magic[roleId] = 0
    gs.Exp.rgPrimaryExp[roleId].wExp = 0
    gs.Exp.rgPrimaryExp[roleId].wLevel = stats[slot].level
    for (const pool of Object.values(growthPools))
      assert.deepEqual(gs.Exp[pool][roleId], { wExp: 0, wLevel: hiddenLevels[slot], wCount: 0 })
  }
  gs.inventory = []
  gs.dwCash = 0
  const settings = {
    field: gs.wNumBattleField,
    sceneMusic: gs.wNumMusic,
    battleMusic: gs.wNumBattleMusic,
  }
  gs.wNumBattleField = field
  gs.wNumMusic = 0
  gs.wNumBattleMusic = raw.battleMusic
  gs.wScreenWave = 2
  gs.sWaveProgression = 0
  return { payload, settings }
}

export function prepareReforgeSave(native) {
  assert.equal(native.position.sceneId, scene)
  assert.deepEqual(appearance(native.world), expectedAppearance)
  const payload = structuredClone(native)
  const [col, row] = start
  payload.position = {
    ...native.position,
    sceneId: scene,
    pos: { col, row, height: 0 },
    facing: direction,
  }
  const { world } = payload
  world.inventory = []
  world.money = 0
  for (const [i, role] of roles.entries()) {
    assert.equal(world.party[i].template, role)
    Object.assign(world.party[i], stats[i], {
      equipment: {},
      hiddenExp: Object.fromEntries(
        Object.keys(growthPools).map((stat) => [stat, { exp: 0, level: hiddenLevels[i] }]),
      ),
    })
    world.learnedSkills[role] = []
  }
  world.script.entityState[scene] = {
    ...world.script.entityState[scene],
    ...Object.fromEntries(
      raw.actors.filter((row) => row.id !== actorId).map((row) => [`e${row.id}`, 0]),
    ),
  }
  assert.deepEqual(appearance(world), appearance(native.world))
  assert.deepEqual(world.script.vars, native.world.script.vars)
  assert.deepEqual(payload.sceneRuntime, native.sceneRuntime)
  return { payload }
}
