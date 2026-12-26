import assert from 'node:assert/strict'
import { verifyAdmission } from './baihe-passage-compare.mjs'
import { tombChase } from './baihe-tomb-chase.mjs'
import { inspectTombEvidence, readTombRecording, tombSource } from './baihe-tomb-compare.mjs'
import { tombDoors } from './baihe-tomb-doors.mjs'
import { pairedDoorFormation } from './baihe-tomb-occupancy.mjs'
import { tombFormation } from './baihe-tomb-party.mjs'
import { tombStage } from './baihe-tomb-stage.mjs'
import { crypt, tomb } from './baihe-tomb-walk.mjs'
import { sprite } from './story-world-frames.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'

const [fragment, game, reforge] = process.argv.slice(2)
const spec = [tomb, crypt].find((q) => q.fragment === fragment)
assert(spec, 'expected 046 or 047, then the Game and Reforge reports')
const source = await tombSource(),
  findings = [],
  results = []
const sides = [
  await readTombRecording(game, 'game', source, findings, spec),
  await withCheckpointAncestors(() =>
    readTombRecording(reforge, 'reforge', source, findings, spec),
  ),
]
assert.deepEqual(findings, [])
const clean = sides.map((c) => inspectTombEvidence(c, source, spec))
const pair = (results) => {
  const sides = results.map((r) => ({ ...r, side: { ...r.side, cast: { ...r.side.cast } } }))
  const projected = pairedDoorFormation(...sides)
  const shared = sides.map((r, i) => ({ ...r.shared, formation: projected[i] }))
  assert.deepEqual(...shared)
}
pair(clean)
for (const [index, ctx] of sides.entries()) {
  const { r, rows, reloaded, recording, story } = ctx
  const verify = () => inspectTombEvidence(ctx, source, spec)
  const stage = tombStage(ctx, source, spec)
  const doors = () => tombDoors(ctx, stage, spec)
  const admit = () => verifyAdmission(source, spec.battle.encounters)
  const chase = () => tombChase(ctx, stage)
  const gait = () =>
    tombFormation(ctx, source, stage.rooms, stage.restored, stage.stairs, stage.fights)
  const deny = (proof, name, target, key, value) => {
    const before = target[key]
    assert.notDeepEqual(before, value, name)
    let diagnostic
    try {
      target[key] = value
      proof()
    } catch (error) {
      if (error.code !== 'ERR_ASSERTION') throw error
      diagnostic = error.message.slice(0, 130)
    } finally {
      target[key] = before
    }
    assert(diagnostic, `${name} was accepted`)
    results.push({ engine: r.engine, name, diagnostic })
  }
  const sw = clean[index].side.cast.proof[0]
  const motor = story.causes.find(
    (c) =>
      c.phase === 'command' &&
      (r.engine === 'game'
        ? c.actor === sw.id && c.ip === 36518
        : c.occurrence.self?.entity === `e${sw.id}` &&
          c.occurrence.command.command.kind === 'playSound'),
  )
  const changed = { ...motor }
  const shifted = {
    ...ctx,
    story: { ...story, causes: story.causes.with(story.causes.indexOf(motor), changed) },
  }
  deny(
    () => tombDoors(shifted, stage, spec),
    'door noise early by one tick',
    changed,
    'tick',
    sw.tick,
  )
  for (const interruption of stage.fights) {
    const cut = clean[index].side.cast.proof.find(
      (g) =>
        g.tick < interruption.tick &&
        g.frames.at(-1) >= interruption.tick &&
        story.causes.some(
          (c) =>
            c.phase === 'command' &&
            c.sceneVisit === interruption.visit &&
            c.order > interruption.turn &&
            (r.engine === 'game'
              ? c.actor === g.id && c.ip === 36522
              : c.occurrence.self?.entity === `e${g.id}` &&
                c.occurrence.command.command?.frame === 4),
        ),
    )
    if (!cut) continue
    const marks = story.causes.filter(
      (c) => c.sceneVisit === interruption.visit && c.tick === interruption.tick,
    )
    const freeze = (name, mark, key, value) => {
      const probe = { ...mark }
      const sample = {
        ...ctx,
        story: { ...story, causes: story.causes.with(story.causes.indexOf(mark), probe) },
      }
      deny(() => tombDoors(sample, stage, spec), name, probe, key, value)
    }
    if (r.engine === 'game') {
      const lock = marks.find((c) => c.phase === 'auto-explore-start')
      freeze('auto batch during combat', lock, 'phase', 'auto-batch-start')
      deny(
        doors,
        'missing combat owner',
        stage,
        'fights',
        stage.fights.filter((f) => f !== interruption),
      )
    } else {
      const resume = marks.find(
        (c) =>
          ['wait-resume', 'gate-ready'].includes(c.phase) &&
          c.occurrence.self?.entity === `e${cut.id}`,
      )
      assert(resume)
      const gate = resume.phase === 'gate-ready'
      const key = gate ? 'gateId' : 'waitId'
      freeze('resumed unrelated door wait', resume, key, -1)
      freeze(
        'missing wait pause',
        marks.find(
          (c) => c.phase === (gate ? 'gate-wait' : 'wait-pause') && c[key] === resume[key],
        ),
        'phase',
        'wait-end',
      )
    }
  }
  const id = `e${sw.id}`
  const leaf = rows.find((q) => q.lit && sprite(q, id)?.frame === 2)
  deny(doors, 'skipped a moving door frame', sprite(leaf, id), 'frame', 3)
  const enemy = spec === tomb ? 'e1307' : 'e1304'
  const approach = rows.find((q) => q.lit && sprite(q, enemy))
  const actor = sprite(approach, enemy)
  deny(chase, 'unearned pursuer contact', actor, 'position', [
    actor.position[0] + 8,
    actor.position[1] + 4,
  ])
  const lift = rows.find((q) => q.lit && !q.fading && sprite(q)?.frame % 3 === 2)
  const flip = lift.cast.map((a) => (a.id.startsWith('party') ? { ...a, frame: a.frame - 1 } : a))
  deny(gait, 'same opposite foot for the whole party', lift, 'cast', flip)
  deny(gait, 'wrong restored facing', sprite(reloaded[0]), 'frame', spec === tomb ? 6 : 0)
  if (spec === tomb) {
    const hook = source.raw.objects.find((q) => q.objectIndex === 436)
    deny(admit, 'suppressed first-of-kind hook', hook, 'scriptOnTurnStart', 0)
    const opened = recording.events.find((e) => e.kind === 'sfx-start' && e.asset === 245)
    const shortened = { ...opened }
    const clip = {
      ...ctx,
      recording: {
        ...recording,
        events: recording.events.with(recording.events.indexOf(opened), shortened),
      },
    }
    deny(
      () => inspectTombEvidence(clip, source, spec),
      'truncated opening sound',
      shortened,
      'frames',
      opened.frames - 1,
    )
  } else {
    const mid = reloaded.find((q) => q.lit && sprite(q, 'e1302')?.frame === 3)
    deny(doors, 'general frozen while rising', sprite(mid, 'e1302'), 'frame', 2)
    const last = reloaded.at(-1)
    const typing = reloaded.find((q) => q.marks.length && !q.dialogueWait)
    deny(doors, 'early challenge cursor', typing, 'marks', [
      ...typing.marks,
      ['cursor', 0, 252, 26],
    ])
    if (last.dialogueWait) deny(doors, 'lost challenge cursor', last, 'marks', [last.marks[0]])
    deny(doors, 'misplaced first challenge glyph', last, 'marks', [last.marks[0].with(3, 126)])
  }
  assert.deepEqual(verify(), clean[index])
}
console.log(JSON.stringify({ fragment, status: 'passed', results }))
