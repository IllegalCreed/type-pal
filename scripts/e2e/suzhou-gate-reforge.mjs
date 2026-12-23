import assert from 'node:assert/strict'
import { checkInteractiveWaits } from './suzhou-dialogue-ink.mjs'

const command = (c) => c.occurrence.command.command ?? c.occurrence.command
const events = (trace, run, phase) =>
  trace.filter((c) => c.runId === run.runId && c.phase === phase)
const gate = { scene: 's047', entity: 'e757' }

function keyUse({ causes, events: changes }, { items, definitions }, key, door) {
  const { use } = items.find((v) => v.id === '289')
  const spec = use.effects[0].script.body
  const item = events(causes, key, 'command')
  const check = { kind: 'not', cond: { kind: 'facingEntity', target: gate, range: 1 } }
  assert.deepEqual(
    [use.target, use.consuming, spec[0].kind, spec[0].cond],
    ['scene', false, 'branch', check],
  )
  assert.deepEqual([command(item[0]).kind, command(item[0]).cond], ['branch', check])
  assert.deepEqual(item.slice(1).map(command), spec.slice(1))
  const selection = { kind: 'use', value: door.author.behavior }
  assert.deepEqual(spec.slice(1), [
    { kind: 'selectEntityBehavior', channel: 'trigger', selection, target: gate },
    { kind: 'loseItem', itemId: '289' },
    { kind: 'runEntityTrigger', target: gate },
  ])
  const [bridge] = events(causes, key, 'call-started')
  const [back] = events(causes, key, 'call-ended')
  assert.deepEqual(
    causes
      .filter((c) => c.phase === 'call-started' || c.phase === 'call-ended')
      .map((c) => [c.phase, c.target, c.bridgeId, c.occurrence.id]),
    ['call-started', 'call-ended'].map((phase) => [
      phase,
      gate,
      door.callId,
      item[3].occurrence.id,
    ]),
  )
  assert.deepEqual(
    [door.parentRunId, door.activityId, door.parentOccurrence, door.self],
    [key.runId, key.activityId, item[3].occurrence.id, gate],
  )
  assert(
    bridge.order < door.order &&
      events(causes, door, 'run-ended')[0].order < back.order &&
      back.order < events(causes, key, 'run-ended')[0].order,
  )

  const entity = definitions.s047.entities.find((e) => e.id === 'e757')
  const stage = entity.behaviors.trigger[door.author.behavior].flow.stages[0]
  const body = events(causes, door, 'command')
  assert.deepEqual(body.map(command), stage.body)
  const stateAt = (c, id = 'e757') =>
    changes.findLast((e) => e.kind === 'actor' && e.id === id && e.order < c.order).state
  const user = stateAt(key, 'party')
  const locked = stateAt(key)
  assert.deepEqual(
    [user.position, user.facing, locked.position, locked.state],
    [[77, 47, 0], 'left', [76, 47, 0], 2],
  )
  assert.deepEqual(stateAt(item[2]).behavior.trigger.selection, selection)
  assert.deepEqual(stateAt(body[1]).behavior.triggerActivation, { kind: 'disabled' })
  assert.equal(stateAt(body[2]).state, 1)
  const opened = stateAt(back)
  assert.deepEqual([opened.position, opened.behavior.page, opened.state], [[76, 47, 0], 'open', 1])
  assert.deepEqual(
    body.filter((e) => command(e).kind === 'setEntityFrame').map((c) => command(c).frame),
    [1, 2, 3],
  )
  assert.deepEqual(
    body.filter((e) => command(e).kind === 'playSound').map((c) => command(c).asset),
    ['sound.pal.155'],
  )
}

