import assert from 'node:assert/strict'
import { cityCommands, cityPages } from './city-dialogue.mjs'
import { sideStories } from './routes.mjs'

// Follow the executed arm in source order, including jumps to lower addresses.
// 0x8e continues the current paragraph and does not create a 0x05 interval.
function redraws(commands, turn) {
  const path = cityCommands(turn)
  const pages = cityPages(commands, turn)
  return path.flatMap((ip, i) => {
    if (commands[ip].opcode !== 0x05) return []
    const before = pages.findLast((p) => path.indexOf(p.rows.at(-1).ip) < i)
    const after = pages.find((p) => path.indexOf(p.rows[0].ip) > i)
    const shop = path.slice(i + 1).find((k) => [0x26, 0x27].includes(commands[k].opcode))
    assert(before && (after || shop), `${turn.id} redraw ${ip} has no source boundary`)
    return [{ ip, before, after, shop }]
  })
}

const leaf = (e) => e.occurrence?.command?.command
const isRedraw = (e, game) =>
  e.phase === 'wait-start' && (game ? e.type === 'redraw' : leaf(e)?.kind === 'wait')
const text = (rows) => rows.join('')
function complete(view, f, page) {
  const slot = view.dialogues[f.dialogue]?.find((s) => s.slot === page.slot)
  if (!f.painted || !slot || view.worlds[f.world]?.scene !== page.scene) return false
  const body = text(page.rows.map((row) => row.text))
  const marks = view.ink[f.ink].filter(([kind]) => kind === 'text').map((m) => m[1])
  return text(slot.lines) === body && text(marks).includes(body)
}

function bare(view, f, scene) {
  return (
    f.painted &&
    view.worlds[f.world]?.scene === scene &&
    view.dialogues[f.dialogue]?.length === 0 &&
    view.ink[f.ink]?.length === 0 &&
    f.dialogueWait == null &&
    !f.cinematic &&
    view.pixels[f.pixels] &&
    view.pixels[f.pixels] === view.pixels[f.backdrop]
  )
}

