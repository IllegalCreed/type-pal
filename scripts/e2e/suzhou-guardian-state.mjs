import assert from 'node:assert/strict'
import { asset } from './story-world-frames.mjs'
import { script } from './suzhou-tournament-stage.mjs'

function checkTrigger({ story }, game, commands) {
  const ops = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game ? c.channel === 'trigger' : c.occurrence?.timing === 'interactive'),
  )
  if (game) {
    const ips = ops.map((c) => c.ip)
    assert(ops.every((c) => c.actor === 671))
    // The Game VM revisits the instruction following each prompt on dismissal.
    const expected = Array.from({ length: 23 }, (_, i) => 9472 + i)
    assert.deepEqual(
      ips,
      expected.flatMap((ip) => ([9476, 9481, 9485, 9489].includes(ip) ? [ip, ip] : [ip])),
    )
  } else {
    const actions = ops.map((c) => c.occurrence)
    assert(actions.every((o) => o.self.scene === 's041' && o.self.entity === 'e671'))
    assert.deepEqual(
      actions.map((o) => o.path),
      Array.from({ length: 11 }, (_, i) => ['initial', i]),
    )
    assert.deepEqual(
      actions.map((o) => o.command.command?.kind ?? o.command.kind),
      [
        'setEntityTriggerActivation',
        'dialog',
        'clearDialog',
        'dialog',
        'clearDialog',
        'dialog',
        'clearDialog',
        'dialog',
        'setEntityFacing',
        'setEntityFrame',
        'startBattle',
      ],
    )
  }
  assert.deepEqual(commands[9494], { op: 'end', advance: true })
  assert.equal(commands[9495].label, 'L_9495')
}

export function guardianState(ctx, source) {
  const { save, original, r, fresh, story } = ctx
  const start = JSON.parse(original),
    game = r.engine === 'game'
  const op = script(source.commands)
  const [, mode] = op(9472, 0x40),
    [field] = op(9491, 0x4a),
    [music] = op(9493, 0x45)
  assert.deepEqual([mode, field, music], [2, 27, 40])
  checkTrigger(ctx, game, source.commands)
  const selection = { kind: 'use', value: { on: 'interact', range: mode } }
  const trigger = { cursor: { behavior: 'default', at: { kind: 'stage', stage: 'legacy-002' } } }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    const a = final.actors.e671
    assert(final.control && final.routeReady && !final.routeDialogue)
    assert.deepEqual([a.sprite, a.facing, a.frame, a.state, a.visible], [251, 'down', 1, 1, true])
    if (game) assert.deepEqual([a.trigger, a.triggerMode, a.resume], ['L_9472', mode, { ip: 9495 }])
    else assert.deepEqual([a.behavior.triggerActivation, a.behavior.trigger], [selection, trigger])
  }
  if (game) {
    const g = save.gs,
      initial = start.gs
    assert.deepEqual(
      [
        g.mode,
        g.wNumScene,
        g.nightPalette,
        g.wNumMusic,
        g.wNumBattleMusic,
        g.wNumBattleField,
        g.partyMembers,
        g.sceneLoading,
      ],
      ['explore', 42, true, 78, music, field, [0, 2], false],
    )
    assert.deepEqual(g.party, { x: 864, y: 800, facing: 'left' })
    assert.deepEqual(g.camera, { x: 704, y: 688 })
    assert.deepEqual(
      g.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 880 + 16 * i, y: 808 + 8 * i, dir: 'left' })),
    )
    assert.deepEqual(g.followerFrozenOffset, initial.followerFrozenOffset)
    const old = initial.allEventObjects
    assert.deepEqual(
      [old[671].triggerMode, old[671].scriptedFrame, old[671].triggerResume],
      [7, 0, undefined],
    )
    assert.deepEqual(g.allEventObjects[671], {
      ...old[671],
      triggerMode: mode,
      scriptedFrame: 1,
      triggerResume: { ip: 9495 },
    })
    for (const id of [687, 696]) assert.deepEqual(g.allEventObjects[id], old[id])
    for (const id of [676, 678, 680]) {
      const npc = g.allEventObjects[id]
      assert(npc.sState < 0 && npc.sVanishTime !== 0)
      assert.deepEqual(npc, { ...old[id], sVanishTime: npc.sVanishTime })
    }
  } else {
    const { world, position, formation, sceneRuntime } = save
    const previous = start.world.script
    assert.deepEqual([world.ambience, world.audio.currentMusic], ['night', 'music.pal.078'])
    assert.deepEqual(position, {
      sceneId: 's041',
      pos: { col: 77, row: 23, height: 0 },
      facing: 'left',
    })
    assert.deepEqual(formation, {
      trail: Array.from({ length: 6 }, (_, i) => ({
        pos: { col: 77 + i, row: 23, height: 0 },
        dir: 'left',
      })),
      frozen: start.formation.frozen,
    })
    const actors = world.script.behaviors.entities
    assert.deepEqual(world.script.entityPos, previous.entityPos)
    assert.deepEqual(world.script.entityState, previous.entityState)
    assert.deepEqual(sceneRuntime.s041.entities.e671, {
      facing: 'down',
      fixedFrame: 1,
      motion: { explicitAnimation: 1 },
    })
    assert.deepEqual(actors.s041, {
      ...previous.behaviors.entities.s041,
      e671: { trigger, triggerActivation: selection },
    })
    for (const scene of ['s042', 's043'])
      assert.deepEqual(actors[scene], previous.behaviors.entities[scene])
    for (const id of ['e676', 'e678', 'e680']) {
      const current = world.entityLifecycles.s041[id]
      assert(
        current.phase === 'despawned' &&
          current.remainingTicks > 0 &&
          current.remainingTicks <= start.world.entityLifecycles.s041[id].remainingTicks,
      )
    }
  }
  return { next: 'interact', range: mode, field, nextBattleMusic: music, guardianFrame: 1 }
}

