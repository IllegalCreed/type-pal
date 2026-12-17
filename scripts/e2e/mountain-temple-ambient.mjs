import assert from 'node:assert/strict'

const leaf = (row) => row.occurrence?.command?.command

// The first insect call is mandatory eight ticks after entering s006.
// Later repetitions depend on random branches, including an unbounded wait.
// Bind the entire visit to the exit contact before counting any pre-input audio.
function checkGameHillsideAudio(causes, commands, contact) {
  const calls = new Map()
  let previous
  let firstTick
  for (const row of causes) {
    if (row.actor !== 168) continue
    if (row.phase === 'command') {
      assert.equal(row.channel, 'auto')
      assert.deepEqual(row.command, commands[row.ip])
      calls.set(row.autoCallId, row)
    }
    if (row.phase !== 'auto-step') continue
    const command = calls.get(row.autoCallId)
    assert(
      command && command.occurrence.id === row.occurrence.id && command.tick === row.tick,
      'missing original hillside ambient command',
    )
    calls.delete(row.autoCallId)
    if (previous) {
      assert.equal(row.tick, previous.tick + 1, 'hillside ambient tick gap')
      assert.deepEqual(row.before, previous.after, 'hillside ambient cursor drift')
    } else {
      assert.deepEqual([row.before.ip, row.before.idle], [38641, 0])
      firstTick = row.tick
    }
    if (row.tick === firstTick + 8) assert.equal(command.ip, 38642)
    previous = row
  }
  assert.equal(calls.size, 0)
  assert.equal(previous?.tick, contact, 'hillside ambient sequence ended before contact')
}

function checkReforgeHillsideAudio(causes, contact) {
  const starts = causes.filter((row) => row.phase === 'run-started' && row.self?.entity === 'e168')
  assert.equal(starts.length, 1, 'expected one automatic hillside audio run')
  const [start] = starts
  const track = causes.filter((row) => row.runId === start.runId)
  const played = track.filter(
    (row) => row.phase === 'leaf-completed' && leaf(row)?.kind === 'playSound',
  )
  const requested = track.filter(
    (row) => row.phase === 'command' && leaf(row)?.kind === 'playSound',
  )
  assert(requested.length && requested.length === played.length, 'missing hillside audio receipt')
  for (const [i, row] of requested.entries()) {
    assert.deepEqual(row.occurrence, played[i].occurrence)
    assert(row.atMs <= played[i].atMs)
  }
  assert.equal(leaf(played[0]).asset, 'sound.pal.066')
  const waits = track.filter((row) => row.phase === 'wait-start')
  const ended = new Map(
    track.filter((row) => row.phase === 'wait-end').map((row) => [row.waitId, row]),
  )
  assert.equal(waits[0]?.ms, 800)
  assert.equal(waits[0].tick, start.tick)
  assert.equal(ended.get(waits[0].waitId)?.clock.now, played[0].clock.now)
  for (const [index, wait] of waits.entries()) {
    assert.deepEqual(
      [wait.lifecycle.sceneSession, wait.activityId, wait.runnerId],
      [start.author.sceneSession, start.activityId, start.runnerId],
    )
    const end = ended.get(wait.waitId)
    const next = waits[index + 1]
    assert(end && end.occurrence.id === wait.occurrence.id, 'unbound hillside wait')
    if (end.reason === 'deadline') {
      assert(end.clock.now >= wait.deadline)
      if (next) assert.equal(end.clock.now, next.clock.now, 'hillside audio lost a wait')
      else {
        const gate = track.find(
          (row) => row.phase === 'gate-wait' && row.tick >= contact && row.atMs >= end.atMs,
        )
        assert(
          gate &&
            track.some(
              (row) =>
                row.phase === 'gate-rejected' &&
                row.aborted &&
                row.gateId === gate.gateId &&
                row.atMs >= gate.atMs,
            ),
          'hillside audio stopped before exit',
        )
      }
    } else {
      assert(!next && end.reason === 'abort' && end.tick >= contact)
      assert(
        track.some(
          (row) =>
            row.phase === 'wait-pause' &&
            row.waitId === wait.waitId &&
            row.tick >= contact &&
            row.atMs <= end.atMs,
        ),
        'hillside audio cancellation lacks its exit pause',
      )
    }
  }
  assert(
    causes.some(
      (row) =>
        row.phase === 'auto-aborted' &&
        row.entity === 'e168' &&
        row.aborted &&
        row.activationId === start.activityId &&
        row.sceneSession === start.author.sceneSession &&
        row.tick >= contact,
    ),
    'missing hillside exit cancellation',
  )
}

export function verifyTempleAmbient(
  engine,
  trace,
  commands,
  bounds,
  precedingTraces = [],
  contact,
) {
  const game = engine === 'game'
  const causes = [...precedingTraces, trace].flatMap((stage) => stage.causes)
  const connected = Number.isSafeInteger(contact)
  if (connected) {
    const bridge = precedingTraces.at(-1)
    assert.deepEqual([bridge?.from, bridge?.to], ['014', '015'])
    const hillside = causes.filter((row) => row.scene === 's006')
    if (game) checkGameHillsideAudio(hillside, commands, contact)
    else checkReforgeHillsideAudio(hillside, contact)
  }
  const ambientRuns = new Map(
    causes
      .filter((row) => row.phase === 'run-started' && row.author?.channel === 'auto')
      .map((row) => [row.runId, row]),
  )
  const endedRuns = new Map(
    causes.filter((row) => row.phase === 'run-ended').map((row) => [row.runId, row.atMs]),
  )
  const played = (connected ? causes : trace.causes).filter(
    ({ atMs, phase, command, ...row }) =>
      (atMs >= bounds.startAtMs || (connected && row.scene === 's006')) &&
      atMs <= bounds.endAtMs &&
      (game
        ? phase === 'command' && command?.opcode === 0x47
        : phase === 'leaf-completed' && leaf(row)?.kind === 'playSound'),
  )
  const sounds = played.map((row) => {
    const actor = { s006: 168, s007: 173 }[row.scene]
    assert(actor, 'unexpected environment audio source scene')
    const id = game ? row.command.operands[0] : Number(leaf(row).asset.split('.').at(-1))
    assert([66, 73].includes(id))
    if (game) {
      assert.equal(row.actor, actor)
      assert.deepEqual(row.command, commands[row.ip])
    } else {
      const caller = ambientRuns.get(row.runId)
      assert(caller, `missing native ambient caller in ${row.scene}`)
      assert.deepEqual(caller.self, { scene: row.scene, entity: `e${actor}` })
      assert.deepEqual(
        [caller.author.scene, caller.author.entity, caller.author.sceneSession],
        [row.scene, `e${actor}`, row.lifecycle.sceneSession],
        'ambient sound belongs to another scene visit',
      )
      assert.deepEqual([caller.activityId, caller.runnerId], [row.activityId, row.runnerId])
      assert(
        caller.atMs <= row.atMs && row.atMs <= (endedRuns.get(row.runId) ?? Infinity),
        'ambient sound outside the caller lifetime',
      )
    }
    return { scene: row.scene, id, atMs: row.atMs }
  })
  for (const scene of ['s006', 's007'])
    assert(
      sounds.some((row) => row.scene === scene && row.id === 66),
      `no native insect audio in ${scene}`,
    )
  return sounds
}
