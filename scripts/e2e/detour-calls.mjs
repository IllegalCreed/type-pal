import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { runOrder } from './mountain-dialogue.mjs'
import { compact } from './story-world-frames.mjs'
import { battles } from './tower-fights.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, k) => k + lo)
// Completed onEnter scripts in s158 and s154 leave a single Game end
// instruction on re-entry. Reforge has already retired those two hooks.
const entries = {
  s158: [23278, 23278],
  s161: [22374, 22376],
  s148: [22385, 22387],
  s154: [23508, 23509],
  s168: [22391, 22392],
  s145: [22593, 22594],
}
function enter(route, destination, prior) {
  if (!entries[destination]) return
  const [first, last] =
    destination === 's154' && prior === '139' ? [23510, 23510] : entries[destination]
  route.push({
    scene: destination,
    owner: null,
    first,
    ips: range(first, last),
    kind: 'arrival',
    gameOnly: first === last || destination === 's168',
  })
}

function program(v) {
  const { first, last, item, decline } = v
  if (!v.remove && (item || v.money))
    return [first, ...range(36505, 36508), ...range(first + 1, last)]
  if (decline) return [...range(first, last), 23511]
  return range(first, last)
}
function itemPlan(spec, game) {
  const {
    item,
    exit,
    start: { scene },
  } = spec
  if (!game) return exit ? [{ scene, owner: null, first: 22655, kind: 'orb' }] : []
  const ips =
    item === '290'
      ? range(39753, 39756)
      : [
          39805,
          39663,
          39664,
          ...(exit ? [...range(22655, 22658), ...range(39665, 39667)] : range(38780, 38782)),
        ]
  const calls = [{ scene, owner: null, first: ips[0], ips, kind: 'item' }]
  if (exit) enter(calls, 's158', spec.parent)
  return calls
}

export function detourPlan(spec, contacts, game, catalogue = battles) {
  const plan = [],
    triggers = []
  const launch = (scene, n, ip, at) =>
    triggers.push([scene, `e${n}`, [...at, 0], ...(game ? [ip] : [])])
  if (spec.item) return { plan: itemPlan(spec, game), triggers }
  let count = 0
  for (const [i, row] of spec.rows.entries()) {
    const { owner, ip, foot, end } = row
    const scene = foot.scene
    const engine = game ? 'game' : 'reforge'
    const steps = fixedRoutePlan(engine, spec.walks[i]).steps
    const limit = count + steps.length
    for (const [n, step] of contacts) {
      if (step <= count || step > limit) continue
      const {
        kind,
        row: [s, , first],
      } = catalogue[n]
      assert.equal(`s${s}`, scene)
      launch(scene, n, first, continuousGrid(steps[step - count - 1].to, engine))
      const activation = { scene, owner: n, first, kind: 'fight' }
      if (game)
        plan.push(
          { ...activation, ips: [first] },
          { ...activation, first: first + 1, ips: [first + 1, ...range(41127, 41129)] },
        )
      else if (kind === 'touch') plan.push(activation)
    }
    count = limit
    if (row.how === 'touch') {
      launch(scene, owner, ip, foot.position)
      plan.push({
        scene,
        owner,
        first: ip,
        ips: range(ip, ip + 3),
        kind: 'door',
        ...(owner === 2645 && { behavior: 'legacy-001', stage: 'after-checkpoint' }),
      })
      enter(plan, end.scene, spec.parent)
    }
    for (const v of spec.visits.filter((v) => v.leg === i)) {
      launch(scene, owner, v.first, foot.position)
      plan.push({ ...v, ips: program(v), kind: 'visit' })
    }
  }
  assert.equal(triggers.filter(([, id]) => catalogue[Number(id.slice(1))]).length, contacts.length)
  return { plan: plan.filter((t) => game || !t.gameOnly), triggers }
}

