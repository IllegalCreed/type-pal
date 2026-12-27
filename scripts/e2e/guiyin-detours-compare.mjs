import assert from 'node:assert/strict'
import { followParty, visitSource } from './baihe-revisit-compare.mjs'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { doors } from './guiyin-doors.mjs'
import { guide } from './guiyin-guide.mjs'
import { guidePose } from './guiyin-guide-cast.mjs'
import { trailCast } from './guiyin-hike-cast.mjs'
import { executable } from './script-execution-contract.mjs'
import { cameraAt, foot, hasInk } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'

const doorRoute = {
  spec: doors,
  track: 19,
  lengths: [13, 3, 1],
  origins: [[1264, 1016, 3]],
  opening: {
    positions: [
      [1264, 1016],
      [1216, 1024],
      [1248, 1024],
    ],
    rear: 2,
    trail: [
      { pos: [1248, 1008], dir: 2 },
      { pos: [1264, 1016], dir: 3 },
    ],
  },
  restoredPositions: [
    [1136, 904],
    [1152, 928],
    [1120, 928],
  ],
  rear: 0,
}
const guideRoute = {
  spec: guide,
  track: 33,
  lengths: [77, 2, 1],
  origins: [[1728, 752, 2]],
  opening: {
    positions: [
      [1728, 752],
      [1680, 776],
    ],
    trail: [
      { pos: [1712, 760], dir: 2 },
      { pos: [1728, 752], dir: 2 },
    ],
  },
  partySprites: [2, 7],
  restoredPositions: [
    [1360, 728],
    [1360, 728],
  ],
  rear: 1,
}

function notices(ctx, source) {
  const { rows, r, steps } = ctx
  const keys = [...steps.delivered].filter(([a]) => a.reason.startsWith('ask e')).map(([, e]) => e)
  const starts = rows.filter((q, i) => hasInk(q) && (!i || !hasInk(rows[i - 1])))
  assert.equal(starts.length, 2)
  assert.equal(keys.length, starts.length)
  for (const row of rows) if (!hasInk(row)) assert(!row.slots.length && !row.dialogueWait)
  return starts.map((first, i) => {
    const { messageIndex, text } = source.commands[12818]
    const id = `dlg.${messageIndex}`
    assert.deepEqual([messageIndex, text], [4467, '推不动石门'])
    const slot = {
      slot: 'narration',
      speaker: null,
      portrait: null,
      portraitLayout: false,
      lines: [text],
      ...(r.engine === 'reforge' && { ids: [id] }),
    }
    const end = rows.find((q) => q.id > first.id && !hasInk(q))
    assert(end && first.atMs >= keys[i].atMs, 'notice must follow its own search and clear')
    if (i === 0) assert(end.atMs <= keys[1].atMs)
    const ms = end.atMs - first.atMs
    assert(Math.abs(ms - 1400) < 100, `wrong door notice duration ${ms}`)
    const camera = cameraAt(foot(doors.walks[i].completion.position))
    for (const q of rows.slice(rows.indexOf(first), rows.indexOf(end))) {
      assert.deepEqual(
        [q.world.camera, q.slots, q.dialogueWait, q.marks],
        [camera, [slot], null, [['text', text, 128, 50]]],
        `door notice frame ${q.id}`,
      )
    }
    return { ids: [id], atMs: first.atMs, frame: first.id, clear: end.id, ms }
  })
}

function interactions(ctx, source) {
  const { story, steps, r } = ctx,
    { spec, definitions, commands } = source
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.equal(runs.length, 2)
  const asks = [...steps.delivered].filter(([a]) => a.reason.startsWith('ask e')).map(([, e]) => e)
  const scene = spec.end.scene
  return spec.visits.map(({ owner, first, last }, index) => {
    const run = runs[index],
      id = `e${owner}`
    assert(asks[index].order < run.order && (!asks[index + 1] || run.order < asks[index + 1].order))
    const actor = source.scenes[scene].eventObjects.find((a) => a.id === owner)
    assert.equal(actor.triggerLabel, `L_${spec === doors ? 12817 : 15033}`)
    const entity = definitions[scene].entities.find((a) => a.id === id)
    assert.equal(entity.initialPage, 'default')
    assert.deepEqual(entity.pages.find((q) => q.id === 'default').triggerActivation, {
      on: 'interact',
      range: actor.triggerMode,
    })
    const stage = spec === guide && index ? 'after-checkpoint' : 'initial'
    const flow = entity.behaviors.trigger.default.flow
    assert.equal(flow.initial, 'initial')
    const part = flow.stages.find((a) => a.id === stage)
    if (spec === doors) {
      assert.equal(part.body.length, 1)
      assert.deepEqual(part.body[0].cue, {
        identity: { kind: 'narration' },
        rows: [{ text: 'dlg.4467' }],
        slot: 'narration',
        autoAdvance: 1400,
      })
    }
    assert.equal(part.next, spec === guide && !index ? 'after-checkpoint' : undefined)
    const events = story.causes.filter((c) => c.phase === 'command' && c.runId === run.runId)
    if (game) {
      assert.deepEqual([run.scene, run.actor, run.ip], [scene, owner, first])
      const ips = []
      for (let i = first; i <= last; i++) {
        ips.push(i)
        // Game suspends on the clear or end command until each page is confirmed.
        if (spec === guide && (commands[i].opcode === 5 || i === last)) ips.push(i)
      }
      assert.deepEqual(
        events.map((q) => q.ip),
        ips,
      )
      for (const q of events)
        assert.deepEqual([q.actor, q.channel, q.command], [owner, 'trigger', commands[q.ip]])
    } else {
      assert.deepEqual(
        [run.author.scene, run.author.entity, run.author.channel, run.author.behavior, run.stage],
        [scene, id, 'trigger', 'default', stage],
      )
      assert.deepEqual(
        events.map((c) => c.occurrence.path),
        part.body.map((_, i) => [stage, i]),
      )
      assert.deepEqual(
        events.map((c) => c.occurrence.command),
        part.body.map((op) => executable(op)),
      )
    }
    return { id, stage, order: run.order, ask: asks[index].order }
  })
}

