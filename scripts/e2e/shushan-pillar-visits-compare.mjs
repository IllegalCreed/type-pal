import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { confirm, money, notice, objectState, runOrder } from './mountain-dialogue.mjs'
import { actorStage, checkProgram } from './shushan-pillar-script.mjs'
import { addStock, bedside, medicine, returnTrip, visitSpec } from './shushan-pillar-visits.mjs'
import { rewards } from './shushan-rewards.mjs'
import { hasInk, sprite } from './story-world-frames.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { bridgeWater } from './tower-water.mjs'
import { askKey } from './yangzhou-visits.mjs'

const travel = [
  ['s152', 2473, 22595],
  ['s168', null, 22391],
  ['s168', 2804, 22599, 'legacy-001'],
  ['s152', null, 24692],
]
export function visitRuns(spec, game) {
  if (spec === returnTrip) return game ? travel : travel.filter(([, owner]) => owner)
  return spec.visits.flatMap((v) => [
    [v.scene, v.owner, v.first, 'default', v.step],
    ...(game && v.item && !v.more ? [[v.scene, v.owner, v.last + 1]] : []),
  ])
}
export async function visitSource(name) {
  const spec = visitSpec(name)
  const src = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  if (spec === returnTrip) {
    const { commands, definitions } = src
    assert.deepEqual(commands[24689].operands, [2805, 22599, 0])
    assert.equal(commands[24691].advance, true)
    assert.equal(commands[24692].op, 'end')
    const arrival = actorStage(src, ['s152', null, 24688])
    assert.deepEqual(
      [...(arrival.entry?.prepare ?? []), ...arrival.body],
      [
        { kind: 'teleportParty', pos: { col: 78, row: -27, height: 0 } },
        {
          kind: 'selectEntityBehavior',
          target: { scene: 's168', entity: 'e2804' },
          channel: 'trigger',
          selection: { kind: 'use', value: 'legacy-001' },
        },
        { kind: 'setParty', members: ['zhao-linger', 'li-xiaoyao', 'lin-yueru'] },
      ],
    )
    const rows = [
      [travel[0], 168, 85, 4],
      [travel[2], 152, 87, 58],
    ]
    for (const [row, to, col, line] of rows) {
      const scene = `s${to}`
      const [c] = actorStage(src, row).body
      assert.deepEqual(
        [c.kind, c.scene, c.transition.evidenceId],
        ['loadScene', scene, `pal-load-scene-${row[2]}`],
      )
      assert.deepEqual(definitions[scene].entries[c.entryId].pos, { col, row: line, height: 0 })
      assert.equal(commands[row[2]].sceneId, to + 1)
    }
    assert.equal(actorStage(src, ['s168', 2804, 22603]).body[0].scene, 's145')
  } else {
    let page = 0
    for (const [visit, v] of spec.visits.entries()) {
      const stage = actorStage(src, [v.scene, v.owner, v.first, 'default', v.step])
      const dialogs = stage.body.filter((c) => c.kind === 'dialog')
      assert.equal(dialogs.length, v.item ? 1 : v.pages)
      for (const { cue } of dialogs) {
        const g = src.groups[page++]
        // A new search starts a fresh display even at an adjacent script address.
        g.visit = visit
        assert(g.rows.every((t) => t.ip >= v.first && t.ip <= v.last))
        assert.deepEqual(
          cue.rows.map((t) => t.text),
          g.rows.map((t) => t.id),
        )
        if (v.item) assert.deepEqual([g.slot, g.rows[0].text], ['narration', v.text])
      }
      if (v.item) {
        const c = src.commands[v.first + 2]
        const award = stage.body[1]
        assert.deepEqual([c.op, c.itemId, c.count || 1], ['giveItem', v.item, v.count])
        assert.deepEqual(
          [award.kind, award.itemId, award.count ?? 1],
          ['giveItem', String(v.item), v.count],
        )
        assert.deepEqual(stage.next, v.more ? 'legacy-002' : { kind: 'complete' })
        assert.equal(src.commands[v.last].advance, true)
        assert.equal(src.commands[v.last + 1].op, v.more ? 'setDialogStyleNarration' : 'end')
      }
      if (v.first === 28127) {
        assert.equal(src.commands[v.last].resetTo, 28107)
        assert.equal(stage.next, 'initial')
      }
    }
    assert.equal(page, src.groups.length)
  }
  return src
}

