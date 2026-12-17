import assert from 'node:assert/strict'
import {
  authoredAutomaticLanguage,
  compareAutomaticLanguages,
  sourceAutomaticLanguage,
} from './automatic-language-contract.mjs'

const lake = 's019'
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
function sourceEdges(commands, { x, y, autoLabel }) {
  const entry = Number(autoLabel.slice(2))
  const edges = new Map()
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
  return { entry, edges }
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

export function verifyLakeMotion({ trace, engine, authored, commands, objects }) {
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
    const { entry, edges } = sourceEdges(commands, source)
    const flow = actor.behaviors.auto.default.flow
    const { pairs } = compareAutomaticLanguages(
      sourceAutomaticLanguage(commands, entry, { self: number + 1 }),
      authoredAutomaticLanguage(flow.stages.find(({ id }) => id === flow.initial).body, {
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
  return { proof, findings }
}
