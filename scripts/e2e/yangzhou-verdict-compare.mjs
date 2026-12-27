import assert from 'node:assert/strict'
import { passageSource, verifyAdmission } from './baihe-passage-compare.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, foot, hasInk, sprite } from './story-world-frames.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { blackoutWindows, compact, sceneActors } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { partyAt, stairCurtain, wellBoundary } from './yangzhou-field-cast.mjs'
import { verdict } from './yangzhou-verdict.mjs'
import { lastThieves as ji, wellFights } from './yangzhou-verdict-battle.mjs'
import { verdictBoss, verdictGains, verdictScore } from './yangzhou-verdict-settlement.mjs'
import { wellChase, wellWalk } from './yangzhou-well-chase.mjs'

export async function verdictSource() {
  const dialogue = verdict.visits.map(({ scene, first, last }) => ({
    scene,
    first,
    last,
    initialSlot: 'top',
  }))
  const source = await passageSource(Object.keys(verdict.maps), dialogue)
  const { commands, definitions, raw, groups } = source
  assert.equal(groups.length, 51)
  verifyAdmission(source, wellFights.encounters)
  for (const [ip, code, target] of [
    [13837, 69, wellFights.fightTrack],
    [15374, 67, 81],
    [15375, 74, 57],
    [14690, 69, 40],
    [14727, 71, 213],
    [14729, 67, 31],
  ])
    assert.deepEqual([commands[ip].opcode, ...commands[ip].operands], [code, target, 0, 0])
  assert.deepEqual(
    [definitions.s092.battleFieldId, asset(definitions.s092.battleMusic)],
    [57, wellFights.fightTrack],
  )
  assert.deepEqual([commands[14691].opcode, ...commands[14691].operands], [7, 30, 41075, 0])
  assert.equal(commands[14698].sceneId, 82)
  const scene = definitions.s092
  const body = scene.entities.find((q) => q.id === ji.owner).behaviors.trigger.default.flow
    .stages[0].body
  const bossIndex = body.findIndex((q) => q.kind === 'startBattle')
  const q = body[bossIndex]
  assert.deepEqual(
    [body[bossIndex - 1].kind, q.enemyTeamId, asset(q.music), q.boss],
    ['clearDialog', 'team-30', 40, true],
  )
  const slots = raw.teams[30].enemyObjectIndexes.filter((i) => i && i !== 65535)
  const team = source.teams.find((q) => q.id === 'team-30')
  assert.deepEqual(
    team.slots,
    slots.map((i) => `enemy-${i}`),
  )
  const foes = slots.map((i) => {
    const obj = raw.objects.find((q) => q.objectIndex === i)
    assert.deepEqual([obj.scriptOnTurnStart, obj.scriptOnBattleEnd, obj.scriptOnReady], [0, 0, 0])
    const foe = raw.enemies.find((q) => q.id === obj.enemyId)
    const rf = source.enemies.find((q) => q.id === `enemy-${i}`)
    assert.deepEqual(
      [rf.stats.health, rf.stats.cash, rf.stats.exp, asset(rf.sounds.death), rf.yPosOffset],
      [foe.health, foe.cash, foe.exp, foe.deathSound, foe.yPosOffset],
    )
    return foe
  })
  assert.deepEqual(
    foes.map((q, i) => [slots[i], q.health]),
    ji.roster,
  )
  assert.deepEqual(
    foes.map((q) => [q.id, q.idleFrames, q.deathSound]),
    [
      [128, 1, 26],
      [81, 4, 264],
      [128, 1, 26],
    ],
  )
  for (const key of ['cash', 'exp'])
    assert.equal(
      foes.reduce((n, q) => n + q[key], 0),
      ji[key],
    )
  return { ...source, bossIndex, spec: verdict }
}

