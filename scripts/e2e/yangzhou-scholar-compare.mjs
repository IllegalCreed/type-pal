import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { fieldSounds } from './mountain-audio.mjs'
import {
  confirm,
  escorts,
  formation,
  notice,
  objectState,
  plainPages,
  result,
  runOrder,
  travel,
} from './mountain-dialogue.mjs'
import { assertPromptFrames } from './side-stories/city-prompt.mjs'
import { witness } from './story-world-frames.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { bargain, scholar } from './yangzhou-scholar.mjs'
import { askKey } from './yangzhou-visits.mjs'

const area = 's102'
export function scholarKeys(spec, engine, edges, prompt) {
  const key = askKey(engine)
  const choose = spec.bargain ? [] : [['ArrowRight', 'select Yes']]
  const ask = [key, 'ask e1882']
  const say = (n) => Array(n).fill([key, confirm])
  assert.deepEqual(
    edges.map(([a]) => [a.key, a.reason]),
    [
      ask,
      ...say(4),
      ...choose,
      [key, 'answer scholar'],
      ...say(1),
      ...(spec.bargain ? [ask, ...say(1), ask, ...say(6)] : []),
    ],
  )
  const draw = prompt.default,
    selected = prompt.selected
  const afterQuestion = edges[4][1]
  const submit = edges[5 + choose.length][1]
  assert.deepEqual(
    [draw.selectedYes, draw.owner, selected.selectedYes, selected.id, selected.owner],
    [false, engine === 'game' ? 21207 : draw.owner, !spec.bargain, draw.id, draw.owner],
  )
  assert(Number.isInteger(draw.id) && draw.id > 0 && Number.isInteger(draw.owner))
  assert(
    afterQuestion.atMs < draw.atMs &&
      draw.atMs <= selected.atMs &&
      selected.atMs <= prompt.atMs &&
      prompt.atMs <= submit.atMs,
  )
  if (spec.bargain) assert.deepEqual(draw, selected)
  else assert(draw.atMs <= edges[5][1].atMs && edges[5][1].atMs <= selected.atMs)
  return submit
}
function inspect(ctx, source) {
  const { spec, groups } = source
  const { r, steps, rows, story, save, original, recording } = ctx
  const prompt = r.scholar
  const game = r.engine === 'game'
  const edges = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const submit = scholarKeys(spec, r.engine, edges, prompt)
  const targets = [[area, 1882, 21184]]
  if (spec.bargain)
    targets.push(
      [area, 1882, 21226, 'default', 'recovered-001'],
      [area, 1882, 21230, 'default', 'recovered-002'],
    )
  const runs = runOrder(ctx, targets)
  const contacts = recording.events.filter((x) => x.kind === 'scene-route-trigger')
  assert.deepEqual(
    contacts.map((c) => [c.scene, c.owner, c.position]),
    targets.map(() => [area, 'e1882', [119, 50, 0]]),
  )
  const asks = edges.filter(([a]) => a.reason === 'ask e1882')
  for (const [i, c] of contacts.entries())
    assert(asks[i][1].atMs <= c.atMs && c.atMs <= runs[i].atMs)
  const paid = spec.bargain ? 21261 : 21216
  if (game) {
    const commands = story.causes.filter(
      (c) => c.phase === 'command' && runs.some((q) => q.runId === c.runId),
    )
    for (const c of commands) assert.deepEqual([c.actor, c.command], [1882, source.commands[c.ip]])
    const route = commands.map((c) => c.ip).filter((ip, i, ips) => !i || ip !== ips[i - 1])
    const span = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
    assert.deepEqual(route, [
      ...span(21184, 21207),
      ...(spec.bargain ? span(21220, 21264) : span(21208, 21219)),
    ])
  } else {
    const actions = story.causes
      .filter((c) => c.phase === 'leaf-completed' && runs.some((q) => q.runId === c.runId))
      .map((q) => q.occurrence.command.command ?? q.occurrence.command)
    assert.deepEqual(
      actions.filter((a) => ['giveMoney', 'setEntityState', 'setFollowers'].includes(a.kind)),
      [
        { kind: 'giveMoney', delta: spec.amount },
        { kind: 'setEntityState', target: { scene: area, entity: 'e1882' }, state: 0 },
        { kind: 'setFollowers', sprites: [`sprite-${spec.follower}`] },
      ],
    )
  }
  assert.equal(source.commands[paid].operands[0], spec.amount)
  assert.equal(source.commands[paid + 2].operands[0], spec.follower)
  const start = JSON.parse(original)
  assert.deepEqual(
    [
      objectState(start, area, 1882, 2),
      escorts(start),
      objectState(save, area, 1882, 2),
      escorts(save),
    ],
    [2, [], 0, [spec.follower]],
  )
  const cash = notice(ctx, groups.at(-1))
  const state = travel(ctx, spec.amount)
  assert.deepEqual(r.after, { ...r.before, money: state.money })
  const overlay = new Set()
  const hidden = rows.filter((q) => q.atMs >= prompt.default.atMs && q.atMs < submit.atMs)
  assert(hidden.length)
  if (!game) {
    for (const q of rows)
      if (!q.painted) {
        assert(
          !q.world && !q.black && !q.fading && q.atMs > edges[4][1].atMs && q.atMs < submit.atMs,
        )
        overlay.add(q)
      }
    assert(overlay.size && hidden.every((q) => overlay.has(q)))
  }
  const modal = rows.findLast(
    (q) => q.painted && q.atMs < submit.atMs && q.slots.some((s) => s.slot === 'top'),
  )
  assert(modal && modal.atMs > edges[4][1].atMs)
  const question = {
    ...witness(modal),
    ids: groups[4].rows.map((t) => t.id),
    confirmedAtMs: submit.atMs,
  }
  const frames = rows.filter(
    (q) => (q.atMs < edges[4][1].atMs || q.atMs >= submit.atMs) && q.id < cash.frame,
  )
  const pages = plainPages(
    ctx,
    source,
    frames,
    groups.filter((g, i) => i !== 4 && g.slot !== 'narration'),
    { nextNotice: rows.find((q) => q.id === cash.frame) },
  )
  pages.splice(4, 0, question)
  pages.push(cash)
  assert.equal(pages.length, groups.length)
  const reload = new Set(ctx.reloaded)
  for (const q of [...rows, ...ctx.reloaded]) {
    if (overlay.has(q)) continue
    assert(q.lit && !q.fading && !q.effects.battle && !q.effects.shake)
    const lead = q.cast.find((c) => c.id === 'party')
    const hired = reload.has(q) || q.id >= cash.clear
    const turned = q.atMs >= contacts[0].atMs
    const moved = lead.position[0] === 1088
    const guest = q.cast.filter((c) => c.id.startsWith('follower-'))
    assert.deepEqual(
      guest.map((c) => [c.id, c.asset, c.position, c.facing]),
      hired ? [['follower-0', spec.follower, moved ? [1056, 1376] : [1040, 1384], 'up']] : [],
      `scholar trail at draw ${q.id}`,
    )
    const visible = !hired && lead.position[0] >= 960
    assert.deepEqual(
      q.cast
        .filter((c) => c.id.startsWith('e'))
        .map((c) => [c.id, c.asset, c.position, c.facing, c.frame]),
      visible ? [['e1882', 83, [1120, 1344], turned ? 'down' : 'right', turned ? 0 : 9]] : [],
      `scholar in the field at draw ${q.id}`,
    )
  }
  assert.deepEqual(
    recording.events
      .filter((e) => e.kind.startsWith('music-'))
      .map((e) => [e.kind, e.track, e.context]),
    restoreMusicEvents(r, 35).map((v) => [...v, 'running']),
  )
  assert(!recording.events.some((e) => e.kind === 'prepared'))
  const formationPath = formation(ctx, spec, { overlay })
  return result(
    ctx,
    spec,
    pages,
    { state, formation: formationPath, selected: !spec.bargain, follower: spec.follower },
    { state, choice: prompt, ambient: fieldSounds(ctx, source) },
    [...new Set([prompt.default, prompt.selected])]
      .map((q) => ({
        id: q.selectedYes ? 'prompt-yes' : 'prompt-no',
        frame: rows.find((t) => t.atMs >= q.atMs).id,
      }))
      .slice(0, spec.bargain ? 1 : 2),
  )
}

export async function scholarSource(spec) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  assert.equal(source.groups.length, spec.bargain ? 14 : 7)
  // Separate trigger runs clear the previous speaker even if their IPs
  // happen to be consecutive. The Yes/No continuation shares its caller.
  const visits = spec.visits.flatMap((v, i) => Array(v.pages).fill(Math.max(0, i - 1)))
  assert.equal(visits.length, source.groups.length)
  source.groups = source.groups.map((g, i) => ({ ...g, visit: visits[i] }))
  const question = source.groups[4]
  assert.deepEqual(
    question.rows.map((r) => r.ip),
    [21204, 21205, 21206],
  )
  source.spec = {
    ...spec,
    verifyFilm(r, rendered) {
      assertPromptFrames({ engine: r.engine, rendered }, r.scholar, r.scholar, [question])
    },
  }
  return source
}
const compare = async (spec, g, r) => compareSide(g, r, await scholarSource(spec), inspect)
export const compareScholar = (g, r) => compare(scholar, g, r)
export const compareBargain = (g, r) => compare(bargain, g, r)
