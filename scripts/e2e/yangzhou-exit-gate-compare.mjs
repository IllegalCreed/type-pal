import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, cameraAt, foot, sprite } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { compact, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'
import { exitGate } from './yangzhou-exit-gate.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'

const confirm = 'confirm the fully drawn story page'
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => i + a)
export async function exitGateSource() {
  const source = await sideSource(
    exitGate,
    exitGate.visits.map((v) => [v.first, v.last, v.scene]),
  )
  const { commands, groups, scenes, definitions } = source
  assert.equal(groups.length, 16)
  const desk = scenes.s081.eventObjects.find((e) => e.id === 1518)
  const proxy = definitions.s081.entities.find((e) => e.id === 'e1518-desk')
  assert.deepEqual(
    [
      desk.triggerLabel,
      desk.triggerMode,
      desk.autoTriggerOnce,
      desk.autoTriggerAnchorX,
      desk.autoTriggerAnchorY,
    ],
    ['L_15293', 6, true, 1600, 1040],
  )
  assert.deepEqual(foot([proxy.pos.col, proxy.pos.row]), [
    desk.autoTriggerAnchorX,
    desk.autoTriggerAnchorY,
  ])
  assert.deepEqual(proxy.pages[0].triggerActivation, { on: 'touch', range: 2 })
  const body = proxy.behaviors.trigger.default.flow.stages[0].body
  assert.deepEqual(
    body.map((q) => [q.kind, q.target.entity]),
    [
      ['setEntityTriggerActivation', 'e1518-desk'],
      ['runEntityTrigger', 'e1518'],
      ['setEntityTriggerActivation', 'e1518'],
    ],
  )
  assert.deepEqual(
    [body[0].selection, body[2].selection],
    [{ kind: 'disabled' }, { kind: 'use', value: { on: 'interact', range: 1 } }],
  )
  const reward = definitions.s081.entities.find((e) => e.id === 'e1518').behaviors.trigger.default
    .flow.stages[0]
  assert.equal(reward.next, 'legacy-002')
  assert.deepEqual(reward.body.at(-2).cue, {
    identity: { kind: 'narration' },
    rows: [{ text: 'dlg.5322' }],
    slot: 'narration',
    autoAdvance: 1400,
  })
  assert.deepEqual([commands[15345].opcode, ...commands[15345].operands], [30, 5500, 0, 0])
  assert.deepEqual([commands[14992].opcode, ...commands[14992].operands], [125, 1600, 65504, 0])
  assert.deepEqual([commands[14994].opcode, ...commands[14994].operands], [36, 1600, 35639, 0])
  assert.deepEqual(
    [15455, 15456, 15457].map((i) => [commands[i].opcode, commands[i].operands[0]]),
    [
      [67, 8],
      [69, 41],
      [74, 7],
    ],
  )
  assert.deepEqual(
    [
      asset(definitions.s105.music),
      asset(definitions.s105.battleMusic),
      definitions.s105.battleFieldId,
    ],
    [8, 41, 7],
  )
  return source
}