function verdictState(ctx) {
  const { gs, world } = ctx.save
  const flags = [
    [92, 0, [1692, 1693, 1694, 1695]],
    [81, 0, [1541, 1542]],
    [81, 2, [1543, 1544]],
    [82, 0, [1555, 1556, 1557]],
    [84, 0, [1602, 1604, 1607, 1608]],
    [84, 2, [1615, 1616, 1617]],
    [91, 1, [1681]],
    [91, 0, [1680]],
    [93, 0, [1740]],
  ]
  for (const [s, val, ids] of flags)
    for (const id of ids)
      assert.equal(
        gs ? gs.allEventObjects[id].sState : world.script.entityState[`s0${s}`][`e${id}`],
        val,
        `exit e${id}`,
      )
  for (const [n, ip] of [
    [1577, 13021],
    [1599, 14990],
    [1600, 14990],
    [1601, 14990],
  ]) {
    if (gs) assert.equal(gs.allEventObjects[n].triggerLabel, `L_${ip}`)
    else
      assert.deepEqual(world.script.behaviors.entities.s084[`e${n}`].trigger.selection, {
        kind: 'use',
        value: 'legacy-001',
      })
  }
  if (gs) {
    assert.deepEqual(
      [gs.wNumScene, gs.wNumMusic, gs.wNumBattleMusic, gs.nightPalette],
      [82, 31, 40, false],
    )
    const desk = gs.allEventObjects[1518]
    assert.deepEqual(
      [desk.triggerMode, desk.triggerResume, desk.autoTriggerOnce],
      [6, undefined, true],
    )
  } else {
    assert.deepEqual([asset(world.audio.currentMusic), world.ambience], [31, 'day'])
    const desk = world.script.behaviors.entities.s081?.e1518
    assert.equal(desk?.trigger?.cursor, undefined)
    assert.notEqual(desk?.triggerActivation?.kind, 'disabled')
  }
  for (const trace of [ctx.story, ctx.fresh].filter(Boolean)) {
    const { control, routeReady, routeDialogue, scene } = trace.final
    assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, 's081'])
  }
}

// L36402 moves the party eight times before reloading the same map.
// The two court fades later change different parts of the visible cast.
function stage(ctx, source, start, ordinary, pages, keys) {
  const { rows, r, story, reloaded, fresh } = ctx,
    game = r.engine === 'game'
  const field = rows.filter((q) => q.lit)
  assert.deepEqual(
    compact(field, (q) => [q.world.scene, q.world.ambience]),
    [
      ['s092', 'day'],
      ['s081', 'day'],
    ],
  )
  const well = field.filter((q) => q.world.scene === 's092'),
    court = field.filter((q) => q.world.scene === 's081')
  const stair = ctx.steps.walks[0].at(-1),
    first = ctx.steps.walks[1][0]
  const moves = new Map(
    story.events
      .filter((q) => q.kind === 'actor' && q.id === 'party')
      .map((q) => [q.order, q.atMs]),
  )
  const interval = rows.filter(
    (q) => q.atMs >= moves.get(stair.order) && q.atMs < moves.get(first.order),
  )
  const [x, y] = foot([123, 90])
  const offsets = [10, 16, 26, 32, 42, 48, 58, 64]
  const descent = compact(
    interval.filter((q) => q.lit),
    (q) => sprite(q).position,
  )
  assert.deepEqual(descent, [[x, y], ...offsets.map((d) => [x - d, y + d]), foot([121, 28])])
  const port = caveTransfers(
    { game, commands: source.commands },
    interval,
    ['s092', 's092'],
    [[13052, descent.at(-2)]],
  )
  const cuts = blackoutWindows(rows.slice(rows.indexOf(court[0])))
  assert.equal(cuts.length, 2)
  const flips = cuts.map(({ from, firstBlack, end, to }) => {
    const at = rows.indexOf(court[0])
    const outMs = rows[at + firstBlack].atMs - rows[at + from].atMs
    const inMs = rows[at + to].atMs - rows[at + end].atMs
    assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110, 'court fade duration')
    return { outMs, inMs, from: rows[at + from].id, firstLight: rows[at + end + 1].id }
  })
  const frames = new Map(rows.map((q) => [q.id, q]))
  const ink = pages.map((q) => frames.get(q.frame))
  const jiFirst = ink[0],
    disguise = ink[2]
  const unmasked = well.find((q) => sprite(q, 'e1693'))
  const poses = compact(
    well.filter((q) => q.id >= jiFirst.id && q.id < unmasked.id),
    (q) => sprite(q, 'e1692')?.facing,
  )
  assert.deepEqual(poses, ['right', 'down', 'left', 'up'])
  assert(unmasked.id > ink[1].id && unmasked.id < disguise.id)
  assert.deepEqual(sprite(disguise, 'e1693').position, [544, 304])
  const magistrate = compact(court, (q) => sprite(q, 'e1519').position)
  assert.deepEqual(magistrate, [
    [1648, 1000],
    [1648, 992],
    [1644, 990],
    [1640, 988],
    [1636, 986],
    [1632, 984],
    [1648, 1000],
  ])
  const judge = pages.findIndex((p) => p.ids[0] === 'dlg.5045')
  const prison = pages.findIndex((p) => p.ids[0] === 'dlg.5086')
  for (const [i, k] of [judge, prison].entries())
    assert(ink[k].id < flips[i].from && flips[i].firstLight < ink[k + 1].id)
  assert(Math.abs(frames.get(flips[0].from).atMs - keys[judge].atMs - 800) < 150, 'L14868')
  const reunited = court.find((q) => sprite(q, 'party-member-1'))
  assert(reunited.id > ink.at(-1).id)
  assert.deepEqual(
    compact(court, (q) => sprite(q).facing),
    ['up', 'right', 'up', 'right', 'down'],
  )
  for (const q of court) partyAt(q, q.id < reunited.id ? [2] : [2, 7])
  for (const q of reloaded) assert(!hasInk(q) && !q.dialogueWait && asset(q.effects.music) === 31)
  const retired = new Map(
    ordinary.retirements.map((q) => [
      q.id,
      ordinary.witnesses.find((w) => w.id === `return-${q.id}`).frame,
    ]),
  )
  const sources = sceneActors(source.scenes)
  const active = (id, row) => {
    if (retired.has(id)) return row.id < retired.get(id)
    if (id === 'e1692') return row.id < unmasked.id
    if (id === 'e1693') return row.id >= unmasked.id
    if (id === 'e1542') return row.id < flips[1].firstLight
    if (id === 'e1541') return row.id >= flips[1].firstLight && row.id < reunited.id
    if (id === 'e1543' || id === 'e1544') return true
    const s = row.world.scene,
      n = Number(id.slice(1))
    return (
      (start.gs
        ? start.gs.allEventObjects[n].sState
        : (start.world.script.entityState[s]?.[id] ?? sources.get(s).get(id).sState)) > 0
    )
  }
  const outgoing = stairCurtain(game, interval, 0, [304, 1656], [1328, 1080], story)
  const setup = {
    ...source,
    story,
    game,
    report: r,
    submissions: rows,
    beforeReveal: (prior) => outgoing.has(prior),
  }
  const cast = caveStage(setup, story, [well, court], sources, active)
  if (fresh)
    caveStage(
      { ...setup, story: fresh, submissions: reloaded },
      fresh,
      [reloaded],
      sources,
      (id) => (id === 'e1541' || id === 'e1542' ? false : active(id, court.at(-1))),
    )
  return {
    visible: cast.visible,
    overlays: cast.overlays,
    poses,
    magistrate,
    descent,
    fades: [...port.fades, ...flips],
  }
}

