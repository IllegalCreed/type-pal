// Catalogue for candidate admission. Only a checked replay supplies the actual
// owners and their order to fightsFor(). Bosses are intentionally separate.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { ranges } from './tower-routes.mjs'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const data = (name) => read(`data/extracted/data/${name}.json`)
const pal = (name) => read(`projects/pal/content/${name}.json`)
const commands = read('data/extracted/events/all.json').segments[0].commands
const teams = data('enemy-teams')
const currentTeams = new Map(pal('enemy-teams').map((r) => [r.id, r]))
const actors = new Map(data('enemy-objects').map((r) => [r.objectIndex, r]))
const currentActors = new Map(pal('enemies').map((r) => [r.id, r]))
const stats = data('enemies')
function roster(team) {
  const row = teams[team]
  const slots = row.enemyObjectIndexes.filter((id) => id !== 65535)
  const ids = slots.filter(Boolean)
  assert.deepEqual(
    currentTeams.get(`team-${team}`).slots,
    slots.map((id) => (id ? `enemy-${id}` : null)),
  )
  const enemies = ids.map((id) => {
    const raw = stats[actors.get(id).enemyId]
    const now = currentActors.get(`enemy-${id}`).stats
    for (const key of ['health', 'cash', 'exp']) assert.equal(raw[key], now[key])
    return raw
  })
  const sum = (key) => enemies.reduce((n, e) => n + e[key], 0)
  return [ids.map((id, k) => [id, enemies[k].health]), sum('cash'), sum('exp')]
}
export const enemyImage = (id) =>
  `data/extracted/data/battle-sprite/enemy/${actors.get(id).enemyId}.rle`
export function spriteFiles(rows) {
  return [...new Set(rows.flatMap(([, , , , roster]) => roster.map(([id]) => enemyImage(id))))]
}
export const battles = {}
export const field = {
  161: 33,
  162: 33,
  163: 33,
  165: 40,
  166: 40,
  147: 40,
  167: 40,
  148: 40,
  154: 40,
  156: 53,
  168: 53,
}
export const fightMusic = {
  161: 38,
  162: 38,
  163: 38,
  165: 43,
  166: 43,
  147: 39,
  167: 39,
  148: 37,
  154: 37,
  156: 37,
  168: 37,
}
export const bossRows = [
  [147, 2407, 23385, 163, ...roster(163)],
  [148, 2433, 23538, 293, ...roster(293)],
]
export function encountersForMap(scene, passable = []) {
  const results = {}
  const current = pal(`scenes/s${scene}`)
  const map = new Map(current.entities.map((e) => [e.id, e]))
  for (const o of data(`scene/${scene}`).eventObjects) {
    const ip = Number(o.triggerLabel?.slice(2))
    const cmd = commands[ip]
    if (cmd?.opcode !== 7) continue
    const [team, lose, flee] = cmd.operands
    assert.deepEqual(
      [o.sState, o.triggerMode, lose, flee],
      [passable.includes(o.id) ? 1 : 2, 5, 41075, 41073],
    )
    const e = map.get(`e${o.id}`)
    const explicit = e.behaviors?.trigger?.default?.flow.stages[0].body.find(
      (c) => c.kind === 'startBattle',
    )
    assert.equal(e.hostile?.enemyTeamId ?? explicit?.enemyTeamId, `team-${team}`)
    const row = [scene, o.id, ip, team, ...roster(team)]
    results[o.id] = {
      row,
      at: [e.pos.col, e.pos.row],
      auto: Number(o.autoLabel?.slice(2) ?? 0),
      chase: e.hostile?.chase ?? null,
      kind: e.hostile ? 'hostile' : 'touch',
      names: teams[team]._names,
    }
  }
  return results
}

for (const [scene] of ranges) {
  if (scene in field) Object.assign(battles, encountersForMap(scene))
}
// Caller specifies the actual route and independently observed owners. Duplicate
// encounters need a separate life-cycle proof; the shared reader keys by owner.
export function fightsFor(scenes, owners) {
  const tracks = new Set(scenes.map((s) => fightMusic[s]))
  assert.equal(tracks.size, 1, 'split fights when the battle music changes')
  assert(!tracks.has(undefined))
  assert.equal(new Set(owners).size, owners.length)
  const encounters = owners.map((id) => {
    const row = battles[id]?.row
    assert(row && scenes.includes(row[0]), 'owner outside the declared route')
    return row
  })
  return {
    field: Object.fromEntries(scenes.map((s) => [s, field[s]])),
    fightTrack: [...tracks][0],
    roles: ['li-xiaoyao', 'lin-yueru'],
    gameParty: [0, 2],
    encounters,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ battles, bossRows, field, fightMusic }))
}
