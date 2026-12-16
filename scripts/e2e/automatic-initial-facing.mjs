import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import source from '../../data/extracted/events/all.json' with { type: 'json' }
import sprites from '../../projects/pal/content/sprites.json' with { type: 'json' }
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { gameNpcRequestedFrame, originalSpriteNumber } from './game-pose-semantics.mjs'

const directions = ['down', 'left', 'up', 'right']
const facingSuffix = (events) =>
  events.map((e) => e.state.facing).filter((value, i, all) => i === 0 || value !== all[i - 1])
const leaf = (event) => event.occurrence?.command?.command

const scene = 's004'
const id = 'e84'

function firstTurnPlan() {
  const definition = canonicalScenes[scene].entities.find((entity) => entity.id === id)
  const meta = objects.eventObjects.find((entity) => `e${entity.id}` === id)
  const sprite = sprites.find((entry) => entry.id === definition.sprite)
  assert(meta && sprite)
  assert.equal(sprite.layout.kind, 'directional')
  assert.equal(meta.nSpriteFrames, sprite.layout.framesPerDir)
  assert.equal(originalSpriteNumber(definition.sprite), meta.spriteNum)
  assert.equal(meta.currentFrameNum, 0)
  const position = canonicalPosition([meta.x, meta.y])
  assert.deepEqual(position, [definition.pos.col, definition.pos.row])

  const flow = definition.behaviors.auto.default.flow
  const loop = flow.stages.find((stage) => stage.id === flow.initial).body[0]
  assert.equal(loop.kind, 'loop')
  const [wait, turn] = loop.body
  assert.equal(wait.kind, 'wait')
  assert(wait.ms > 0)
  assert.equal(turn.kind, 'setEntityFacing')
  assert.deepEqual(turn.target, { scene, entity: id })

  const commands = source.segments[0].commands
  const entry = commands.findIndex((command) => command.label === meta.autoLabel)
  const primary = commands[entry + 1]
  assert.equal(commands[entry].opcode, 9)
  assert.equal(primary.opcode, 15)
  assert.equal(directions[primary.operands[0]], turn.facing)
  assert.equal(primary.operands[1], 0)
  return {
    meta,
    position,
    wait,
    turn,
    primary,
    ip: entry + 1,
    gameFacing: directions[meta.direction],
    authoredFacing: definition.facing ?? 'down',
  }
}

function gameTurn(causes, plan) {
  const command = causes.find(
    (event) => event.phase === 'command' && event.actor === plan.meta.id && event.ip === plan.ip,
  )
  assert(command)
  assert.equal(command.channel, 'auto')
  assert.deepEqual(command.command, plan.primary)
  return command
}

function authoredTurn(causes, plan, initial) {
  const command = causes.find((event) => event.phase === 'command' && same(leaf(event), plan.turn))
  assert(command)
  const { self, timing } = command.occurrence
  assert.deepEqual(self, { scene, entity: id })
  assert.equal(timing, 'auto')
  const belongsToTurn = (event) =>
    event.runId === command.runId &&
    event.scene === scene &&
    event.sceneVisit === initial.sceneVisit &&
    event.order > initial.order &&
    event.order < command.order &&
    same(event.occurrence?.self, self)
  const wait = causes.find(
    (event) => event.phase === 'wait-start' && belongsToTurn(event) && same(leaf(event), plan.wait),
  )
  assert(Number.isSafeInteger(wait?.waitId) && Number.isSafeInteger(wait.occurrence.id))
  assert(
    causes.some(
      (event) =>
        event.phase === 'wait-end' &&
        belongsToTurn(event) &&
        event.waitId === wait.waitId &&
        event.occurrence.id === wait.occurrence.id &&
        event.order > wait.order,
    ),
  )
  return command
}

// Before its first sprites() pass the observer falls back to local frame 0.
// Once a directional index is cached, it must name the idle frame actually requested.
function verifyAuthoredIdle(state, frame) {
  if (state.frameRendered !== null) assert.equal(state.frameRendered, frame)
  assert.equal(state.frame, state.frameRendered ?? 0)
  const debug = state.frameDebug
  assert(debug && debug.authority === 'world')
  for (const key of ['override', 'gait', 'action', 'explicit']) assert.equal(debug[key], null)
}

