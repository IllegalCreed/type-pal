import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'

const lake = 's019'
const directions = ['down', 'left', 'up', 'right']
const stepDeltas = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
const signed = (value) => (value < 32768 ? value : value - 65536)
const point = ([col, row], engine) =>
  engine === 'game' ? [col, row] : [16 * (col - row), 8 * (col + row)]

/** Branches in these four source routes wait at their current footpoint. */
function sourceRoute(commands, { x, y, autoLabel, direction }) {
  const entry = Number(autoLabel.slice(2))
  const edges = new Map()
  const stops = []
  let facing = direction
  let cursor = [x, y]
  for (let ip = entry; ; ip++) {
    const command = commands[ip]
    if (command.op === 'end') {
      assert(command.reset && command.resetTo === entry)
      break
    }
    if (command.op === 'goto') {
      assert.equal(command.to, `L_${entry}`)
      break
    }
    assert.equal(command.op, 'raw')
    const { opcode, operands } = command
    // Only the counted jump back to this exact animation is a stationary
    // loop. Single tail flicks between two swim steps are not stops.
    const nextCommand = commands[ip + 1]
    if (opcode === 0x87 && nextCommand?.opcode === 6 && equal(nextCommand.operands, [10, ip, 0])) {
      stops.push({ ip, origin: cursor, facing: directions[facing], firstFrame: 2 * facing })
    }
    if (stepDeltas[opcode - 11]) facing = opcode - 11
    const delta =
      stepDeltas[opcode - 11] ?? (opcode === 0x6c ? operands.slice(1, 3).map(signed) : null)
    if (!delta) {
      assert([6, 9, 0x0f, 0x14, 0x87].includes(opcode), `unsupported lake opcode at ${ip}`)
      continue
    }
    const next = cursor.map((value, i) => value + delta[i])
    const edge = JSON.stringify([cursor, next])
    if (!edges.has(edge)) edges.set(edge, [])
    edges.get(edge).push(ip)
    cursor = next
  }
  assert.deepEqual(cursor, [x, y], `lake route ${entry} does not return to its origin`)
  return { entry, edges, stops }
}

function matchesSavedStop(save, game, original, id, { ip, origin, facing }, loop) {
  if (game) {
    const actor = save.gs.allEventObjects[original.id]
    return (
      actor?.facing === facing &&
      equal([actor.x, actor.y], origin) &&
      [ip, ip + 1].includes(actor.autoCursor?.ip)
    )
  }
  const at = save.world.script.entityPos?.[lake]?.[id]
  const runtime = save.sceneRuntime[lake]
  const resume = runtime?.automatic?.[id]?.cursor?.resume
  if ((resume?.frames[1]?.index ?? 0) !== loop) return false
  const savedFacing = runtime?.entities?.[id]?.facing
  const position = at ? point([at.col, at.row], 'reforge') : [original.x, original.y]
  return (
    (at?.height ?? 0) === 0 &&
    (savedFacing ?? directions[original.direction]) === facing &&
    equal(position, origin)
  )
}

// An 019 reload may resume midway through either idle loop. The source and
// authored programs are paired by verifyLakeMotion before inspecting a stop.
function restoredFishAnimation({ trace, engine, original, id, save, stops, stage, commands }) {
  const game = engine === 'game'
  const loops = stage.body[0].body.flatMap((command, index) =>
    command.kind === 'loop' ? [index] : [],
  )
  assert.equal(loops.length, stops.length)
  const stopIndex = stops.findIndex((stop, index) =>
    matchesSavedStop(save, game, original, id, stop, loops[index]),
  )
  if (stopIndex < 0) return null
  const { ip: entry, origin, facing, firstFrame } = stops[stopIndex]
  const loop = loops[stopIndex]
  const animation = { kind: 'animEntity', target: { scene: lake, entity: id } }
  assert.deepEqual(stage.body[0].body[loop].body[0], animation)
  const animate = commands[entry]
  const actions = trace.causes.filter(
    (row) =>
      row.scene === lake &&
      (game
        ? row.phase === 'command' &&
          row.channel === 'auto' &&
          row.actor === original.id &&
          row.ip === entry &&
          equal(row.command, animate)
        : row.phase === 'leaf-completed' &&
          equal(row.occurrence?.path, [stage.id, 0, 'body', loop, 'body', 0]) &&
          equal(row.occurrence?.command?.command, animation)),
  )
  const draws = trace.events.filter(
    (row) =>
      row.kind === 'actor-render' &&
      row.scene === lake &&
      row.id === id &&
      row.state.drawStatus === 'drawn',
  )
  if (
    draws.some(
      ({ state }) =>
        !state.visible ||
        state.facing !== facing ||
        ![firstFrame, firstFrame + 1].includes(state.frame) ||
        (!game && state.position[2] !== 0) ||
        !equal(point(state.position, engine), origin),
    )
  )
    return null
  const changes = draws.flatMap((row, index) => {
    const previous = draws[index - 1]
    if (
      !previous ||
      previous.sceneVisit !== row.sceneVisit ||
      previous.state.frame === row.state.frame
    )
      return []
    const dispatched = actions.findLast(
      (action) =>
        action.sceneVisit === row.sceneVisit &&
        action.tick === row.tick &&
        previous.order < action.order &&
        action.order < row.order,
    )
    return [{ draw: row.order, atMs: row.atMs, frame: row.state.frame, action: dispatched?.order }]
  })
  return changes.length >= 2 && changes.every(({ action }) => Number.isInteger(action))
    ? { entry, origin, changes }
    : null
}

