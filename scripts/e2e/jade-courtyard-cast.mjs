import assert from 'node:assert/strict'
import { asset, sprite } from './story-world-frames.mjs'
import { destination, walkEvents } from './suzhou-city-paths.mjs'
import { changeRows, compact, pixel } from './suzhou-world-draws.mjs'

const crew = ['party', 'party-member-1', 'party-member-2']
const poses = (rows, id) =>
  compact(rows, (q) => {
    const a = sprite(q, id)
    return a ? [...a.position, a.frame] : null
  })
// L11361 and L11371 use full steps for the chase. L11365 and L11366
// clip a normal stride to the destination before changing direction.
function chase(first) {
  const path = []
  let x = 1376,
    y = 784
  function advance(dir, frames, stride = 16) {
    for (const [i, frame] of frames.entries()) {
      const n = Array.isArray(stride) ? stride[i] : stride
      x += [-n, -n, n, n][dir]
      y += [n, -n, -n, n][dir] / 2
      path.push([x, y, 3 * dir + frame])
    }
  }
  const hold = (frame) => path.push([x, y, frame])
  hold(9)
  advance(3, first ? [2, 0, 1, 0, 2, 0, 1, 0] : [1, 0, 2, 0, 1, 0, 2, 0])
  hold(6)
  if (first) hold(3)
  advance(2, [1, 0, 0])
  advance(1, [1, 0, 0])
  advance(0, first ? [1, 0, 2, 0, 1, 0, 2, 0] : [1, 0])
  if (!first) return path
  hold(9)
  hold(6)
  advance(1, [1, 0, 2, 0, 0], [6, 6, 6, 6, 8])
  advance(2, [1, 0, 2, 0, 1, 0, 2, 0, 1, 0], [6, 6, 6, 6, 6, 6, 6, 6, 6, 10])
  hold(9)
  advance(2, [1, 0, 2, 0, 0], [6, 6, 6, 6, 8])
  advance(1, [1, 0, 2, 0, 1, 0, 2, 0, 1])
  return path
}
// L11383 leaves Zhize at the turn. Seven of the next 27 strides play on
// the foreground timeline. Continue checking his movement beyond the camera.
export function guideExit(story, game, commands) {
  const guide = story.events.filter(
    (e) => e.kind === 'actor' && e.scene === 's056' && e.id === 'e942',
  )
  const changes = guide.filter((e) => e.before && e.before.visible !== e.state.visible)
  assert.deepEqual(
    changes.map((e) => [e.state.state, e.state.visible]),
    [
      [2, true],
      [0, false],
    ],
  )
  const exit = changes[1]
  const [x, y] = destination(commands[11383].operands)
  const target = destination(commands[11384].operands)
  assert.deepEqual(
    [commands[11384].opcode, commands[11385].opcode, commands[11385].operands],
    [130, 73, [65535, 0, 0]],
  )
  const moves = walkEvents(story, 'e942').slice(-27)
  assert.deepEqual(pixel(moves[0].before.position, game), [x, y])
  for (const [i, e] of moves.entries()) {
    const source = game ? 'commit:npcWalkTo' : i < 7 ? 'commit:e.pos' : 'commit:meta.entity.pos'
    assert.deepEqual(
      [e.source, pixel(e.state.position, game), e.state.facing, e.state.state, e.state.visible],
      [source, [x - 16 * (i + 1), y - 8 * (i + 1)], 'left', 2, true],
      'Zhize stride after the turn',
    )
  }
  const landing = moves.at(-1)
  assert.deepEqual(pixel(landing.state.position, game), target)
  assert.deepEqual(pixel(exit.state.position, game), target)
  assert(landing.order < exit.order)
  assert.equal(exit.tick, landing.tick + 1, 'Zhize must disappear one beat after landing')
  const calls = story.causes.filter((c) => c.scene === 's056' && c.phase === 'command')
  if (game) {
    const run = calls.filter((c) => c.actor === 942 && c.channel === 'auto' && c.ip >= 11384)
    assert.deepEqual(
      run.map((c) => c.ip),
      [...moves.map(() => 11384), 11385],
    )
    assert.deepEqual(
      run.map((c) => c.tick),
      [...moves, exit].map((e) => e.tick),
    )
  } else {
    const own = calls.filter(
      (c) => c.occurrence?.self?.entity === 'e942' && c.occurrence.timing === 'auto',
    )
    assert.deepEqual(
      own.map((c) => c.occurrence.command.command?.kind ?? c.occurrence.command.kind),
      ['moveEntity', 'wait', 'setEntityState', 'finishStep'],
    )
    assert.deepEqual(own[1].occurrence.command.command, { kind: 'wait', ms: 100 })
    assert.deepEqual([own[1].tick, own[2].tick], [landing.tick, exit.tick])
    assert.equal(new Set(own.map((c) => c.runId)).size, 1)
    const held = calls.filter(
      (c) =>
        c.occurrence?.command?.command?.target?.entity === 'e942' &&
        ['takeEntity', 'releaseEntity'].includes(c.occurrence.command.command.kind),
    )
    assert.deepEqual(
      held.map((c) => [c.occurrence.self.entity, c.occurrence.command.command.kind]),
      [
        ['e943', 'takeEntity'],
        ['e943', 'releaseEntity'],
      ],
    )
    assert(moves[8].order < held[0].order && held[1].order < moves[9].order)
  }
  return exit
}

