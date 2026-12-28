import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { candy } from './capital-candy.mjs'
import { opera } from './capital-opera.mjs'
import { checkApproach } from './capital-quay-compare.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { aftermath, forestHealing } from './mountain-aftermath.mjs'
import { confirm, money, runOrder } from './mountain-dialogue.mjs'
import { compareRenderedDialogue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'
import { modalFrames } from './yangzhou-prison-dialogue.mjs'
import { askKey } from './yangzhou-visits.mjs'

const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i)
const castPath = (room) => compact(room, ({ row }) => partyAt(row, [7, 2]))
const contacts = (spec) =>
  spec.visits.map((v) => [v.scene, `e${v.owner}`, [...spec.walks[v.leg].completion.position, 0]])
const verse = ['initial', 'legacy-002', 'legacy-003', 'legacy-004']
const stage = (i) => (i < 4 ? 'initial' : verse[i - 4])
const leaf = (c) => c.occurrence.command.command ?? c.occurrence.command

function quiet(ctx) {
  const sounds = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([sounds.requests, sounds.sounds], [[], []])
  assert(ctx.fresh, 'a city detour needs its own reload')
}

function calls(ctx, source, show) {
  const { r, story, recording } = ctx
  const game = r.engine === 'game'
  const start = show
    ? [
        ['s107', 1991, 15499],
        ['s112', 2089, 36445],
      ]
    : []
  const { visits } = source.spec
  const runs = runOrder(ctx, [
    ...start,
    ...visits.map((v, i) => [v.scene, v.owner, v.first, 'default', stage(i)]),
  ])
  const events = recording.events.filter((e) => e.kind === 'scene-route-trigger')
  assert.deepEqual(
    events.map((e) => [e.scene, e.owner, e.position]),
    [
      ...(show
        ? [
            ['s107', 'e1991', [83, 21, 0]],
            ['s112', 'e2089', [146, 68, 0]],
          ]
        : []),
      ...contacts(source.spec),
    ],
  )
  return visits.map((v, i) => {
    const idx = i + start.length
    const run = runs[idx].runId,
      owner = `e${v.owner}`
    const chain = story.causes.filter((q) => q.runId === run)
    const issued = chain.filter((c) => c.phase === 'command')
    const at = events[idx].atMs
    assert(at <= issued[0].atMs)
    const record = { run, owner, at }
    if (game) {
      for (const c of issued)
        assert.deepEqual(
          [c.actor, c.channel, c.command],
          [v.owner, 'trigger', source.commands[c.ip]],
        )
      const ips = compact(issued, (c) => c.ip)
      const expected = show
        ? range(v.first, v.last)
        : i
          ? range(17179, 17184)
          : [17179, 17180, 17181, 17178]
      assert.deepEqual(ips, expected, owner)
      Object.assign(record, { ips, ended: issued.at(-1).atMs })
    } else {
      const answer = show ? undefined : { yes: i === 1, delta: i ? -30 : 0 }
      Object.assign(record, reforgeRun(chain, source, v.scene, owner, 'default', stage(i), answer))
      if (show) ownership(chain, issued, [2105, 2105, 2107, null, 2109, 2109, 2109, 2109][i])
    }
    if (!show)
      record.prompt = issued.find((c) => (game ? c.ip === 17181 : leaf(c).kind === 'confirm')).atMs
    assert(!runs[idx + 1] || record.ended <= runs[idx + 1].atMs)
    return record
  })
}