function dialogueEvents(causes, groups, keys, runs) {
  const filtered = (source) => causes.filter((c) => c.phase === 'dialogue' && c.source === source)
  const opens = filtered('open'),
    next = filtered('advance'),
    closes = filtered('close')
  assert.deepEqual([opens.length, next.length, closes.length], [11, 11, 10])
  const ids = groups.map((g) => g.rows.map((x) => x.id))
  const slots = (xs) => xs.map((v) => v.pageTextIds)
  for (const [i, open] of opens.entries()) {
    const run = runs[i < 2 ? 0 : i < 4 ? 1 : i === 4 ? 2 : 6]
    const group = groups[i],
      response = next[i]
    const kept = i === 10 ? [ids[9]] : []
    const expected = [ids[i], ...kept]
    assert.deepEqual(
      [open.runId, open.activityId, open.after.slot, open.after.speaker, open.after.pageText],
      [
        run.runId,
        run.activityId,
        group.slot,
        group.speaker ? `spk.${group.speaker}` : null,
        group.rows.map((v) => v.text).join('\n'),
      ],
    )
    assert.deepEqual([slots(open.beforeSlots), slots(open.afterSlots)], [kept, expected])
    assert.deepEqual(
      [response.runId, response.occurrence.id, response.before.phase, response.before.instance],
      [run.runId, open.occurrence.id, 'waiting-input', open.after.instance],
    )
    assert.deepEqual(
      [slots(response.beforeSlots), slots(response.afterSlots)],
      [expected, i === 4 ? [] : expected],
    )
    assert.deepEqual(
      open.afterSlots.map((s) => [s.slot, s.active]),
      i === 10
        ? [
            ['bottom', true],
            ['top', false],
          ]
        : [[group.slot, true]],
    )
    assert(response.beforeSlots[0].active && response.afterSlots.every((s) => !s.active))
    assert(response.atMs >= keys[i].atMs && response.atMs - keys[i].atMs < 100)
    if (i === 9) continue
    const close = closes[i === 10 ? 9 : i]
    assert.deepEqual(
      [close.runId, close.occurrence.id, slots(close.beforeSlots), slots(close.afterSlots)],
      [run.runId, open.occurrence.id, expected, []],
    )
    if (i === 4) {
      assert(open.order < close.order && close.order < response.order)
      continue
    }
    assert(response.order < close.order && (!opens[i + 1] || close.order < opens[i + 1].order))
    const requests = causes.filter(
      (q) =>
        q.phase === 'dialogue-clear-request' && q.order > response.order && q.order < close.order,
    )
    assert.equal(requests.length, 1, `incomplete or duplicate clear of ${ids[i][0]}`)
    const [request] = requests
    if ([1, 3, 10].includes(i))
      assert.deepEqual([request.source, request.signalActivityId], ['script-end', run.activityId])
    else
      assert.deepEqual(
        [request.source, request.runId, command(request).kind],
        ['clearDialog', run.runId, 'clearDialog'],
      )
  }
}

// Match every dispatched timeline leaf to its authored path, including the
// fade that runs concurrently and completes after later actor commands.
function checkTimeline(causes, timeline, shade, reveal) {
  const trace = causes.filter(
    (e) => e.runId === timeline.runId && e.occurrence?.path[2] === 'tracks',
  )
  const expected = command(timeline).cues.flatMap((c) =>
    c.body.map((leaf, i) => [
      [...timeline.occurrence.path, 'tracks', c.track, 'cues', c.cue, 'body', i],
      leaf,
    ]),
  )
  const commands = trace.filter((e) => e.phase === 'command')
  assert.deepEqual(
    commands.map(({ occurrence: o }) => [o.path, o.command]),
    expected,
  )
  const owners = new Map(commands.map((e) => [e.occurrence.id, e]))
  assert.equal(owners.size, expected.length)
  for (const event of trace.filter((e) => e.phase === 'leaf-completed')) {
    const start = owners.get(event.occurrence.id)
    assert(start && start.order < event.order)
    assert.deepEqual(event.occurrence, start.occurrence)
    owners.delete(event.occurrence.id)
  }
  assert.equal(owners.size, 0, 'incomplete timeline')
  const fades = commands.filter((c) => command(c).kind === 'fade')
  assert.equal(fades.length, 1)
  const [fade] = fades
  assert.deepEqual(fade.clock, shade)
  const bound = trace.filter((e) => e.occurrence.id === fade.occurrence.id)
  const samples = bound.filter((e) => e.phase.startsWith('presentation-'))
  const start = samples[0],
    end = samples.at(-1)
  assert.equal(start.phase, 'presentation-start')
  assert.equal(end.phase, 'presentation-end')
  assert.deepEqual(start.presentation, { kind: 'fade', from: 0, to: 1, start: shade.now, ms: 1600 })
  assert.deepEqual(end.presentation, { error: null, value: 1 })
  assert(samples.length > 2 && samples.every((e) => e.effectId === start.effectId))
  assert.deepEqual(start.clock, shade)
  assert.deepEqual(
    samples.slice(1, -1).map((e) => e.clock.frameId),
    Array.from({ length: end.clock.frameId - shade.frameId }, (_, i) => shade.frameId + i),
    'missing or duplicate curtain draw',
  )
  for (const e of samples.slice(1, -1)) {
    const { value, color, now } = e.presentation
    assert.equal(e.phase, 'presentation-draw')
    assert.equal(color, 'black')
    assert.equal(e.clock.now, now)
    assert(Math.abs(value - (now - shade.now) / 1600) < 1e-9)
  }
  assert.equal(bound.at(-1).phase, 'leaf-completed')
  assert(end.order < bound.at(-1).order && bound.at(-1).order < reveal.order)
  // main.fade waits one render after the opacity reaches one. Prove
  // that wait belongs to the fade, even if actors moved in the meantime.
  const [pause, resume, complete] = bound.slice(-3)
  assert.deepEqual(
    [pause.phase, pause.ms, resume.phase, resume.waitId],
    ['wait-start', 0, 'wait-end', pause.waitId],
  )
  assert(end.order < pause.order && pause.order < resume.order && resume.order < complete.order)
  assert.deepEqual(pause.clock, end.clock)
  assert.equal(resume.clock.frameId, end.clock.frameId + 1)
  assert.deepEqual(complete.clock, resume.clock)
  return { end, complete }
}

