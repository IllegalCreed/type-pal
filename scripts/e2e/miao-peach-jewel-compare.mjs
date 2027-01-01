import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import palette from '../../data/extracted/data/palette/0.json' with { type: 'json' }
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { sha256 } from './browser-journey.mjs'
import { entryTracks, forestAudio } from './miao-audio.mjs'
import { existing } from './miao-home-compare.mjs'
import { still } from './miao-peach-crossings.mjs'
import { reason } from './miao-peach-jewel.mjs'
import { mistCover } from './miao-peach-light.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { inspectDitherSamples } from './shushan-dither-samples.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { foot, hasInk, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { verifyItemGrid } from './suzhou-item-grid.mjs'
import { compact, renderPasses } from './suzhou-world-draws.mjs'
import { askKey } from './yangzhou-visits.mjs'

const key = 'c8-ada8a05f3c2f'
const file = 'data/extracted/data/items.json'
const windPath = [39781, 39824, 39827, 39828, 39829, 39830]
const earthPath = [39805, 39663, 39664, 25176, 25177, 25178, 25179, 39665, 39666, 39667]
function ownsDoor(save, opened) {
  if (save.gs)
    assert.equal(save.gs.allEventObjects[3133].triggerLabel, opened ? 'L_25168' : 'L_25164')
  else
    assert.deepEqual(
      save.world.script.behaviors.entities.s186?.e3133?.trigger?.selection,
      opened ? { kind: 'use', value: key } : undefined,
    )
}

export function jewelSource(src) {
  const { jewel } = src.spec
  const wind = jewel === '263'
  const raw = readFileSync(file)
  const list = JSON.parse(raw)
  const { flags, scriptOnUse } = list.find((q) => q.id === Number(jewel))
  assert.deepEqual(
    [flags.usable, flags.applyToAll, flags.consuming, scriptOnUse],
    [true, true, false, wind ? 39781 : 39805],
  )
  const { target, consuming, effects } = src.items.find((q) => q.id === jewel).use
  const [effect] = effects
  const [arm] = effect.script.body
  assert.deepEqual(
    [target, consuming, effects.length, effect.kind, effect.script.id],
    ['scene', false, 1, 'itemPrivateScript', 'use'],
  )
  assert.deepEqual(arm.cond, {
    kind: 'not',
    cond: { kind: 'facingEntity', target: { scene: 's241', entity: wind ? 'e4282' : 'e4285' } },
  })
  const rawSteps = wind
    ? [
        [39781, 129, 4283, 0, 39824],
        [39824, 149, 179, 39827, 0],
        [39827, 5, 0, 0, 0],
        [39828, 37, 3134, 25168, 0],
      ]
    : [
        [39805, 129, 4286, 0, 39663],
        [39664, 56, 38780, 0, 0],
        [39665, 71, 45, 0, 0],
        [39666, 161, 0, 0, 0],
      ]
  for (const [i, opcode, ...args] of rawSteps)
    assert.deepEqual([src.commands[i].opcode, src.commands[i].operands], [opcode, args])
  if (wind) {
    const [inside] = arm.then
    assert.deepEqual(inside.cond, { kind: 'currentScene', scene: 's178' })
    assert.deepEqual(inside.then, [
      { kind: 'clearDialog' },
      {
        kind: 'selectEntityBehavior',
        target: { scene: 's186', entity: 'e3133' },
        channel: 'trigger',
        selection: { kind: 'use', value: key },
      },
      { kind: 'loadScene', scene: 's180', pos: 'current' },
      { kind: 'returnScript' },
    ])
    assert.equal(src.commands[39829].sceneId, 181)
    const stage = src.definitions.s180.hooks.onEnter.variants.default.flow.stages[0]
    assert.equal(stage.next, 'after-checkpoint')
    assert.deepEqual(stage.entry, {
      prepare: [{ kind: 'stopMusic' }, { kind: 'playSound', asset: 'sound.pal.103' }],
      reveal: { kind: 'dither', ms: 2160, source: 'previousPresentedFrame' },
    })
    assert.deepEqual(
      src.groups.map((g) => g.rows.map((q) => q.ip)),
      [[27544, 27545]],
    )
  } else {
    assert.equal(jewel, '267')
    assert.deepEqual(
      arm.then.map((c) => c.kind),
      ['clearDialog', 'teleportOut'],
    )
    const q = arm.then[1]
    assert.deepEqual([q.gatherParty, q.arrivalSound], [true, 'sound.pal.045'])
    const cave = ['s201', 's212'].includes(src.spec.start.scene)
    assert.equal(src.scenes[src.spec.start.scene].onTeleportLabel, cave ? 'L_29023' : 'L_25176')
  }
  return { list, hash: sha256(raw) }
}

export function grid(ctx, src) {
  const { spec, commands } = src
  const { jewel, name, start, end } = spec
  const wind = jewel === '263'
  const game = ctx.r.engine === 'game'
  const { list, hash } = jewelSource(src)
  assert.equal(ctx.r.hashes[file], hash)
  assert(ctx.r.dependencies.definition.declared.includes(file))
  const action = reason(jewel)
  const prior = JSON.parse(ctx.original)
  const all = [...ctx.steps.delivered].filter(([q]) => q.phase !== 'terminal-save')
  if (wind) {
    const [q] = all.pop()
    assert.deepEqual(
      [q.phase, q.key, q.reason, q.scene],
      [name, askKey(ctx.r.engine), confirm, end.scene],
    )
  }
  for (const [q] of all) assert.deepEqual([q.phase, q.scene], [name, start.scene])
  const menu = verifyItemGrid(
    ctx,
    src,
    list,
    prior,
    { ...ctx.r.offering, closed: ctx.r.offering.after },
    all,
    jewel,
    action,
  )
  const cave = ['s201', 's212'].includes(start.scene)
  const port = cave ? 29023 : 25176
  const program = cave
    ? game
      ? [['s206', null, 29952]]
      : []
    : wind
      ? [['s180', null, 27540]]
      : [['s186', null, 27679]]
  const planned = game
    ? [[start.scene, null, wind ? 39781 : 39805], ...program]
    : wind
      ? program
      : [[start.scene, null, port], ...program]
  const calls = runOrder(ctx, planned)
  if (program.length) checkProgram(ctx, src, [calls.at(-1)], program)
  if (game) {
    const acts = ctx.story.causes.filter((c) => c.runId === calls[0].runId && c.phase === 'command')
    assert(menu.confirm.order < acts[0].order)
    assert.deepEqual(
      compact(acts, (q) => q.ip),
      wind
        ? windPath
        : earthPath.map((ip) => (ip >= 25176 && ip <= 25179 ? port + ip - 25176 : ip)),
    )
    for (const q of acts) assert.deepEqual(q.command, commands[q.ip])
    assert.deepEqual(ctx.save.gs.menuStack, [])
  } else {
    const launches = ctx.story.causes.filter(
      (c) => c.phase === 'run-started' && c.author?.kind === 'item-private',
    )
    assert.equal(launches.length, 1)
    const [launch] = launches
    assert.deepEqual(launch.author, { kind: 'item-private', item: jewel, script: 'use' })
    assert(menu.confirm.order < launch.order)
    const chain = ctx.story.causes.filter((c) => c.runId === launch.runId)
    const body = chain.filter((c) => c.phase === 'command').map((c) => c.occurrence.command)
    assert.deepEqual(
      body.map((c) => c.command?.kind ?? c.kind),
      wind
        ? ['branch', 'branch', 'clearDialog', 'selectEntityBehavior', 'loadScene', 'returnScript']
        : ['branch', 'clearDialog', 'teleportOut'],
    )
    const done = chain.find((c) => c.phase === 'run-ended')
    assert(done?.resolved && !done.aborted)
    if (!wind) {
      const portal = ctx.story.causes.filter(
        (c) => c.runId === calls[0].runId && c.phase === 'command',
      )
      assert.equal(calls[0].author.slot, 'onTeleport')
      assert.deepEqual(
        portal.map((q) => q.occurrence.command.command),
        src.definitions[start.scene].hooks.onTeleport.variants.default.flow.stages[0].body,
      )
    }
  }
  ownsDoor(prior, !wind)
  ownsDoor(ctx.save, true)
  return { cursor: menu.cursor, marker: menu.draw, frame: menu.frame }
}

// Game can hold the frame redrawn by L39827 while loading the new
// map. Prove the held image itself, including all visible actors.
function mistTransfer({ game }, rows) {
  const masked = new Set()
  if (game) {
    const index = rows.findIndex((r) => r.effects.dither === 0)
    let start = index - 1
    while (rows[start]?.effects.held) start--
    const before = rows[start]
    assert(before?.lit && !before.fading && !before.backdropBlack && !hasInk(before))
    assert.equal(before.effects.caller, 39827)
    assert.equal(before.pixels, before.backdrop)
    assert.equal(before.world.scene, 's178')
    for (const row of rows.slice(start + 1, index)) {
      assert(!row.painted && !row.black && !hasInk(row))
      assert(
        !row.effects.blackHold && row.effects.paletteFade === null && row.effects.dither === null,
      )
      assert.equal(row.pixels, before.pixels)
      assert.deepEqual(row.world, before.world)
      masked.add(row)
    }
  }
  return { fades: [], masked }
}

// Verify the old image, all 72 palette interleaves and the first plain
// frame at the same camera. An inventory overlay cannot supply the old image.
function movingMist(ctx, audit) {
  const { rows } = ctx
  const game = ctx.r.engine === 'game'
  const layer = rows.filter((r) => r.effects.dither != null)
  assert(layer.length)
  const first = layer[0]
  const index = rows.indexOf(first)
  const prior = rows[index - 1]
  assert.equal(prior.world.scene, 's178')
  assert.equal(first.pixels, prior.pixels)
  const draws = []
  for (let i = 0; i < layer.length + Number(!game); i++) {
    const row = rows[index + i]
    if (i < layer.length) assert.equal(row, layer[i])
    else assert.equal(row.effects.dither, null)
    assert(row.lit && row.painted && !row.fading && !hasInk(row))
    assert.deepEqual(
      [row.world.scene, row.world.camera, sprite(row).position],
      ['s180', prior.world.camera, foot([158, 54])],
    )
    if (game) assert.equal(row.effects.caller, 27542)
    const step = row.effects.dither ?? 72
    assert(Math.abs(row.atMs - first.atMs - step * 30) < 110)
    draws.push({ row, step, prior: rows[index + i - 1] })
  }
  assert.equal(draws.at(-1).row.pixels, first.backdrop)
  assert.deepEqual(
    compact(draws, (d) => d.step),
    Array.from({ length: 73 }, (_, i) => i),
  )
  const covers = {}
  if (!game) {
    assert.equal(prior.pixels, prior.backdrop)
    const { from, to, raster } = mistCover(prior, first)
    audit.coverRaster = raster
    audit.coverSamples = [from.slots.size, to.slots.size]
    assert.deepEqual(
      audit.coverSamples,
      [3, 13],
      'both travellers pass behind the blossoming trees',
    )
    audit.coverSources = { ...from.sources, ...to.sources }
    covers.from = from.slots
    covers.to = to.slots
  }
  audit.sweep = inspectDitherSamples(prior, draws, palette.colors, covers)
  return new Set(layer)
}

function check(ctx, src, views, actors, pages, menu) {
  const wind = src.spec.jewel === '263'
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  const ambient = wind ? new Set() : forestAudio(ctx, src, true).ambient
  for (const list of [requests, sounds])
    assert.deepEqual(
      list.filter((q) => !ambient.has(q.cue)).map((q) => q.asset),
      [wind ? 103 : 45],
    )
  if (wind) {
    const dissolve = ctx.rows.find((q) => q.effects.dither === 0)
    assert(Math.abs(sounds[0].atMs - dissolve.atMs) < 110 && pages[0].frame > dissolve.id)
  } else {
    const first = ctx.rows.find((q) => q.lit && q.world.scene === 's186')
    const [x, y] = foot(src.spec.end.position)
    assert.deepEqual(sprite(first).position, [x, y])
    assert.deepEqual(sprite(first, 'party-member-1').position, [x, y - 1])
  }
  return { ...still(ctx, src, views, actors), menu }
}

export async function compareJewel(spec, game, reforge) {
  const wind = spec.jewel === '263'
  const src = await sideSource(spec, wind ? [[27540, 27550, 's180']] : [])
  return compareSide(game, reforge, src, (ctx, source) => {
    const prior = JSON.parse(ctx.original)
    const target = wind ? 35 : 70
    const start = ctx.recording.events.find((q) => q.kind === 'music-start' && q.track === target)
    assert(start)
    // L27549 selects the music in the release tick. The audio callback
    // follows asynchronously and is verified independently of the draw.
    const release = ctx.story.events.findLast((e) => e.kind === 'control' && e.state)
    const draw = renderPasses(ctx.story)
    if (wind) {
      assert.deepEqual(source.commands[27549].operands, [35, 0, 0])
      assert(release && Math.abs(start.atMs - release.atMs) < 110)
    }
    const audit = {}
    return inspectScene(ctx, source, {
      lengths: ctx.fresh ? [1] : [],
      ports: [],
      contacts: [],
      track: spec.track,
      interactions: grid,
      active: (id, row, _p, i) => existing(i ? ctx.save : prior, source, id, row),
      transitions: wind
        ? mistTransfer
        : (cfg, rows, scenes) =>
            caveTransfers(cfg, rows, scenes, [[25177, foot(spec.start.position)]]),
      dissolve: wind ? (context) => movingMist(context, audit) : undefined,
      trackAt: (q, i) =>
        i
          ? target
          : q.world.scene === spec.start.scene
            ? spec.track
            : wind && draw(q).order < release.order
              ? 0
              : target,
      musicChanges: wind
        ? [
            ['music-stop', spec.track],
            ['music-start', target],
          ]
        : entryTracks(source, [27679], [spec.track, target]),
      special: (...args) => ({ ...check(...args), ...audit }),
    })
  })
}
