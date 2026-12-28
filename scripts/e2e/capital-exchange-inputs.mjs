import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { verifyItemGrid } from './suzhou-item-grid.mjs'

const song = 'c8-33211f0dd717'
const basket = 'c8-b88cfe32b808'
const hui = 'c8-bbe7bfb24978'
const de = 'c8-111ec5fb644a'
const xiang = 'c8-52f500a4f853'
const front = ['s114', null, 15737]
const street = ['s100', null, 17886, 'default', 'legacy-002']
const house = [48, -4, 0],
  sentry = [33, -1, 0],
  maid = [70, -10, 0],
  other = [33, 12, 0]
const plans = {
  '099': {
    calls: [
      ['s100', 1820, 15887],
      ['s137', 2332, 16524],
      ['s137', 2332, 16538, song, 'stage-1'],
      ['s137', 2332, 16624, song, 'stage-2'],
      ['s137', 2335, 38454],
      ['s137', 2331, 15891],
      street,
      ['s100', 1817, 19833],
      ['s100', 1817, 19852, 'default', 'legacy-002'],
    ],
    at: [[50, 5, 0], house, house, house, [49, 4, 0], [54, 19, 0], null, sentry, sentry],
    input: [
      ['ask-song', 2, 2332],
      ['return-parcel', 0],
      ['song-history', 14],
      ['song-inscription', 2],
      ['song-reply', 1, 2332],
      ['silver-needle', 0, 2335],
      ['ask-hui', 0, 1817, 'take-letter'],
      ['hui-request', 1],
      ['hui-secret', 1],
      ['hui-reply', 1, 1817],
    ],
    deliveries: [['return-parcel', '271', 2, [39715, 39718, 39719, 39720, 39721], true]],
  },
  100: {
    calls: [
      ['s100', 1809, 15665],
      front,
      ['s114', 2122, 15657],
      ['s118', null, 17194],
      ['s118', 2165, 19873],
      ['s118', 2165, 19879, basket, 'stage-1'],
      ['s118', 2165, 19908, basket, 'stage-2'],
    ],
    at: [[30, 5, 0], null, [105, 27, 0], null, maid, maid, maid],
    input: [
      ['aunt-welcome', 26],
      ['xiang-greeting', 1, 2165],
      ['give-letter', 0],
      ['xiang-read', 1, null, 'accept-jade'],
      ['xiang-request', 3],
      ['xiang-basket', 2, 2165],
    ],
    deliveries: [['give-letter', '287', 5, [39722, 39723, 39724, 39725], true]],
  },
  101: {
    calls: [
      ['s118', 2162, 15653],
      front,
      ['s114', 2123, 15661],
      street,
      ['s100', 1817, 19923, hui, 'stage-1'],
      ['s100', 1817, 19938, hui, 'stage-2'],
      ['s100', 1814, 19801],
      ['s100', 1814, 19942, de, 'stage-1'],
      ['s100', 1814, 19962, de, 'stage-2'],
      ['s100', 1809, 15665],
      front,
      ['s114', 2122, 15657],
      ['s118', null, 17327, 'default', 'legacy-002'],
      ['s118', 2165, 19966, xiang, 'stage-1'],
      ['s118', 2165, 19976, xiang, 'stage-2'],
    ],
    at: [
      [77, 5, 0],
      null,
      [128, 26, 0],
      null,
      sentry,
      sentry,
      other,
      other,
      other,
      [30, 6, 0],
      null,
      [105, 27, 0],
      null,
      maid,
      maid,
    ],
    input: [
      ['hui-denies', 3],
      ['hui-denies-reply', 1, 1817],
      ['de-greeting', 1, 1814],
      ['de-admits', 3],
      ['de-admits-reply', 1, 1814],
      ['xiang-response', 2, 2165],
      ['xiang-reply', 1, 2165],
    ],
    deliveries: [
      ['hui-denies', '288', 4, [39742, 39743, 39744], false],
      ['de-admits', '288', 7, [39742, 39745, 39746, 39747, 39748], true],
    ],
  },
}

