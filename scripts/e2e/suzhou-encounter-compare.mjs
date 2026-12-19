import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertConsecutiveRouteSteps, fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  bindInnAmbushBattleMenu,
  inspectInnAmbushDialogue,
  presses,
  unitCommand,
} from './inn-ambush-compare.mjs'
import { assertInputLedger, bindStoryPresses } from './input-ledger.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import {
  bindBattleSounds,
  partyStats,
  stock,
  verifyEntryBands,
  verifyEntryClear,
} from './suzhou-battle-contract.mjs'
import {
  APPROACH,
  CONFIRM_BEATS,
  encounterEnd,
  FRESH,
  readSuzhouStart,
  START,
  verifyDockRestore,
} from './suzhou-encounter-route.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'

const fragment = '025'
const { scene } = START
const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
const compact = (values) => values.filter((v, i) => !equal(v, values[i - 1]))
const pose = (row, id) => row?.cast.find((actor) => actor.id === id)
const picture = ({ asset, position, frame }) => [asset, ...position, frame]
const actor = (row, id) => pose(row, id) && picture(pose(row, id))
const visible = (row) =>
  row.marks.length ||
  row.slots.some((slot) => slot.lines.some(Boolean) || slot.speaker || slot.portrait)

function verifyHolds(native, holds) {
  assert.equal(native.length, holds.length)
  for (const [i, h] of holds.entries()) {
    const edge = native[i]
    assert.deepEqual(
      [edge.type, edge.key, edge.repeat, edge.trusted],
      [`key${h.kind}`, h.key, false, true],
    )
    assert(edge.wallAtMs >= h.atMs - 1 && edge.wallAtMs <= h.execution.completedAtMs + 1)
  }
}

function verifyWalk(report, story, fresh) {
  const { engine, route } = report
  for (const list of [report.actions, route.inputs])
    assertInputLedger(list, { requireReceipts: true })
  assert.deepEqual(
    route.inputs.map(({ kind, key }) => [kind, key]),
    ['ArrowUp', 'ArrowLeft', 'ArrowDown'].flatMap((key) => [
      ['down', key],
      ['up', key],
    ]),
  )
  assert.equal(route.legs.length, 2)
  verifyHolds(
    fresh.inputs.filter((t) => t.atMs >= report.markers.freshStart.atMs),
    route.inputs.slice(-2),
  )
  return [APPROACH, FRESH].map((spec, i) => {
    const leg = route.legs[i],
      trace = i ? fresh : story
    const plan = fixedRoutePlan(engine, spec)
    assert.deepEqual(leg.inputPlan, plan)
    const replay = committedRouteReceipt({
      ...leg,
      id: spec.id,
      engine,
      trace,
      scene,
      ready: i === 1,
      inputCount: plan.steps.length,
      end: {
        scene: engine === 'game' ? 22 : scene,
        position: plan.completion.position,
        dialog: !i,
        runtime: { dialogue: !i },
      },
    })
    assert.deepEqual(replay, leg.replay)
    assert.deepEqual(
      replay.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    assert.deepEqual(replay.completion, plan.completion)
    assertConsecutiveRouteSteps(trace, replay.steps)
    return replay.steps.length
  })
}

async function sourceFacts() {
  const [{ segments }, locale, suzhou] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s021.json'),
  ])
  const { commands } = segments.find((s) => s.name === 'all')
  assert.deepEqual(commands[5721].operands, [21, 6186, 0])
  const groups = [
    [5636, 5720],
    [41368, 41384],
    [5722, 5808],
  ].map(([first, last]) => sourceDialogueGroups(commands, [{ scene, first, last }]))
  assert.deepEqual(
    groups.map((g) => g.length),
    [14, 5, 12],
  )
  const owner = suzhou.entities.find((e) => e.id === 'e397')
  const { body } = owner.behaviors.trigger.default.flow.stages.find((s) => s.id === 'initial')
  assert.equal(body.length, 104)
  return { commands, locale, groups, body, atlas: new Map() }
}

