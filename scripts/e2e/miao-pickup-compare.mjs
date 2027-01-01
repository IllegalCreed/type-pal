import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { patrols } from './miao-trails-compare.mjs'
import { wildlife } from './miao-wildlife.mjs'
import { confirm, notice, objectState, runOrder } from './mountain-dialogue.mjs'
import { actorStage, checkProgram } from './shushan-pillar-script.mjs'
import { addStock } from './shushan-pillar-visits.mjs'
import { rewards } from './shushan-rewards.mjs'
import { hasInk } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact, member } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'
import { askKey } from './yangzhou-visits.mjs'

async function pickupSource(spec) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  assert.equal(source.groups.length, spec.visits.length)
  for (const [i, v] of spec.visits.entries()) {
    const stage = actorStage(source, [v.scene, v.owner, v.first])
    const { rows, slot } = source.groups[i]
    const [msg] = stage.body.filter((c) => c.kind === 'dialog')
    const [{ text: id }] = msg.cue.rows
    assert.equal(rows.length, 1)
    assert.deepEqual(
      [rows[0].text, source.locale[id], slot, msg.cue.slot, msg.cue.autoAdvance],
      v.pages
        ? [v.text, v.text, 'top', 'top', undefined]
        : [v.text, v.text, 'narration', 'narration', 1400],
    )
    assert(id === rows[0].id || id.startsWith(`${rows[0].id}.v-`))
    rows[0].id = id
    const end = source.commands[v.last]
    assert.equal(end.op, 'end')
    assert.equal(Boolean(end.advance), v.empty)
    if (v.empty) assert.deepEqual(stage.next, { kind: 'complete' })
    if (v.mode === 'repeat') assert.equal(stage.next, undefined)
  }
  return source
}

function scrolls(ctx, src) {
  let from = 0
  const pages = src.groups.map((g) => {
    const start = ctx.rows.find((q) => q.id >= from && hasInk(q))
    assert(start)
    const end = ctx.rows.find((q) => q.id > start.id && !hasInk(q))
    assert(end)
    from = end.id + 1
    return notice({ ...ctx, rows: ctx.rows.filter((q) => q.id >= start.id && q.id <= end.id) }, g)
  })
  assert(!ctx.rows.some((q) => q.id >= from && hasInk(q)))
  return pages
}