function verifyPrefixDraws(clocks, renders, initial, setter, seed, position) {
  const prefix = renders.filter((draw) => draw.order < setter.order)
  const expected = clocks.filter(
    (draw) =>
      draw.scene === scene &&
      draw.sceneVisit === initial.sceneVisit &&
      draw.order > initial.order &&
      draw.order < setter.order,
  )
  assert(prefix.length > 0 && prefix.length === expected.length)
  for (const [index, draw] of prefix.entries()) {
    assert.equal(draw.sceneVisit, initial.sceneVisit)
    assert.equal(draw.renderId, expected[index].renderId)
    assert.deepEqual(draw.position, position)
    assert.equal(draw.facing, seed.facing)
    assert.equal(draw.visible, true)
    if (draw.drawStatus === 'drawn') assert.equal(draw.frame, seed.frame)
    else assert.equal(draw.drawStatus, 'not-drawn')
  }
  return prefix.length
}

function verifyFirstTurn(plan, trace, states, renders, engine) {
  const initial = states[0]
  assert(initial)
  assert.equal(initial.source, 'commit:scene-ready')
  assert.equal(initial.before, null)
  assert(Number.isSafeInteger(initial.sceneVisit))
  const facing = engine === 'game' ? plan.gameFacing : plan.authoredFacing
  const frame = gameNpcRequestedFrame(plan.meta.nSpriteFrames, 0, facing)
  const seed = { order: initial.order, sceneVisit: initial.sceneVisit, facing, frame }
  const setterIndex = states.findIndex((event) => event.state.facing !== facing)
  assert(setterIndex > 0)
  const setter = states[setterIndex]
  assert.equal(setter.sceneVisit, initial.sceneVisit)
  assert.equal(setter.state.facing, plan.turn.facing)
  for (const event of states.slice(0, setterIndex)) {
    assert.equal(event.scene, scene)
    assert.equal(event.sceneVisit, initial.sceneVisit)
    const state = event.state
    assert.deepEqual(canonicalPosition(state.position), plan.position)
    assert.equal(state.facing, facing)
    assert.equal(state.sprite, plan.meta.spriteNum)
    assert.equal(state.visible, true)
    assert.equal(state.state, plan.meta.sState)
    if (engine === 'game') assert.equal(state.frame, 0)
    else verifyAuthoredIdle(state, frame)
  }
  const command =
    engine === 'game' ? gameTurn(trace.causes, plan) : authoredTurn(trace.causes, plan, initial)
  assert(command.scene === scene && command.sceneVisit === initial.sceneVisit)
  assert(command.order > initial.order && command.order < setter.order)
  return {
    seed,
    writer: { command: command.order, observation: setter.order, run: command.runId },
    prefixDraws: verifyPrefixDraws(
      trace.worldRenders,
      renders,
      initial,
      setter,
      seed,
      plan.position,
    ),
    suffix: facingSuffix(states.slice(setterIndex)),
  }
}

/** User-approved initial idle choice (2026-10-10), not an invisible-pose claim.
 * Each engine must draw its own canonical seed until its real first facing writer.
 * Only that prefix may differ; all later facing changes still have to agree.
 * Other state, route, action, source-call and resource contracts remain independent.
 */
export function approvedAutomaticInitialFacing(input) {
  // s004 now declares the same initial facing as Game. A verified matching
  // interval is useful to the counter, but is never an accepted difference.
  if (input.gameTransitions[0]?.state.facing === input.reforgeTransitions[0]?.state.facing)
    return null
  const interval = initialFacingInterval(input)
  return interval ? { type: 'approved-automatic-initial-facing', ...interval } : null
}

export function initialFacingInterval(input) {
  if (input.fragment !== '005' || input.id !== id || input.storyTiming?.status !== 'passed')
    return null
  try {
    const plan = firstTurnPlan()
    const game = verifyFirstTurn(plan, input.game, input.gameTransitions, input.gameRenders, 'game')
    const reforge = verifyFirstTurn(
      plan,
      input.reforge,
      input.reforgeTransitions,
      input.reforgeRenders,
      'reforge',
    )
    assert.deepEqual(game.suffix, reforge.suffix)
    return { id, game, reforge }
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error
    return null
  }
}
