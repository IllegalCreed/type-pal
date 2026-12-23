import assert from 'node:assert/strict'
import { runtimeWaitHistory } from './runtime-wait-history.mjs'
import { asset } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { originalClock } from './suzhou-city-paths.mjs'
import { hillBirdLoop } from './suzhou-serpent-audio.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { continuingWait } from './suzhou-tournament-wait.mjs'

// Rebinding a predecessor can change the program digest. Check the
// incoming file and the committed cursor against their own receipts.
function birdOrigin(story, run, previousVisit, log) {
  const { causes } = story
  const {
    scene,
    sceneVisit,
    self: { entity },
  } = run
  const key = `birdsong cursor ${sceneVisit}`
  const visit = causes.filter((e) => e.sceneVisit === sceneVisit && e.scene === scene)
  const projection = visit.find((e) => e.phase === 'runtime-projection-start')
  const waits = visit.filter((e) => e.phase === 'runtime-wait-restored' && e.entity === entity)
  let snapshot = null,
    start
  if (scene === 's039') {
    const restore = story.restoreCommits[0]
    snapshot = causes.find(
      (e) => e.phase === 'runtime-loaded' && e.scene === scene && e.loadId === restore.loadId,
    )
    assert.deepEqual(
      snapshot.saved.automatic.e634,
      restore.inputPayload.sceneRuntime.s039.automatic.e634,
      key,
    )
    start = restore.payload.sceneRuntime.s039.automatic.e634
  } else if (previousVisit !== undefined) {
    snapshot = causes.findLast(
      (e) => e.phase === 'runtime-captured' && e.sceneVisit === previousVisit,
    )
    const cache = causes.find(
      (e) =>
        e.phase === 'runtime-stored' &&
        e.destination === 'cache' &&
        e.snapshotId === snapshot.snapshotId,
    )
    start = snapshot.saved.automatic.e695
    assert(cache && snapshot.order < cache.order && cache.order < projection.order, key)
    assert.deepEqual(cache.saved.automatic.e695, start, key)
  }
  assert.equal(projection.snapshotId, snapshot?.snapshotId ?? null, key)
  assert.deepEqual(projection.cursors[entity]?.auto?.cursor, start?.cursor, key)
  assert.deepEqual(run.resume, start?.cursor.resume ?? null, key)
  assert.deepEqual(
    waits.map((e) => [e.snapshotId, e.value]),
    start?.wait ? [[snapshot.snapshotId, start.wait]] : [],
    key,
  )
  if (start?.wait) {
    const used = log.find((e) => e.phase === 'runtime-wait-consumed')
    assert(projection.order < waits[0].order && waits[0].order < run.order, key)
    assert.deepEqual(used.origin, { snapshotId: snapshot.snapshotId, entity }, key)
  }
}

// The yard uses the hillside loop, but owns a separate cursor. The
// second visit resumes the first visit's wait, including any fraction.
function resumeBirds(story, body) {
  const { causes } = story
  const entry = suzhouEntry(story, false)
  const history = runtimeWaitHistory(causes)
  const carried = entry.previousTrace ? continuingWait(story, 's039', 'e634', history) : null
  for (const e of causes) {
    history.observe(e)
    if (e.phase === 'runtime-wait-restored') history.restore(e)
    if (e.phase === 'runtime-captured') history.verifyCapture(e)
  }
  const runs = causes.filter(
    (c) => c.phase === 'run-started' && ['e634', 'e695'].includes(c.self?.entity),
  )
  assert.deepEqual(
    runs.map((r) => [r.scene, r.self.entity]),
    [...(carried ? [] : [['s039', 'e634']]), ['s042', 'e695'], ['s042', 'e695']],
    'birdsong visits',
  )
  const program = body.map((c) =>
    c.kind === 'branch' ? { ...c, else: [] } : { kind: 'leaf', command: c },
  )
  if (carried) runs.unshift(carried.command)
  for (const [i, run] of runs.entries()) {
    const live = i === 0 && carried
    const key = `birdsong cursor ${run.sceneVisit}`
    const log = causes.filter((e) => e.runId === run.runId)
    const steps = log.filter((e) => e.phase === 'command')
    let index
    if (live) {
      // The wait instruction ran in 031. Its first command here must be
      // the following instruction in that same automatic loop.
      const old = entry.previousTrace.causes.find(
        (c) => c.runId === run.runId && c.phase === 'command',
      )
      assert.deepEqual(
        old.occurrence.command,
        { kind: 'loop', mode: 'forever', body: program },
        key,
      )
      const address = run.occurrence.path
      assert.deepEqual(address, ['initial', 0, 'body', address.at(-1)], key)
      assert.deepEqual(run.occurrence.command, program[address.at(-1)], key)
      index = (address.at(-1) + 1) % program.length
    } else {
      birdOrigin(story, run, i === 2 ? runs[1].sceneVisit : undefined, log)
      const root = steps.shift()
      assert.deepEqual(
        root.occurrence.command,
        { kind: 'loop', mode: 'forever', body: program },
        key,
      )
      index = run.resume?.frames[1].index ?? 0
    }
    for (const [j, step] of steps.entries()) {
      const { command, path, id } = step.occurrence
      const next = steps[j + 1]
      const back = index === 3 && command.kind === 'continueLoop'
      assert.deepEqual(path, ['initial', 0, 'body', index, ...(back ? ['branch', 0] : [])], key)
      assert.deepEqual(command, back ? program[3].then[0] : program[index], key)
      if (command.command?.kind === 'wait') {
        const records = log.filter((e) => e.occurrence?.id === id)
        const used = records.find((e) => e.phase === 'runtime-wait-consumed')
        assert.equal(used?.durationMs, command.command.ms, key)
        if (next && used.remainingMs > 0) {
          const done = records.find((e) => e.phase === 'wait-end' && e.waitId === used.waitId)
          assert(done?.reason === 'deadline' && done.order < next.order, key)
          assert(Math.abs(done.atMs - used.atMs - used.remainingMs) < 50, 'birdsong wait drift')
        }
      }
      index = back
        ? 0
        : index === 3 && next?.occurrence.command.kind === 'continueLoop'
          ? 3
          : (index + 1) % program.length
    }
    assert(
      steps.some((e) => e.occurrence.command.command?.kind === 'playSound') &&
        log.at(-1).phase === 'run-ended',
      key,
    )
  }
}

