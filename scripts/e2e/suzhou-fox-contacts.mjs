import assert from 'node:assert/strict'
import { deadline, runners } from './suzhou-fox-flights.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { interactionClock, streetTriggers } from './suzhou-street-receipts.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { leader } from './suzhou-world-draws.mjs'

const scene = 's047'
const fox = 'e760'
const maid = 'e761'
const body = (c) => c.occurrence.command.command ?? c.occurrence.command

// Search uses the saved second trigger, while a win resumes Game at
// L_9553 as a new invocation. Reforge keeps the original runner.
export function foxInteractions({ game, story }) {
  const runs = [...streetTriggers(story, game)]
  const ids = ['e671', 'e670', ...runners, maid, fox]
  assert.deepEqual(
    runs.map((r) => r.id),
    game ? [...ids, fox] : ids,
    'unexpected estate trigger',
  )
  if (game)
    assert.deepEqual(
      [runs[0].trigger.ip, runs[1].trigger.ip, runs.at(-1).trigger.ip],
      [9495, 9185, 9553],
    )
  const contact = new Map()
  const interval = interactionClock(story, game)
  for (const { id, trigger } of runs) {
    if (id === 'e670' || contact.has(id)) continue
    const { start, stop } = interval(trigger, id)
    const calls = story.causes.filter((c) => c.phase === 'command' && c.runId === trigger.runId)
    contact.set(id, { id, trigger, start, release: stop, calls })
  }
  return contact
}

// Unlike a regular encounter, the fox disappears on the last accepted
// confirmation. Neither engine submits an intermediate world portrait.
export function foxBattle({ game, story, commands }, rows, recording, contact) {
  const entry = rows.findIndex((row) => row.effects.battle)
  const exit = rows.findIndex((row, i) => i > entry && !row.effects.battle)
  assert(
    entry > 0 && exit > entry && !rows.slice(exit).some((row) => row.effects.battle),
    'missing single fox battle',
  )
  const before = rows[entry - 1],
    back = rows[exit],
    prior = rows[exit - 1]
  const { calls, start, release } = contact.get(fox)
  const index = game ? calls.length - 1 : calls.findIndex((c) => body(c).kind === 'startBattle')
  const hide = calls[index - (game ? 3 : 1)]
  const launch = calls[index]
  const raw = script(commands)
  assert.deepEqual(raw(9549, 0x49), [-1, 0, 0])
  const [team] = raw(9552, 7)
  if (game) {
    assert.deepEqual(
      calls.slice(-5).map((c) => c.ip),
      [9549, 9549, 9550, 9551, 9552],
      'fox launch',
    )
    assert(calls.at(-5).dialogue && !hide.dialogue, 'fox confirmation')
    for (const call of calls.slice(-5)) assert.deepEqual(call.command, commands[call.ip])
  } else {
    assert.deepEqual(body(hide), {
      kind: 'setEntityState',
      state: 0,
      target: { scene, entity: fox },
    })
    assert.deepEqual(
      [body(launch).kind, body(launch).request.enemyTeamId],
      ['startBattle', `team-${team}`],
    )
  }
  const changed = story.events.filter(
    (e) => e.kind === 'actor' && e.id === fox && e.before?.visible && !e.state.visible,
  )
  assert.equal(changed.length, 1, 'fox disappearance')
  const [change] = changed
  assert.deepEqual([change.before.state, change.state.state], [2, 0], 'fox state')
  assert(
    hide.order < change.order &&
      change.order < launch.order &&
      hide.tick === launch.tick &&
      change.tick === launch.tick,
    'fox disappears outside launch',
  )
  const events = recording.events.filter((e) => ['prepared', 'battle-finished'].includes(e.kind))
  assert.deepEqual(
    events.map((e) => e.kind),
    ['prepared', 'battle-finished'],
    'fox encounter',
  )
  const [ready, won] = events
  assert.equal(won.result, game ? 'won' : 'victory', 'fox victory')
  assert(
    before.lit &&
      before.slots.length &&
      back.lit &&
      !back.fading &&
      !prior.painted &&
      !prior.world &&
      !rows[entry].painted &&
      !rows[entry].world,
    'fox handoff',
  )
  assert(
    start.order < hide.order &&
      before.atMs <= hide.atMs &&
      launch.atMs <= rows[entry].atMs &&
      launch.atMs <= ready.atMs &&
      ready.atMs < won.atMs &&
      prior.atMs <= won.atMs &&
      won.atMs <= back.atMs &&
      back.atMs < release.atMs &&
      release.atMs <= rows.at(-1).atMs,
    'fox ownership',
  )
  return { entry, exit, before, back, change, release }
}