function inspectGap(
  { ip, before, after, shop },
  { record, events, paints, worlds, frames, phase, game },
) {
  const { rendered: view, report } = record
  const previous = before.rows.at(-1)
  const next = after?.rows[0]
  const id = `${phase.id} L${ip} ${previous.id} -> ${next?.id ?? 'shop'}`
  const boundary = (row) =>
    events.find(
      (e) =>
        e.phase === 'command' &&
        (game
          ? e.ip === (row?.ip ?? shop)
          : row
            ? leaf(e)?.cue?.rows.some((r) => r.text === row.id)
            : leaf(e)?.kind === 'openShop'),
    )
  const left = boundary(previous)
  const right = boundary(next)
  assert(left && right && left.order < right.order, `${id} command order`)
  const window = frames.filter((f) => f.atMs >= left.atMs && f.atMs < right.atMs)
  const from = window.findLast((f) => complete(view, f, before))
  assert(from, `${id} missing complete preceding page`)
  assert(
    window.some((f) => f.atMs > from.atMs && bare(view, f, phase.scene)),
    `${id} no bare world draw`,
  )
  const waits = events.filter(
    (e) => isRedraw(e, game) && e.order > left.order && e.order < right.order,
  )
  assert.equal(waits.length, 1, `${id} redraw wait`)
  const start = waits[0]
  const ends = events.filter((e) => e.phase === 'wait-end' && e.waitId === start.waitId)
  assert(
    Number.isSafeInteger(start.waitId) && start.waitId > 0 && ends.length === 1,
    `${id} redraw wait identity`,
  )
  const [end] = ends
  assert(end && start.order < end.order && end.order < right.order && from.atMs < start.atMs, id)
  assert(
    end.reason === 'deadline' &&
      start.scene === phase.scene &&
      end.scene === phase.scene &&
      end.sceneVisit === start.sceneVisit,
    id,
  )
  if (game) {
    // The Game cursor closes the redraw through the generic delay path.
    assert.deepEqual([end.type, end.ip], ['delay', ip], `${id} redraw completion`)
    assert.deepEqual(
      [start.ip, start.occurrence.command.opcode, start.ms, end.tick - start.tick],
      [ip, 5, 60, 1],
      id,
    )
  } else {
    assert.deepEqual(
      [start.occurrence.timing, leaf(start).ms, start.ms],
      ['interactive', 100, 100],
      id,
    )
    assert(end.now >= start.deadline, id)
  }
  const raw = paints.filter((e) => e.order > start.order && e.order < end.order)
  const shown = window.filter((f) => f.atMs >= start.atMs && f.atMs < end.atMs)
  assert(
    shown.length && shown.length === raw.length,
    `${id} incomplete paints ${shown.length}/${raw.length}`,
  )
  for (const [j, f] of shown.entries()) {
    const draw = raw[j]
    const world = worlds.get(draw.renderId)
    assert(
      world &&
        world.scene === phase.scene &&
        world.sceneVisit === start.sceneVisit &&
        start.order < world.order &&
        world.order < draw.order &&
        draw.atMs <= f.atMs &&
        (j === 0 || shown[j - 1].atMs < world.atMs),
      id,
    )
    assert(
      draw.sceneVisit === start.sceneVisit && draw.scene === phase.scene && draw.slots.length === 0,
      id,
    )
    assert(bare(view, f, phase.scene), `${id} not cleared on frame ${f.id}`)
    assert(view.worlds[f.world].cast.length > 0, id)
    assert.deepEqual(view.worlds[f.world].camera, view.worlds[from.world].camera, id)
    const pixels = Buffer.from(view.pixels[f.pixels], 'base64')
    assert(
      pixels.length === view.width * view.height && pixels.some((v) => v > 7),
      `${id} black world`,
    )
  }
  const menu = !after && report.city.shops.find((s) => s.id === phase.id)
  const to = frames.find(
    (f) =>
      f.atMs >= right.atMs &&
      (after
        ? complete(view, f, after)
        : f.atMs < menu?.closedAt &&
          f.painted &&
          view.worlds[f.world]?.scene === phase.scene &&
          view.dialogues[f.dialogue]?.length === 0 &&
          f.pixels !== f.backdrop),
  )
  assert(to, `${id} missing next page or menu`)
  return {
    id: phase.id,
    ip,
    from: from.id,
    first: shown[0].id,
    last: shown.at(-1).id,
    to: to.id,
    run: start.runId,
    wait: start.waitId,
    orders: [start.order, end.order],
    renders: [raw[0].renderId, raw.at(-1).renderId],
  }
}

export function inspectCityRedraws(record, story, commands) {
  const { engine, report, rendered } = record
  const game = engine === 'game'
  const turns = sideStories[report.fragment].itinerary.filter((a) => a.owner)
  const results = []
  const failures = []
  for (const [i, turn] of turns.entries()) {
    const gaps = redraws(commands, turn)
    if (!gaps.length) continue
    const phase = report.phases[i]
    assert.deepEqual([phase.id, phase.owner, phase.scene], [turn.id, turn.owner, turn.scene])
    const during = (e) => e.atMs >= phase.startedAt && e.atMs <= phase.endedAt
    const trace = story.causes.filter(during)
    const caller = trace.find(
      (e) =>
        e.scene === turn.scene &&
        (game
          ? e.phase === 'command' && e.actor === turn.owner && e.channel === 'trigger'
          : e.phase === 'run-started' &&
            e.author?.entity === `e${turn.owner}` &&
            e.author.channel === 'trigger'),
    )
    assert(caller?.runId != null, turn.id)
    const events = trace.filter((e) => e.runId === caller.runId)
    const paints = trace.filter((e) => e.phase === 'dialogue-presentation')
    const worlds = new Map(story.worldRenders.filter(during).map((w) => [w.renderId, w]))
    const frames = rendered.frames.filter(during)
    const accepted = results.length
    for (const gap of gaps) {
      try {
        results.push(inspectGap(gap, { record, events, paints, worlds, frames, phase, game }))
      } catch (error) {
        if (error.code !== 'ERR_ASSERTION') throw error
        failures.push(error.message)
      }
    }
    if (results.length - accepted === gaps.length)
      assert.equal(
        events.filter((e) => isRedraw(e, game)).length,
        gaps.length,
        `${turn.id} unexpected redraw`,
      )
  }
  assert(!failures.length, failures.join('\n'))
  return results
}