function gateRuns(ctx, source) {
  const { story, r, recording, steps } = ctx,
    game = r.engine === 'game'
  const events = recording.events
  const action = [...steps.delivered].filter(([q]) => q.phase !== 'terminal-save')
  const key = game ? 'Space' : 'Enter'
  assert.deepEqual(
    action.map(([q]) => [q.phase, q.key, q.reason]),
    [
      ...Array(13).fill(['claim-reward', key, confirm]),
      ['after-reward', key, confirm],
      ['north-guards', key, 'ask e1599'],
      ['north-gate-pass', key, confirm],
    ],
  )
  const contacts = events.filter((q) => q.kind === 'scene-route-trigger')
  assert.deepEqual(
    contacts.map((q) => [q.scene, q.owner, q.position]),
    [
      ['s081', game ? 'e1518' : 'e1518-desk', [113, 15, 0]],
      ['s081', 'e1517', [111, 56, 0]],
      ['s084', 'e1599', [81, 1, 0]],
      ['s084', 'e1582', [81, -32, 0]],
    ],
  )
  const calls = interactiveRuns(story, game)
  assert.deepEqual(
    calls.map((c) => (game ? [c.actor, c.ip] : [c.author.entity, c.stage])),
    game
      ? [
          [1518, 15293],
          [1517, 13041],
          // L14576 advanced s084 beyond the arrest. The native entry
          // runs only its end command. Reforge has no remaining hook.
          [null, 14577],
          [1599, 14990],
          [1582, 15459],
          [null, 15455],
        ]
      : [
          ['e1518-desk', 'initial'],
          ['e1518', 'initial'],
          ['e1517', 'initial'],
          ['e1599', 'initial'],
          ['e1582', 'initial'],
          [undefined, 'initial'],
        ],
  )
  const reward = calls[game ? 0 : 1]
  const guard = calls[3]
  assert(steps.walks[0].at(-1).order < calls[0].order && reward.order < action[0][1].order)
  assert(action[13][1].order < steps.walks[1][0].order)
  assert(steps.walks[2].at(-1).order < action[14][1].order && action[14][1].order < guard.order)
  assert(action[15][1].order < steps.walks[3][0].order)
  const chain = (c) => story.causes.filter((q) => q.runId === c.runId)
  const issued = (c) => chain(c).filter((q) => q.phase === 'command')
  if (game) {
    const paths = [
      range(15293, 15352),
      range(13041, 13044),
      [14577],
      range(14990, 14998),
      range(15459, 15462),
      range(15455, 15458),
    ]
    for (const [i, c] of calls.entries()) {
      const cmds = issued(c)
      assert.deepEqual(
        compact(cmds, (q) => q.ip),
        paths[i],
      )
      let scene = ['s081', 's081', 's084', 's084', 's084', 's105'][i]
      for (const q of cmds) {
        const op = source.commands[q.ip]
        assert.deepEqual([q.actor, q.channel, q.scene, q.command], [c.actor, 'trigger', scene, op])
        if (op.op === 'loadScene') scene = `s${String(op.sceneId - 1).padStart(3, '0')}`
      }
    }
  } else {
    for (const c of calls.slice(0, -1))
      reforgeRun(
        chain(c),
        source,
        c.scene,
        c.author.entity,
        c === guard ? 'legacy-001' : 'default',
        'initial',
        c === reward ? { delta: 5500 } : undefined,
      )
    const wrapper = issued(calls[0])
    assert(wrapper[1].order < reward.order && issued(reward).at(-1).order < wrapper[2].order)
    assert.equal(calls.at(-1).author.hook, 'default')
  }
  const grant = issued(reward).filter((q) =>
    game ? q.ip === 15345 : q.occurrence.command.command?.kind === 'giveMoney',
  )
  // Game reaches L15345 once with the last line still pending, then
  // resumes the opcode after confirm. Count money commits independently.
  assert.equal(grant.length, game ? 2 : 1)
  const payment = grant.at(-1)
  const confirmOrder = action[12][1].order
  if (game) {
    assert(grant[0].order < confirmOrder)
    assert.deepEqual(
      [grant[0].dialogue.phase, grant[0].dialogue.text, payment.dialogue],
      ['line-done', source.commands[15344].text, null],
    )
  }
  const changes = story.events.filter(
    (q) => q.kind === 'progress' && q.before && q.state.money !== q.before.money,
  )
  assert.equal(changes.length, 1)
  const [change] = changes
  assert.deepEqual(
    [change.source, change.state.money - change.before.money],
    [game ? 'commit:applyRawOpcode' : 'commit:refreshRuntimeProjection', 5500],
  )
  assert(
    confirmOrder < payment.order &&
      payment.order < change.order &&
      change.order < action[13][1].order,
  )
  return payment
}

// L15348 is visible for 1.4 seconds without a press. Bind its ink and
// expiry directly, then compare only the remaining 15 prompted pages.
function gateDialogue(ctx, source, grant) {
  const { rows, steps, r, issue, story } = ctx,
    game = r.engine === 'game'
  const { commands, locale } = source
  const timed = source.groups[13],
    groups = source.groups.filter((q) => q !== timed)
  const { text, messageIndex } = commands[15348]
  const id = `dlg.${messageIndex}`
  assert.deepEqual(
    [timed.slot, timed.rows[0].id, text],
    ['narration', 'dlg.5322', '获得五千五百文钱'],
  )
  const notice = rows.filter((q) => q.slots.some((s) => s.slot === 'narration'))
  const first = notice[0],
    end = rows[rows.indexOf(notice.at(-1)) + 1]
  assert.equal(end.id - first.id, notice.length)
  assert(grant.atMs <= first.atMs && Math.abs(first.atMs - grant.atMs - 100) < 90)
  const ms = end.atMs - first.atMs
  assert(Math.abs(ms - 1400) < 100, 'L15348 notice duration')
  assert(
    !story.inputs.some((e) => e.type === 'keydown' && e.atMs >= grant.atMs && e.atMs < end.atMs),
  )
  const slot = {
    slot: 'narration',
    speaker: null,
    portrait: null,
    portraitLayout: false,
    lines: [text],
    ...(!game && { ids: [id] }),
  }
  for (const row of notice) {
    assert.deepEqual(
      [row.slots, row.marks, row.dialogueWait],
      [[slot], [['text', text, 104, 50]], null],
    )
    assert.deepEqual(row.world.camera, cameraAt(foot([113, 15])))
  }
  const rest = rows.filter((q) => q.id < first.id || q.id >= end.id)
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual([keys.length, r.pages.length, r.battlePages], [15, 15, []])
  const pages = inspectStoryDialogue(rest, r.pages, groups, commands, keys, r.engine, locale, issue)
  assert.equal(checkTyping(rest, groups, keys, commands, game, []).length, 15)
  pages.splice(13, 0, { ids: [id], frame: first.id, atMs: first.atMs, clear: end.id, ms })
  for (const [i, page] of pages.entries()) {
    const q = rows.find((f) => f.id === page.frame)
    const desk = i < 15
    assert.deepEqual(partyAt(q)[0], desk ? [1568, 1024, 'right'] : [1280, 656, 'up'])
    if (!desk) assert.deepEqual(sprite(q, 'e1599').position, [1296, 648])
  }
  return pages
}

