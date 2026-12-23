import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { auditAutomaticSteps } from './automatic-step-projection.mjs'
import { dialogueCursorIssue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { asset, foot, hasInk } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { caveStage, exposure } from './suzhou-cave-stage.mjs'
import { checkTyping, visibleLines } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { meetFoxActor } from './suzhou-fox-contacts.mjs'
import { secondFoxFlight } from './suzhou-fox-flights.mjs'
import { gateSource } from './suzhou-gate-compare.mjs'
import { maidRoute, maidSpec, maidVisits } from './suzhou-maids.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { interactionClock, streetTriggers } from './suzhou-street-receipts.mjs'
import { directions, leader, pixel, sceneActors } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const scene = 's047',
  confirm = 'confirm the fully drawn story page'
const conversations = maidVisits.filter(([, ip]) => ip !== 9600)

function visits({ r, story, fresh, recording, steps }) {
  const game = r.engine === 'game',
    key = game ? 'Space' : 'Enter'
  const actions = [...steps.delivered.keys()]
  assert.deepEqual(
    actions.map((a) => [a.key, a.reason]),
    [
      ...conversations.flatMap(([id]) => [
        [key, `ask-${id}`],
        [key, confirm],
      ]),
      ...(game ? [['F5', 'save the untriggered temple state']] : []),
    ],
  )
  if (game) assert.equal(actions.at(-1).phase, 'terminal-save')
  const runs = [...streetTriggers(story, game)]
  assert.deepEqual(
    interactiveRuns(story, game),
    runs.map((x) => x.trigger),
  )
  assert.deepEqual(interactiveRuns(fresh, game), [])
  assert.deepEqual(
    runs.map(({ id, trigger }) => [id, game ? trigger.ip : trigger.author.behavior]),
    maidVisits.map(([id, ip]) => [`e${id}`, game ? ip : 'default']),
  )
  const origins = recording.events
    .filter((e) => e.kind === 'scene-route-trigger')
    .map((c) => [c.owner, c.scene, ...c.position])
  assert.deepEqual(
    origins,
    maidVisits.map(([id, , , , point]) => [`e${id}`, scene, ...point, 0]),
  )
  const interval = interactionClock(story, game)
  let action = 0
  return runs.map(({ id, trigger }, i) => {
    const { start, stop: release } = interval(trigger, id)
    const calls = story.causes.filter((c) => c.phase === 'command' && c.runId === trigger.runId)
    const last = steps.walks[i].at(-1)
    assert(
      last.order < start.order && (!runs[i + 1] || release.order < steps.walks[i + 1][0].order),
    )
    const context = { id, trigger, start, release, calls }
    if (maidVisits[i][1] === 9600) {
      const next = story.inputs.find((e) => e.order > last.order && e.type === 'keydown')
      assert(next && next.order > release.order, 'manual trigger on second escape')
    } else {
      context.edge = steps.delivered.get(actions[action++])
      const ack = steps.delivered.get(actions[action++])
      assert(
        last.order < context.edge.order &&
          context.edge.order < start.order &&
          trigger.order < ack.order &&
          ack.order < release.order,
        id,
      )
    }
    return context
  })
}

function lines(ctx, source) {
  const { r, rows, steps, issue } = ctx,
    { commands, locale } = source
  const keys = presses(r, steps.delivered, confirm)
  const groups = sourceDialogueGroups(
    commands,
    conversations.map(([, first, last]) => ({ scene, first, last, initialSlot: 'top' })),
  )
  assert.deepEqual([r.pages.length, groups.length, keys.length, r.battlePages], [11, 11, 11, []])
  // e770 and e764 have identical speech with different line breaks.
  // Bind each occurrence to its own key interval before testing identity.
  const pages = groups.map((group, i) => {
    const from = i ? keys[i - 1].atMs : -Infinity
    const interval = rows.filter((row) => row.atMs >= from && row.atMs < keys[i].atMs)
    const [page] = inspectStoryDialogue(
      interval,
      [r.pages[i]],
      [group],
      commands,
      [keys[i]],
      r.engine,
      locale,
      issue,
    )
    return page
  })
  const firsts = checkTyping(rows, groups, keys, commands, r.engine === 'game', [])
  assert.equal(firsts.length, 11)
  for (const row of rows) assert.equal(dialogueCursorIssue(row, row.marks), null)
  let cursor = 0
  const dialogues = pages.map((page, i) => {
    const [n, , , , pos] = conversations[i],
      id = `e${n}`
    const [x, y] = foot(pos),
      key = keys[i]
    assert.deepEqual(
      [r.pages[i].id, page.slot, page.scene, page.camera],
      [`ask-${n}`, 'top', scene, [x - 160, y - 112]],
    )
    const clear = rows.find((f) => f.atMs >= key.atMs && !hasInk(f))
    assert(clear && firsts[i].id <= page.frame && page.frame < clear.id, id)
    for (const row of rows.filter((f) => f.id >= cursor && f.id < clear.id)) {
      if (row.id < firsts[i].id) assert(!hasInk(row), 'lingering dialogue')
      else {
        assert.deepEqual(row.world.camera, page.camera)
        assert(
          row.cast.some((a) => a.id === id),
          `missing speaker ${id}`,
        )
      }
    }
    cursor = clear.id
    return [id, page.ids, page.slot, page.camera, visibleLines(page.ink)]
  })
  assert(
    rows.filter((f) => f.id >= cursor).every((f) => !hasInk(f)),
    'stale final page',
  )
  return { pages, dialogues }
}

// First flight positions are already in the native 035 checkpoint. The
// second flight must start from the parked actor, not the map template.
function estate(source, original, game) {
  const before = JSON.parse(original)
  const region = structuredClone(source.scenes[scene])
  for (const a of region.eventObjects) {
    const id = `e${a.id}`
    const saved = game ? before.gs.allEventObjects[a.id] : before.world.script.entityPos.s047[id]
    if (saved) [a.x, a.y] = pixel(game ? [saved.x, saved.y] : [saved.col, saved.row], game)
    if (a.id === 760) a.sState = 0
    if ([761, 770, 771, 772, 773].includes(a.id)) {
      const face =
        a.id === 761
          ? source.commands[9419].operands[0]
          : source.commands[{ 770: 9621, 771: 9627, 772: 9650, 773: 9656 }[a.id]].operands[0]
      a.direction = face
      if (game) assert.equal(saved.facing, directions[face])
    }
    if (a.id !== 771) continue
    assert.deepEqual([a.x, a.y, a.direction], [752, 1016, 3])
    a.triggerLabel = 'L_9600'
    a.triggerMode = 6
    if (game)
      assert.deepEqual(
        [saved.triggerMode, saved.triggerResume.ip, saved.autoCursor.ip],
        [6, 9600, 9629],
      )
    else {
      const state = before.world.script.behaviors.entities.s047.e771
      assert.deepEqual(
        [state.triggerActivation.value, state.trigger.cursor.at.stage, state.auto.cursor.at.kind],
        [{ on: 'touch', range: 2 }, 'legacy-002', 'completed'],
      )
    }
  }
  return { s047: region }
}

function stage(config, trace, rows) {
  for (const row of rows) {
    assert(row.lit && !row.fading && !row.black && !row.backdropBlack, `unlit den at ${row.id}`)
    exposure(row, config.game)
    assert.equal(asset(row.effects.music), 78)
    if (trace === config.fresh) assert(!hasInk(row), 'dialogue on readback')
  }
  const actors = sceneActors(config.scenes)
  return caveStage(config, trace, [rows], actors, (id) => (id === 'e760' ? false : undefined))
    .rooms[0]
}

function verifyActor(config, views, fresh, contact, actor) {
  const { game, story } = config
  const { id, edge, start, calls } = contact
  const point = [actor.x, actor.y]
  const first = views.find((v) => v.pass.order > start.order)
  const player = leader(first.row)
  const d = directions.indexOf(player.facing)
  const [u, v] = [
    [16, -8],
    [16, 8],
    [-16, 8],
    [-16, -8],
  ][d]
  assert.deepEqual(player.position, [actor.x + u, actor.y + v], `wrong tile to address ${id}`)
  const facing = actor.nSpriteFrames ? (d + 2) % 4 : actor.direction
  const change = game ? start.order : calls[0].order
  if (!game && actor.nSpriteFrames)
    assert.deepEqual(calls[0].occurrence.command.command, {
      kind: 'faceEntityToParty',
      target: { scene, entity: id },
    })
  const tail = id === 'e771' ? views.filter((v) => v.pass.order >= edge.order) : views
  for (const item of tail) {
    const direction = item.pass.order < change ? actor.direction : facing
    checkPose(item, game, id, point, direction, direction * actor.nSpriteFrames)
  }
  for (const item of fresh) checkPose(item, game, id, point, facing, facing * actor.nSpriteFrames)
  for (const trace of [story, config.fresh]) {
    const a = trace.final.actors[id]
    assert.deepEqual(
      [pixel(a.position, game), a.facing, a.sprite, a.visible],
      [point, directions[facing], actor.spriteNum, true],
    )
  }
  return [id, point, actor.spriteNum, directions[facing]]
}

export function inspectMaids(ctx, source) {
  const { r, original, save, rows, reloaded, story, fresh, side } = ctx
  const game = r.engine === 'game'
  if (!game) {
    verifyWorldCadence(story)
    auditAutomaticSteps(story)
  }
  const { events } = ctx.recording
  const music = events.filter((e) => e.kind.startsWith('music-') || e.kind.startsWith('sfx-'))
  assert.deepEqual(
    music.map((e) => [e.kind, e.track, e.context]),
    [
      ...(game
        ? [
            ['music-start', 4, 'running'],
            ['music-stop', 4, 'running'],
          ]
        : []),
      ['music-start', 78, 'running'],
    ],
  )
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game ? [] : [true],
  )
  const meetings = visits(ctx)
  const config = {
    ...source,
    game,
    story,
    report: r,
    fresh,
    scenes: estate(source, original, game),
  }
  const views = stage(config, story, rows)
  const next = stage(config, fresh, reloaded)
  const second = meetings[1],
    search = meetings.at(-1).edge
  meetFoxActor(config, views, second)
  const { detail, final } = secondFoxFlight(config, views, second, search)
  // The two girls questioned on the main route are still unaddressed.
  for (const actor of config.scenes[scene].eventObjects.filter((a) => [768, 769].includes(a.id))) {
    for (const frame of [...views, ...next])
      checkPose(
        frame,
        game,
        `e${actor.id}`,
        [actor.x, actor.y],
        actor.direction,
        actor.direction * actor.nSpriteFrames,
      )
  }
  const actors = meetings
    .filter((c) => c.edge)
    .map((m) => {
      const actor = config.scenes[scene].eventObjects.find((a) => `e${a.id}` === m.id)
      if (m.id === 'e771') [[actor.x, actor.y], actor.direction] = final
      return verifyActor(config, views, next, m, actor)
    })
  const { pages, dialogues } = lines(ctx, source)
  const before = JSON.parse(original)
  assert.deepEqual(stock(save), stock(before))
  assert.deepEqual(
    stock(before).filter((x) => x.itemId === '289'),
    [{ itemId: '289', count: 1 }],
  )
  const purse = (v) => (game ? v.gs.dwCash : v.world.money)
  assert.equal(purse(save), purse(before))
  if (game) {
    for (const id of [671, 687, 696, 757, 760, 768, 769])
      assert.deepEqual(save.gs.allEventObjects[id], before.gs.allEventObjects[id])
    const npc = save.gs.allEventObjects[771]
    assert.deepEqual([npc.triggerMode, npc.triggerResume.ip, npc.autoCursor.ip], [2, 9603, 9645])
  } else {
    for (const [s, key] of [
      ['s043', 'e696'],
      ['s047', 'e757'],
      ['s047', 'e760'],
      ['s047', 'e768'],
      ['s047', 'e769'],
    ]) {
      assert.deepEqual(
        save.world.script.behaviors.entities[s][key],
        before.world.script.behaviors.entities[s][key],
      )
    }
    const state = save.world.script.behaviors.entities.s047.e771
    assert.deepEqual(
      [state.triggerActivation.value, state.trigger.cursor.at.stage, state.auto.cursor.at.kind],
      [{ on: 'interact', range: 2 }, 'legacy-003', 'completed'],
    )
  }
  return {
    side: { ...side, actors, pages, detail },
    shared: { actors, dialogues, final, flightSteps: detail.steps },
  }
}

export async function compareMaids(game, reforge) {
  const check = async (path, engine, source, findings) => {
    const ctx = await readSuzhouRecording(path, engine, source, findings, {
      ...maidSpec,
      entry: 'suzhou-maids',
      end: maidSpec.end(),
      freshStep: maidSpec.fresh,
      maps: { s047: 'map-043' },
      verifyWalk: (r, story, fresh) =>
        verifySuzhouWalk(
          r,
          story,
          fresh,
          maidRoute,
          maidSpec.fresh,
          fieldBoundary(maidSpec.fresh, maidSpec.freshFacing),
        ),
    })
    return inspectMaids(ctx, source)
  }
  return compareSuzhouPair(maidSpec.name, game, reforge, await gateSource(), check)
}
if (directStoryCommand(import.meta.url)) {
  const [game, reforge, path] = process.argv.slice(2)
  const verdict = await compareMaids(game, reforge)
  await writeFile(path, `${JSON.stringify(verdict, null, 2)}\n`, { flag: 'wx' })
  assert.equal(verdict.status, 'passed')
}
