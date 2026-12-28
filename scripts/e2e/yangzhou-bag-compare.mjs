import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, compact, hasInk, sprite } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { verifyItemGrid } from './suzhou-item-grid.mjs'
import { bagDialogue, bagReturned, useBag } from './yangzhou-bag.mjs'

const target = { scene: 's097', entity: 'e1782' }
const variant = 'c8-4ddfec39e30e'
const auto = ['c8-f0eb9cfbf43b', 'c8-adc3f9a19936', 'c8-aa132f81f20b']
const party = ['li-xiaoyao', 'lin-yueru']
const native = (save, id) => save.gs.npcs.find((q) => q.id === id) ?? save.gs.allEventObjects[id]
const street = Array.from({ length: 9 }, (_, i) => 1650 + i)
const navigation = 'navigate to 271 in the native use panel'

export function merchantSource(source, r) {
  const { items, commands, definitions } = source
  const path = 'data/extracted/data/items.json'
  const bytes = readFileSync(resolve(repoRoot, path))
  if (r) {
    assert(r.dependencies.definition.declared.includes(path))
    assert.equal(r.hashes[path], sha256(bytes))
  }
  const original = JSON.parse(bytes)
  const cloth = original.find((q) => q.id === 271)
  assert.deepEqual(
    [cloth.scriptOnUse, cloth.flags.applyToAll, cloth.flags.consuming, cloth.flags.usable],
    [39715, true, false, true],
  )
  for (const [ip, opcode, ...args] of [
    [39715, 129, 1783, 1, 39718],
    [39716, 37, 1783, 14063, 0],
    [14063, 32, 271, 0, 0],
    [14124, 73, 1650, 0, 0],
    [14125, 154, 1651, 1659, 2],
  ])
    assert.deepEqual([commands[ip].opcode, ...commands[ip].operands], [opcode, ...args])
  assert.equal(commands[39717].op, 'end')
  const use = items.find((q) => q.id === '271').use
  assert.deepEqual(
    [use.target, use.consuming, use.menuAfterUse, use.effects.length],
    ['scene', false, 'close', 1],
  )
  const [script] = use.effects
  assert.deepEqual([script.kind, script.script.id], ['itemPrivateScript', 'use'])
  const [gate, ...success] = script.script.body
  assert.deepEqual(
    [gate.kind, gate.cond],
    ['branch', { kind: 'not', cond: { kind: 'facingEntity', target, range: 1 } }],
  )
  assert.deepEqual(success, [
    {
      kind: 'selectEntityBehavior',
      channel: 'trigger',
      selection: { kind: 'use', value: variant },
      target,
    },
    { kind: 'runEntityTrigger', target },
  ])
  const actor = definitions.s097.entities.find((q) => q.id === target.entity)
  const { body } = actor.behaviors.trigger[variant].flow.stages[0]
  assert.deepEqual(body[0], { kind: 'loseItem', itemId: '271' })
  assert.equal(body.filter((t) => t.kind === 'loseItem').length, 1)
  assert.deepEqual(
    body.filter((q) => q.channel === 'auto').map((q) => [q.target, q.selection]),
    auto.map((value) => [target, { kind: 'use', value }]),
  )
  const back = body.find((q) => q.kind === 'setMultiEntityState')
  assert.deepEqual(
    [back.state, back.targets],
    [2, street.map((id) => ({ scene: 's089', entity: `e${id}` }))],
  )
  assert(
    body.some(
      (q) =>
        q.kind === 'setEntityState' &&
        q.target.scene === 's089' &&
        q.target.entity === 'e1649' &&
        q.state === 0,
    ),
  )
  const groups = sourceDialogueGroups(commands, [
    { scene: 's097', first: 14063, last: 14126, initialSlot: 'top' },
  ])
  assert.equal(groups.length, 11)
  assert.deepEqual(
    body.filter((q) => q.kind === 'dialog').flatMap((q) => q.cue.rows.map((x) => x.text)),
    groups.flatMap((g) => g.rows.map((q) => q.id)),
  )
  return { groups, original }
}

function menu(ctx, source, original, start) {
  const { r, steps, rows } = ctx
  const menu = [...steps.delivered].filter(([a]) => a.reason === navigation || a.reason === useBag)
  const [last] = menu.at(-1)
  assert.equal(
    menu.length,
    [...steps.delivered.keys()].filter((a) => a.phase === last.phase).length,
  )
  const result = verifyItemGrid(ctx, source, original, start, r.bag, menu, '271', useBag)
  const before = rows.findLast((t) => t.atMs < menu[0][1].atMs && t.world?.scene === 's097')
  const leader = sprite(before),
    merchant = sprite(before, 'e1782')
  assert.deepEqual(
    [leader.position, leader.facing, merchant.position, merchant.asset],
    [[1392, 408], 'up', [1408, 400], 105],
  )
  return result
}

