import assert from 'node:assert/strict'
import { sideSource } from './baihe-side-evidence.mjs'
import { outpost } from './guiyin-outpost.mjs'
import { outpostBattle } from './guiyin-outpost-battle.mjs'
import { outpostCast } from './guiyin-outpost-cast.mjs'
import { executable } from './script-execution-contract.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { compact } from './story-world-frames.mjs'
import { caveInputs } from './suzhou-cave-compare.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { checkInteractiveWaits, checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export const outpostSource = () => sideSource(outpost, [[10805, 10830]])
export function readOutpostRecording(path, engine, source, findings) {
  const { walks, freshStep, freshFacing } = outpost
  return readSuzhouRecording(path, engine, source, findings, {
    ...outpost,
    verifyWalk: (r, t, f) =>
      verifySuzhouWalk(r, t, f, walks, freshStep, fieldBoundary(freshStep, freshFacing)),
  })
}

const advance = 'confirm the fully drawn story page'
const settle = 'confirm drawn team-33 settlement'

function readPages({ r, rows, steps, issue }, source) {
  const { commands, groups, locale } = source
  const game = r.engine === 'game'
  const key = game ? 'Space' : 'Enter'
  assert.deepEqual(
    [...steps.delivered.keys()]
      .filter((a) => a.phase !== 'terminal-save')
      .map((a) => [a.phase, a.key, a.reason]),
    [
      ...groups.map(() => ['demand-mengci', key, advance]),
      ...r.settlement.map(() => ['story-battle', key, settle]),
    ],
  )
  const confirmation = presses(r, steps.delivered, advance)
  assert.deepEqual([r.pages.length, groups.length, confirmation.length], [5, 5, 5])
  const pages = inspectStoryDialogue(
    rows,
    r.pages,
    groups,
    commands,
    confirmation,
    r.engine,
    locale,
    issue,
  )
  const first = checkTyping(rows, groups, confirmation, commands, game, [])
  assert.equal(first.length, 5)
  for (const [i, page] of r.pages.entries()) {
    assert.equal(page.id, 'demand-mengci')
    const draw = rows.find((q) => q.id === page.sampledFrame)
    assert(draw && draw.dialogueWait === groups[i].slot && draw.atMs <= confirmation[i].atMs)
    assert(first[i].id <= page.readyFrame && page.readyFrame <= page.sampledFrame)
  }
  return pages
}

function gameScript(ctx, runs, ops, source) {
  assert.deepEqual(
    runs.map((x) => [x.actor, x.ip]),
    [
      [935, 10805],
      [935, 10828],
    ],
  )
  const commands = ctx.story.causes.filter((c) => c.phase === 'command' && c.channel === 'trigger')
  const script = Array.from({ length: 26 }, (_, i) => 10805 + i)
  assert.deepEqual(compact(commands.map((c) => c.ip)), script)
  assert.deepEqual(compact(ops.map((c) => c.ip)), script)
  for (const q of commands) {
    assert.equal(q.runId, runs[Number(q.ip >= 10828)].runId)
    assert.deepEqual(q.command, source.commands[q.ip])
  }
  return commands.slice(-3, -1)
}

function reforgeScript(ctx, runs, ops, source) {
  assert.equal(runs.length, 1)
  const [run] = runs
  const { scene, entity, channel, behavior } = run.author
  assert.deepEqual(
    [scene, entity, channel, behavior, run.stage],
    ['s055', 'e935', 'trigger', 'legacy-001', 'initial'],
  )
  const owner = source.definitions.s055.entities.find((e) => e.id === entity)
  const [stage] = owner.behaviors.trigger[behavior].flow.stages
  const commands = ctx.story.causes.filter((q) => q.phase === 'command' && q.runId === run.runId)
  const body = stage.body
  assert.deepEqual(
    commands.map((c) => c.occurrence.command),
    body.map((op) => {
      if (op.kind !== 'startBattle') return executable(op)
      const { kind, ...request } = op
      return { kind, request }
    }),
  )
  const path = body.map((op, i) => ['initial', i, op.kind])
  assert.deepEqual(
    ops.map((q) => [...q.path, q.op]),
    path,
  )
  assert.deepEqual(
    commands.map((q) => q.occurrence.path),
    path.map((q) => q.slice(0, 2)),
  )
  const target = { scene, entity }
  assert.deepEqual(body.slice(0, 3), [
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 100 },
  ])
  checkInteractiveWaits(ctx.story, [[run, [1]]])
  assert.deepEqual(
    body.slice(3, 12).map((q) => q.kind),
    Array.from({ length: 9 }, (_, i) => (i % 2 ? 'clearDialog' : 'dialog')),
  )
  assert.deepEqual(body.slice(12), [
    { kind: 'startBattle', boss: true, fieldId: 45, enemyTeamId: 'team-33' },
    ...['e934', 'e935'].map((id) => ({
      kind: 'setEntityState',
      state: 0,
      target: { scene, entity: id },
    })),
  ])
  const closes = ctx.story.causes.filter((q) => q.phase === 'dialogue' && q.source === 'close')
  assert.deepEqual(
    closes.map((q) => [q.occurrence.path, q.afterSlots]),
    [3, 5, 7, 9, 11].map((i) => [['initial', i], []]),
  )
  for (const [i, q] of closes.entries()) {
    const call = commands[4 + 2 * i]
    const clear = ctx.story.causes.filter(
      (x) =>
        x.phase === 'dialogue-clear-request' &&
        x.occurrence?.id === call.occurrence.id &&
        x.runId === run.runId,
    )
    assert.deepEqual(
      clear.map((x) => x.source),
      [i === 4 ? 'battle-entry' : 'clearDialog'],
    )
    assert(
      call.order < clear[0].order &&
        clear[0].order < q.order &&
        q.order < commands[5 + 2 * i].order,
    )
  }
  return commands.slice(-2)
}