export function meetFoxActor(config, views, contact) {
  const { game, scenes, commands } = config
  const { id, start, trigger, calls } = contact
  const actor = scenes[scene].eventObjects.find((e) => id === `e${e.id}`)
  const ip = Number(actor.triggerLabel.slice(2))
  const { x, y, triggerMode } = actor
  const landing = views.find(({ row }) => {
    const [px, py] = leader(row).position
    return Math.abs(px - x) + 2 * Math.abs(py - y) < (triggerMode - 4) * 32 + 16
  })
  assert(landing, `missing landing ${id}`)
  const [px, py] = leader(landing.row).position
  // PAL interaction ties differ from walking ties, e.g. the horizontal
  // approach to e761 looks left, then L_9419 turns the maid to the right.
  const dir = px > x ? (py > y ? 3 : 2) : py > y ? 0 : 1
  const tick = landing.pass.tick
  let scan
  if (game) {
    assert.deepEqual(
      [start.tick, trigger.tick, trigger.ip],
      [tick + 1, tick + 2, ip],
      `approach ${id}`,
    )
    scan = start.order
    if (id !== fox) {
      const lead = calls.slice(0, id === maid ? 4 : 3)
      for (const [i, c] of lead.entries())
        assert.deepEqual([c.tick, c.ip, c.command], [trigger.tick, ip + i, commands[ip + i]], id)
    }
  } else if (id !== fox) {
    const target = { scene, entity: id },
      wait = { kind: 'wait', ms: 100 }
    assert.deepEqual(
      calls.slice(0, 3).map(body),
      [wait, { kind: 'faceEntityToParty', target }, wait],
      `approach ${id}`,
    )
    assert.deepEqual(
      [start.tick, calls[0].tick, calls[1].tick],
      [tick, tick, tick + 1],
      `touch beat ${id}`,
    )
    deadline(config.story, calls[2], calls[3])
    scan = calls[1].order
    if (id !== maid) {
      assert.deepEqual(
        calls.slice(3).map(body),
        [
          { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
          {
            kind: 'selectEntityBehavior',
            target,
            channel: 'auto',
            selection: { kind: 'use', value: ip === 9600 ? 'legacy-002' : 'legacy-001' },
          },
        ],
        `wrong flight ${id}`,
      )
    }
  } else scan = start.order
  Object.assign(contact, { game, actor, landing, scan, dir })
}

function plea(config, views, contact) {
  const { actor, calls, scan, dir, id } = contact
  const raw = script(config.commands)
  const [self, dx, dy] = raw(9418, 0x7d)
  const [facing, pose] = raw(9419, 0xf)
  assert.deepEqual([self, dx, dy, facing, pose], [-1, -16, -8, 3, 0])
  let move
  if (config.game) {
    move = calls[1]
    assert.equal(calls[4].tick, move.tick + 1, 'maid redraw')
  } else {
    const target = { scene, entity: id }
    assert.deepEqual(
      calls.slice(3, 9).map(body),
      [
        {
          kind: 'setEntityTriggerActivation',
          target,
          selection: { kind: 'use', value: { on: 'interact', range: 2 } },
        },
        { kind: 'nudgeEntity', target, dx, dy },
        { kind: 'setEntityFacing', target, facing: 'right' },
        { kind: 'setEntityFrame', target, frame: 0 },
        { kind: 'clearDialog' },
        { kind: 'wait', ms: 100 },
      ],
      'maid instruction',
    )
    move = calls[4]
    deadline(config.story, calls[8], calls[9])
  }
  const before = [actor.x, actor.y],
    after = [actor.x + dx, actor.y + dy]
  const stages = [
    [before, actor.direction],
    [before, dir],
    [after, facing],
  ]
  const first = []
  for (const v of views) {
    const i = v.pass.order < scan ? 0 : v.pass.order < move.order ? 1 : 2
    const [pos, heading] = stages[i]
    if (checkPose(v, config.game, id, pos, heading, 3 * heading)) first[i] ??= v.row.id
  }
  assert(first[0] < first[1] && first[1] < first[2], 'maid visible turn')
  return { stages, first }
}

export function foxContacts(config, views, contacts) {
  const points = {}
  for (const id of [...runners, maid, fox]) {
    const c = contacts.get(id)
    meetFoxActor(config, views, c)
    points[id] = leader(c.landing.row).position
  }
  return { points, plea: plea(config, views, contacts.get(maid)) }
}