// Clearing a retained page and releasing the actor have different callers.
// Require the painted slot to close before a foreground turn or release.
function ownership(chain, issued, n) {
  const target = n ? `e${n}` : null
  const turns = issued.filter((c) => ['takeEntity', 'releaseEntity'].includes(leaf(c).kind))
  assert.deepEqual(
    turns.map((c) => leaf(c)),
    target
      ? ['takeEntity', 'releaseEntity'].map((kind) => ({
          kind,
          target: { scene: 's112', entity: target },
        }))
      : [],
  )
  const visible = issued.filter((c) => leaf(c).kind === 'dialog')
  const changes = chain.filter(
    (c) =>
      c.phase === 'dialogue-clear-request' ||
      (c.phase === 'dialogue' && ['open', 'close'].includes(c.source)),
  )
  let j = 0
  for (const previous of visible) {
    const i = issued.indexOf(previous)
    const opened = changes[j++]
    const slot = leaf(previous).cue.slot ?? 'bottom'
    assert.deepEqual(
      [
        opened.source,
        opened.occurrence.id,
        opened.beforeSlots,
        opened.afterSlots.map((q) => q.slot),
      ],
      ['open', previous.occurrence.id, [], [slot]],
    )
    const clear = issued[i + 1]
    let order = opened.order
    // e2108 has no turn to release. Its last page closes on script return.
    if (clear) {
      assert.equal(leaf(clear).kind, 'clearDialog')
      const req = changes[j++]
      assert(req)
      assert.deepEqual([req.source, req.occurrence.id], ['clearDialog', clear.occurrence.id])
      assert(order < clear.order && clear.order < req.order)
      order = req.order
    } else assert.equal(target, null)
    const closed = changes[j++]
    assert(closed)
    assert.deepEqual(
      [
        closed.source,
        closed.occurrence.id,
        closed.beforeSlots.map((q) => q.slot),
        closed.afterSlots,
      ],
      ['close', previous.occurrence.id, [slot], []],
    )
    assert(order < closed.order && (!issued[i + 2] || closed.order < issued[i + 2].order))
  }
  assert.equal(j, changes.length)
  if (!target) return
  const [take, release] = turns
  const done = chain.filter((c) => c.phase === 'leaf-completed')
  const end = (c) => done.find((d) => d.occurrence.id === c.occurrence.id)
  assert.equal(end(take).lifecycle.authority[target].kind, 'script')
  assert.equal(end(release).lifecycle.authority[target], undefined)
  for (const c of issued.filter((t) => t.order > take.order && t.order <= release.order))
    assert.equal(c.lifecycle.authority[target].kind, 'script')
  assert(
    issued.some(
      (c) => c.order > take.order && c.order < release.order && leaf(c).kind === 'dialog',
    ),
  )
}

function theatreCast(ctx, rooms, runs) {
  const [entry, reloaded] = rooms
  const { r, rows } = ctx
  const people = [
    ['e2105', [992, 1472], 'left', 3, 'down', 0],
    ['e2106', [976, 1512], 'left', 3],
    ['e2107', [880, 1496], 'left', 3, 'right', 9],
    ['e2108', [832, 1488], 'left', 1, 'right', 3],
  ]
  const poses = []
  const active = (id, k) =>
    id === 'e2105' ? k >= 3 && k <= 5 : id === 'e2107' ? k === 6 : id === 'e2108' && k >= 7
  for (const [i, page] of r.pages.entries()) {
    const row = rows.find((q) => q.id === page.sampledFrame)
    poses.push(
      people.map(([id, p, f, n, g, m]) => {
        const actor = row.cast.find((t) => t.id === id)
        const expected = active(id, i) ? [g, m] : [f, n]
        assert.deepEqual(
          [actor.position, actor.facing, actor.frame],
          [p, ...expected],
          `${id} page ${i + 1}`,
        )
        return expected
      }),
    )
  }
  // The troupe owns the lines of all four verses. Each new search may
  // catch another idle frame, but the cast cannot change mid-verse.
  const frames = runs.slice(4).map(({ at, ended }, i) => {
    const inside = entry.filter(({ row }) => row.atMs >= at && row.atMs < ended && row.slots.length)
    const positions = actorDraws(inside, 'e2109')
    assert.equal(positions.length, 1, `troupe moved during verse ${i + 1}`)
    assert(inside.length && inside.every(({ row }) => row.cast.some((v) => v.id === 'e2109')))
    return positions[0][3]
  })
  // Turns are often shorter than one line. Inspect changes between sampled
  // pages too, including the one retained facing after save and reload.
  const tracks = [[0, 1, 0, 1, 0], [0], [0, 1, 0], [0, 1]]
  for (const [i, [id, pos, a, b, c, d]] of people.entries()) {
    const expected = tracks[i].map((k) => [...pos, ...(k ? [c, d] : [a, b])])
    assert.deepEqual(actorDraws(entry, id), expected, id)
    assert.deepEqual(actorDraws(reloaded, id), [expected.at(-1)], id)
  }
  const actor = actorDraws(reloaded, 'e2109')
  assert(actor.length)
  for (const [x, y, d, f] of actor) {
    assert.deepEqual([x, y, d], [784, 1368, 'down'])
    assert([0, 1, 2, 3, 4].includes(f))
  }
  return { poses, performerFrames: frames }
}

