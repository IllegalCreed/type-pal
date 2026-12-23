import assert from 'node:assert/strict'
import { asset } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'

function originalSave(gs, before) {
  assert.deepEqual(
    [
      gs.mode,
      gs.wNumScene,
      gs.nightPalette,
      gs.wNumMusic,
      gs.wNumBattleMusic,
      gs.wNumBattleField,
      gs.partyMembers,
      gs.sceneLoading,
      gs.sceneOnEnterIp[49],
    ],
    ['explore', 49, false, 12, 40, 6, [0, 2], false, 10748],
  )
  assert.deepEqual(gs.party, { x: 464, y: 1672, facing: 'down' })
  assert.deepEqual(gs.camera, { x: 304, y: 1560 })
  assert.deepEqual(
    gs.trail,
    Array.from({ length: 5 }, (_, i) => ({ x: 464 + i * 16, y: 1672 + i * 8, dir: 'left' })),
  )
  for (const id of [671, 687, 696, 760])
    assert.deepEqual(gs.allEventObjects[id], before.allEventObjects[id])
  for (const [id, label, mode, state, frame, dir] of [
    [757, 9662, 0, 1, 3, 'down'],
    [768, 9452, 2, 2, 0, 'up'],
    [769, 9461, 2, 2, 0, 'up'],
  ]) {
    const a = gs.allEventObjects[id]
    assert.deepEqual(
      [a.triggerLabel, a.triggerMode, a.sState, a.scriptedFrame, a.facing],
      [`L_${label}`, mode, state, frame, dir],
    )
  }
}
function reforgeSave({ world, position, formation }, before) {
  assert.deepEqual(
    [world.ambience, world.audio.currentMusic, world.party.map((p) => p.id)],
    ['day', 'music.pal.012', ['li-xiaoyao', 'lin-yueru']],
  )
  assert.deepEqual(position, {
    sceneId: 's048',
    pos: { col: 119, row: 90, height: 0 },
    facing: 'down',
  })
  assert.deepEqual(formation, {
    trail: Array.from({ length: 6 }, (_, i) => ({
      pos: { col: 119 + i, row: 90, height: 0 },
      dir: 'left',
      ...(!i && { formationSeed: true }),
    })),
    frozen: [],
  })
  for (const key of ['party', 'learnedSkills', 'skillUseCounts', 'reserve'])
    assert.deepEqual(world[key], before[key])
  const { entityState, behaviors } = world.script
  for (const [scene, id] of [
    ['s041', 'e671'],
    ['s042', 'e687'],
    ['s043', 'e696'],
    ['s047', 'e760'],
  ])
    assert.deepEqual(behaviors.entities[scene][id], before.script.behaviors.entities[scene][id])
  assert.deepEqual(entityState.s047, { e757: 1, e760: 0 })
  assert.deepEqual(behaviors.entities.s047.e757, { trigger: {}, page: 'open' })
  assert.deepEqual(behaviors.scenes.s048.onEnter.cursor, {
    hook: 'default',
    at: { kind: 'completed' },
  })
  assert.deepEqual(entityState.s048, { e790: 0, e791: 0, e792: 0, e793: 0, e794: 0 })
}
export function gateState({ r, save, original, story, fresh }) {
  const game = r.engine === 'game'
  const before = JSON.parse(original)
  const purse = (s) => (game ? s.gs.dwCash : s.world.money)
  const start = stock(before)
  assert.deepEqual(
    start.filter((i) => i.itemId === '289'),
    [{ itemId: '289', count: 1 }],
  )
  assert.deepEqual(
    stock(save),
    start.filter((i) => i.itemId !== '289'),
  )
  assert.equal(purse(save), purse(before))
  if (game) originalSave(save.gs, before.gs)
  else reforgeSave(save, before.world)
  const exits = []
  for (const id of ['e790', 'e791', 'e792', 'e793', 'e794']) {
    const a = story.final.actors[id]
    if (fresh) assert.deepEqual(fresh.final.actors[id], a)
    assert.deepEqual([a.visible, a.state, a.facing], [false, 0, 'down'])
    const [x, y] = a.position
    exits.push([id, a.sprite, ...(game ? [x, y] : [16 * (x - y), 8 * (x + y)])])
  }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    assert(final.control && final.routeReady && !final.routeDialogue)
    assert.deepEqual([final.scene, final.money], ['s048', purse(save)])
  }
  return { money: purse(save), key: 0, door: 'open', exits, control: true }
}

export function gateAudio({ r, recording, rows, reloaded, steps }) {
  const game = r.engine === 'game'
  const { events } = recording
  const live = r.mode === 'continuous'
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  const sounds = events.filter((e) => e.kind.startsWith('sfx-'))
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    [
      ...(game && !live
        ? [
            ['music-start', 4],
            ['music-stop', 4],
          ]
        : []),
      ...(live ? [] : [['music-start', 78]]),
      ['music-start', 12],
    ].map((a) => [...a, 'running']),
  )
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game || live ? [] : [true],
  )
  assert.deepEqual(
    sounds.map((e) => [e.kind, e.asset, e.cue]),
    [
      ['sfx-request', 155, 1],
      ['sfx-start', 155, 1],
    ],
  )
  const [request, play] = sounds
  assert.equal(play.context, 'running')
  assert.equal(play.frames, 84384)
  const outside = tracks.at(-1),
    inside = live ? rows[0] : tracks.at(-2)
  assert(
    inside.atMs < steps.menu.at(-1).atMs &&
      steps.menu.at(-1).atMs <= request.atMs &&
      request.atMs <= play.atMs &&
      play.atMs < outside.atMs,
  )
  const change = rows.findIndex((f) => asset(f.effects.music) === 12)
  assert(change > 0 && Math.abs(rows[change].atMs - outside.atMs) < 250)
  for (const [i, f] of rows.entries()) {
    const song = i < change ? 78 : 12
    assert.equal(asset(f.effects.music), song)
    if (f.lit && !f.fading) assert.equal(song, f.world.scene === 's047' ? 78 : 12)
  }
  for (const f of reloaded) assert.equal(asset(f.effects.music), 12)
  return {
    music: [live ? asset(inside.effects.music) : inside.track, play.asset, outside.track],
    tracks,
    sounds,
  }
}