// The road-monk detour never enters the quarrel. The guide stays at the
// hidden map anchor in both the original visit and the fresh save readback.
export function dormantGuide(trace, frames, game) {
  const samples = trace.events.filter((e) => e.kind === 'actor' && e.id === 'e942')
  assert(samples.length, 'unobserved guide')
  for (const { scene, state } of samples) {
    assert.deepEqual(
      [scene, pixel(state.position, game), state.facing, state.visible, state.state],
      ['s056', [1344, 768], 'right', false, 0],
      'guide should remain dormant',
    )
  }
  assert(!frames.some((row) => sprite(row, 'e942')))
  assert(
    !trace.causes.some(
      (c) =>
        c.phase === 'command' &&
        (game
          ? c.actor === 942
          : c.occurrence?.self?.entity === 'e942' ||
            c.occurrence?.command?.command?.target?.entity === 'e942'),
    ),
  )
}

function yard(rows, game) {
  const zhize = poses(rows, 'e942'),
    zhizhang = poses(rows, 'e943')
  // main.auto-walk-handoff requires a taken walker to stand while
  // suspended and resume at its retained phase. Game freezes the pose.
  const held = rows.filter(
    (q) =>
      q.slots.some((s) => s.speaker?.includes('智杖')) && sprite(q, 'e942')?.position[0] === 1296,
  )
  assert(held.length)
  for (const q of held) assert.equal(sprite(q, 'e942').frame, game ? 4 : 3)
  const handoff = game
    ? []
    : [
        [1296, 728, 3],
        [1296, 728, 4],
      ]
  assert.deepEqual(
    zhize,
    [null, ...chase(true), ...handoff, null],
    'Zhize chase, takeover and release',
  )
  assert.deepEqual(zhizhang, [null, ...chase(false), null], 'Zhizhang stops at the steps')
  const beats = changeRows(rows, (row) => {
    const a = sprite(row, 'e943')
    return a ? [...a.position, a.frame] : null
  })
  assert.equal(beats.length, 20)
  // L11252–53 suspend both runners. The last rightward step precedes
  // the turn by two beats and the short dash by another four.
  const start = beats[1].atMs
  for (const [i, tick] of [
    0, 1, 2, 3, 4, 12, 13, 14, 15, 17, 21, 22, 23, 24, 25, 26, 27, 28,
  ].entries()) {
    assert(Math.abs(beats[i + 1].atMs - start - 100 * tick) < 50, `chase clock ${i}`)
  }
  return { zhize: zhize.slice(1, 1 + chase(true).length), zhizhang }
}
function party(frames, scene) {
  const result = compact(frames, (row) => {
    const team = crew.map((id) => sprite(row, id))
    assert.deepEqual(
      team.map((a) => a?.asset),
      [2, 3, 7],
      `party appearance ${row.id}`,
    )
    const foot = team[0].frame % 3
    for (const a of team) assert.equal(a.frame % 3, foot, `unsynchronised gait ${row.id}`)
    // Both engines carry their own initial stride phase. Compare every
    // direction, idle transition and footprint, even on the scripted nudges.
    return team.map((a) => [...a.position, Math.floor(a.frame / 3), Number(!!foot)])
  })
  if (scene === 's056') {
    const first = result.findIndex(([a]) => a[0] === 1384 && a[1] === 876)
    assert(first > 0)
    const moves = result.slice(first, first + 12)
    assert.deepEqual(
      moves.map((x) => x[0]),
      [
        ...Array.from({ length: 10 }, (_, i) => [
          1384 + 8 * i,
          876 - 4 * i,
          2,
          i === 9 ? 0 : i % 2,
        ]),
        [1448, 836, 1, 1],
        [1440, 832, 2, 0],
      ],
    )
    assert.deepEqual(
      result.slice(first + 11, first + 15),
      [2, 1, 2, 1].map((d) => [
        [1440, 832, d, 0],
        [1440, 848, 2, 0],
        [1472, 848, 2, 0],
      ]),
    )
  }
  return result
}
function lamps(room, source) {
  const out = []
  for (let id = 946; id <= 952; id++) {
    const obj = source.scenes.s058.eventObjects.find((e) => e.id === id)
    const ip = Number(obj.autoLabel.slice(2))
    assert.deepEqual(
      [source.commands[ip].opcode, source.commands[ip].operands[0]],
      [20, ip - 35649],
    )
    const radius = Math.abs(949 - id)
    const samples = room.filter(({ row }) => sprite(row, `e${id}`))
    const changes = changeRows(samples, ({ row }) => sprite(row, `e${id}`).frame)
    // At the four consecutive final steps the camera exposes 1/3/5/7
    // lamps. Both outermost lamps first enter on the terminal frame.
    const perStep = compact(
      room.filter(({ row }) => sprite(row, 'e949')),
      ({ row }) => [sprite(row).position, sprite(row, `e${id}`)?.frame ?? null],
    )
    assert.deepEqual(
      perStep.slice(0, 4).map(([point, f]) => [point, !!f]),
      Array.from({ length: 4 }, (_, i) => [[720 - 16 * i, 1032 - 8 * i], i >= radius]),
    )
    assert.equal(changes.length, perStep.length - radius)
    const frames = changes.map(({ row }) => sprite(row, `e${id}`).frame)
    for (const [i, frame] of frames.entries()) {
      assert([1, 2, 3].includes(frame))
      if (i) assert.equal(frame, (frames[i - 1] % 3) + 1, `lamp cycle ${id}`)
    }
    for (const { row } of samples) assert.deepEqual(sprite(row, `e${id}`).position, [obj.x, obj.y])
    const center = compact(
      room.filter(({ row }) => sprite(row, 'e949')),
      ({ row }) => sprite(row, 'e949').frame,
    )
    assert.deepEqual(
      frames,
      center.slice(radius).map((f) => ((f + ip - 35651) % 3) + 1),
    )
    out.push({ id, frames })
  }
  return out
}
export function courtyardCast(ctx, source, stage) {
  const [yardRoom, hallRoom] = stage.rooms.map((a) => a.filter(({ row }) => row.lit))
  const [before, after] = [yardRoom, hallRoom].map((room) => room.map((x) => x.row))
  const disciple = poses(after, 'e954'),
    guide = poses(after, 'e959')
  assert.deepEqual(disciple, [null, ...[6, 3, 6].map((f) => [928, 1328, f]), null])
  assert.deepEqual(guide, [null, ...[9, 0, 3, 0].map((f) => [736, 1008, f])])
  const intro = changeRows(after, (row) => sprite(row, 'e959')?.frame)
  assert(Math.abs(intro[4].atMs - intro[3].atMs - 400) < 50)
  for (const id of ['e958', 'e964', 'e965']) {
    const obj = source.scenes.s058.eventObjects.find((e) => `e${e.id}` === id)
    assert.deepEqual(poses(after, id).filter(Boolean), [[obj.x, obj.y, id === 'e958' ? 1 : 9]])
  }
  const partyPath = [party(before, 's056'), party(after, 's058')]
  if (ctx.fresh) party(ctx.reloaded, 's058')
  return {
    candles: lamps(hallRoom, source),
    shared: { ...yard(before, ctx.r.engine === 'game'), disciple, guide, partyPath },
  }
}