function interactions(ctx, src) {
  const game = ctx.r.engine === 'game'
  const { spec } = src
  const program = spec.visits.flatMap((v) => [
    [v.scene, v.owner, v.first],
    ...(game && v.empty ? [[v.scene, v.owner, v.last + 1]] : []),
  ])
  const runs = runOrder(ctx, program)
  checkProgram(ctx, src, runs, program)
  const actions = [...ctx.steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const key = askKey(ctx.r.engine)
  let index = 0,
    pos = 0
  const spans = spec.visits.map((v) => {
    const take = (why) => {
      const [a, b] = actions[index++]
      assert.deepEqual(
        [a.phase, a.scene, a.key, a.reason, b.key],
        [spec.walks[v.leg].id, v.scene, key, `${why} e${v.owner}`, key],
      )
      return b.atMs
    }
    const run = runs[pos++]
    const calls = ctx.story.causes.filter((c) => c.runId === run.runId && c.phase === 'command')
    const start = calls[0].atMs
    assert(start >= take('ask'))
    const grants = calls.filter((q) =>
      game ? q.command.op === 'giveItem' : q.occurrence.command.command?.kind === 'giveItem',
    )
    // Game reaches the instruction once to request a pre-op page clear,
    // then executes that same instruction after confirmation. Timed notices
    // and the awaited Reforge command must dispatch their grant only once.
    assert.equal(grants.length, game && v.pages ? 2 : 1)
    const grant = grants.at(-1)
    const effects = rewards(calls, game, src.commands, v.first, v.last)
    assert.deepEqual(effects, [['giveItem', String(v.item), v.count]])
    if (v.pages) {
      assert.equal(v.pages, 1)
      const [action, keydown] = actions[index++]
      assert.deepEqual(
        [action.phase, action.scene, action.key, action.reason, keydown.key],
        [v.id, v.scene, key, confirm, key],
      )
      assert(keydown.atMs >= start && keydown.atMs <= grant.atMs)
      assert(keydown.order < grant.order)
      if (game) {
        assert.equal(grants[0].ip, grant.ip)
        assert(grants[0].order < keydown.order && grants[0].atMs <= keydown.atMs)
      }
    }
    if (v.empty) {
      const probe = take('empty')
      assert(probe >= grant.atMs)
      if (game) assert(runs[pos++].atMs >= probe)
    }
    if (v.mode === 'remove') {
      const hide = calls[0]
      if (game) assert.deepEqual(hide.command.operands, [65535, 0, 0])
      else
        assert.deepEqual(hide.occurrence.command.command, {
          kind: 'setEntityState',
          state: 0,
          target: { scene: v.scene, entity: `e${v.owner}` },
        })
      return { owner: v.owner, start, grant: grant.atMs, hiddenAfter: hide.order }
    }
    return { owner: v.owner, start, grant: grant.atMs }
  })
  assert.deepEqual([index, pos], [actions.length, runs.length])
  return spans
}

function standing(ctx, src, views, actors, pages, spans) {
  const { spec } = src
  const prior = JSON.parse(ctx.original)
  const roles = spec.start.scene === 's188' ? [4, 0] : [0]
  const before = travelKit(prior, roles)
  const kit = addStock(before, spec.visits)
  assert.deepEqual(ctx.r.before, before)
  assert.deepEqual(ctx.r.after, kit)
  assert.deepEqual(travelKit(ctx.save, roles), kit)
  assert.deepEqual(heroes(ctx.save, kit.party, roles), heroes(prior, kit.party, roles))
  const { ambient, emitted } = forestAudio(ctx, src, true)
  const sounds = bindBattleSounds(ctx.recording.events)
  const expected = spec.visits.flatMap((v) =>
    src.commands
      .slice(v.first, v.last + 1)
      .filter((c) => c.opcode === 71)
      .map((c) => c.operands[0]),
  )
  for (const list of [sounds.requests, sounds.sounds])
    assert.deepEqual(
      list.filter((q) => !ambient.has(q.cue)).map((q) => q.asset),
      expected,
    )
  for (const [i, v] of spec.visits.entries()) {
    const start = ctx.rows.find((q) => q.id === pages[i].frame)
    const clear = ctx.rows.find((q) => q.id > start.id && !hasInk(q))
    assert(clear && (v.pages || clear.id === pages[i].clear))
    if (v.mode === 'remove') {
      const before = ctx.rows.findLast((q) => q.atMs < spans[i].start)
      assert(before.cast.some((q) => q.id === `e${v.owner}`))
      assert(
        ctx.rows.some(
          (q) =>
            q.id > before.id &&
            q.id < start.id &&
            !q.cast.some((t) => t.id === `e${v.owner}`) &&
            !hasInk(q),
        ),
      )
    }
    assert(start.atMs >= spans[i].start && clear.atMs <= spans[i].grant + 100)
    if (v.empty) {
      if (ctx.save.gs)
        assert.equal(ctx.save.gs.allEventObjects[v.owner].triggerResume.ip, v.last + 1)
      else
        assert.equal(
          ctx.save.world.script.behaviors.entities[v.scene][`e${v.owner}`].trigger.cursor.at.kind,
          'completed',
        )
    }
    if (v.mode === 'remove') assert.equal(objectState(ctx.save, v.scene, v.owner, 2), 0)
  }
  const path = views.flatMap((view) =>
    view.rooms.map((room) =>
      compact(room, ({ row }) => {
        for (const a of row.cast) {
          if (member(a.id)) continue
          const actor = actors.get(row.world.scene).get(a.id)
          assert.equal(a.asset, actor.spriteNum)
          if (actor.autoLabel) continue
          const tree = a.id === 'e2931' && spec.fragment === '159'
          assert.deepEqual([a.position, a.facing], [[actor.x, actor.y], 'down'])
          if (!tree) assert.equal(a.frame, actor.currentFrameNum)
        }
        return partyAt(
          row,
          roles.map((role) => (role === 4 ? 5 : 2)),
        )
      }),
    ),
  )
  if (spec.fragment === '159') {
    const frame = (q) => q.cast.find((a) => a.id === 'e2931')?.frame
    assert.deepEqual(compact(ctx.rows, frame), [0, 1])
    const picked = ctx.rows.find((q) => frame(q) === 1)
    const text = ctx.rows.find(hasInk)
    assert(picked.atMs >= spans[0].start && picked.id < text.id && text.atMs - picked.atMs <= 150)
    if (ctx.fresh) assert.deepEqual(compact(ctx.reloaded, frame), [1])
  }
  const actorsInMotion =
    src.spec.start.scene === 's192'
      ? { animals: wildlife(ctx, src, views) }
      : { patrols: patrols(ctx, src, views) }
  return { shared: { path, kit }, emitted, spans, ...actorsInMotion }
}

export async function compareGathering(spec, lengths, game, reforge) {
  return compareSide(game, reforge, await pickupSource(spec), (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    const contacts = spec.visits.flatMap((v) => {
      const contact = [v.scene, `e${v.owner}`, [...spec.walks[v.leg].completion.position, 0]]
      return ctx.r.engine === 'game' && v.empty ? [contact, contact] : [contact]
    })
    const spans = interactions(ctx, src)
    const manual = spec.visits.every((v) => v.pages === 1)
    assert(manual || spec.visits.every((v) => v.pages === 0))
    return inspectScene(ctx, src, {
      interactions: () => spans,
      lengths: [...lengths, ...(ctx.fresh ? [1] : [])],
      contacts,
      ports: [],
      track: spec.track,
      active(id, q, pass, restored) {
        const removal = spans.find((t) => t.hiddenAfter && id === `e${t.owner}`)
        if (removal && (restored || pass.order > removal.hiddenAfter)) return false
        const w = restored ? ctx.save : prior
        return existing(w, src, id, q)
      },
      timedNotices: manual ? undefined : scrolls,
      special: standing,
    })
  })
}