function state(ctx, spec) {
  const { r, save } = ctx
  const old = JSON.parse(ctx.original)
  const game = r.engine === 'game'
  const door = spec === doors
  for (const snapshot of [old, save]) {
    const { gs, world } = snapshot
    assert.deepEqual(
      game ? gs.partyMembers : world.party.map((q) => q.id),
      game
        ? door
          ? [0, 1, 2]
          : [0, 2]
        : door
          ? ['li-xiaoyao', 'zhao-linger', 'lin-yueru']
          : ['li-xiaoyao', 'lin-yueru'],
    )
  }
  const fields = game
    ? [
        'dwCash',
        'inventory',
        'Exp',
        'PlayerRolesRuntime',
        'rgEquipmentEffect',
        'rgPlayerStatus',
        'rgPoisonStatus',
        'partyMembers',
      ]
    : ['money', 'party', 'reserve', 'inventory', 'learnedSkills', 'skillUseCounts']
  for (const k of fields) assert.deepEqual((save.gs ?? save.world)[k], (old.gs ?? old.world)[k], k)
  if (game) {
    const before = old.gs.allEventObjects,
      after = save.gs.allEventObjects
    if (door) {
      for (const id of [1340, 1341, 1342]) assert.deepEqual(after[id], before[id])
      assert.deepEqual(
        [after[1340].sState, after[1341].sState, after[1342].triggerLabel],
        [2, 2, 'L_12655'],
      )
    } else
      assert.deepEqual(
        [before[1572].triggerResume, after[1572].triggerResume],
        [undefined, { ip: 15047 }],
      )
  } else {
    for (const k of ['entityState', 'flags', 'vars'])
      assert.deepEqual(save.world.script[k], old.world.script[k], k)
    const scene = spec.end.scene
    const actors = save.world.script.behaviors.entities[scene]
    for (const { owner } of spec.visits) {
      assert.deepEqual(actors[`e${owner}`].trigger.cursor, {
        behavior: 'default',
        at: { kind: 'stage', stage: door ? 'initial' : 'after-checkpoint' },
      })
    }
  }
}

function details(ctx, source, views, sources, route) {
  const { spec } = source
  const calls = interactions(ctx, source)
  state(ctx, spec)
  const { formation, strides } = followParty(ctx, source, views, [[0, 1]], route)
  const cast =
    spec === doors
      ? trailCast(ctx, source, {
          config: { ...source, game: ctx.r.engine === 'game', report: ctx.r, story: ctx.story },
          rooms: views[0].rooms,
          restored: views[1].rooms,
          fights: [],
          sources,
          alive: (id, row) => sources.get(row.world.scene).get(id).sState > 0,
        })
      : views.map((view, i) =>
          guidePose(ctx, source, i ? ctx.fresh : ctx.story, view.rooms, i ? [] : calls),
        )
  const shared =
    spec === guide
      ? { formation, guideTurns: cast.map((v) => v.sequence.map((p) => p.facing)) }
      : { formation }
  return { shared, calls, cast, strides }
}

export function inspectDetours(ctx, source) {
  const { spec } = source
  assert([doors, guide].includes(spec))
  const route = spec === doors ? doorRoute : guideRoute
  const inputs = spec.visits.flatMap(({ owner, leg, pages }) => {
    const phase = spec.walks[leg].id
    return [
      [phase, `ask e${owner}`],
      ...Array.from({ length: spec === doors ? 0 : pages }, () => [
        phase,
        'confirm the fully drawn story page',
      ]),
    ]
  })
  return inspectScene(ctx, source, {
    inputs,
    lengths: route.lengths,
    ports: [],
    active: () => undefined,
    track: route.track,
    contacts: spec.visits.map(({ owner, leg }) => [
      spec.end.scene,
      `e${owner}`,
      [...spec.walks[leg].completion.position, 0],
    ]),
    timedNotices: spec === doors ? notices : undefined,
    special: (ctx, src, views, sources) => details(ctx, src, views, sources, route),
  })
}

export async function compareDetours(fragment, game, reforge) {
  const spec = [doors, guide].find((s) => s.fragment === fragment)
  assert(spec, 'unknown Guiyin detour')
  return compareSide(game, reforge, await visitSource(spec), inspectDetours)
}
