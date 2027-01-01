import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { cavity } from './miao-clearing.mjs'
import { checkHolds, holdPlan } from './miao-holds.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { blackoutWindows, compact, member, renderPasses } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const order = [4, 0]
function shelter(ctx, src, views, actors, pages) {
  const program = [
    ['s188', 3155, 25092],
    ['s184', null, 26599],
  ]
  const runs = runOrder(ctx, program)
  checkProgram(ctx, src, runs, program)
  const waits = checkHolds(ctx, runs[1], holdPlan(src, program[1], 26639))
  const { emitted } = forestAudio(ctx, src)
  const starting = JSON.parse(ctx.original)
  const kit = travelKit(starting, order)
  assert.deepEqual([ctx.r.before, ctx.r.after, travelKit(ctx.save, order)], [kit, kit, kit])
  assert.deepEqual(heroes(ctx.save, kit.party, order), heroes(starting, kit.party, order))
  const path = views.flatMap((view) =>
    view.rooms.map((room) =>
      compact(room, ({ row }) => {
        for (const actor of row.cast) {
          if (member(actor.id)) continue
          const a = actors.get(row.world.scene).get(actor.id)
          assert(!a.autoLabel)
          assert.deepEqual(
            [actor.asset, ...actor.position, actor.frame],
            [a.spriteNum, a.x, a.y, a.currentFrameNum],
          )
        }
        return partyAt(row, [5, 2])
      }),
    ),
  )
  const poses = pages.map(({ frame }) =>
    partyAt(
      ctx.rows.find((q) => q.id === frame),
      [5, 2],
    ),
  )
  for (const [i, party] of poses.entries())
    assert.deepEqual(
      party.map((p) => p[2]),
      [i ? 'down' : 'up', 'up'],
    )
  return { shared: { kit, path, poses }, waits, emitted }
}

// The entrance changes the release cell before the first reveal. Verify
// both instructions and every intermediate camera, including the fade.
function door(cfg, rows, visits, ports) {
  const { commands } = cfg
  assert.deepEqual(
    ports.map(([ip]) => ip),
    [25093],
  )
  assert.deepEqual(commands[25093].operands, [10, 39, 0])
  assert.deepEqual(commands[26600].operands, [10, 38, 1])
  const [cut] = blackoutWindows(rows)
  assert(cut)
  const reveal = rows.slice(cut.end + 1, cut.to + 2)
  const cameras = new Map(reveal.map((q) => [q.id, [176, 504]]))
  return caveTransfers({ ...cfg, entryCameras: new Map([[25093, cameras]]) }, rows, visits, ports)
}
export async function compareCavity(game, reforge) {
  const source = await sideSource(cavity, [[26599, 26639, 's184']])
  assert.deepEqual(
    source.groups.map((g) => g.rows[0].ip),
    [26607, 26613, 26617, 26622, 26627, 26632],
  )
  return compareSide(game, reforge, source, (ctx, src) => {
    const prior = JSON.parse(ctx.original)
    assert.deepEqual(
      ctx.r.pages.map((p) => [p.id, p.scene]),
      source.groups.map(() => ['help-anu', 's184']),
    )
    // The command and release share a tick. Audio starts asynchronously
    // after the selected track is already visible in the submitted frame.
    assert.deepEqual(source.commands[26638].operands, [36, 0, 0])
    const released = ctx.story.events.findLast((e) => e.kind === 'control' && e.state)
    const draw = renderPasses(ctx.story)
    assert(released)
    return inspectScene(ctx, src, {
      inputs: source.groups.map(() => ['help-anu', confirm]),
      lengths: [19, ...(ctx.fresh ? [1] : [])],
      contacts: [['s188', 'e3155', [108, 31, 0]]],
      ports: [25092],
      track: 70,
      musicChanges: [
        ['music-stop', 70],
        ['music-start', 36],
      ],
      trackAt: (q, i) =>
        i ? 36 : q.world.scene === 's188' ? 70 : draw(q).order < released.order ? 0 : 36,
      active: (id, row) => existing(prior, src, id, row),
      transitions: door,
      special: shelter,
    })
  })
}