// Each item launches its own trigger. The first pendant recipient does
// not consume it. Bind both native menus independently to the same stock.
function transfer(ctx, source, items, menu, delivery, plan, call, launch, reply) {
  const { commands } = source
  const [id, item, , ips, charge] = plan
  const [scene, owner, ip, variant] = call
  const target = { scene, entity: `e${owner}` }
  const { r, story } = ctx
  const game = r.engine === 'game'
  assert.deepEqual([delivery.id, delivery.owner, delivery.item], [id, owner, item])
  const use = items.find((q) => q.id === Number(item))
  assert.deepEqual(
    [use.scriptOnUse, use.flags.usable, use.flags.applyToAll, use.flags.consuming],
    [ips[0], true, true, false],
  )
  const selected = source.items.find((q) => q.id === item).use
  assert.deepEqual(
    [selected.target, selected.consuming, selected.menuAfterUse],
    ['scene', false, 'close'],
  )
  const route = ips.slice(-1 - (charge ? 3 : 2))
  const guard = commands[route[0]],
    dispatch = commands[route[1]]
  assert.deepEqual(
    [guard.opcode, ...guard.operands.slice(0, 2), dispatch.opcode, ...dispatch.operands],
    [129, owner + 1, 1, 37, owner + 1, ip, 0],
  )
  const shape = [
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'trigger',
      selection: { kind: 'use', value: variant },
    },
    ...(charge ? [{ kind: 'loseItem', itemId: item }] : []),
    { kind: 'runEntityTrigger', target },
  ]
  if (charge)
    assert.deepEqual(
      [commands[route[2]].opcode, ...commands[route[2]].operands],
      [32, Number(item), 0, 0],
    )
  const nested = route[0] !== ips[0]
  const body = selected.effects[0].script.body
  const success = nested ? body[0].then : body
  assert.deepEqual(success[0].cond, {
    kind: 'not',
    cond: { kind: 'facingEntity', target, range: 1 },
  })
  assert.deepEqual(success.slice(1), [...shape, ...(nested ? [{ kind: 'returnScript' }] : [])])
  const events = story.causes.filter((q) => q.phase === 'command' && q.runId === launch.runId)
  if (game)
    assert.deepEqual(
      events.map((q) => q.ip),
      ips,
    )
  else {
    assert.deepEqual(launch.author, { kind: 'item-private', item, script: 'use' })
    assert.deepEqual(
      events.map((c) => c.occurrence.command.command ?? c.occurrence.command.kind),
      [...(nested ? ['branch'] : []), 'branch', ...shape, ...(nested ? ['returnScript'] : [])],
    )
  }
  const proof = verifyItemGrid(
    ctx,
    source,
    items,
    JSON.parse(ctx.original),
    delivery,
    menu,
    item,
    `give ${item} to e${owner}`,
  )
  assert(proof.confirm.order < launch.order && launch.order < reply.order)
  const row = ctx.rows.findLast((q) => q.atMs < proof.open.atMs && q.world)
  const party = row.cast.find((a) => a.id === 'party')
  const actor = row.cast.find((a) => a.id === target.entity)
  const def = source.scenes[scene].eventObjects.find((a) => a.id === owner)
  const facing = owner === 2332 ? 'right' : owner === 2165 ? 'up' : 'left'
  const [dx, dy] = { right: [16, 8], left: [-16, -8], up: [16, -8] }[facing]
  assert.deepEqual(
    [row.world.scene, party.facing, party.position, actor.position, actor.asset],
    [scene, facing, [def.x - dx, def.y - dy], [def.x, def.y], def.spriteNum],
  )
  return { marker: proof.draw, frame: proof.frame, item, owner }
}