function caller({ r, story, steps, fresh }, open, confirm) {
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game).filter((e) => e.scene === 's097')
  assert.deepEqual(
    runs.map((e) => (game ? [e.actor, e.ip] : [e.author.entity, e.author.behavior])),
    game
      ? [
          [null, 39715],
          [1782, 14063],
        ]
      : [['e1782', variant]],
  )
  const useRuns = game
    ? [runs[0]]
    : story.causes.filter((q) => q.phase === 'run-started' && q.author?.kind === 'item-private')
  assert.equal(useRuns.length, 1)
  const launch = useRuns[0],
    reply = runs.at(-1)
  if (!game) assert.deepEqual(launch.author, { kind: 'item-private', item: '271', script: 'use' })
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  const inputs = steps.walks.at(fresh ? -2 : -1)
  assert(
    inputs.at(-1).order < open.order && confirm.order < launch.order && launch.order < reply.order,
  )
  assert.equal(keys.length, 11)
  assert(reply.atMs <= keys[0].atMs)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const commands = story.causes.filter((q) => q.phase === 'command')
  if (game) {
    const consume = commands.filter((q) => q.ip === 14063)
    assert.equal(consume.length, 1)
    assert.equal(consume[0].actor, 1782)
    assert(!commands.some((q) => [39718, 39719, 39720].includes(q.ip)))
    const motions = commands.filter(
      (q) => q.channel === 'auto' && q.actor === 1782 && q.ip >= 14127 && q.ip <= 14138,
    )
    assert.deepEqual(
      compact(motions.map((t) => t.ip)).filter((v) => v !== 14128 && v !== 14131 && v !== 14138),
      [14127, 14129, 14130, 14132, 14133, 14134, 14135, 14136, 14137],
    )
  } else {
    const script = commands
      .filter((q) => q.runId === reply.runId)
      .map((q) => q.occurrence.command.command)
      .filter(Boolean)
    assert.deepEqual(
      script.filter((q) => q.kind === 'loseItem'),
      [{ kind: 'loseItem', itemId: '271' }],
    )
    assert.deepEqual(
      script.filter((q) => q.channel === 'auto').map((q) => q.selection.value),
      auto,
    )
  }
  return { keys, launch: launch.order, reply: reply.order }
}

function state({ r, save }, start) {
  const { before, after } = r.bag
  const money = start.gs?.dwCash ?? start.world.money
  const inbox = Object.fromEntries(stock(start).map(({ itemId, count }) => [itemId, count]))
  const { 271: amount, ...remaining } = inbox
  assert.equal(amount, 1)
  assert.deepEqual([before.money, before.party, before.inventory], [money, party, inbox])
  assert.deepEqual(after, { ...before, inventory: remaining })
  assert.deepEqual(
    stock(save),
    stock(start).filter((q) => q.itemId !== '271'),
  )
  assert.equal(save.gs?.dwCash ?? save.world.money, money)
  if (save.gs) {
    const { gs } = save
    const a = native(save, 1782),
      prop = native(save, 1783),
      prior = native(start, 1782)
    assert.deepEqual(
      [prior.sState, prior.x, prior.y, prior.triggerLabel, native(start, 1783).sState],
      [2, 1408, 400, 'L_14055', 0],
    )
    assert.deepEqual(
      [
        a.x,
        a.y,
        a.sState,
        a.triggerMode,
        a.triggerLabel,
        a.autoLabel,
        prop.sState,
        prop.scriptedFrame,
      ],
      [1280, 448, 0, 6, 'L_14063', 'L_14132', 0, 1],
    )
    assert.deepEqual(
      [gs.wNumScene, gs.party, gs.partyMembers, gs.nightPalette, gs.wNumMusic, gs.menuStack.length],
      [98, { x: 1392, y: 408, facing: 'down' }, [0, 2], false, 54, 0],
    )
    assert.deepEqual([gs.camera.x, gs.camera.y], [1232, 296])
    assert.deepEqual(gs.PlayerRolesRuntime, start.gs.PlayerRolesRuntime)
    assert.deepEqual(gs.Exp, start.gs.Exp)
    for (const id of [1751, 1752]) assert.equal(native(save, id).sState, 1)
    for (const id of [1649, ...street]) {
      assert.equal(native(start, id).sState, id === 1649 ? 2 : 0)
      assert.equal(native(save, id).sState, id === 1649 ? 0 : 2)
    }
  } else {
    const { world } = save
    const { entityPos: pos, entityState: s, behaviors } = world.script
    assert.deepEqual(save.position, {
      sceneId: 's097',
      pos: { col: 69, row: -18, height: 0 },
      facing: 'down',
    })
    assert.deepEqual(world.party, start.world.party)
    assert.deepEqual(world.learnedSkills, start.world.learnedSkills)
    assert.deepEqual([world.ambience, asset(world.audio.currentMusic)], ['day', 54])
    const old = start.world.script
    assert.deepEqual(old.entityPos.s097.e1782, { col: 69, row: -19, height: 0 })
    assert.equal(old.entityState.s097.e1783, 0)
    const actor = behaviors.entities.s097.e1782
    assert.deepEqual(
      [actor.trigger.selection.value, actor.auto.selection.value],
      [variant, auto[2]],
    )
    assert.deepEqual(
      [s.s097.e1782, s.s097.e1783, pos.s097.e1782],
      [0, 0, { col: 68, row: -12, height: 0 }],
    )
    for (const id of ['e1751', 'e1752']) assert.equal(s.s093[id], 1)
    for (const id of [1649, ...street]) {
      assert.equal(old.entityState.s089?.[`e${id}`] ?? (id === 1649 ? 2 : 0), id === 1649 ? 2 : 0)
      assert.equal(s.s089[`e${id}`], id === 1649 ? 0 : 2)
    }
  }
  return { party, money, remaining }
}