function verifyDialogue(report, story, rows, source, menu, won, issue) {
  const { engine } = report
  // The approach hold and spell navigation both use ArrowLeft. Bind the
  // committed movement first, then all menu/dialogue presses in receiver order.
  const native = story.inputs.filter((t) => t.atMs >= report.markers.start.atMs)
  const holds = report.route.inputs.slice(0, 4)
  verifyHolds(native.slice(0, holds.length), holds)
  const delivered = bindStoryPresses(report.actions, native.slice(holds.length))
  assert.equal(native.length, holds.length + delivered.size * 2)
  const confirms = presses(report, delivered, 'confirm the fully drawn story page')
  const battle = presses(report, delivered, 'confirm a fully presented battle page')
  assert.deepEqual([confirms.length, battle.length], [26, 5])
  const fight = rows.filter((r) => r.effects.battle)
  const entryLeak = fight.find((row) => row.effects.battleEntry && visible(row))
  if (entryLeak) issue('field-ink-in-battle-entry-target', entryLeak)
  const firstMenu = bindInnAmbushBattleMenu(menu, fight).frame
  const stale = fight.find((r) => r.id >= firstMenu.id && visible(r))
  if (stale) issue('battle-dialogue-at-command-or-later', stale)
  const windows = [
    rows.filter((r) => !r.effects.battle && r.id < fight[0].id),
    fight.filter((r) => r.id < firstMenu.id),
    rows.filter((r) => !r.effects.battle && r.atMs >= won.atMs),
  ]
  const keys = [confirms.slice(0, 14), battle, confirms.slice(14)]
  const requests = [report.pages.slice(0, 14), report.battlePages, report.pages.slice(14)]
  const [before, opener, after] = windows.map((segment, i) =>
    inspectInnAmbushDialogue(
      segment,
      requests[i],
      source.groups[i],
      source.commands,
      keys[i],
      engine,
      source.locale,
      issue,
    ),
  )
  const all = [...before, ...opener, ...after]
  const blanks = []
  for (const [index, pages] of [
    [0, before],
    [2, after],
  ]) {
    const groups = source.groups[index]
    for (let i = 1; i < groups.length; i++) {
      const from = groups[i - 1].rows.at(-1).ip + 1
      const to = groups[i].rows[0].ip
      if (!source.commands.slice(from, to).some((c) => c.opcode === 0x0005)) continue
      const blank = windows[index].find(
        (row) =>
          row.lit &&
          row.atMs >= pages[i - 1].confirmedAtMs &&
          row.id < pages[i].frame &&
          !visible(row),
      )
      if (blank) blanks.push({ id: `clear-before-${groups[i].rows[0].id}`, frame: blank.id })
      else
        issue(
          'missing-field-dialogue-clear',
          windows[index].find((r) => r.id === pages[i].frame),
          { from, to },
        )
    }
  }
  if (report.profile === 'capture')
    for (const [i, edge] of keys.flat().entries()) {
      if (edge.atMs - report.markers.start.atMs < CONFIRM_BEATS[i] * 100)
        issue('early-page-advance', null, { id: i })
    }
  return { before, opener, after, all, blanks }
}

const partyIds = ['li-xiaoyao', 'zhao-linger']
const ending = [
  ['e395', 0, 93, 36],
  ['e397', 0, 93, 34.5],
  ['e400', 0, 94, 33],
  ['e401', 0, 103, 36],
  ['e402', 0, 103, 37],
  ['e403', 2, 93, 33],
  ['e404', 1, 67, -19],
]
function verifyVictoryCommands(ops, game, { commands, body }) {
  if (game) {
    assert.equal(ops.length, 190)
    assert.deepEqual(
      compact(ops.map((e) => e.ip)),
      Array.from({ length: 173 }, (_, i) => 5636 + i),
    )
    for (const e of ops) {
      const c = commands[e.ip]
      assert.equal(e.op, c.op)
      if (c.op === 'raw') assert.deepEqual([e.opcode, e.operands], [c.opcode, c.operands])
      if (c.op === 'showDialog') assert.deepEqual([e.message, e.text], [c.messageIndex, c.text])
    }
    return
  }
  // Expand this victory path from the authored repeat counts and timed
  // tracks. The loss branch is deliberately not part of this recording.
  const expected = []
  for (const [i, command] of body.entries()) {
    const path = ['initial', i]
    expected.push([path, command.kind])
    if (command.kind === 'repeat') {
      for (let n = 0; n < command.count; n++)
        for (const [j, step] of command.body.entries())
          expected.push([[...path, 'body', j], step.kind])
    } else if (command.kind === 'sceneTimeline') {
      const scheduled = []
      for (const track of command.tracks) {
        for (const [cueIndex, cue] of track.cues.entries()) {
          const base = [...path, 'tracks', track.id, 'cues', cueIndex, 'body']
          for (let n = 0; n < (cue.repeat?.count ?? 1); n++) {
            const at = cue.atMs + n * (cue.repeat?.intervalMs ?? 0)
            for (const [j, step] of cue.body.entries())
              scheduled.push({ at, entry: [[...base, j], step.kind] })
          }
        }
      }
      expected.push(...scheduled.sort((a, b) => a.at - b.at).map((s) => s.entry))
    }
  }
  assert.deepEqual(
    ops.map((e) => [e.path, e.op]),
    expected,
  )
}