function interactions(ctx, src) {
  const { spec } = src
  const game = ctx.r.engine === 'game'
  const program = visitRuns(spec, game)
  const runs = runOrder(ctx, program)
  checkProgram(ctx, src, runs, program)
  const sounds = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([sounds.requests, sounds.sounds], [[], []])
  const actions = [...ctx.steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const key = askKey(ctx.r.engine)
  let index = 0
  const take = (phase, why) => {
    const [a, b] = actions[index++]
    assert.deepEqual([a.phase, a.scene, a.key, a.reason, b.key], [phase, 's174', key, why, key])
    return b.atMs
  }
  const spans = []
  let pos = 0,
    page = 0
  for (const [leg, q] of spec.walks.entries()) {
    let phase = q.id
    for (const v of spec.visits.filter((t) => t.leg === leg)) {
      const run = runs[pos++]
      const chain = ctx.story.causes.filter((c) => c.runId === run.runId)
      const calls = chain.filter((c) => c.phase === 'command')
      const start = calls[0].atMs
      const stop = (game ? calls.at(-1) : chain.find((c) => c.phase === 'run-ended')).atMs
      assert(take(phase, `ask e${v.owner}`) <= start)
      if (v.item) {
        const effects = rewards(calls, game, src.commands, v.first, v.last)
        assert.deepEqual(effects, [['giveItem', String(v.item), v.count]])
        if (!v.more) {
          const probe = take(phase, `empty e${v.owner}`)
          assert(probe >= stop)
          if (game) assert(runs[pos++].atMs >= probe)
        }
      } else {
        for (let i = 0; i < v.pages; i++) {
          const t = take(v.id, confirm)
          assert(t > start && t <= stop)
          const row = ctx.r.pages[page++]
          assert.deepEqual([row.scene, row.id], ['s174', v.id])
        }
        phase = v.id
      }
      spans.push({ owner: v.owner, first: v.first, start, stop })
    }
  }
  if (spec !== returnTrip) assert.equal(pos, runs.length)
  assert.deepEqual([index, page], [actions.length, ctx.r.pages.length])
  return spans
}

// L27944 leaves Yueru in bed on frame 4. Only the standing healer
// has directional frames. A search turns her before the first line,
// and that pose survives both the dialogue loop and a fresh restore.
function sickroomDraws(ctx, src, spans) {
  const queries = spans.filter((t) => t.owner === 2875)
  assert.equal(queries.length, src.spec === bedside ? 5 : 0)
  const objects = src.scenes.s174.eventObjects
  const healer = objects.find((a) => a.id === 2875)
  assert.deepEqual([healer.nSpriteFrames, healer.direction, healer.triggerMode], [3, 0, 2])
  for (const { start, stop } of queries) {
    const during = ctx.rows.filter((q) => q.atMs >= start && q.atMs <= stop)
    assert(
      during.length && during.every((q) => sprite(q, 'e2875') && sprite(q)?.facing === 'right'),
    )
  }
  let turn = queries[0]?.start
  if (queries.length && ctx.r.engine === 'game') {
    const commit = ctx.story.events.find(
      (e) => e.kind === 'actor' && e.id === 'e2875' && e.source === 'commit:tickSceneInput',
    )
    assert(commit && commit.atMs <= turn)
    assert.deepEqual([commit.before.facing, commit.state.facing], ['down', 'left'])
    turn = commit.atMs
  }
  const seen = new Set()
  function inspect(q, turned) {
    for (const pose of q.cast) {
      if (pose.id === 'party') continue
      const id = Number(pose.id.slice(1))
      assert([2869, 2872, 2875].includes(id), pose.id)
      const a = objects.find((obj) => obj.id === id)
      const left = id === 2875 && turned
      const frame = left ? a.nSpriteFrames : id === 2869 ? 4 : a.currentFrameNum
      assert.deepEqual(
        [pose.asset, pose.position, pose.facing, pose.frame],
        [a.spriteNum, [a.x, a.y], left ? 'left' : 'down', frame],
        `${pose.id} pose at submission ${q.id}`,
      )
      seen.add(id)
    }
  }
  for (const q of ctx.rows) inspect(q, turn !== undefined && q.atMs >= turn)
  assert.deepEqual(seen, new Set([2869, 2872, 2875]))
  for (const q of ctx.reloaded) {
    if (queries.length) assert(sprite(q, 'e2875'))
    inspect(q, queries.length > 0)
  }
}

function scrolls(ctx, src) {
  const covered = new Set()
  let from = 0
  const pages = src.groups.map((g) => {
    const start = ctx.rows.find((q) => q.id >= from && hasInk(q))
    assert(start)
    const end = ctx.rows.find((q) => q.id > start.id && !hasInk(q))
    assert(end)
    const rows = ctx.rows.filter((q) => q.id >= start.id && q.id <= end.id)
    for (const q of rows) covered.add(q)
    from = end.id + 1
    return notice({ ...ctx, rows }, g)
  })
  for (const q of ctx.rows) if (!covered.has(q)) assert(!hasInk(q))
  return pages
}
const room = new Map([
  [2871, 0],
  [2873, 0],
  [2874, 0],
  [2875, 2],
  [2870, 0],
  [2878, 0],
])
function status(ctx, src) {
  const { spec } = src
  const original = JSON.parse(ctx.original)
  const trio = spec === returnTrip
  const roles = trio ? ['zhao-linger', 'li-xiaoyao', 'lin-yueru'] : ['li-xiaoyao']
  const team = (w) => heroes(w, roles, trio ? [1, 0, 2] : [0])
  assert.deepEqual(team(ctx.save), team(original))
  for (const [save, kit] of [
    [original, ctx.r.before],
    [ctx.save, ctx.r.after],
  ]) {
    const li = team(save).find((q) => q.id === 'li-xiaoyao')
    assert.deepEqual(kit, {
      money: money(save),
      inventory: Object.fromEntries(stock(save).map((v) => [v.itemId, v.count])),
      party: roles,
      weapon: li.equipment.weapon,
      skills: li.known.toSorted(),
    })
    const s = save.world?.script.behaviors
    if (trio) {
      if (save.gs) {
        assert.equal(save.gs.sceneOnEnterIp[153], 24692)
        assert.equal(save.gs.allEventObjects[2804].triggerLabel, 'L_22599')
      } else {
        assert.equal(s.scenes.s152.onEnter.cursor.at.kind, 'completed')
        assert.deepEqual(s.entities.s168.e2804.trigger.selection, {
          kind: 'use',
          value: 'legacy-001',
        })
      }
      assert.equal(kit.inventory[290], 1)
    } else {
      for (const [id, n] of room) {
        const birth = src.scenes.s174.eventObjects.find((t) => t.id === id).sState
        assert.equal(objectState(save, 's174', id, birth), n)
      }
      if (save.gs) assert.equal(save.gs.sceneOnEnterIp[175], 27954)
      else assert.equal(s.scenes.s174.onEnter.cursor.at.kind, 'completed')
    }
  }
  const { gs, world } = ctx.save
  if (spec === bedside) {
    if (gs) assert.equal(gs.allEventObjects[2875].triggerResume.ip, 28113)
    else
      assert.deepEqual(world.script.behaviors.entities.s174.e2875.trigger.cursor.at, {
        kind: 'stage',
        stage: 'legacy-002',
      })
  }
  if (spec === medicine)
    for (const { owner, last, more } of spec.visits) {
      if (more) continue
      if (gs) assert.equal(gs.allEventObjects[owner].triggerResume.ip, last + 1)
      else
        assert.equal(
          world.script.behaviors.entities.s174[`e${owner}`].trigger.cursor.at.kind,
          'completed',
        )
    }
  const after = addStock(ctx.r.before, spec.visits)
  assert.deepEqual(ctx.r.after, after)
  return after
}

// Seven defeated enemies are still on cooldown in the previous save.
// Game ages them on the transfer tick too. Reforge gives that tick to
// the exit script. Never infer the countdown from a missing sprite.
function bridgeDefeats({ story, save }, prior) {
  const game = Boolean(prior.gs)
  const visit = story.worldRenders.find((q) => q.scene === 's168').sceneVisit
  let elapsed
  if (game) {
    elapsed = story.causes.filter(
      (t) => t.sceneVisit === visit && t.phase === 'auto-explore-triggered',
    ).length
  } else {
    const ticks = caveBeats(story, false, []).get(visit)
    const exit = story.events.findLast(
      (q) => q.sceneVisit === visit && q.kind === 'control' && !q.state,
    )
    assert.equal(ticks.at(-1).tick, exit.tick)
    elapsed = ticks.length - 1
  }
  assert(elapsed > 0)
  const defeated = new Set([2809, 2813, 2816, 2817, 2818, 2819, 2820])
  for (const id of defeated) {
    const times = [prior, save].map((w) => {
      if (game) {
        const obj = w.gs.allEventObjects[id]
        assert.equal(obj.sState, -2)
        return obj.sVanishTime
      }
      const state = w.world.entityLifecycles.s168[`e${id}`]
      assert.equal(state.phase, 'despawned')
      return state.remainingTicks
    })
    assert(times.every((t) => Number.isSafeInteger(t) && t > 0))
    assert.equal(times[0] - times[1], elapsed, `e${id} remaining time`)
  }
  return defeated
}

export function inspectVisit(ctx, src) {
  const { spec } = src
  const trip = spec === returnTrip
  const game = ctx.r.engine === 'game'
  const contacts = trip
    ? [
        ['s152', 'e2473', [89, 58, 0]],
        ['s168', 'e2804', [84, 4, 0]],
      ]
    : spec.visits.flatMap((v) => {
        const call = ['s174', `e${v.owner}`, [...spec.walks[v.leg].completion.position, 0]]
        return game && v.item && !v.more ? [call, call] : [call]
      })
  const lengths = trip ? [122, 1] : spec === medicine ? [3, 2, 25, 9, 16, 5, 9, 5] : [2, 4, 12]
  const prior = JSON.parse(ctx.original)
  const defeated = trip ? bridgeDefeats(ctx, prior) : null
  return inspectScene(ctx, src, {
    lengths: [...lengths, ...(ctx.fresh ? [1] : [])],
    interactions,
    contacts,
    scenes: trip ? ['s152', 's168', 's152'] : ['s174'],
    ports: trip ? [22595, 22599] : [],
    track: spec.track,
    active(id, row) {
      const n = Number(id.slice(1))
      if (row.world.scene === 's168' && defeated?.has(n)) return false
      const actor = src.scenes[row.world.scene].eventObjects.find((a) => a.id === n)
      return objectState(prior, row.world.scene, n, actor.sState) > 0
    },
    timedNotices: spec === medicine ? scrolls : undefined,
    special(c, s, views, _actors, pages, spans) {
      if (!trip) sickroomDraws(c, s, spans)
      let water
      if (trip) {
        const room = views[0].rooms[1]
        assert.equal(room[0].pass.scene, 's168')
        const { draws, proof } = bridgeWater({ ...s, game }, c.story, room)
        assert.equal(proof.length, 25)
        water = { scene: 's168', draws, proof }
      }
      if (spec === medicine)
        for (const [i, p] of pages.entries()) {
          const q = c.rows.find((r) => r.id === p.frame)
          const clear = c.rows.find((r) => r.id === p.clear)
          assert(q.atMs >= spans[i].start && clear.atMs <= spans[i].stop + 100)
        }
      return {
        shared: { kit: status(c, s), scripts: spans.map((t) => [t.owner, t.first]) },
        scriptSpans: spans,
        ...(water && { water }),
      }
    },
  })
}
export async function comparePillarVisit(name, game, reforge) {
  return compareSide(game, reforge, await visitSource(name), inspectVisit)
}