function gateState(ctx, source) {
  const { r, original, save, story, fresh } = ctx,
    game = r.engine === 'game'
  const start = JSON.parse(original)
  const amount = source.commands[15345].operands[0]
  const money = (w) => (game ? w.gs.dwCash : w.world.money)
  const paid = money(start) + amount
  assert.deepEqual([r.before.money, r.before.party], [money(start), ['li-xiaoyao', 'lin-yueru']])
  assert.deepEqual(r.reward, { ...r.before, money: paid })
  assert.deepEqual(r.after, r.reward)
  assert.deepEqual([story.final.money, money(save)], [paid, paid])
  if (fresh) assert.equal(fresh.final.money, paid)
  assert.deepEqual(heroes(save), heroes(start))
  assert.deepEqual(stock(save), stock(start))
  assert.deepEqual(
    Object.fromEntries(stock(save).map((q) => [q.itemId, q.count])),
    r.after.inventory,
  )
  if (game) {
    const { gs } = save,
      desk = gs.allEventObjects[1518],
      guard = gs.allEventObjects[1599]
    assert.deepEqual(
      [
        gs.partyMembers,
        gs.wNumScene,
        gs.wNumMusic,
        gs.wNumBattleMusic,
        gs.wNumBattleField,
        gs.nightPalette,
      ],
      [[0, 2], 106, 8, 41, 7, false],
    )
    assert.equal(start.gs.allEventObjects[1518].triggerMode, 6)
    assert.deepEqual(
      [desk.triggerMode, desk.triggerResume, desk.autoTriggerOnce],
      [0, { ip: 15353 }, true],
    )
    assert.deepEqual(
      [guard.x, guard.y, guard.facing, guard.autoLabel],
      [1264, 648, 'right', 'L_35639'],
    )
    for (const n of [1599, 1600, 1601])
      assert.deepEqual(
        [start.gs.allEventObjects[n].triggerLabel, gs.allEventObjects[n].triggerLabel],
        ['L_14990', 'L_14999'],
      )
  } else {
    const { world } = save,
      b = world.script.behaviors.entities
    assert.deepEqual(
      [world.party.map((p) => p.id), asset(world.audio.currentMusic), world.ambience],
      [r.after.party, 8, 'day'],
    )
    const desk = b.s081.e1518
    assert.equal(start.world.script.behaviors.entities.s081?.e1518?.trigger?.cursor, undefined)
    assert.deepEqual(desk.trigger.cursor, {
      behavior: 'default',
      at: { kind: 'stage', stage: 'legacy-002' },
    })
    assert.deepEqual(desk.triggerActivation, { kind: 'use', value: { on: 'interact', range: 1 } })
    assert.deepEqual(b.s081['e1518-desk'].triggerActivation, { kind: 'disabled' })
    assert.deepEqual(world.script.entityPos.s084.e1599, { col: 80, row: 1, height: 0 })
    assert.equal(b.s084.e1599.auto.selection.value, 'legacy-001')
    for (const id of ['e1599', 'e1600', 'e1601'])
      assert.deepEqual(
        [
          start.world.script.behaviors.entities.s084[id].trigger.selection.value,
          b.s084[id].trigger.selection.value,
        ],
        ['legacy-001', 'legacy-002'],
      )
  }
  const states = {}
  for (const [scene, area] of Object.entries(source.scenes))
    for (const { id, sState, spriteNum } of area.eventObjects) {
      if (!spriteNum) continue
      const get = (w) =>
        game
          ? w.gs.allEventObjects[id].sState
          : (w.world.script.entityState[scene]?.[`e${id}`] ?? sState)
      assert.equal(get(start), get(save), `unexpected visibility change e${id}`)
      states[`e${id}`] = get(save)
    }
  assert.deepEqual(
    [states.e1541, states.e1542, states.e1543, states.e1544, states.e1599],
    [0, 0, 2, 2, 2],
  )
  return { states, paid }
}

