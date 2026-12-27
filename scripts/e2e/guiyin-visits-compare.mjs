import assert from 'node:assert/strict'
import {
  absentAfterKing,
  absolutePose,
  followParty,
  restoredCorner,
  visitSource,
} from './baihe-revisit-compare.mjs'
import { serviceAmbience } from './baihe-services-cast.mjs'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { maidens } from './guiyin-maidens.mjs'
import { plea } from './guiyin-plea.mjs'
import { clinicBackground, clinicPresence, verifyPleaState } from './guiyin-rescue-compare.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

const house = {
  spec: plea,
  legs: [[0, 1]],
  lengths: [2, 2, 1],
  entries: [
    [907, 10802],
    [907, 10802],
  ],
  contacts: [
    ['s053', 'e907', [81, 2, 0]],
    ['s053', 'e907', [81, 2, 0]],
  ],
  ports: [],
  origins: [[1264, 664, 1]],
  // The last part of L10760's approach was four steps to the left.
  // The first return step still depends on the pre-save trail.
  opening: {
    positions: [
      [1264, 664],
      [1312, 688],
      [1280, 688],
    ],
    trail: [
      { pos: [1280, 672], dir: 1 },
      { pos: [1264, 664], dir: 1 },
    ],
  },
  restoredPositions: [
    [1264, 664],
    [1264, 664],
    [1248, 672],
  ],
  rear: 1,
}
const homes = {
  spec: maidens,
  legs: [[0, 1], [2, 3], [4], [5]],
  lengths: [87, 26, 14, 15, 42, 19, 1],
  entries: [
    [807, 9736],
    [879, 10869],
    [874, 9760],
    [0, 11110],
    [804, 9724],
    [880, 10878],
  ],
  contacts: [
    ['s049', 'e807', [129, 48, 0]],
    ['s051', 'e879', [68, -25, 0]],
    ['s051', 'e874', [81, -23, 0]],
    ['s049', 'e804', [102, 62, 0]],
    ['s051', 'e880', [72, 44, 0]],
  ],
  ports: [9736, 9760, 9724],
  origins: [
    [960, 624, 3],
    [1648, 456, 1],
    [1312, 1424, 3],
    [656, 1080, 1],
  ],
  restoredPositions: [
    [448, 928],
    [496, 952],
    [464, 952],
  ],
  rear: 1,
}

// The five departures in L10713–10747 are evidence of the rescue. Neither
// L10869 nor L10878 writes a new rescue flag. L12402 changes e878, not e879.
function inherited(save, doctor) {
  const { gs, world } = save
  assert.equal(gs?.dwCash ?? world.money, 12825)
  if (doctor) verifyPleaState(save, Boolean(gs))
  if (gs) {
    const events = gs.allEventObjects
    assert.equal(gs.sceneOnEnterIp[49], 10748)
    for (const id of [790, 791, 792, 793, 794, 877]) assert.equal(events[id].sState, 0)
    assert.equal(events[876].triggerResume.ip, 9850)
    for (const [id, ip] of [
      [878, 11101],
      [882, 11097],
      [883, 11087],
    ]) {
      assert.equal(events[id].triggerLabel, `L_${ip}`)
    }
    if (!doctor) {
      assert.deepEqual(gs.partyMembers, [0, 1, 2])
      assert.deepEqual(
        [813, 906, 907].map((id) => events[id].sState),
        [2, 2, 0],
      )
      for (const id of [934, 935]) assert.equal(events[id].triggerLabel, 'L_10750')
    }
  } else {
    const { behaviors, entityState } = world.script
    const actors = behaviors.entities
    assert.equal(behaviors.scenes.s048.onEnter.cursor.at.kind, 'completed')
    for (const id of ['e790', 'e791', 'e792', 'e793', 'e794']) assert.equal(entityState.s048[id], 0)
    assert.equal(entityState.s051.e877, 0)
    assert.equal(actors.s051.e876.trigger.cursor.at.stage, 'stage-2')
    for (const id of ['e878', 'e882', 'e883'])
      assert.equal(actors.s051[id].trigger.selection.value, 'legacy-001')
    if (!doctor) {
      assert.deepEqual(
        world.party.map((p) => p.id),
        ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
      )
      assert.deepEqual(
        [entityState.s049.e813, entityState.s053.e906, entityState.s053.e907],
        [undefined, 2, undefined],
      )
      for (const id of ['e934', 'e935'])
        assert.equal(actors.s055?.[id]?.trigger?.selection, undefined)
    }
  }
}

function verifyState(ctx, route) {
  const { r, original, save } = ctx
  const game = r.engine === 'game'
  const before = JSON.parse(original)
  for (const data of [before, save]) inherited(data, route === house)
  if (route === homes) {
    assert.equal(r.before.money, 12825)
    assert.deepEqual(r.after, r.before)
  }
  const keys = game
    ? [
        'inventory',
        'Exp',
        'PlayerRolesRuntime',
        'rgEquipmentEffect',
        'rgPoisonStatus',
        'rgPlayerStatus',
      ]
    : ['inventory', 'party', 'reserve', 'learnedSkills', 'skillUseCounts']
  for (const key of keys)
    assert.deepEqual((save.gs ?? save.world)[key], (before.gs ?? before.world)[key], key)
  if (!game)
    for (const key of ['entityState', 'flags', 'vars'])
      assert.deepEqual(save.world.script[key], before.world.script[key], key)
  for (const { owner, first } of route.spec.visits) {
    const id = `e${owner}`,
      scene = route.spec.end.scene
    if (game) {
      const actor = save.gs.allEventObjects[owner]
      assert.deepEqual(
        [actor.triggerLabel, actor.sState, actor.facing, actor.scriptedFrame],
        [`L_${first}`, 2, 'right', 0],
      )
    } else {
      const cursor = save.world.script.behaviors.entities[scene][id].trigger.cursor
      assert.deepEqual(cursor, { behavior: 'default', at: { kind: 'stage', stage: 'initial' } })
      assert.equal(save.sceneRuntime[scene].entities[id].facing, 'right', id)
    }
  }
}