export function courtyardState(ctx) {
  const { r, save, story, recording } = ctx
  const game = r.engine === 'game'
  if (game) {
    const { gs } = save
    for (const [i, x, y, state, facing] of [
      [941, 1376, 864, 0, 'down'],
      [942, 1008, 584, 0, 'left'],
      [943, 1472, 816, 2, 'down'],
      [954, 928, 1328, 2, 'up'],
      [959, 736, 1008, 2, 'down'],
    ]) {
      const a = gs.allEventObjects[i]
      assert.deepEqual([a.x, a.y, a.sState, a.facing], [x, y, state, facing])
    }
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.wNumMusic,
        gs.partyMembers,
        gs.allEventObjects[954].triggerResume.ip,
        gs.allEventObjects[959].triggerResume.ip,
      ],
      [59, 10, [0, 1, 2], 11240, 11390],
    )
  } else {
    const { entityState, entityPos, behaviors } = save.world.script
    for (const [id, col, row, state] of [
      ['e941', 97, 11, 0],
      ['e942', 68, 5, 0],
      ['e943', 97, 5, 2],
    ])
      assert.deepEqual([entityPos.s056[id], entityState.s056[id]], [{ col, row, height: 0 }, state])
    for (const id of ['e954', 'e959'])
      assert.equal(behaviors.entities.s058[id].trigger.cursor.at.stage, 'legacy-002')
    assert.equal(save.world.audio.currentMusic, 'music.pal.010')
  }
  const tracks = recording.events.filter((e) => e.kind.startsWith('music-'))
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    (r.mode === 'continuous' ? [] : game ? [4, -4, 10] : [10]).map((t) => [
      t < 0 ? 'music-stop' : 'music-start',
      Math.abs(t),
      'running',
    ]),
  )
  assert(!recording.events.some((e) => e.kind.startsWith('sfx-') || e.kind === 'prepared'))
  const final = story.final
  assert.deepEqual(
    [
      final.control,
      final.routeReady,
      final.routeDialogue,
      pixel(final.actors.party.position, game),
    ],
    [true, true, false, [672, 1008]],
  )
  assert.equal(asset(ctx.rows.at(-1).effects.music), 10)
  return tracks.map((e) => e.track)
}
