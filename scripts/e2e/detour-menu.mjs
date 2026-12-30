import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sha256 } from './browser-journey.mjs'
import { confirm } from './mountain-dialogue.mjs'
import { foot, hasInk, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { verifyItemGrid } from './suzhou-item-grid.mjs'
import { askKey } from './yangzhou-visits.mjs'

export function menuSource(src) {
  const { spec, commands, items, definitions } = src
  const path = 'data/extracted/data/items.json'
  const bytes = readFileSync(path)
  const original = JSON.parse(bytes)
  const { item, exit, start } = spec
  const def = original.find((e) => e.id === Number(item))
  const book = item === '290'
  assert.deepEqual(
    [def.flags.usable, def.flags.applyToAll, def.flags.consuming, def.scriptOnUse],
    [true, true, false, book ? 39753 : 39805],
  )
  const use = items.find((v) => v.id === item).use
  assert.deepEqual([use.target, use.consuming, use.effects.length], ['scene', false, 1])
  const effect = use.effects[0]
  assert.deepEqual([effect.kind, effect.script.id], ['itemPrivateScript', 'use'])
  const body = effect.script.body
  if (book) {
    assert.deepEqual(
      body.map((q) => q.kind),
      ['clearDialog', 'dialog'],
    )
    assert.deepEqual(
      [body[1].cue.identity.portrait, body[1].cue.rows],
      [{ asset: 'portrait.pal.069', side: 'right' }, [{ text: 'dlg.12558' }]],
    )
    assert.deepEqual(
      [commands[39754].op, commands[39754].arg0, commands[39755].text],
      ['setDialogStyleBottom', 69, '我在看书，没事别吵我！'],
    )
    assert.deepEqual(
      [commands[23906].itemId, commands[24972].opcode, commands[24972].operands],
      [290, 32, [290, 0, 0]],
    )
  } else {
    assert.equal(item, '267')
    const [arm] = body
    assert.deepEqual(arm.cond, {
      kind: 'not',
      cond: { kind: 'facingEntity', target: { scene: 's241', entity: 'e4285' } },
    })
    const teleport = arm.then[1]
    assert.deepEqual(
      [arm.then.map((c) => c.kind), teleport.gatherParty, teleport.arrivalSound],
      [['clearDialog', 'teleportOut'], true, 'sound.pal.045'],
    )
    assert.deepEqual(
      teleport.onFail.map((a) => a.kind),
      ['dialog', 'returnScript'],
    )
    assert.deepEqual(
      [teleport.onFail[0].cue.autoAdvance, teleport.onFail[0].cue.rows],
      [1400, [{ text: 'dlg.12538' }]],
    )
    for (const [n, op, ...args] of [
      [39805, 129, 4286, 0, 39663],
      [39664, 56, 38780, 0, 0],
      [39665, 71, 45, 0, 0],
      [39666, 161, 0, 0, 0],
    ])
      assert.deepEqual([commands[n].opcode, ...commands[n].operands], [op, ...args])
    const portal = definitions[start.scene].hooks?.onTeleport
    if (exit) {
      assert.equal(src.scenes[start.scene].onTeleportLabel, 'L_22655')
      const [{ scene, entryId }] = portal.variants[portal.initial].flow.stages[0].body
      assert.deepEqual(
        [scene, definitions[scene].entries[entryId].pos],
        ['s158', { col: 116, row: 57, height: 0 }],
      )
    } else
      assert.deepEqual([portal, src.scenes[start.scene].onTeleportLabel], [undefined, undefined])
  }
  return { path, hash: sha256(bytes), original, menu: use.menuAfterUse ?? 'keep' }
}

export function verifyMenu(ctx, src, keys) {
  const { r, rows, story, recording, original, save } = ctx
  const {
    spec,
    menu: { path, hash, original: items, menu },
  } = src
  const { item, exit, fragment, start, end } = spec
  const game = r.engine === 'game'
  assert(r.dependencies.definition.declared.includes(path))
  assert.equal(r.hashes[path], hash)
  if (!game) assert.equal(menu, 'close', 'retained use panel')
  assert.deepEqual(r.before, r.after)
  assert.equal(r.before.inventory[item], 1)
  const available = item === '290' ? keys.slice(0, -1) : keys
  for (const [a] of available) assert.deepEqual([a.phase, a.scene], [fragment, start.scene])
  const proof = verifyItemGrid(
    ctx,
    src,
    items,
    JSON.parse(original),
    r.itemUse,
    available,
    item,
    `use displayed field item ${item}`,
  )
  assert.deepEqual(r.itemUse.closed, r.itemUse.afterUse)
  const first = rows.findLast((q) => q.atMs < proof.open.atMs && q.world)
  assert.deepEqual(
    [first.world.scene, sprite(first).position, sprite(first).facing],
    [start.scene, foot(start.position), start.facing],
  )
  const launches = story.causes.filter((c) =>
    game
      ? c.phase === 'command' && c.ip === (item === '290' ? 39753 : 39805)
      : c.phase === 'run-started' && c.author?.kind === 'item-private',
  )
  assert.equal(launches.length, 1)
  const [launch] = launches
  assert(launch.order > proof.confirm.order)
  if (game) assert.deepEqual(save.gs.menuStack, [])
  else {
    assert.deepEqual(launch.author, { kind: 'item-private', item, script: 'use' })
    const trace = story.causes.filter((c) => c.runId === launch.runId)
    const actual = trace.filter((c) => c.phase === 'command').map((e) => e.occurrence.command)
    assert.deepEqual(
      actual.map((c) => c.command?.kind ?? c.kind),
      item === '290'
        ? ['clearDialog', 'dialog']
        : ['branch', 'clearDialog', 'teleportOut', ...(exit ? [] : ['dialog', 'returnScript'])],
    )
    const last = trace.find((e) => e.phase === 'run-ended')
    assert(last?.resolved && !last.aborted)
  }
  if (item === '290') {
    const [a, down] = keys.at(-1)
    assert.deepEqual(
      [a.scene, a.phase, a.reason, a.key, down.key],
      [start.scene, 'book-reply', confirm, askKey(r.engine), askKey(r.engine)],
    )
    assert(down.atMs > launch.atMs)
  }
  const last = rows.at(-1)
  assert(!hasInk(last))
  assert.deepEqual(
    [last.world.scene, sprite(last).position, sprite(last).facing],
    [end.scene, foot(end.position), end.facing],
  )
  if (exit) {
    const { requests, sounds } = bindBattleSounds(recording.events)
    assert.deepEqual(
      sounds.map((s) => [s.asset, s.frames]),
      [[45, 41153]],
    )
    const arrival = rows.find((q) => q.world?.scene === end.scene && q.lit && !q.black)
    assert(proof.confirm.atMs <= requests[0].atMs && sounds[0].atMs <= arrival.atMs)
    assert.deepEqual(sprite(arrival).position, foot(end.position))
    const [x, y] = foot(end.position)
    assert.deepEqual(sprite(arrival, 'party-member-1').position, [x, y - 1])
    if (game) {
      assert.deepEqual(
        save.gs.trail,
        Array.from({ length: 5 }, () => ({ x, y, dir: end.facing })),
      )
    }
  }
  return {
    item,
    frame: proof.frame,
    marker: proof.draw,
    cursor: proof.cursor,
    launch: launch.order,
  }
}