function inspectOpera(ctx, source) {
  quiet(ctx)
  const { visits, walks } = source.spec
  const inputs = visits.flatMap((v, i) => [
    [visits[i - 1]?.leg === v.leg ? visits[i - 1].id : walks[v.leg].id, `ask e${v.owner}`],
    ...Array(v.pages).fill([v.id, confirm]),
  ])
  return inspectScene(ctx, source, {
    inputs,
    track: 12,
    lengths: [1, 2, 41, 2, 5, 3, 9, 1],
    ports: [15499],
    active: () => undefined,
    contacts: [
      ['s107', 'e1991', [83, 21, 0]],
      ['s112', 'e2089', [146, 68, 0]],
      ...contacts(source.spec),
    ],
    special(c, src, views, actors) {
      const { r, save, steps } = c
      const game = r.engine === 'game'
      const runs = calls(c, src, true)
      const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
      let k = 0,
        p = 0
      for (const [i, v] of visits.entries()) {
        const run = runs[i]
        assert(actions[k++][1].atMs <= run.at)
        for (let j = 0; j < v.pages; j++) {
          const edge = actions[k++][1]
          assert(run.at < edge.atMs && edge.atMs <= run.ended)
          assert.deepEqual([r.pages[p].id, r.pages[p].scene], [v.id, v.scene])
          p++
        }
      }
      assert.equal(k, actions.length)
      assert.equal(p, 24)
      if (game)
        assert.deepEqual(save.gs.npcs.find((t) => t.id === 2110).triggerResume, { ip: 21643 })
      else
        assert.deepEqual(save.world.script.behaviors.entities.s112.e2110.trigger.cursor, {
          behavior: 'default',
          at: { kind: 'stage', stage: 'legacy-004' },
        })
      const path = checkApproach(c, src, views, actors)
      path.push(castPath(views[1].rooms[0]))
      fieldCast(views, actors, src, game, new Set(['e2109', 'e2105', 'e2106', 'e2107', 'e2108']))
      const parties = views.map((v) => v.rooms.at(-1))
      const { poses, performerFrames } = theatreCast(c, parties, runs)
      const state = aftermath(c, true, true)
      return { shared: { state, path, poses }, runs, performerFrames }
    },
  })
}
export async function compareOpera(g, r) {
  const source = await sideSource(
    opera,
    opera.visits.map((v) => [v.first, v.last, v.scene]),
  )
  return compareSide(g, r, source, inspectOpera)
}