export function exchangeInputs(ctx, source) {
  const { r, steps, story } = ctx
  const game = r.engine === 'game'
  const { calls, at, input, deliveries } = plans[source.spec.fragment]
  const path = 'data/extracted/data/items.json'
  const bytes = readFileSync(resolve(repoRoot, path))
  assert(r.dependencies.definition.declared.includes(path))
  assert.equal(r.hashes[path], sha256(bytes))
  const items = JSON.parse(bytes)
  const expanded = calls.slice()
  const contacts = []
  if (game) {
    for (const [, , i, ips] of deliveries.toReversed())
      expanded.splice(i, 0, [calls[i][0], null, ips[0]])
  } else if (r.fragment === '101') expanded.splice(12, 1)
  const runs = runOrder(ctx, expanded)
  const uses = game
    ? runs.filter((q) => q.ip >= 39715)
    : story.causes.filter((q) => q.phase === 'run-started' && q.author?.kind === 'item-private')
  assert.equal(uses.length, deliveries.length)
  assert.equal(r.deliveries.length, deliveries.length)
  const triggers = game ? runs.filter((q) => q.ip < 39715) : runs
  for (const [i, point] of at.entries())
    if (point && (game || !deliveries.some((d) => d[2] === i)))
      contacts.push([calls[i][0], `e${calls[i][1]}`, point])
  const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  let index = 0
  const advance = (phase, key, reason) => {
    const [a, k] = actions[index++]
    assert.deepEqual([a.phase, a.key, a.reason, k.key], [phase, key, reason, key])
  }
  const key = game ? 'Space' : 'Enter'
  const result = []
  assert.deepEqual(
    r.pages.map((q) => q.id),
    input.flatMap(([phase, n]) => Array(n).fill(phase)),
  )
  for (const [phase, count, ask, answer] of input) {
    if (ask) advance(phase, key, `ask e${ask}`)
    const i = deliveries.findIndex((d) => d[0] === phase)
    if (i >= 0) {
      const plan = deliveries[i]
      const delivery = r.deliveries[i]
      const menu = actions.slice(index, index + delivery.inputs.length + 1)
      assert(
        menu.every(
          ([a, e]) => a.phase === phase && a.key === e.key && a.scene === calls[plan[2]][0],
        ),
      )
      result.push(
        transfer(
          ctx,
          source,
          items,
          menu,
          delivery,
          plan,
          calls[plan[2]],
          uses[i],
          triggers[plan[2]],
        ),
      )
      index += menu.length
    }
    for (let n = 0; n < count; n++) advance(phase, key, confirm)
    if (answer) {
      advance(phase, 'ArrowRight', 'select Yes')
      advance(phase, 'Enter', `answer ${answer}`)
    }
  }
  assert.equal(index, actions.length)
  return { contacts, menus: result, runs: triggers }
}

export function inspectRecipients(save, fragment) {
  const { calls } = plans[fragment]
  const cursors = []
  for (const [i, [scene, owner, resume, , stage]] of calls.entries()) {
    if (!owner || !['legacy-002', 'stage-2'].includes(stage)) continue
    const [, , entry, behavior = 'default'] = calls[i - 1]
    assert.equal(calls[i - 1][1], owner)
    if (save.gs) {
      const actor = save.gs.npcs.find((x) => x.id === owner) ?? save.gs.allEventObjects[owner]
      assert.deepEqual(
        [actor.triggerLabel, actor.triggerResume?.ip, actor.sState],
        [`L_${entry}`, resume, 2],
      )
    } else {
      const state = save.world.script.behaviors.entities[scene][`e${owner}`].trigger
      assert.deepEqual(
        state.selection,
        behavior === 'default' ? undefined : { kind: 'use', value: behavior },
      )
      assert.deepEqual(state.cursor, { behavior, at: { kind: 'stage', stage } })
    }
    cursors.push([owner, entry, resume])
  }
  return cursors
}