// effects.music is the field register even during battle. Check the actual
// sequencer starts and stops against the transitions and the first real input.
export function guardianMusic(ctx, source) {
  return caveBossMusic(ctx, source, 9490)
}

export function caveBossMusic({ r, recording, rows, reloaded, story }, source, musicIp) {
  const game = r.engine === 'game'
  const op = script(source.commands)
  const field = op(9673, 0x43)[0],
    battle = op(musicIp, 0x45)[0]
  const { events } = recording
  const find = (kind) => events.find((e) => e.kind === kind)
  const live = r.mode === 'continuous'
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  const expected = [
    ...(game && !live
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : []),
    ...(live ? [] : [['music-start', field]]),
    ['music-stop', field],
    ['music-start', battle],
    ['music-start', 2],
    ['music-start', field],
  ]
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    expected.map((row) => [...row, 'running']),
  )
  for (const row of [...rows, ...reloaded]) assert.equal(asset(row.effects.music), field)
  const [stop, song, win, resume] = tracks.slice(-4)
  const opening = tracks.at(-5)
  const taps = events.filter((e) => e.kind === 'cave-audio-gesture')
  assert.deepEqual(
    taps.map((e) => e.trusted),
    game || live ? [] : [true],
  )
  if (live) assert(stop.atMs > rows[0].atMs)
  else if (game) assert(opening.atMs <= rows[0].atMs)
  else
    assert(
      taps[0].atMs >= rows[0].atMs &&
        taps[0].order < opening.order &&
        opening.order < find('move').order,
    )
  const menu = find('command-menu-drawn')
  assert(find('entry-source').order < stop.order && stop.order < find('entry-band').order)
  assert(find('entry-complete').order < song.order && song.order < menu.order)
  const sounds = events.filter((e) => e.kind === 'sfx-request' || e.kind === 'sfx-start')
  assert(sounds.length && sounds.every((e) => menu.order < e.order && e.order < win.order))
  const reward = find('victory-summary-drawn')
  const press = story.inputs.find((e) => e.type === 'keydown' && e.trusted && e.atMs >= reward.atMs)
  const finish = find('battle-finished')
  assert(win.atMs < press.atMs && press.atMs < finish.atMs && finish.order < resume.order)
  assert(resume.atMs <= rows.at(-1).atMs)
  return {
    music: [
      live ? asset(rows[0].effects.music) : opening.track,
      song.track,
      win.track,
      resume.track,
    ],
    tracks: tracks.map(({ track, kind, atMs }) => ({ track, kind, atMs })),
  }
}