function flow(chain, source, t, ops, catalogue) {
  const { scene, owner, kind, behavior = 'default', stage = 'initial' } = t
  if (kind === 'visit' || kind === 'door') {
    reforgeRun(
      chain,
      source,
      scene,
      `e${owner}`,
      behavior,
      stage,
      t.decline ? { yes: false, delta: 0 } : t.money ? { delta: t.money } : undefined,
    )
    return
  }
  const def = source.definitions[scene]
  const finish = chain.find((c) => c.phase === 'run-ended')
  assert.deepEqual([finish?.resolved, finish?.aborted], [true, false])
  if (kind === 'fight') {
    const body = def.entities.find((e) => e.id === `e${owner}`).behaviors.trigger.default.flow
      .stages[0].body
    const [entry, ...tail] = ops.map((c) => c.occurrence.command)
    assert.equal(entry.kind, 'startBattle')
    assert.equal(body[0].enemyTeamId, `team-${catalogue[owner].row[3]}`)
    assert.equal(entry.request.enemyTeamId, body[0].enemyTeamId)
    assert.deepEqual(
      tail.map((q) => q.command ?? q),
      body.slice(1),
    )
    return
  }
  const channel = kind === 'orb' ? 'onTeleport' : 'onEnter'
  assert.equal(chain.find((a) => a.phase === 'run-started').author.slot, channel)
  const gate = def.hooks[channel].variants.default.flow.stages[0]
  assert.deepEqual(
    ops.map((c) => c.occurrence.command.command ?? c.occurrence.command),
    [...(gate.entry?.prepare ?? []), ...gate.body],
  )
}

// End is entered twice for the empty-chest notice. Compacting the IP
// list alone would also accept a lost confirmation or a third execution.
function emptyChest(chain, ops) {
  const [, text, wait, end] = ops
  assert.deepEqual(
    ops.map((q) => q.ip),
    [36509, 36510, 36511, 36511],
  )
  const confirmations = chain.filter((q) => q.phase === 'dialog-input' && q.result === 'dialog-end')
  assert.equal(confirmations.length, 1)
  const [done] = confirmations
  assert.deepEqual(
    [done.occurrence, done.ip, done.sceneVisit, done.dialogPhase, done.text],
    [wait.occurrence, wait.ip, wait.sceneVisit, 'waiting-end-key', text.command.text],
  )
  assert(wait.order < done.order && done.order < end.order)
  assert(wait.tick < end.tick && done.tick === end.tick)
  assert.notEqual(wait.occurrence.id, end.occurrence.id)
}

export function detourCalls(ctx, source, battle, catalogue = battles) {
  const { r, recording, story } = ctx
  const game = r.engine === 'game'
  const { plan, triggers } = detourPlan(source.spec, battle.contacts, game, catalogue)
  const touched = recording.events.filter((q) => q.kind === 'scene-route-trigger')
  assert.deepEqual(
    touched.map((e) => [e.scene, e.owner, e.position, ...(game ? [e.ip] : [])]),
    triggers,
  )
  const runs = runOrder(
    ctx,
    plan.map((t) => [t.scene, t.owner, t.first, t.behavior, t.stage]),
  )
  const receipts = []
  const spans = runs.map((run, i) => {
    const t = plan[i],
      { scene, first, owner, kind } = t
    const chain = story.causes.filter((c) => c.runId === run.runId)
    const ops = chain.filter((c) => c.phase === 'command')
    assert(ops.length)
    if (game) {
      if (kind === 'visit' && first === 36509) emptyChest(chain, ops)
      assert.deepEqual(compact(ops.map((c) => c.ip)), t.ips, `command path L${first}`)
      for (const q of ops)
        assert.deepEqual([q.actor, q.channel, q.command], [owner, 'trigger', source.commands[q.ip]])
    } else flow(chain, source, t, ops, catalogue)
    const start = ops[0].atMs
    const stop = game ? ops.at(-1).atMs : chain.find((c) => c.phase === 'run-ended').atMs
    if (kind === 'visit') {
      const actual = touched.filter((e) => e.owner === `e${owner}`)
      const trigger = actual[receipts.filter((p) => p.owner === owner).length]
      assert(trigger.atMs <= start)
      const prompt = ops.find((q) =>
        game ? q.ip === 23518 : q.occurrence.command.kind === 'confirm',
      )
      const grants = ops.filter((q) =>
        game
          ? q.command.op === 'giveItem' || q.command.opcode === 30
          : ['giveItem', 'giveMoney'].includes(q.occurrence.command.command?.kind),
      )
      assert.equal(Boolean(prompt), Boolean(t.decline))
      assert.equal(grants.length, Number(Boolean(t.item || t.money)))
      const [grant] = grants
      if (t.money) {
        assert.equal(
          game ? grant.command.operands[0] : grant.occurrence.command.command.delta,
          t.money,
        )
      } else if (grant) {
        const command = game ? grant.command : grant.occurrence.command.command
        assert.deepEqual(
          [String(command.itemId), command.count || 1],
          [String(t.item), t.count ?? 1],
        )
      }
      receipts.push({
        id: t.id,
        owner,
        start,
        stop,
        trigger: trigger.atMs,
        prompt: prompt?.atMs,
        grant: grant?.atMs,
      })
    }
    return { scene, first, owner, start, stop, commands: ops.length }
  })
  return { spans, receipts }
}
