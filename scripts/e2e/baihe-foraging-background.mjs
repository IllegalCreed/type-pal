import assert from 'node:assert/strict'
import {
  baiheEvents,
  baihePatrol,
  checkBaiheActor,
  observeBaiheActor,
} from './baihe-background.mjs'
import { baiheFarmerClock } from './baihe-farmer.mjs'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

function farmer(source, story, game, forest) {
  const {
    farmer: a,
    initial,
    updates,
    durations,
  } = baiheFarmerClock({ ...source, story, game }, true)
  let frame = initial,
    i = 0
  for (const v of forest) {
    while (updates[i]?.order < v.pass.order) frame = updates[i++].frame
    checkPose(v, game, 'e795', [a.x, a.y], a.direction, frame)
  }
  return { initial, durations, updates: updates.length, frame }
}

// The farmer has a separate active-batch clock. Deer, trap and speaking
// actors have story-driven state changes covered by the encounter checks.
function background(id, _actor, scene) {
  if (scene === 's048') return id === 'e798'
  return !['e876', 'e877', 'e887', 'e897'].includes(id)
}

function verify(trace, rooms, game, tracks, source, retries = []) {
  const actors = baiheEvents(trace, game, tracks)
  let i = 0,
    retry = 0
  function consume() {
    const e = actors[i++]
    const track = tracks.get(e.id)
    if (e.id === 'e819') {
      while (retries[retry]?.order < e.order) {
        const { phase, order } = retries[retry++]
        assert.deepEqual(track.indices, [phase], `fish retried off route at ${order}`)
      }
    }
    observeBaiheActor(track, e, game)
  }
  for (const room of rooms) {
    const area = [...tracks].filter(([, t]) => t.scene === room[0].pass.scene)
    for (const { pass, row } of room) {
      while (actors[i]?.order <= pass.order || actors[i]?.renderId === pass.renderId) consume()
      for (const [id, t] of area) {
        if (id === 'e819' && t.last?.state.visible === false) {
          assert(
            !pass.actors.get(id)?.visible && !row.cast.some((a) => a.id === id),
            'caught fish reappeared',
          )
          continue
        }
        const { dir, f, drawn, key } = checkBaiheActor(t, row, pass, id, game, source)
        const state = pass.actors.get(id)
        assert.equal(
          state.drawStatus === 'drawn',
          admitsEventSprite(state.geometry.worldRect, pass.view.camera),
          key,
        )
        if (drawn) {
          assert.equal(state.assetId, game ? t.actor.spriteNum : `sprite-${t.actor.spriteNum}`, key)
          if (id === 'e819')
            t.first ??= { frame: row.id, point: t.point, move: t.moves, phase: t.indices[0] }
          t.visibleCells?.add(t.point.join())
          t.poses.add([t.point, dir, f].join())
        }
      }
    }
  }
  const saved = game
    ? trace.saveCaptures?.at(-1)?.order
    : trace.causes.findLast((c) => c.phase === 'runtime-save-payload')?.order
  while (actors[i]?.order < saved) consume()
  assert.equal(retry, retries.length, 'unobserved fish retry')
}

function patrolChecks(trace, commands, game) {
  const chances = new Map(
    [35727, 35734, 35747].map((ip) => {
      const {
        opcode,
        operands: [threshold, repeat],
      } = commands[ip]
      assert.deepEqual([opcode, repeat], [6, ip - 2])
      return [ip, 101 - threshold]
    }),
  )
  const retries = []
  const phases = new Map([
    [35727, 0],
    [35734, 4],
    [35747, 12],
  ])
  const chase = commands[36491]
  assert.deepEqual([chase.opcode, chase.operands], [76, [24, 4, 0]])
  const [range, speed] = chase.operands
  let pursuit = 0
  for (const c of trace.causes) {
    if (c.phase !== 'command') continue
    if (game) {
      if (c.channel !== 'auto') continue
      if (c.actor === 819 && chances.has(c.ip))
        retries.push({ order: c.order, phase: phases.get(c.ip) })
      if (c.actor === 831 && c.ip === 36491) pursuit++
    } else if (c.occurrence?.timing === 'auto') {
      const { self, command } = c.occurrence
      if (self?.entity === 'e819' && command.kind === 'branch') {
        const choice = command.cond.cond
        const entry = [...chances].find(([, percent]) => percent === choice?.percent)
        assert(
          command.cond.kind === 'not' && choice?.kind === 'chance' && entry,
          'invalid fish retry',
        )
        retries.push({ order: c.order, phase: phases.get(entry[0]) })
      }
      if (self?.entity === 'e831' && command.command?.kind === 'chasePlayer') {
        assert.deepEqual(command.command, { kind: 'chasePlayer', range, speed, worldStep: true })
        pursuit++
      }
    }
  }
  assert(retries.length && pursuit, 'missing fish retries or pursuit')
  return { retries, pursuit }
}

export function auditForagingBackground(ctx, source, rooms, restoredRooms) {
  const game = ctx.r.engine === 'game'
  const tracks = baihePatrol(source, ctx, background)
  for (const t of tracks.values()) t.poses = new Set()
  // In-place animation is not proof of movement through the visible river.
  const river = ['e819', 'e820']
  for (const id of river) tracks.get(id).visibleCells = new Set()
  const { retries, pursuit } = patrolChecks(ctx.story, source.commands, game)
  if (game) assert.equal(tracks.get('e831').pursuit.size, pursuit, 'unbound native chase')
  verify(ctx.story, rooms, game, tracks, source, retries)
  if (ctx.fresh) verify(ctx.fresh, restoredRooms, game, tracks, source)
  const forest = rooms.find((room) => room[0].pass.scene === 's048')
  const farmerCycle = farmer(source, ctx.story, game, forest)
  const moves = {},
    poses = {}
  for (const [id, t] of tracks) {
    if (t.moves) moves[id] = t.moves
    if (t.poses.size) poses[id] = t.poses.size
  }
  for (const id of [
    'e809',
    'e816',
    'e817',
    'e819',
    'e820',
    'e840',
    'e841',
    'e842',
    'e898',
    'e899',
    'e900',
    'e901',
    'e902',
  ]) {
    assert(moves[id] && poses[id] > 1, `missing visible patrol ${id}`)
  }
  assert.equal(poses.e798, 1, 'missing forest hunter')
  assert(moves.e831, 'chase never moved')
  const riverPositions = {}
  for (const id of river) {
    riverPositions[id] = tracks.get(id).visibleCells.size
    assert(riverPositions[id] > 1, `no visible displacement of ${id}`)
  }
  const activity = { fish: retries.length, pursuit }
  return {
    farmerCycle,
    activity,
    firstFish: tracks.get('e819').first,
    riverPositions,
    moves,
    poses,
  }
}