function verifyBattle(r, recording, save, story, original, facts, inherited) {
  const { engine } = r,
    game = engine === 'game'
  assert.deepEqual([recording.overflow, recording.errors], [false, []])
  const of = (k) => recording.events.filter((t) => t.kind === k)
  const one = (k) => {
    const a = of(k)
    assert.equal(a.length, 1, k)
    return a[0]
  }
  const first = one('scene-route-trigger'),
    second = one('trigger')
  for (const [event, id, ip] of [
    [first, 'e395', 5628],
    [second, 'e397', 5636],
  ]) {
    assert.deepEqual([event.scene, event.owner, event.position], [scene, id, [95, 36, 0]])
    if (game) assert.equal(event.ip, ip)
  }
  const gap = second.atMs - first.atMs
  assert(gap >= 900 && gap < 1250, 'the replacement actor must trigger once on the same landing')
  const ops = of('script-op')
  verifyVictoryCommands(ops, game, facts)
  const calls = ops.filter((t) => (game ? t.ip === 5721 : t.op === 'startBattle'))
  assert.equal(calls.length, 1)
  if (game) {
    assert.deepEqual(calls[0].operands, [21, 6186, 0])
    assert.deepEqual([ops[0].ip, ops.at(-1).ip, one('battle-caller').enemyTeamId], [5636, 5808, 21])
  } else {
    assert.deepEqual(calls[0].path, ['initial', 40])
    assert.deepEqual(
      ops.filter((t) => t.op === 'sceneTimeline').map((t) => t.path),
      [['initial', 85]],
    )
    assert.deepEqual(ops.at(-1).path, ['initial', 103])
  }
  const prepared = one('prepared'),
    menu = one('command-menu-drawn'),
    won = one('battle-finished'),
    control = one('world-control')
  const sequence = [
    first,
    second,
    calls[0],
    prepared,
    menu,
    one('victory-summary-drawn'),
    won,
    control,
  ]
  assert(sequence.every((t, i) => !i || sequence[i - 1].order < t.order))
  assert.deepEqual(
    [prepared.boss, prepared.auto, game ? prepared.field : one('field').fieldId, prepared.music],
    [true, false, 7, game ? 37 : 'music.pal.037'],
  )
  if (!game) assert.equal(prepared.team, 'team-21')
  const source = verifyEntryBands(of, one, menu)
  assert.equal(won.result, game ? 'won' : 'victory')
  if (game) assert.equal(won.continuation, 5722)
  const dock = JSON.parse(original)
  const dockStats = partyStats(dock)
  assert.deepEqual(dockStats, [
    inherited?.leader ??
      (game ? [4, 193, 129, 47, 33, 40, 35, 38] : [4, 195, 129, 48, 34, 40, 36, 38]),
    [5, 240, 240, 20, 64, 28, 55, 18],
  ])
  const finalStats = partyStats(save)
  const gains = finalStats.map((v, i) => v.map((n, j) => n - dockStats[i][j]))
  assert.deepEqual(gains, [
    [1, 13, 17, 5, 8, 3, 2, 2],
    [1, 11, 13, 5, 5, 2, 2, 2],
  ])
  assert.deepEqual(
    prepared.players.map((p) => [p.roleId ?? p.id, p.hp, p.mp]),
    [
      [partyIds[0], dockStats[0][1], dockStats[0][2]],
      [partyIds[1], 240, 240],
    ],
  )
  const commands = of('command').map((t) => unitCommand(t.turn, t.slot, t.action, game))
  assert.deepEqual(
    commands,
    Array.from({ length: 8 }, (_, i) => ({
      turn: 1 + Math.floor(i / 2),
      actorId: partyIds[i % 2],
      kind: 'cast',
      itemId: null,
      skillId: i % 2 ? '327' : '345',
      target: 0,
    })),
  )
  const actions = of('action').map(({ turn, action, party, slots }) => {
    assert.deepEqual(
      slots.filter(Boolean).map((s) => s.id),
      ['enemy-480'],
    )
    return [
      turn,
      Number(action.skillId ?? action.actionId),
      slots[0].hp,
      action.target ?? action.targetEnemyIdx ?? action.targetPlayerIdx,
      party.map(({ id, hp, mp }, i) => [id, hp - dockStats[i][1], mp - dockStats[i][2]]),
    ]
  })
  assert.deepEqual(
    actions.map((a) => a[1]),
    [360, 360, 327, 345, 327, 360, 360, 345, 360, 327, 360, 345, 327],
  )
  assert.deepEqual(
    actions.map((a) => a[2]),
    [600, 600, 500, 421, 320, 320, 320, 241, 241, 144, 144, 65, 0],
  )
  assert.deepEqual(
    r.settlement.map((t) => (t.kind === 'hidden-exp-up' ? 'hidden-up' : t.kind)),
    ['exp-cash', 'level-up', 'hidden-up', 'hidden-up', 'level-up', 'hidden-up'],
  )
  assert.deepEqual(won.party, control.party)
  assert.deepEqual(won.inventory, control.inventory)
  assert.deepEqual(won.inventory, stock(dock))
  assert.deepEqual(won.inventory, stock(save))
  // Native drop in 017 is recorded in the live encounter, not awarded here.
  const hive = won.inventory.filter((p) => p.itemId === '115')
  assert.deepEqual(hive, inherited?.hive ? [{ itemId: '115', count: 1 }] : [])
  assert.deepEqual([control.position, won.cash, control.cash], [[93, 35, 0], 1988, 1988])
  assert.deepEqual(
    control.party.map((p) => [p.id, p.level, p.exp, p.hp, p.maxHP, p.mp, p.maxMP, p.weapon]),
    [
      [
        partyIds[0],
        5,
        124,
        finalStats[0][1],
        finalStats[0][1],
        finalStats[0][2],
        finalStats[0][2],
        '168',
      ],
      [partyIds[1], 6, 149, 251, 251, 253, 253, '170'],
    ],
  )
  const { actors } = of('paint').at(-1)
  if (game) {
    const { triggerLabel, triggerMode } = save.gs.allEventObjects[404]
    assert.deepEqual([triggerLabel, triggerMode], ['L_5844', 6])
  }
  for (const [id, state, col, row] of ending) {
    const t = actors.find((a) => a.id === id)
    assert.deepEqual([t.state, t.position], [state, [col, row, 0]], id)
    if (game) {
      const event = save.gs.allEventObjects[Number(id.slice(1))]
      assert.deepEqual(
        [event.sState, event.x, event.y],
        [state, 16 * (col - row), 8 * (col + row)],
        id,
      )
    } else assert.equal(save.world.script.entityState[scene][id], state, id)
  }
  const music = of('music-start')
  assert.deepEqual(
    music.map((t) => t.track),
    game ? [4, 71, 37, 2, 71] : [71, 37, 2, 71],
  )
  const { requests, sounds } = bindBattleSounds(recording.events)
  assert.deepEqual(
    sounds.map((t) => t.cue),
    requests.map((t) => t.cue),
  )
  assert(music.every((t) => t.context === 'running'))
  const point = (t) => [t.frame, t.x, t.y]
  const samples = {
    rng: of('rng').map((t) => t.value),
    effects: of('effect-drawn').map(point),
    boss: of('boss-frame').map(point),
    players: of('fighter-drawn')
      .filter((t) => t.side === 'player')
      .map((t) => [t.slot, ...point(t)]),
    sounds: sounds.map((t) => [t.asset, t.frames]),
  }
  const counts = Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, v.length]))
  assert.deepEqual(counts, { rng: 72, effects: 230, boss: 90, players: 84, sounds: 27 })
  return {
    menu,
    won,
    entryClear: game
      ? undefined
      : verifyEntryClear(
          story.causes,
          source,
          ['initial', 40],
          [['bottom', 'retained', ['dlg.2020'], 'portrait.pal.018']],
        ),
    dockStats,
    finalStats,
    hive,
    gap,
    counts,
    commands,
    actions,
    shared: {
      ...samples,
      actions,
      gains,
      inventory: won.inventory.filter((p) => p.itemId !== '115'),
    },
  }
}

