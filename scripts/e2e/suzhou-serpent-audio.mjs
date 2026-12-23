import assert from 'node:assert/strict'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { originalClock } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { compact } from './suzhou-world-draws.mjs'

const index = (value) => Number(String(value).split('.').at(-1))

export function hillBirdLoop({ commands, scenes }, scene, id, room) {
  const entry = Number(
    scenes[scene].eventObjects.find((a) => a.id === Number(id.slice(1))).autoLabel.slice(2),
  )
  const op = script(commands),
    wait = (ip) => op(ip, 9)[0]
  const play = (ip) => ({
    kind: 'playSound',
    asset: `sound.pal.${String(op(ip, 0x47)[0]).padStart(3, '0')}`,
  })
  const hold = (beats) => ({ kind: 'wait', ms: 100 * beats })
  const gate = commands[entry + 3],
    end = commands[entry + 7]
  assert(gate.opcode === 6 && gate.operands[1] === entry && end.resetTo === entry)
  const first = wait(entry),
    before = wait(entry + 2) + 1,
    second = wait(entry + 4) + 1,
    after = wait(entry + 6) + 2
  const high = play(entry + 1),
    low = play(entry + 5)
  const body = [
    hold(first),
    high,
    hold(before),
    {
      kind: 'branch',
      cond: { kind: 'chance', percent: 101 - gate.operands[0] },
      then: [{ kind: 'continueLoop' }],
    },
    hold(second),
    low,
    hold(after),
  ]
  const flow = room.entities.find((e) => e.id === id).behaviors.auto.default.flow
  assert.deepEqual(
    flow.stages.find((s) => s.id === flow.initial).body,
    [{ kind: 'loop', mode: 'forever', body }],
    'hillside sound script',
  )
  return { body, high, low, first, before, second, after }
}

// L_38727 consumes an update only on the fall-through arm. The back
// edge starts counting L_38724 immediately, and L_38731 costs one beat.
// The random choices themselves are ambient, not coupled across engines.
function birds(config, events, limit) {
  const { story, game, hill } = config
  const id = 'e634',
    scene = 's039'
  const { high, low, first, before, second, after } = hillBirdLoop(config, scene, id, hill)
  const calls = streetCommands(story, id, game)
  if (game)
    originalClock(
      { ...config, scene },
      id,
      calls,
      suzhouEntry(story, true).payload.gs.allEventObjects[634],
    )
  const sound = calls
    .filter(
      (c) => c.at <= limit && (game ? c.command.opcode === 0x47 : c.command.kind === 'playSound'),
    )
    .map((c) => ({ ...c, asset: game ? c.command.operands[0] : index(c.command.asset) }))
  const chirp = index(high.asset),
    answer = index(low.asset)
  assert.equal(sound[0]?.asset, chirp, 'missing first hillside chirp')
  // Reforge waits for milliseconds. Its independently sampled world
  // counter can cross an extra boundary, so check the actual duration
  // and each requested wait, including the start and every repeat.
  if (!game)
    for (const [i, c] of calls.entries()) {
      if (c.command.kind !== 'wait' || c.at > limit) continue
      const next = calls[i + 1]
      if (next) assert(Math.abs(next.at - c.at - c.command.ms) < 50, 'bird wait drift')
      else assert(limit - c.at < c.command.ms + 50, 'stalled hillside loop')
    }
  for (const [i, c] of sound.entries()) {
    if (i === 0) continue
    const prev = sound[i - 1]
    const gap =
      c.asset === answer ? before + second : prev.asset === answer ? after + first : before + first
    assert(
      (c.asset === chirp || c.asset === answer) && !(prev.asset === answer && c.asset === answer),
    )
    if (game) assert.equal(c.tick - prev.tick, gap, 'hillside sound cadence')
    else assert(Math.abs(c.at - prev.at - gap * 100) < 50, 'hillside sound cadence')
  }
  const { requests, sounds } = bindBattleSounds(events)
  const cues = requests.filter((c) => c.atMs >= sound[0].at - 50 && c.atMs <= limit)
  assert.deepEqual(
    cues.map((c) => c.asset),
    sound.map((c) => c.asset),
    'hillside sound requests',
  )
  let last
  for (const [i, c] of cues.entries()) {
    assert(Math.abs(c.atMs - sound[i].at) < 50, 'late hillside sound')
    const start = sounds.find((s) => s.cue === c.cue)
    if (start) {
      last = start
      continue
    }
    // L46 suppresses a replay of the very same, still-audible asset.
    assert(
      last?.asset === c.asset && c.atMs - last.atMs < (1000 * last.frames) / 44100,
      'missing hillside sound',
    )
  }
  return {
    requested: cues.length,
    played: cues.filter((c) => sounds.some((s) => s.cue === c.cue)).length,
  }
}

export function serpentAudio(config, rows, events, lit) {
  const continuous = config.report.mode === 'continuous'
  const first = events.find((e) => e.kind === 'music-start' && e.track === 34)
  assert(
    continuous || (first && first.atMs <= (config.game ? rows[0].atMs : lit[0].at(-1).atMs)),
    'absent initial music',
  )
  const end = rows.at(-1).atMs
  const audio = events.filter(
    (e) => (continuous || e.order >= first.order) && e.kind.startsWith('music-') && e.atMs <= end,
  )
  const op = script(config.commands)
  const music = [34, op(8851, 0x45)[0], op(9413, 0x43)[0]]
  const starts = audio.filter((e) => e.kind === 'music-start')
  assert.deepEqual(
    starts.map((e) => [e.track, e.context]),
    music.slice(continuous ? 1 : 0).map((track) => [track, 'running']),
    'serpent music',
  )
  for (const [i, room] of lit.entries()) {
    assert.deepEqual(
      compact(room, (r) => index(r.effects.music ?? 0)),
      [i < 3 ? music[0] : i === 3 ? 0 : music[2]],
      `wrong music in ${room[0].world.scene}`,
    )
  }
  const [battle, hill] = starts.slice(-2)
  assert(battle.atMs > lit[2].at(-1).atMs && battle.atMs < lit[3][0].atMs)
  assert(hill.atMs > lit[3].at(-1).atMs && hill.atMs <= lit[4][0].atMs)
  // Verify actual player commits. Declaring silence in the new room or
  // updating the battle track in world state never proves a MIDI stop.
  const stops = audio.filter((e) => e.kind === 'music-stop')
  assert.deepEqual(
    stops.map((e) => [e.track, e.context]),
    music.slice(0, 2).map((track) => [track, 'running']),
    'serpent music stops',
  )
  assert(stops[0].atMs > lit[2].at(-1).atMs && stops[0].order < battle.order)
  const quiet = stops.at(-1)
  assert(quiet.order > battle.order && quiet.atMs <= lit[3][0].atMs, 'battle music in broken room')
  return { music, silence: quiet.atMs, birdsong: birds(config, events, end) }
}