// The two-step palace approach passes a movement slice (events and causes only).
// Only a full recorder can bind the pose to its native paint and decoded resource.
function lakeDrawCheck(trace) {
  const movementOnly = !Object.hasOwn(trace, 'resources') && !Object.hasOwn(trace, 'worldRenders')
  if (movementOnly) assert.deepEqual(Object.keys(trace).sort(), ['causes', 'events'])
  const renders = new Map(trace.worldRenders?.map((row) => [row.renderId, row]))
  const resources = new Map(trace.resources?.map((row) => [row.order, row]))
  return ({ state, order, sceneVisit, renderId }) => {
    const rect = state.geometry?.worldRect
    if (
      !Number.isSafeInteger(state.frame) ||
      state.frame < 0 ||
      !Number.isSafeInteger(state.frameResourceId) ||
      !Array.isArray(rect) ||
      rect.length !== 4 ||
      !rect.every(Number.isFinite)
    )
      return false
    if (movementOnly) return true
    const render = renders.get(renderId)
    const frame = resources.get(state.frameResourceId)
    return (
      render?.scene === lake &&
      render.sceneVisit === sceneVisit &&
      frame?.kind === 'sprite-frame' &&
      frame.order < order &&
      rect[2] === frame.width &&
      rect[3] === frame.height
    )
  }
}

export function verifyLakeMotion({ trace, engine, authored, commands, objects, restored }) {
  let stationaryAnimation
  const findings = []
  const proof = []
  const dispatch = new Map()
  const boundDraw = lakeDrawCheck(trace)
  if (engine === 'game') {
    for (const row of trace.causes) {
      if (row.scene === lake && row.phase === 'auto-batch-start' && !dispatch.has(row.tick))
        dispatch.set(row.tick, dispatch.size)
    }
  }
  for (const actor of authored.entities.filter(({ id }) =>
    /^e3(1[2-9]|2[0-9]|3[0-2])$/u.test(id),
  )) {
    const number = Number(actor.id.slice(1))
    const source = objects[number]
    const { entry, edges, stops } = sourceRoute(commands, source)
    const flow = actor.behaviors.auto.default.flow
    const stage = flow.stages.find(({ id }) => id === flow.initial)
    const { pairs } = compareAutomaticLanguages(
      sourceAutomaticLanguage(commands, entry, { self: number + 1 }),
      authoredAutomaticLanguage(stage.body, {
        scene: lake,
        entity: actor.id,
      }),
    )
    const actual = trace.events.filter(
      ({ scene, id, kind, before, state, source }) =>
        scene === lake &&
        id === actor.id &&
        kind === 'actor' &&
        before?.position &&
        state?.visible &&
        source !== 'commit:entity.pos' &&
        JSON.stringify(before.position) !== JSON.stringify(state.position),
    )
    const samples = actual.map(({ before, state, tick, order }) => {
      const from = point(before.position, engine),
        to = point(state.position, engine)
      return {
        from,
        to,
        tick: engine === 'game' ? dispatch.get(tick) : tick,
        order,
        ips: edges.get(JSON.stringify([from, to])) ?? [],
      }
    })
    const outside = samples.find(({ ips }) => !ips.length)
    if (outside)
      findings.push({ issue: 'fish-moved-off-source-trajectory', id: actor.id, engine, ...outside })
    const consecutive = samples.flatMap((row, index) => {
      const previous = samples[index - 1]
      if (
        !previous?.ips.length ||
        !row.ips.length ||
        !previous.ips.every((ip) => row.ips.includes(ip + 1))
      )
        return []
      return [{ previous: previous.order, order: row.order, ticks: row.tick - previous.tick }]
    })
    const slow = consecutive.find(({ ticks }) => ticks !== 1)
    if (slow)
      findings.push({
        issue: 'fish-consecutive-source-steps-changed-cadence',
        id: actor.id,
        engine,
        ...slow,
      })
    const drawn = trace.events.filter(
      ({ kind, scene, id, state }) =>
        kind === 'actor-render' &&
        scene === lake &&
        id === actor.id &&
        state.drawStatus === 'drawn',
    )
    for (const rendered of drawn) {
      if (!boundDraw(rendered)) {
        findings.push({ issue: 'unbound-fish-pose', id: actor.id, engine, order: rendered.order })
        break
      }
    }
    if (restored?.id === actor.id && samples.length === 0) {
      stationaryAnimation = restoredFishAnimation({
        trace,
        engine,
        original: source,
        id: actor.id,
        save: restored.save,
        stops,
        stage,
        commands,
      })
    }
    proof.push({
      id: actor.id,
      entry,
      pairs,
      moves: samples.length,
      consecutive: consecutive.length,
      draws: drawn.length,
    })
  }
  assert.equal(proof.length, 21)
  for (const entry of new Set(proof.map((row) => row.entry))) {
    if (!proof.some((row) => row.entry === entry && row.consecutive > 0 && row.draws > 0)) {
      findings.push({ issue: 'missing-real-lake-cadence-and-draw', entry, engine })
    }
  }
  return { proof, findings, ...(restored && { stationaryAnimation }) }
}