const assets = {
  party: 2,
  'party-member-1': 3,
  e395: 194,
  e397: 7,
  e400: 195,
  e401: 110,
  e402: 148,
  e403: 229,
  e405: 231,
  e406: 40,
}
const follower = 'party-member-1'
const gait = [10, 9, 11, 9]
const step = (index) => (index <= 4 ? index * 4 : 16 + 8 * (index - 4))
const offsets = (x, y, i) => [x + step(i), y + step(i) / 2, gait[(i - 1) % 4]]
const signature = (row) =>
  row.cast
    .map(({ id, asset, position, frame, rect }) => [id, asset, ...position, frame, ...rect])
    .sort()
const track = (rows, id) =>
  compact(rows.map((row) => actor(row, id)))
    .filter(Boolean)
    .map((p) => p.slice(1))

export function inspectSuzhouCast(rows, engine, issue) {
  const game = engine === 'game'
  const fight = rows.filter((row) => row.effects.battle)
  assert(fight.length > 0)
  const approach = rows.filter((r) => r.lit && r.id < fight[0].id)
  const release = rows.filter((r) => r.lit && r.id > fight.at(-1).id)
  const world = [...approach, ...release]
  const expect = (ok, key, row, details) => {
    if (!ok) issue(key, row, details)
  }
  const check = (key, observed, expected, row) =>
    expect(equal(observed, expected), key, row, { observed, expected })
  for (const row of rows) {
    if (!row.effects.battle && !row.lit) issue('unexpected-missing-field', row)
    if (row.lit)
      for (const p of row.cast) {
        expect(p.asset === assets[p.id], 'unexpected-actor-or-asset', row, {
          id: p.id,
          asset: p.asset,
        })
        if (['e397', 'e401', 'e402', follower, 'party'].includes(p.id)) {
          const dir = ['down', 'left', 'up', 'right'][Math.floor(p.frame / 3)]
          // The last Game set-party-facing targets Ling'er but writes the global direction.
          const global =
            game && p.id === 'party' && p.frame === 0 && pose(row, follower)?.frame === 6
          expect(p.facing === (global ? 'up' : dir), 'actor-heading', row, {
            id: p.id,
            frame: p.frame,
            heading: p.facing,
          })
        }
      }
  }
  const lead = track(world, 'party'),
    escort = track(world, follower)
  // Game may advance the idle half-cycle between loading and the first input.
  // Once the first moving foot is drawn it determines all 42 steps for both actors,
  // including the turn, plus the two scripted half-steps toward Yueru.
  const foot = lead[1]?.[2] - 6
  expect([1, 2].includes(foot), 'invalid-initial-foot', approach[1])
  const cycle = [0, foot, 0, 3 - foot]
  const gaitTrack = (poses, turnAt) => {
    for (let i = 1; i <= 42; i++) {
      const direction = i >= turnAt ? 3 : i <= 2 && turnAt === 19 ? (game ? 3 : 9) : 6
      check(
        'wrong-party-walk-cycle',
        poses[i]?.[2],
        direction + cycle[i % 4],
        approach.find((row) =>
          equal(pose(row, turnAt === 19 ? follower : 'party')?.position, poses[i]?.slice(0, 2)),
        ),
      )
    }
  }
  gaitTrack(lead, 17)
  gaitTrack(escort, 19)
  const relative = (path) =>
    path.map(([x, y, f]) => [x, y, foot === 2 && f % 3 !== 0 ? f + 3 - 2 * (f % 3) : f])
  check(
    'approach-and-turns',
    lead.slice(42),
    [
      [944, 1048, 3],
      [944, 1048, 6],
      [944, 1048, 3],
      [944, 1048, 6],
      [952, 1044, 9 - foot],
      [960, 1040, 6],
      [928, 1024, 6],
      [928, 1024, 9],
      [928, 1024, 0],
    ],
    approach.at(-1),
  )
  check(
    'restored-dock-formation',
    escort.slice(0, 3),
    game
      ? [
          [1120, 1392, 9],
          [1120, 1392, 3 + foot],
          [1088, 1392, 3],
        ]
      : [
          [1088, 1376, 9],
          [1088, 1376, 9 + foot],
          [1088, 1392, 9],
        ],
    approach[0],
  )
  check(
    'escort-turns',
    escort.slice(42),
    [
      [992, 1072, 3],
      [976, 1064, 6 - foot],
      [928, 1056, 3],
      [912, 1032, 6],
      [912, 1032, 9],
      [912, 1032, 6],
    ],
    release.at(-1),
  )
  const contact = approach.findIndex((row) => pose(row, 'e397'))
  for (const [i, row] of approach.entries()) {
    const [cx, cy] = row.world.camera
    // Two actors enter the viewport on the same step, through opposite edges.
    const reached = cx < 960 && cy < 1023
    for (const [id, needed] of [
      ['e395', reached && i < contact],
      ['e397', i >= contact],
      ['e400', reached],
    ])
      expect(Boolean(pose(row, id)) === needed, 'encounter-actor-visibility', row, { id, needed })
    if (!pose(row, 'party') || !pose(row, follower)) issue('missing-party-member', row)
  }
  const boats = {}
  for (const id of ['e405', 'e406']) {
    const path = track(approach, id)
    const gone = approach.findIndex((row) => !pose(row, id))
    const last = pose(approach[gone - 1], id)
    // Both renderers cull at blit top + 4. The boat moves at most one
    // vertical pixel before the next camera submission.
    const top = last?.rect[1] + 4
    expect(
      gone > 0 &&
        top < approach[gone - 1].world.camera[1] + 200 &&
        top + 1 >= approach[gone].world.camera[1] + 200 &&
        !approach.slice(gone).some((row) => pose(row, id)),
      'boat-disappeared-before-crop',
      approach[gone],
      { id, top },
    )
    boats[id] = {
      start: path[0],
      last: path.at(-1),
      draws: path.length,
      firstCulled: approach[gone]?.id,
    }
    expect(
      path.length >= 2 &&
        path.every(
          ([x, y, f], i) =>
            x === path[0][0] + i * 2 && y === path[0][1] + i && f === (id === 'e405' ? 0 : 3),
        ),
      'departing-boat-track',
      approach[0],
      { id, path },
    )
  }
  const whip = track(approach, 'e395'),
    servants = track(approach, 'e400')
  // The loop may already be in progress when both sprites enter the
  // viewport. Its phase is free, the timing of the reaction is not.
  const cyclePairs = ['00', '10', '20', '21', '01']
  const pairs = compact(
    approach
      .filter((r) => pose(r, 'e395'))
      .map((r) => `${pose(r, 'e395').frame}${pose(r, 'e400')?.frame}`),
  )
  const start = cyclePairs.indexOf(pairs[0])
  expect(
    start >= 0 &&
      pairs.length >= cyclePairs.length &&
      pairs.every((p, i) => p === cyclePairs[(start + i) % cyclePairs.length]),
    'whip-reaction-out-of-phase',
    approach[contact - 1],
    { pairs },
  )
  expect(
    new Set(whip.map((p) => p[2])).size === 3 &&
      whip.every(([x, y, f], i) => x === 912 && y === 1032 && f === (whip[0][2] + i) % 3),
    'whip-animation',
    approach.at(-1),
    { whip },
  )
  expect(
    new Set(servants.map((p) => p[2])).size === 2 &&
      servants.every(([x, y, f]) => x === 976 && y === 1016 && [0, 1].includes(f)),
    'bound-servants-animation',
    approach.at(-1),
    { servants },
  )
  const yueru = track(approach, 'e397')
  check(
    'replacement-turns-and-six-steps',
    yueru,
    [
      [912, 1032, 3],
      [912, 1032, 9],
      [916, 1030, 7],
      [920, 1028, 6],
      [924, 1026, 8],
      [928, 1024, 6],
      [928, 1024, 9],
      [932, 1022, 7],
      [936, 1020, 6],
    ],
    approach.at(-1),
  )
  const moves = approach.filter((r) => pose(r, 'e397')?.position[0] > 912)
  const mid = moves.find((r) => pose(r, 'e397')?.frame === 9)
  const oldInk = moves.find(
    (r) => pose(r, 'e397').frame !== 9 && visible(r) && pose(r, 'e397').position[0] !== 936,
  )
  if (oldInk) issue('yueru-moving-with-field-dialogue', oldInk)
  if (!mid || visible(mid)) issue('missing-yueru-turn-before-dialogue', mid)
  const landed = moves.find((r) => pose(r, 'e397').position[0] === 936)
  if (!landed || visible(landed)) issue('missing-last-step-before-linger-dialogue', landed)
  const first = release[0]
  if (first && visible(first)) issue('first-return-not-cleared', first)
  check('first-return-camera', first?.world.camera, [768, 912], first)
  const starts = {
    party: [2, 928, 1024, 6],
    [follower]: [3, 912, 1032, 6],
    e403: [229, 960, 1008, 4],
    e401: [110, 960, 1056, 3],
    e402: [148, 944, 1064, 3],
  }
  for (const [id, pic] of Object.entries(starts))
    check(`first-return-${id}`, actor(first, id), pic, first)
  for (const r of release) {
    check('bound-yueru', actor(r, 'e403'), starts.e403, r)
    for (const p of r.cast)
      expect(Object.hasOwn(starts, p.id), 'actor-returned-after-battle', r, { id: p.id })
    expect(Boolean(pose(r, 'e401')) === Boolean(pose(r, 'e402')), 'unsynchronized-exit', r)
    const a = pose(r, 'e401'),
      b = pose(r, 'e402')
    if (a && b) {
      const [x, y] = a.position
      check('servants-relative-position', b.position, [x - 16, y + 8], r)
      if (x > 960) check('servants-stride', b.frame, a.frame, r)
    }
  }
  // Both arrive at step 16. The original auto-script hides before submitting
  // that step. The authored timeline submits its last pose before hiding.
  const turns = []
  for (const [id, frame, other, otherFrame] of [
    ['party', 9, 'e401', 3],
    ['e401', 0, 'e402', 3],
    ['e402', 6, 'e401', 0],
    [follower, 9, 'e401', 0],
    ['party', 0, follower, 9],
  ]) {
    const row = release.find((r) => pose(r, id)?.frame === frame)
    expect(
      row &&
        !visible(row) &&
        pose(row, other)?.frame === otherFrame &&
        row.id > (turns.at(-1)?.frame ?? 0),
      'missing-clean-turn',
      row,
      { id, frame, other, otherFrame },
    )
    if (row) turns.push({ id: `turn-${id}-${frame}`, frame: row.id })
  }
  const back = release.find((r) => r.id > turns.at(-1)?.frame && pose(r, follower)?.frame === 6)
  expect(back && !visible(back), 'missing-linger-turn-back', back)
  if (back) turns.push({ id: 'turn-back', frame: back.id })
  const exits = {}
  for (const [id, x, y, turn] of [
    ['e401', 960, 1056, 0],
    ['e402', 944, 1064, 6],
  ]) {
    const path = track(release, id)
    const expected = [
      [x, y, 3],
      [x, y, turn],
      ...Array.from({ length: game ? 15 : 16 }, (_, i) => offsets(x, y, i + 1)),
    ]
    check(`exit-${id}`, path, expected, first)
    const moving = release.filter((r) => pose(r, id)?.position[0] > x)
    const overlap = moving.find(visible)
    if (overlap) issue('dialogue-during-exit', overlap, { id })
    const changes = moving.filter((r, i) => !equal(actor(r, id), actor(moving[i - 1], id)))
    const hidden = release.find((r) => !pose(r, id))
    const beats = changes.map((r, i) => Math.round((changes[i + 1] ?? hidden)?.atMs - r.atMs))
    expect(
      beats.length === expected.length - 2 &&
        beats.every((t) => t >= 50 && t < 165) &&
        hidden &&
        !release.some((r) => r.id > hidden.id && pose(r, id)),
      `exit-rhythm-${id}`,
      hidden,
      { beats },
    )
    exits[id] = { path, beats, hidden: hidden?.id }
  }
  return {
    boats,
    pairs,
    whip,
    servants,
    lead,
    escort,
    yueru,
    exits,
    turns,
    first: first.id,
    fight: fight[0].id,
    shared: {
      lead: relative(lead),
      escort: relative(escort.slice(3)),
      yueru,
      duet: exits.e401.path.slice(0, 17),
      duet2: exits.e402.path.slice(0, 17),
    },
  }
}