function departure(causes, exit, forest, source) {
  const [load] = events(causes, exit, 'command').map(command)
  assert.deepEqual(
    [load.kind, load.scene, load.transition.outMs, load.transition.inMs],
    ['loadScene', 's048', 600, 600],
  )
  const stage = source.definitions.s048.hooks.onEnter.variants.default.flow.stages[0]
  assert.deepEqual(stage.entry.reveal, { kind: 'fade', outMs: 600, inMs: 600 })
  assert.equal(stage.next.kind, 'complete')
  const flow = events(causes, forest, 'command')
  const prepare = flow.filter((c) => c.occurrence.path[1] === 'entry')
  assert.deepEqual(prepare.map(command), stage.entry.prepare)
  assert.deepEqual(
    prepare.map((c) => command(c).kind),
    ['playMusic', 'teleportParty', 'setPartyFacing', 'setAmbience'],
  )
  const body = flow.filter((c) => c.occurrence.path.length === 2)
  assert.deepEqual(
    body.map((c) => command(c).kind),
    stage.body.map((c) => c.kind),
  )
  const timeline = body.find((c) => command(c).kind === 'sceneTimeline')
  const curtains = command(timeline).cues.filter((q) => q.fade)
  assert.equal(curtains.length, 1)
  const [curtain] = curtains
  assert.deepEqual(
    [curtain.atMs, curtain.body.map((it) => it.command)],
    [3000, [{ kind: 'fade', dir: 'out', ms: 1600 }]],
  )
  const hide = body.filter((c) => command(c).kind === 'setEntityState')
  assert.deepEqual(
    hide.map(command),
    Array.from({ length: 5 }, (_, i) => ({
      kind: 'setEntityState',
      state: 0,
      target: { scene: 's048', entity: `e${790 + i}` },
    })),
  )
  const [rise] = body.filter((c) => command(c).kind === 'fade')
  assert.deepEqual(command(rise), { kind: 'fade', dir: 'in', ms: 600 })
  assert(hide.every((e) => e.clock.frameId === rise.clock.frameId && e.order < rise.order))
  // Preserve the complete 30-beat walk and 16-beat visual overlap.
  // Both the last actor cue and the fade must finish before the reveal.
  const finish = curtain.atMs + curtain.body[0].command.ms
  assert.equal(command(timeline).cues.at(-1).atMs, finish, 'wrong last departure beat')
  const eligible = (atMs) =>
    causes.find((c) => c.phase === 'clock' && c.order > timeline.order && c.clock.now >= atMs).clock
  const shade = eligible(timeline.clock.now + curtain.atMs)
  const { end, complete } = checkTimeline(causes, timeline, shade, rise)
  assert.deepEqual(end.clock, eligible(shade.now + curtain.body[0].command.ms))
  const wake = eligible(Math.max(timeline.clock.now + finish, complete.clock.now))
  assert.deepEqual(rise.clock, wake, 'late or early removal of the girls')
}

export function gateReforge({ story }, source, keys) {
  const { causes } = story
  const starts = causes.filter((c) => c.phase === 'run-started' && c.timing === 'interactive')
  const [hui, yu, lock, key, door, exit, forest] = starts
  assert.equal(starts.length, 7)
  assert.deepEqual(
    [hui, yu, lock, door, exit].map(({ author: a }) => [a.scene, a.entity, a.channel, a.behavior]),
    ['e769', 'e768', 'e757', 'e757', 'e758'].map((id, i) => [
      's047',
      id,
      'trigger',
      i === 3 ? 'c8-602d89c238c1' : 'default',
    ]),
  )
  assert.deepEqual(key.author, { kind: 'item-private', item: '289', script: 'use' })
  assert.deepEqual(
    [forest.author.scene, forest.author.slot, forest.author.hook],
    ['s048', 'onEnter', 'default'],
  )
  for (const run of starts)
    assert.deepEqual(
      events(causes, run, 'run-ended').map((e) => [e.aborted, e.resolved]),
      [[false, true]],
    )
  keyUse(story, source, key, door)
  dialogueEvents(causes, source.groups, keys, starts)
  checkInteractiveWaits(story, [
    [hui, [1]],
    [door, [2, 2]],
    [forest, [1, 1, 1]],
  ])
  departure(causes, exit, forest, source)
  const end = causes.findLast(
    (c) => c.runId === forest.runId && c.phase === 'dialogue' && c.source === 'close',
  )
  assert(end.order > events(causes, forest, 'run-ended')[0].order)
  return { starts, end }
}
