import assert from 'node:assert/strict'
import { readSide, sideSource } from './baihe-side-evidence.mjs'
import { inspectMarch } from './miao-march-compare.mjs'
import { fork, ridge } from './miao-nest.mjs'
import { panCamera } from './miao-pans.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

// The fork has one narrow passage. Game still pursues during the forced
// pan. Reforge resumes when movement unlocks. Audit the actual 0x4c
// obstacle probes and both approach paths before pairing the encounter.
// Predict the contact from the first delivered south step after release.
// At phase zero the party reserves the cell in front of the pursuer.
// At phase one the pursuer reaches the party before the third step.
export function ridgeClock(events) {
  const actor = events.filter((q) => q.kind === 'actor' && q.id === 'e3124')
  const moves = actor.filter((q) => q.source === 'commit:meta.entity.pos')
  const release = events.findLast((q) => q.order < moves[0].order && q.kind === 'control')
  assert(release.state)
  const contact = actor.find((q) => q.source === 'commit:hostile-ownership')
  const party = events.filter(
    (q) =>
      q.order > release.order &&
      q.order < contact.order &&
      q.kind === 'actor' &&
      q.id === 'party' &&
      q.source === 'commit:player.input',
  )
  const start = release.tick + 1
  const phase = party[0].tick - start
  assert(phase === 0 || phase === 1)
  assert.deepEqual(
    party.map((q) => [q.tick - start, ...q.state.position]),
    Array.from({ length: 3 - phase }, (_, i) => [phase + i, 80, i - 11, 0]),
  )
  assert.deepEqual(
    moves.map((q) => [q.tick - start, ...q.state.position]),
    Array.from({ length: phase ? 4 : 2 }, (_, i) => [i, 80, -7 - (i + 1) / 2, 0]),
  )
  assert.deepEqual([contact.tick - start, contact.state.position], [2 + phase, [80, -8 - phase, 0]])
  return { phase, step: 16 - phase, end: pixel(contact.state.position, false) }
}
export function forkPursuit(events, src, game, crossing) {
  const scene = src.scenes.s185
  const id = 'e3124'
  const actor = scene.eventObjects.find((a) => a.id === 3124)
  const rule = src.definitions.s185.entities.find((a) => a.id === id).hostile
  const wall = caveGround(
    { ...scene, eventObjects: scene.eventObjects.filter((a) => a !== actor) },
    src.terrain,
  )
  const { chase } = rule
  assert.deepEqual([chase, rule.enemyTeamId], [{ speed: 4, range: 8 }, 'team-196'])
  const route = []
  let pos = crossing ? (game ? [1344, 592] : [1392, 584]) : [actor.x, actor.y]
  let party
  for (const q of events) {
    if (q.kind !== 'actor' || q.scene !== 's185') continue
    if (q.id === 'party') party = pixel(q.state.position, game)
    if (q.id !== id || !q.before || !q.source.startsWith('commit:')) continue
    if (!game && q.source === 'commit:entity.pos') continue
    const before = pixel(q.before.position, game)
    const next = pixel(q.state.position, game)
    const walking = before.join() !== next.join()
    if (!walking && (!game || q.source !== 'commit:monsterChasePlayer')) continue
    assert.deepEqual(
      [q.source, before],
      [game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos', pos],
    )
    const [x, y] = pos,
      dx = party[0] - x,
      dy = party[1] - y
    if (Math.abs(dx) + 2 * Math.abs(dy) >= chase.range * 32) {
      assert(!walking)
      continue
    }
    const dir = game ? directions.indexOf(q.state.facing) : crossing ? 2 : 0
    assert(dir >= 0 && q.state.visible && q.state.state === 2)
    if (dx) assert.equal(dir < 2, dx < 0)
    if (dy) assert.equal(dir === 1 || dir === 2, dy < 0)
    assert.deepEqual(next, pursuitFoot(wall, game, pos, dir, chase))
    pos = next
    if (walking) route.push({ order: q.order, position: pos, party, dir })
  }
  assert.deepEqual(
    pos,
    crossing ? (game ? [1360, 584] : ridgeClock(events).end) : game ? [1344, 592] : [1392, 584],
  )
  return route
}

export async function compareFork(id, game, reforge) {
  const crossing = id === '180'
  const spec = crossing ? ridge : fork
  const source = await sideSource(spec, [])
  return compareSuzhouPair(id, game, reforge, source, async (file, engine, base, findings) => {
    const g = engine === 'game'
    const src = {
      ...base,
      spec: { ...spec, cameraOk: panCamera(base) },
      contacts: {},
    }
    const ctx = await readSide(file, engine, src, findings)
    const index = !crossing || g ? 18 : ridgeClock(ctx.story.events).step
    src.contacts[id] = crossing ? [[3124, index]] : []
    const out = inspectMarch(ctx, src)
    const { side, shared } = out
    side.pursuit = forkPursuit(ctx.story.events, src, g, crossing)
    if (crossing) {
      assert.equal(shared.encounters.length, 1)
      const { position, ...fight } = shared.encounters[0]
      assert.deepEqual(position, [80, index - 25])
      side.contact = { index, position }
      // Both physical paths include every step of the full descent.
      assert.deepEqual(shared.steps.slice(0, 4), [7, 6, 9, 6])
      shared.contacts = [[3124, 'e3060-e3062']]
      shared.encounters = [{ ...fight, leg: 'e3060-e3062' }]
    }
    return out
  })
}