function verifyRestoredCast(rows, engine) {
  const game = engine === 'game'
  const states = compact(rows.map((r) => [actor(r, 'party'), actor(r, follower)]))
  const foot = states[1]?.[0]?.[3]
  assert([1, 2].includes(foot))
  const escort = (offset) => (game ? [3, 912, 1032, 6 + offset] : [3, 944, 1016, offset])
  const expected = [
    [[2, 928, 1024, 0], escort(0)],
    [[2, 912, 1032, foot], escort(foot)],
  ]
  // The final archive may include the native idle beat after keyup.
  // Both actors must plant together, without moving either footpoint.
  if (states.length === 3) expected.push([[2, 912, 1032, 0], escort(0)])
  assert.deepEqual(states, expected)
  for (const row of rows) {
    assert(row.lit && !visible(row))
    assert.deepEqual(actor(row, 'e403'), [229, 960, 1008, 4])
    assert.deepEqual(row.cast.map((p) => p.id).sort(), ['e403', 'party', follower])
    assert.equal(pose(row, follower).facing, game ? 'up' : 'down')
    assert.equal(
      pose(row, 'party').facing,
      game && pose(row, 'party').position[0] === 928 ? 'up' : 'down',
    )
  }
}

async function verifyRebuild(predecessor, hashes) {
  const dir = dirname(predecessor.report)
  const series = await readEvidenceArtifact(dir, {
    path: 'continuous-report.json',
    sha256: predecessor.reportSha256,
  })
  const { value: run } = await readEvidenceArtifact(dir, {
    path: 'report.json',
    sha256: predecessor.browserSha256,
  })
  assert.deepEqual(run.contexts, [{ label: 'continuous-reforge', initialDatabases: [] }])
  assert.equal(run.dependencies.definition.traceConfig, 'scripts/e2e/continuous-chapter.config.mts')
  for (const file of ['packages/reforge/src/main.ts', 'packages/reforge/src/deferred-trigger.ts']) {
    assert(hashes[file] && hashes[file] === run.hashes[file], file)
  }
  const { value: live } = await readEvidenceArtifact(dir, series.value.fragments.at(-1).receipt)
  assert.equal(new URL(live.first.address).origin, new URL(run.baseURL).origin)
  // The native serializer snapshots the current scene's live coordinates in
  // addition to persistent state. verifyDockRestore checks the entire payload.
  const saved = structuredClone(live.diagnosticHandoff.payload.world)
  assert.deepEqual(
    Object.keys(saved.script.entityPos[scene]).sort(),
    Array.from({ length: 13 }, (_, i) => `e${394 + i}`),
  )
  delete saved.script.entityPos[scene]
  assert.deepEqual(saved, live.world.world)
  const stage = async (fragment) =>
    (
      await readEvidenceArtifact(
        dir,
        series.value.fragments.find((f) => f.fragment === fragment).receipt,
      )
    ).value
  const hillside = await stage('017')
  const [bees] = hillside.encounters
  assert.deepEqual(
    bees.enemies.map((e) => e.id),
    Array(3).fill('enemy-403'),
  )
  assert.equal(bees.before.hive, 0)
  assert([0, 1].includes(bees.after.hive))
  const leader = (record) =>
    partyStats(record.world, record.fragment === '018' ? partyIds : [partyIds[0]])[0]
  // Reconstruct the starting stats from this run's random hillside roll and
  // the two fixed story level gains. Do not infer the baseline from 025.
  let prior = leader(hillside)
  for (const [fragment, growth] of [
    ['018', [1, 14, 10, 5, 5, 3, 3, 2]],
    ['022', [1, 15, 11, 5, 4, 3, 2, 2]],
  ]) {
    prior = prior.map((n, i) => n + growth[i])
    assert.deepEqual(leader(await stage(fragment)), prior)
  }
  return { leader: prior, hive: bees.after.hive }
}