// A refusal and a purchase are two distinct searches. Both open on No.
// Neither prompt is a dialogue-advance input or a manually closed page.
function selections(c, source, runs) {
  const { r, rows, steps } = c
  const game = r.engine === 'game'
  const { spec, questions, commands, locale } = source
  const kit = structuredClone(r.before)
  const prompts = new Set(),
    overlay = new Set(),
    submit = [],
    answers = []
  const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  let k = 0
  assert.deepEqual([r.choices.length, kit.money, kit.inventory[80] ?? 0], [2, 33224, 0])
  for (const [i, v] of spec.visits.entries()) {
    const run = runs[i]
    const take = (key, reason) => {
      const [a, edge] = actions[k++]
      assert.deepEqual(
        [a.scene, a.phase, a.key, edge.key, a.reason],
        [v.scene, v.id, key, key, reason],
      )
      return edge.atMs
    }
    const answer = r.choices[i]
    const { default: first, selected, startedAt, endedAt } = answer
    assert.deepEqual([answer.id, answer.owner, answer.before], [v.id, 2085, kit])
    const owner = game ? v.last : i + 1
    for (const [q, yes] of [
      [first, false],
      [selected, v.yes],
    ])
      assert.deepEqual([q.id, q.owner, q.selectedYes], [i + 1, owner, yes])
    const request = take(askKey(r.engine), 'ask e2085')
    assert(
      startedAt <= request && request <= run.at && run.at <= run.prompt && run.prompt <= first.atMs,
    )
    if (v.yes) {
      const arrow = take('ArrowRight', 'select Yes')
      assert(first.atMs <= arrow && arrow <= selected.atMs && first.atMs < selected.atMs)
      kit.money -= 30
      kit.inventory[80] = 1
    } else assert.deepEqual(first, selected)
    const end = take('Enter', `answer ${v.id}`)
    assert(
      selected.atMs <= answer.atMs &&
        answer.atMs <= end &&
        end <= run.ended &&
        run.ended <= endedAt,
    )
    modalFrames(c, { ip: v.last }, answer, source, end, prompts, overlay)
    assert.deepEqual(answer.after, kit)
    submit.push({ key: 'Enter', atMs: end })
    answers.push([v.id, v.yes, kit.money, kit.inventory[80] ?? 0])
  }
  assert.equal(k, actions.length)
  assert.deepEqual(r.after, kit)
  const plain = rows.filter((q) => !prompts.has(q)),
    painted = rows.filter((q) => !overlay.has(q))
  const shown = [questions[17181], questions[17181]]
  const full = compareRenderedDialogue(
    painted.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots })),
    shown,
    locale,
  )
  assert.deepEqual(full.findings, [])
  assert.equal(checkTyping(painted, shown, submit, commands, game, []).length, 2)
  return { plain, painted, answers }
}

function candyState({ r, original, save, story, fresh }) {
  const start = JSON.parse(original)
  const native = (w, kit) => {
    const ids = ['lin-yueru', 'li-xiaoyao']
    const team = heroes(w, ids, [2, 0]).toReversed()
    const [li] = team
    assert.deepEqual(kit, {
      party: ids,
      money: money(w),
      skills: li.known.toSorted(),
      weapon: li.equipment.weapon,
      inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
    })
    return team
  }
  const team = native(start, r.before)
  assert.deepEqual(native(save, r.after), team)
  assert.deepEqual([story.final.money, fresh.final.money], [33194, 33194])
  return { team: forestHealing(team, r.engine), kit: r.after }
}

async function inspectCandy(ctx, source) {
  quiet(ctx)
  const { r, side } = ctx
  const original = await readEvidenceArtifact(dirname(side.report), r.presentation)
  assert.equal(original.binding.status, 'verified')
  const runs = calls(ctx, source, false)
  const { painted, plain, answers } = selections({ ...ctx, rendered: original.value }, source, runs)
  return inspectScene({ ...ctx, rows: painted }, source, {
    track: 12,
    lengths: [12, 1],
    ports: [],
    active: () => undefined,
    contacts: contacts(candy),
    manualPages: plain,
    submissions: ctx.rows,
    interactions: () => runs,
    special(c, src, views, actors) {
      fieldCast(views, actors, src, r.engine === 'game', new Set(['e2072']))
      const rooms = views.map((v) => v.rooms[0])
      const path = rooms.map(castPath)
      const boat = rooms.map((room) => {
        assert.deepEqual(actorDraws(room, 'e2085'), [[1248, 816, 'down', 0]])
        assert.deepEqual(actorDraws(room, 'e2071'), [[1296, 936, 'left', 3]])
        const poses = actorDraws(room, 'e2072')
        assert(poses.length > 0)
        for (const [x, y, facing, frame] of poses) {
          assert.deepEqual([x, y, facing], [1296, 968, 'down'])
          assert([0, 1].includes(frame))
        }
        return poses.map((p) => p[3])
      })
      assert(boat[0].length >= 2, 'boat never rocked while approaching the stall')
      return { shared: { state: candyState(c), path, answers }, runs, boat, answers }
    },
  })
}
export async function compareCandy(g, r) {
  const source = await sideSource(candy, [])
  const prompts = sourceDialogueGroups(source.commands, [
    { scene: 's111', first: 17179, last: 17180, initialSlot: 'top' },
  ])
  assert.deepEqual(
    prompts.map((p) => p.rows.map((t) => t.id)),
    [['dlg.5987']],
  )
  source.questions = { 17181: prompts[0] }
  return compareSide(g, r, source, inspectCandy)
}