// Search in PAL turns the actor before interpreting the first command.
// Every later draw, including a second scene visit and the reload, keeps it.
function responders(ctx, source, views, route) {
  const { steps, story, r } = ctx
  const game = r.engine === 'game'
  const queries = [...steps.delivered].filter(([q]) => q.reason.startsWith('ask e'))
  const starts = queries.map(([q, key], i) => {
    const { owner, first } = route.spec.visits[i]
    const id = `e${owner}`
    assert.equal(q.reason, `ask ${id}`)
    const confirm = [...steps.delivered].find(
      ([a, b]) => b.order > key.order && a.reason === 'confirm the fully drawn story page',
    )[1]
    const turn = story.causes.find(
      (c) =>
        c.phase === 'command' &&
        c.order > key.order &&
        c.order < confirm.order &&
        (game
          ? c.actor === owner && c.channel === 'trigger' && c.ip === first
          : c.occurrence.timing === 'interactive' &&
            c.occurrence.self?.entity === id &&
            c.occurrence.command.command?.kind === 'faceEntityToParty'),
    )
    assert(turn, `missing turn for ${id} L${first}`)
    return { id, start: game ? key.order : turn.order, confirm: confirm.order }
  })
  let page = 0
  for (const [i, view] of views.entries()) {
    for (const room of view.rooms)
      for (const entry of room) {
        const { row, pass } = entry
        if (pass.scene === 's049') checkPose(entry, game, 'e813', [912, 632], 0, 0)
        if (pass.scene !== source.spec.end.scene) continue
        for (const actor of source.scenes[pass.scene].eventObjects) {
          const id = `e${actor.id}`
          const first = starts.find((t) => t.id === id)
          if (!first) continue
          const facing = i || pass.order >= first.start ? 3 : actor.direction
          const visible = checkPose(
            entry,
            game,
            id,
            [actor.x, actor.y],
            facing,
            facing * actor.nSpriteFrames,
          )
          if (
            i ||
            r.pages[page]?.readyFrame !== row.id ||
            starts[source.groups[page].visit].id !== id
          )
            continue
          assert(visible && facing === 3, `speaker not facing party at page ${page}`)
          page++
        }
      }
  }
  assert.equal(page, source.groups.length)
  return starts
}

function validate(ctx, source, views, route) {
  const game = ctx.r.engine === 'game'
  const runs = interactiveRuns(ctx.story, game)
  assert.deepEqual(
    runs.map((c) => (game ? [c.actor ?? 0, c.ip] : [c.author.entity, c.author.behavior, c.stage])),
    route.entries.map(([id, ip]) =>
      game ? [id, ip] : id ? [`e${id}`, 'default', 'initial'] : [undefined, undefined, 'main'],
    ),
  )
  const { formation, strides } = followParty(ctx, source, views, route.legs, route)
  const ambience =
    route === house
      ? clinicBackground(ctx, source, views)
      : serviceAmbience(
          ctx,
          source,
          views,
          new Set([...absentAfterKing, 'e813', 'e879', 'e880']),
          absolutePose,
        )
  const replies = responders(ctx, source, views, route)
  verifyState(ctx, route)
  return { shared: { formation }, strides, ambience, replies }
}
export function inspectVisits(ctx, source) {
  const route = source.spec === plea ? house : homes
  const { spec, legs, restoredPositions, rear, opening } = route
  const inputs = spec.visits.flatMap(({ leg, owner, pages, first }) => [
    [spec.walks[leg].id, `ask e${owner}`],
    ...Array.from({ length: pages }, () => [
      route === house ? 'plead-again' : `reply-${first}`,
      'confirm the fully drawn story page',
    ]),
  ])
  function restoredReveal(trace, pass) {
    if (ctx.r.engine === 'game') return
    if (trace === ctx.fresh) return restoredCorner(trace, pass, spec.end, restoredPositions, rear)
    if (opening)
      return restoredCorner(trace, pass, spec.start, opening.positions, route.origins[0][2])
  }
  return inspectScene(
    ctx,
    { ...source, restoredReveal },
    {
      inputs,
      lengths: route.lengths,
      ports: route.ports,
      contacts: route.contacts,
      scenes: legs.map(([i]) => spec.walks[i].scene),
      transferLegs: legs.slice(0, -1).map((a) => a.at(-1)),
      active: (id) => clinicPresence(id, route === house),
      track: 55,
      special: (entry, src, views) => validate(entry, src, views, route),
    },
  )
}

export async function compareVisits(fragment, game, reforge) {
  assert([plea.fragment, maidens.fragment].includes(fragment))
  return compareSide(
    game,
    reforge,
    await visitSource(fragment === plea.fragment ? plea : maidens),
    inspectVisits,
  )
}