export function inspectExitGate(ctx, source) {
  const { r, story, fresh, side, steps, rows, reloaded, recording } = ctx,
    game = r.engine === 'game'
  const scenes = Object.keys(source.spec.maps)
  const lengths = steps.walks.map((w) => w.length)
  assert.deepEqual(lengths, [2, 47, 82, 33, ...(fresh ? [1] : [])])
  const events = recording.events
  assert.deepEqual(
    events.filter((q) => q.kind.startsWith('music-')).map((q) => [q.kind, q.track, q.context]),
    [...restoreMusicEvents(r, 31), ['music-start', 8]].map((p) => [...p, 'running']),
  )
  assert.deepEqual(
    events.filter((q) => q.kind === 'cave-audio-gesture').map((q) => q.trusted),
    game || !fresh ? [] : [true],
  )
  assert(!events.some((q) => q.kind === 'prepared' || q.kind.startsWith('sfx-')))
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const grant = gateRuns(ctx, source)
  const pages = gateDialogue(ctx, source, grant)
  const { states, paid } = gateState(ctx, source)
  const { fades, masked } = caveTransfers({ commands: source.commands, game }, rows, scenes, [
    [13042, foot([111, 56])],
    [15460, foot([81, -32])],
  ])
  const actors = sceneActors(source.scenes)
  const views = [story, fresh].filter(Boolean).map((trace, i) => {
    const frames = i ? reloaded : rows
    if (!game) verifyWorldCadence(trace)
    const { control, routeReady, routeDialogue, scene } = trace.final
    assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, 's105'])
    for (const row of frames) {
      assert.equal(dialogueCursorIssue(row, row.marks), null)
      assert(
        (row.lit && !row.fading && !row.backdropBlack) || masked.has(row),
        `unexpected blackout ${row.id}`,
      )
      const fx = row.effects
      assert(!row.cinematic && !fx.battle && !fx.dither && !fx.shake && !fx.wave)
      if (i) assert(!row.slots.length && !row.marks.length)
      if (row.black) continue
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, false])
      else assert.deepEqual(fx.tint, [255, 255, 255])
      assert.equal(asset(fx.music), row.world.scene === 's105' ? 8 : 31)
    }
    return caveStage(
      { ...source, game, story: trace, report: r, submissions: frames },
      trace,
      windows(
        frames,
        (i ? ['s105'] : scenes).map((q) => [q, 'day']),
      ),
      actors,
      (id) => states[id] > 0,
    )
  })
  const [court, street] = views[0].rooms
  assert.deepEqual(actorDraws(court, 'e1543'), [[1440, 1024, 'right', 3]])
  assert.deepEqual(actorDraws(court, 'e1544'), [[1472, 1008, 'right', 3]])
  const guard = actorDraws(street, 'e1599')
  assert.deepEqual(guard, [
    [1296, 648, 'down', 0],
    [1264, 648, 'down', 0],
    [1264, 648, 'right', 9],
  ])
  const opened = street.find(({ row }) => sprite(row, 'e1599')?.position[0] === 1264).row
  assert.deepEqual(partyAt(opened)[0], [1280, 656, 'up'])
  const party = views.flatMap((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))),
  )
  const witnesses = [
    witness(rows[0], r.markers.start, exitGate.startEvent),
    ...pages.map((p) => ({ id: p.ids[0], frame: p.frame })),
    { id: 'north-guard-opens', frame: opened.id },
    witness(rows.at(-1), r.markers.end, exitGate.endEvent),
  ]
  const cast = views.map(({ visible, overlays }) => ({ visible, overlays }))
  return {
    shared: { steps: lengths, guard, party, pages: pages.map((q) => q.ids), paid, states },
    side: {
      ...side,
      steps: lengths,
      guard,
      cast,
      pages,
      witnesses,
      fades,
      paid,
      battle: { pages: [] },
    },
  }
}
export async function compareExitGate(game, reforge) {
  return compareSide(game, reforge, await exitGateSource(), inspectExitGate)
}