// The audio context survives a same-page cut. Subtract only the interval
// proven suspended on both sides of the media recorder's acknowledgement.
function previousSound({ hillside, report }) {
  if (report.mode !== 'continuous') return
  const { events, parked } = hillside
  const { requests, sounds } = bindBattleSounds(events)
  const last = sounds.at(-1)
  assert(last && last.asset === requests.at(-1).asset)
  if (report.profile !== 'capture') return last
  const { native, release } = report.frameResume
  const { wallThrough, resumedAt, ...held } = release.media
  assert.deepEqual(held, parked)
  assert.equal(held.id, native.park.id)
  assert(held.playheads.audioSeconds.length)
  assert(last.atMs <= held.wallFrom && held.wallFrom <= held.pausedAt)
  assert(held.pausedAt <= wallThrough && wallThrough <= resumedAt && resumedAt <= native.releasedAt)
  return { ...last, atMs: last.atMs + (wallThrough - held.pausedAt) }
}

function songs(config, events) {
  const { story, game, hill, exterior } = config
  const { body } = hillBirdLoop(config, 's039', 'e634', hill)
  assert.deepEqual(hillBirdLoop(config, 's042', 'e695', exterior).body, body)
  if (!game) resumeBirds(story, body)
  const calls = ['e634', 'e695'].flatMap((id) => {
    const commands = streetCommands(story, id, game)
    const scene = id === 'e634' ? 's039' : 's042'
    if (game)
      originalClock(
        { ...config, scene },
        id,
        commands,
        suzhouEntry(story, true).payload.gs.allEventObjects[Number(id.slice(1))],
      )
    return commands.filter((c) =>
      game ? c.command.opcode === 0x47 : c.command.kind === 'playSound',
    )
  })
  const { requests, sounds } = bindBattleSounds(events)
  assert.deepEqual(
    requests.map((e) => e.asset),
    calls.map((c) => (game ? c.command.operands[0] : asset(c.command.asset))),
    'birdsong requests',
  )
  let last = previousSound(config)
  for (const [i, q] of requests.entries()) {
    assert(Math.abs(q.atMs - calls[i].at) < 50, 'late bird request')
    const play = sounds.find((e) => e.cue === q.cue)
    if (play) {
      assert(play.atMs - q.atMs < 100, 'late bird start')
      last = play
    } else {
      // L46 suppresses replay of the same, still playing buffer.
      assert(
        last?.asset === q.asset &&
          q.atMs >= last.atMs &&
          q.atMs - last.atMs < (1000 * last.frames) / 44100,
        'missing bird sound',
      )
    }
  }
  assert(sounds.length)
  return { requested: requests.length, played: sounds.length }
}

export function caveAudio(config, events, parts) {
  const op = script(config.commands)
  const music = [op(9413, 0x43)[0], op(9673, 0x43)[0]]
  const plays = events.filter((e) => e.kind.startsWith('music-'))
  const continuous = config.report.mode === 'continuous'
  const start = continuous
    ? 0
    : plays.findIndex((e) => e.kind === 'music-start' && e.track === music[0])
  assert.deepEqual(
    plays.slice(0, start).map((e) => [e.kind, e.track]),
    config.game && !continuous
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : [],
    'music before hillside',
  )
  const tracks = plays.slice(start)
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    music.slice(continuous ? 1 : 0).map((t) => ['music-start', t, 'running']),
    'cave music',
  )
  assert(
    continuous || tracks[0].atMs <= (config.game ? parts[0][0] : parts[0].at(-1)).atMs,
    'late hillside music',
  )
  assert(
    tracks.at(-1).atMs > parts[3].at(-1).atMs && tracks.at(-1).atMs <= parts[4][0].atMs,
    'late cave music',
  )
  for (const [i, room] of parts.entries())
    for (const row of room)
      assert.equal(asset(row.effects.music), music[Number(i === 4)], `music at frame ${row.id}`)
  return { music, birdsong: songs(config, events) }
}