export function inspectVerdict(ctx, source) {
  const { r, steps, rows, issue, story, fresh, side } = ctx,
    game = r.engine === 'game'
  if (!game) for (const trace of [story, fresh].filter(Boolean)) verifyWorldCadence(trace)
  const start = JSON.parse(ctx.original)
  assert.deepEqual([r.outcome, r.pages.length, r.battlePages], ['victory', 51, []])
  if (game)
    assert.deepEqual(
      [start.gs.wNumBattleMusic, start.gs.wNumBattleField],
      [wellFights.fightTrack, wellFights.field],
    )
  const ordinary = wellChase(ctx, source, start)
  const boss = verdictBoss(ctx, source, ordinary.last)
  const score = verdictScore(ctx, boss)
  const gains = verdictGains(ctx, source, start)
  verdictState(ctx)
  const field = rows.filter((q) => !q.effects.battle)
  for (const q of field) assert.equal(dialogueCursorIssue(q, q.marks), null)
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  const { groups, commands, locale } = source
  assert.equal(keys.length, groups.length)
  const pages = inspectStoryDialogue(
    field,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  const held = groups.findIndex((q) => q.rows[0].id === 'dlg.5086') + 1
  assert.equal(checkTyping(field, groups, keys, commands, game, [held]).length, groups.length)
  const cast = stage(ctx, source, start, ordinary, pages, keys)
  const witnesses = [
    witness(rows[0], r.markers.start, verdict.startEvent),
    ...ordinary.witnesses,
    ...boss.witnesses,
    ...pages.map((p) => ({ id: p.ids[0], frame: p.frame })),
    witness(rows.at(-1), r.markers.end, verdict.endEvent),
  ].toSorted((a, b) => a.frame - b.frame)
  const { encounters, contacts, chase, retirements, receipts } = ordinary
  const { heroes, ...state } = gains
  return {
    shared: {
      steps: steps.steps,
      pages: pages.map((q) => q.ids),
      encounters,
      contacts,
      boss: boss.summary,
      state,
      music: score.score,
      descent: cast.descent,
      magistrate: cast.magistrate,
      disguise: cast.poses,
    },
    side: {
      ...side,
      steps: steps.steps,
      pages,
      music: score.score,
      cues: score.cues,
      state: { ...state, heroes },
      witnesses,
      cast,
      battle: { pages: [], receipts, contacts, retirements, chase, boss },
    },
  }
}
export async function compareVerdict(game, reforge) {
  const source = await verdictSource()
  return compareSuzhouPair(
    verdict.fragment,
    game,
    reforge,
    source,
    async (path, engine, s, findings) =>
      inspectVerdict(
        await readSuzhouRecording(path, engine, s, findings, {
          ...verdict,
          projectEntryFrames: wellBoundary,
          verifyWalk: wellWalk,
        }),
        s,
      ),
  )
}