async function inspectRecording(path, engine, source, findings) {
  const { r, story, recording, save, original, rows, reloaded, issue, steps, side } =
    await readSuzhouRecording(path, engine, source, findings, {
      fragment,
      entry: 'suzhou-encounter',
      start: START,
      end: encounterEnd(engine),
      startEvent: 'suzhou-dock-control',
      endEvent: 'bound-yueru-control',
      freshStep: FRESH,
      freshFacing: 'down',
      maps: { s021: 'map-018' },
      readStart: readSuzhouStart,
      verifyStart: verifyDockRestore,
      verifyWalk,
    })
  const { markers, predecessor } = r
  const inherited = predecessor.browserSha256
    ? await verifyRebuild(predecessor, r.hashes)
    : undefined
  verifyRestoredCast(reloaded, engine)
  const {
    shared: battleSamples,
    menu,
    won,
    ...battle
  } = verifyBattle(r, recording, save, story, original, source, inherited)
  const { before, opener, after, all, blanks } = verifyDialogue(
    r,
    story,
    rows,
    source,
    menu,
    won,
    issue,
  )
  const { shared: motion, ...cast } = inspectSuzhouCast(rows, engine, issue)
  const pages = [...before, ...after]
  const pictures = pages.map(
    (p) => p.cast && [p.ids, p.scene, p.map, p.camera, p.music, signature(p), p.occlusion],
  )
  const witnesses = [
    ...all.filter((p) => p.frame != null).map((p) => ({ id: `page-${p.ids[0]}`, frame: p.frame })),
    ...blanks,
    { id: 'first-return', frame: cast.first },
    ...cast.turns,
    { id: 'both-servants-gone', frame: cast.exits.e401.hidden },
    { id: 'bound-yueru-control', frame: markers.end.frameId },
  ]
  return {
    shared: { ...battleSamples, ...motion, pictures },
    side: { ...side, steps, cast, pages, battle: { ...battle, pages: opener }, witnesses },
  }
}

export async function verifyRebuiltEncounter(path) {
  const findings = []
  const { side } = await inspectRecording(path, 'reforge', await sourceFacts(), findings)
  assert.deepEqual(findings, [])
  assert.equal(side.profile, 'verify')
  assert(side.predecessor.browserSha256)
  return side
}

export async function compareSuzhouEncounter(gamePath, reforgePath) {
  return compareSuzhouPair(fragment, gamePath, reforgePath, await sourceFacts(), inspectRecording)
}
