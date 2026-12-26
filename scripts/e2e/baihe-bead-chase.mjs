import assert from 'node:assert/strict'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { sprite } from './story-world-frames.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

function barrierHandoff(t, game) {
  const calls = interactiveRuns(t, game)
  const opens = calls.filter((c) => (game ? c.ip === 11986 : c.author.entity === 'e1219'))
  const stairs = calls.filter((c) => (game ? c.ip === 11864 : c.author.entity === 'tomb-stairs'))
  assert.equal(opens.length, 2)
  assert.equal(stairs.length, 2)
  const [, unlock] = opens
  const [enter, revisit] = stairs
  assert(unlock.order < enter.order && enter.sceneVisit < revisit.sceneVisit)
  const between = (list) => list.filter((e) => e.order > unlock.order && e.order < enter.order)
  const control = between(t.events).filter((e) => e.kind === 'control')
  assert.deepEqual(
    control.map((q) => q.state),
    [true, false],
  )
  const [release, resume] = control
  assert.equal(resume.tick, release.tick + 2)
  assert.equal(between(t.inputs).filter((e) => e.type === 'keydown').length, 0)
  const commands = between(t.causes)
  if (game) {
    const reset = commands.find((c) => c.phase === 'command' && c.ip === 11989)
    assert(reset?.order < release.order && reset.command.reset && reset.command.resetTo === 11864)
    assert.equal(enter.tick, resume.tick + 1)
    const step = commands.filter((e) => e.phase === 'auto-batch-start')
    assert.deepEqual(
      step.map((e) => e.tick),
      [release.tick + 1],
    )
  } else {
    const changes = commands
      .filter((c) => c.runId === unlock.runId && c.phase === 'command')
      .map((c) => c.occurrence.command.command)
      .filter((op) => op?.kind === 'setEntityState')
    assert.deepEqual(
      changes.map((op) => [op.target.scene, op.target.entity, op.state]),
      [
        ['s064', 'e1220', 0],
        ['s064', 'e1219', 0],
        ['s064', 'tomb-stairs', 1],
      ],
    )
    const beats = commands.filter(
      (c) => c.phase === 'cadence' && c.order > release.order && c.after.tick !== c.before.tick,
    )
    assert.deepEqual(
      beats.map((c) => c.after.tick - release.tick),
      [1, 2, 3],
    )
    assert(beats[1].order < resume.order && resume.order < beats[2].order)
    const swapped = between(t.events).filter((e) => e.kind === 'actor' && e.order < release.order)
    for (const [id, visible] of [
      ['e1219', false],
      ['tomb-stairs', true],
    ]) {
      const actor = swapped.findLast((q) => q.id === id)
      assert.deepEqual([actor?.state.position, actor?.state.visible], [[34, -1, 0], visible])
    }
  }
  return {
    visit: enter.sceneVisit,
    release: release.tick,
    resume: resume.tick,
    entrances: stairs.map((q) => q.order),
  }
}
export function beadBeats(trace, game, fights, handoff = barrierHandoff(trace, game)) {
  const beats = caveBeats(trace, game, fights)
  if (!game) {
    // The first free step runs the field. The next tick is the contact
    // scan itself, which takes the runner before input or any pursuit.
    const room = beats.get(handoff.visit)
    const eligible = room.filter((q) => q.tick !== handoff.resume)
    assert.equal(room.length, eligible.length + 1)
    beats.set(handoff.visit, eligible)
  }
  return beats
}
export function beadChase(ctx, stage) {
  const { rooms, restored, config, sources, alive, fights, vanish } = stage
  const { story, fresh } = ctx
  const { game } = config
  const trace = story
  const handoff = barrierHandoff(trace, game)
  function batches(a) {
    if (game)
      return Map.groupBy(
        a.causes.filter((c) => c.phase === 'auto-batch-start'),
        (q) => q.sceneVisit,
      )
    return a === trace ? beadBeats(trace, false, fights, handoff) : caveBeats(a, false, [])
  }
  const entry = suzhouEntry(story, game).payload
  const actual = game ? entry.gs.allEventObjects[1220] : entry.sceneRuntime.s064.entities.e1220
  const evidence = story.causes.filter((q) =>
    game
      ? q.phase === 'auto-step' && q.actor === 1220
      : q.phase === 'command' &&
        q.occurrence.command.command?.kind === 'animEntity' &&
        q.occurrence.command.command.target.entity === 'e1220',
  )
  let phase = game ? actual.scriptedFrame : (actual?.motion?.explicitAnimation ?? 0) % 4
  const states = []
  const { menu } = ctx.steps
  const open = menu[1][1].atMs
  const close = menu.at(-1)[1].atMs
  let held
  let checked = 0
  let next = game ? (actual.autoCursor?.ip ?? 35624) : null
  let k = 0
  const mist = ({ row, pass }, actor) => {
    if (row.id >= vanish.first) {
      assert(!sprite(row, 'e1220'))
      return
    }
    while (evidence[k]?.order < pass.order) {
      const e = evidence[k++]
      if (game) {
        const frame = (phase + Number(next === 35624)) % 4
        assert.deepEqual(
          [e.occurrence.ip, e.occurrence.command, e.before.frame, e.after.frame],
          [next, config.commands[next], phase, frame],
        )
        phase = frame
        next = next === 35624 ? 35625 : 35624
      } else {
        assert.equal(e.occurrence.command.command.target.scene, 's064')
        phase = (phase + 1) % 4
      }
    }
    // The scroll can clip the entire mist sprite. Count its native
    // phase off camera too, and check the exact instant it comes back.
    const drawn = checkPose({ row, pass }, game, 'e1220', [actor.x, actor.y], 0, phase)
    if (row.atMs >= open && row.atMs < close) {
      assert(drawn, `missing mist behind menu at frame ${row.id}`)
      held ??= phase
      assert.equal(phase, held, `mist advanced behind menu at frame ${row.id}`)
      checked++
    }
    if (states.at(-1)?.frame !== phase) states.push({ frame: phase, first: row.id, drawn })
  }
  const live = (id, row) => alive(id, row) ?? true
  const chase = checkPassageChase(
    { ...config, trace, fights, scriptTicks: batches(trace), mist },
    rooms,
    sources,
    live,
  )
  const reset = fresh
    ? checkPassageChase(
        { ...config, trace: fresh, fights: [], scriptTicks: batches(fresh) },
        restored,
        sources,
        live,
      )
    : null
  assert.equal(k, evidence.length)
  assert(states.filter((q) => q.drawn).length > 4)
  for (let i = 1; i < states.length; i++)
    assert.equal(states[i].frame, (states[i - 1].frame + 1) % 4)
  assert(checked > 2)
  return { chase, reset, states, handoff, menuHold: { frame: held, checked } }
}