function verifyDispersal(ctx, source, timing, battle) {
  const { r, story, fresh, recording } = ctx
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  const ops = recording.events.filter((q) => q.kind === 'script-op')
  const before = JSON.parse(ctx.original)
  for (const n of [934, 935]) {
    const raw = source.commands[10764 + n - 934]
    assert.deepEqual([raw.opcode, ...raw.operands], [37, n + 1, 10805, 0])
    if (game) {
      const npc = before.gs.npcs.find((q) => q.id === n)
      assert.deepEqual([npc.triggerMode, npc.triggerLabel, npc.sState], [6, 'L_10805', 2])
    } else
      assert.deepEqual(before.world.script.behaviors.entities.s055[`e${n}`].trigger.selection, {
        kind: 'use',
        value: 'legacy-001',
      })
  }
  assert.deepEqual(
    source.commands.slice(10826, 10830).map((q) => [q.opcode, ...q.operands]),
    [
      [74, 45, 0, 0],
      [7, 33, 0, 0],
      [73, 935, 0, 0],
      [73, 936, 0, 0],
    ],
  )
  const retire = (game ? gameScript : reforgeScript)(ctx, runs, ops, source)
  for (const [i, q] of retire.entries()) {
    assert(q.atMs >= battle.won.atMs && q.atMs <= battle.control.atMs)
    assert(q.order < timing.orders[i] && (!i || timing.orders[i - 1] < q.order))
  }
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  for (const q of fresh ? [story, fresh] : [story]) {
    const { scene, control, routeReady, routeDialogue, money } = q.final
    assert.deepEqual(
      [scene, control, routeReady, routeDialogue, money],
      ['s055', true, true, false, battle.shared.cash],
    )
  }
}

export function inspectOutpostEvidence(ctx, source) {
  const { r, story, fresh, steps, rows, side } = ctx
  for (const p of Object.values(caveInputs))
    assert(r.dependencies.definition.declared.includes(p) && r.hashes[p], p)
  if (r.engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const lengths = steps.walks.map((t) => t.length)
  assert.deepEqual(lengths, fresh ? [184, 1] : [184])
  const pages = readPages(ctx, source)
  const { formation, turns, timing, counts } = outpostCast(ctx, source)
  const battle = outpostBattle(ctx, source, presses(r, steps.delivered, settle))
  verifyDispersal(ctx, source, timing, battle)
  const witnesses = [
    witness(rows[0], r.markers.start, outpost.startEvent),
    { id: 'guard-turn', frame: timing.turnFrame },
    ...pages.map((q, i) => ({ id: `page-${i}`, frame: q.frame })),
    { id: 'command-menu', frame: battle.frame },
    witness(rows.at(-1), r.markers.end, outpost.endEvent),
  ]
  return {
    shared: {
      steps: lengths,
      formation,
      turns,
      pages: pages.map((p) => [p.slot, p.ids]),
      battle: battle.shared,
    },
    side: {
      ...side,
      steps: lengths,
      pages,
      witnesses,
      cast: { turns, counts, ...timing },
      battle: { ...battle.shared, pages: [] },
    },
  }
}
export async function inspectOutpost(path, engine, source, findings) {
  return inspectOutpostEvidence(await readOutpostRecording(path, engine, source, findings), source)
}
export async function compareOutpost(game, reforge) {
  return compareSuzhouPair(outpost.fragment, game, reforge, await outpostSource(), inspectOutpost)
}