function stage(ctx, source, groups, keys, since) {
  const { r, rows, issue } = ctx
  const game = r.engine === 'game'
  const frames = rows.filter((q) => q.atMs >= since && q.world?.scene === 's097')
  assert.deepEqual(
    r.pages.map((p) => p.id),
    Array(11).fill(bagDialogue),
  )
  const pages = inspectStoryDialogue(
    frames,
    r.pages,
    groups,
    source.commands,
    keys,
    r.engine,
    source.locale,
    issue,
  )
  const first = checkTyping(frames, groups, keys, source.commands, game, [])
  const paintings = r.pages.map((p) => rows.find((f) => f.id === p.sampledFrame))
  for (const [i, row] of paintings.entries()) {
    const npc = sprite(row, 'e1782'),
      prop = sprite(row, 'e1783')
    if (i < 7) {
      assert.deepEqual(
        [npc.asset, npc.position, npc.facing, npc.frame],
        i === 1 ? [105, [1392, 392], 'left', 3] : [105, [1408, 400], 'down', 0],
      )
      if (i) assert.deepEqual([prop.asset, prop.position, prop.frame], [380, [1360, 376], 1])
      else assert(!prop)
    } else assert(!npc && !prop)
  }
  const witnesses = []
  for (const i of [0, 1, 6]) {
    const gap = frames.filter((q) => q.atMs >= keys[i].atMs && q.id < first[i + 1].id)
    assert(gap.length > 0)
    const clean = gap.find((q) => !hasInk(q))
    assert(clean)
    assert(!gap.some((q) => q.id >= clean.id && hasInk(q)))
    const moving = gap.filter((q) => sprite(q, 'e1782'))
    assert(moving.length)
    const poses = compact(moving.map((q) => sprite(q, 'e1782').position))
    const intermediate = i === 1 ? [1398, 395] : [1402, 397]
    assert(poses.some(([x, y]) => x === intermediate[0] && y === intermediate[1]))
    const last = i === 1 ? [1408, 400] : i === 6 ? [1280, 448] : [1392, 392]
    assert.deepEqual(poses.at(-1), last)
    if (i === 0) {
      const parcel = compact(gap.map((row) => sprite(row, 'e1783')?.frame ?? null))
      assert.deepEqual(parcel, [null, 0, 1])
    }
    if (i === 6) {
      assert.deepEqual(compact(gap.map((row) => !!sprite(row, 'e1783'))), [true, false])
      assert.deepEqual(compact(gap.map((row) => !!sprite(row, 'e1782'))), [true, false])
      assert.equal(sprite(gap.at(-1)).facing, 'down')
    }
    witnesses.push({
      id: `merchant-after-${i}`,
      frame: moving.find((q) => sprite(q, 'e1782').position[0] === intermediate[0]).id,
    })
  }
  assert(!hasInk(frames.at(-1)))
  return { pages, witnesses }
}

// One field segment beginning after pickup and ending at the merchant's
// restored control. Verify the leading door and scene transfers separately.
export function verifyMerchantBag(ctx, source) {
  const { r, original } = ctx
  const start = JSON.parse(original)
  const { groups, original: items } = merchantSource(source, r)
  const { confirm, open, keys, draw, cursor, frame } = menu(ctx, source, items, start)
  const run = caller(ctx, open, confirm)
  const claim = state(ctx, start)
  const { pages, witnesses } = stage(ctx, source, groups, run.keys, confirm.atMs)
  return {
    shared: { ...claim, item: '271', destination: bagReturned, ids: pages.map((p) => p.ids) },
    merchant: { keys, draw, cursor, launch: run.launch, reply: run.reply },
    pages,
    witnesses: [{ id: 'bag-selected', frame }, ...witnesses],
  }
}
