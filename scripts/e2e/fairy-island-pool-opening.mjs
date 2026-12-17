import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { fairyPoolRoutes } from './fairy-island-pool-route.mjs'
import { verifyNativeTouchCadence } from './native-touch-cadence.mjs'

const leaf = (event) => event.occurrence?.command?.command
const scene = 's016'
const turnPCs = [5384, 5386, 5388, 5390]
const rightWalkFrames = [9, 10, 9, 11]
const turnFrames = [
  ['down', 0],
  ['right', 9],
  ['up', 6],
  ['right', 9],
]
const turnIntervals = [200, 600, 100, 800]
const approachFoot = [896, 1232]
const endFoot = [992, 1280]
const expectedSlideDeltas = [...Array(10).fill(8), 4, 4, 2, 2, 2, 2]
const expectedArrivalFrames = [0, ...Array.from({ length: 32 }, (_, i) => i % 4)]

const sight = (row) => ({
  order: row.order,
  atMs: row.atMs,
  tick: row.tick,
  ...(row.renderId === undefined ? {} : { renderId: row.renderId }),
  ...(row.cursor === undefined ? {} : { cursor: row.cursor }),
})
const literalPosition = (position, game) =>
  game ? position : [16 * (position[0] - position[1]), 8 * (position[0] + position[1])]
const near = (actual, expected, epsilon) => Math.abs(actual - expected) <= epsilon

function one(events, predicate, description) {
  const matches = events.filter(predicate)
  assert.equal(matches.length, 1, description)
  return matches[0]
}

function collectRendered(trace, game) {
  const worlds = game
    ? trace.events.filter(({ kind }) => kind === 'world-draw')
    : trace.worldRenders
  const reforgeDraws = new Map()
  if (!game) {
    for (const item of trace.events) {
      if (item.kind !== 'actor-render' || item.state.drawStatus !== 'drawn') continue
      if (!reforgeDraws.has(item.id)) reforgeDraws.set(item.id, [])
      reforgeDraws.get(item.id).push(item)
    }
  }
  return (id, start, end) =>
    worlds
      .filter(({ order }) => start <= order && order < end)
      .map((world) => {
        const draw = game
          ? world.actors[id]
          : reforgeDraws
              .get(id)
              ?.find(
                (item) =>
                  item.renderId <= world.renderId &&
                  world.renderId <= (item.throughRenderId ?? item.renderId),
              )?.state
        return {
          ...sight(world),
          scene: world.scene,
          sceneVisit: world.sceneVisit,
          camera: world.camera ?? world.view.camera,
          cast: draw
            ? {
                position: literalPosition(draw.position, game),
                facing: draw.facing,
                frame: draw.frame,
                asset: draw.resourceAssetId ?? draw.assetId,
                rect: draw.geometry.worldRect,
              }
            : null,
        }
      })
}

const distinct = (samples, appearance) =>
  samples.filter((sample, i) => !i || !same(appearance(sample), appearance(samples[i - 1])))
const poseOf = ({ cast }) => (cast ? [cast.facing, cast.frame] : null)
const approachOf = ({ cast }) => (cast ? [...cast.position, cast.facing, cast.frame] : null)
const offsets = (samples) =>
  samples.map(({ atMs, tick }, i) =>
    i ? [atMs - samples[i - 1].atMs, tick - samples[i - 1].tick] : [0, 0],
  )

function inspectReturnWalk(trace, game, primary, lastInput) {
  const { steps } = fairyPoolRoutes(game ? 'game' : 'reforge').return
  const down = trace.inputs.findLast(({ order }) => order < lastInput.order)
  assert(
    down?.type === 'keydown' && down.key === 'ArrowRight' && !down.repeat,
    'missing return hold',
  )
  const up = trace.inputs.find(({ order }) => order > down.order)
  assert(
    up?.type === 'keyup' && up.key === down.key && !up.repeat && lastInput.order < up.order,
    'return hold did not release after the landing',
  )
  const moves = trace.events.filter(
    (row) =>
      down.order < row.order &&
      row.order < up.order &&
      row.kind === 'actor' &&
      row.id === 'party' &&
      row.before &&
      row.source === steps[0].source &&
      !same(row.before.position, row.state.position),
  )
  assert.equal(moves.length, steps.length, 'return hold committed a different number of steps')
  assert.equal(moves.at(-1).order, lastInput.order, 'touch did not land on the final step')
  for (const [index, step] of steps.entries()) {
    const move = moves[index]
    assert.equal(move.scene, step.scene)
    assert.equal(move.sceneVisit, lastInput.sceneVisit)
    assert.deepEqual(move.before.position, step.from)
    assert.deepEqual(move.state.position, step.to)
    assert.equal(move.state.facing, 'right')
  }
  const draws = moves.slice(0, -1).map((move, index) => {
    const [draw] = primary('party', move.order, moves[index + 1].order)
    assert(
      draw?.cast &&
        draw.scene === move.scene &&
        draw.sceneVisit === move.sceneVisit &&
        same(draw.cast.position, literalPosition(move.state.position, game)) &&
        draw.cast.facing === 'right',
      `return step ${index + 1} missing its first committed paint`,
    )
    return { move: sight(move), paint: sight(draw), frame: draw.cast.frame }
  })
  const phases = rightWalkFrames
    .map((_, start) => start)
    .filter((start) =>
      draws.every(
        ({ frame }, offset) => frame === rightWalkFrames[(start + offset) % rightWalkFrames.length],
      ),
    )
  assert.equal(phases.length, 1, 'return paints did not establish a single native stride phase')
  return {
    input: { down: sight(down), up: sight(up) },
    draws,
    expectedLandingFrame: rightWalkFrames[(phases[0] + draws.length) % rightWalkFrames.length],
  }
}

function inspect(trace, game) {
  const events = trace.events.filter((row) => row.scene === scene)
  const causes = trace.causes?.filter((row) => row.scene === scene) ?? []
  const run = game
    ? events.find((row) => row.cursor?.owner === 213 && row.cursor.ip === 5383)
    : one(
        causes,
        (row) => row.phase === 'run-started' && row.author?.entity === 'e213',
        'only one e213 trigger',
      )
  assert(run, 'missing e213 trigger')
  const flow = causes.filter((row) => row.phase === 'command' && row.runId === run.runId)
  const lastInput = events.findLast(
    (row) =>
      row.id === 'party' &&
      row.kind === 'actor' &&
      row.order < run.order &&
      row.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
      same(literalPosition(row.state.position, game), [1072, 1416]),
  )
  assert(lastInput, 'missing the input consumption at [122,55,0]')
  const primary = collectRendered(trace, game)
  const returnWalk = inspectReturnWalk(trace, game, primary, lastInput)
  const hide = one(
    events,
    (row) =>
      row.id === 'e213' &&
      row.kind === 'actor' &&
      row.before?.state === 1 &&
      row.state.state === 0 &&
      row.order > lastInput.order,
    'e213 hidden only once',
  )
  const turn = game
    ? turnPCs.map((ip) =>
        one(
          events,
          (row) =>
            row.id === 'party' &&
            row.kind === 'actor' &&
            row.source === 'commit:applyRawOpcode' &&
            row.cursor?.owner === 213 &&
            row.cursor.ip === ip,
          `Game turn L_${ip}`,
        ),
      )
    : flow.filter((row) => leaf(row)?.kind === 'setPartyFacing').slice(0, 4)
  assert.equal(turn.length, 4)
  const firstLine = game
    ? events.find(
        (row) => row.kind === 'dialogue' && row.cursor?.owner === 213 && row.cursor.ip === 5393,
      )
    : flow.find(
        (row) =>
          leaf(row)?.kind === 'dialog' &&
          leaf(row).cue.rows.some(({ text }) => text === 'dlg.1936'),
      )
  const thunder = game
    ? events.find((row) => row.kind === 'sound' && row.id === 107 && row.order > lastInput.order)
    : flow.find((row) => leaf(row)?.kind === 'playSound' && leaf(row).asset === 'sound.pal.107')
  assert(firstLine && thunder, 'missing first question or first thunder after e213')
  const head = primary('party', lastInput.order, thunder.order)
  assert(head.length && head.every(({ cast }) => cast && same(cast.position, [1072, 1416])))
  const changedHead = distinct(head, poseOf)
  const turnDraws = turn.map((row, index) =>
    head.find(
      (draw) => row.order < draw.order && draw.order < (turn[index + 1]?.order ?? thunder.order),
    ),
  )
  assert(turnDraws.every(Boolean), 'a turn never painted before the next command')
  const firstFacing = game
    ? turn[0]
    : one(
        events,
        (row) =>
          row.kind === 'actor' &&
          row.id === 'party' &&
          row.source === 'commit:refreshRuntimeProjection' &&
          turn[0].order < row.order &&
          row.order < turn[1].order &&
          same(row.before?.position, row.state.position) &&
          row.before?.facing === 'right' &&
          row.state.facing === 'down' &&
          row.state.walking === false,
        'actual first e213 committed facing',
      )
  const firstWait = game
    ? events.find(
        (row) =>
          row.kind === 'world-draw' &&
          row.order > firstFacing.order &&
          row.cursor?.owner === 213 &&
          row.cursor.ip === 5385,
      )
    : causes.find((row) => row.runId === run.runId && row.phase === 'wait-start')
  const leadErrors = []
  try {
    assert(
      hide.sceneVisit === lastInput.sceneVisit && firstFacing.sceneVisit === lastInput.sceneVisit,
      'e213 hide or turn committed during another scene visit',
    )
    // The RF command hook can report the previous published tick. Its exact frame and
    // the independently rendered first body pose establish its actual world commit.
    const atEffect = (row) => {
      if (game) return row
      const frame = trace.worldRenders.find((draw) => draw.renderId === turnDraws[0].renderId)
      const previous = trace.worldRenders.findLast((draw) => draw.order < row?.order)
      assert(
        frame &&
          row &&
          row.sceneVisit === lastInput.sceneVisit &&
          row.order < frame.order &&
          same(frame.causalFrame, row.clock) &&
          !row.clock.frozen &&
          !row.clock.stepping &&
          frame.tick === firstFacing.tick &&
          [frame.tick, previous?.tick].includes(row.tick),
        'e213 command is detached from the first native turn frame',
      )
      return { ...row, tick: frame.tick }
    }
    verifyNativeTouchCadence({
      landing: lastInput,
      delay: 2,
      dispatch: atEffect(game ? hide : run),
      effects: [hide, firstFacing, ...(!game ? [atEffect(turn[0])] : [])],
      sourceDraws: head.filter((row) => row.order < hide.order),
      label: game ? 'Game s016/e213' : 'Reforge s016/e213',
    })
    assert(
      firstWait &&
        firstWait.order > firstFacing.order &&
        atEffect(firstWait).tick === firstFacing.tick &&
        (game || (firstWait.ms === 600 && leaf(firstWait)?.kind === 'wait')),
      'the first e213 wait must follow the actual hide and turn on their native beat',
    )
  } catch (error) {
    leadErrors.push(error.message)
  }

  const reveal = one(
    events,
    (row) =>
      row.kind === 'actor' && row.id === 'e219' && row.before?.state === 0 && row.state.state === 2,
    'native e219 activation',
  )
  const voice = game
    ? one(
        events,
        (row) => row.kind === 'sound' && row.id === 170 && row.cursor?.ip === 5471,
        'L_5471 voice',
      )
    : one(
        flow,
        (row) => leaf(row)?.kind === 'playSound' && leaf(row).asset === 'sound.pal.170',
        'authored approach voice',
      )
  const firstPage = game
    ? events.find(
        (row) => row.kind === 'dialogue' && row.cursor?.owner === 213 && row.cursor.ip === 5474,
      )
    : one(
        flow,
        (row) =>
          leaf(row)?.kind === 'dialog' &&
          leaf(row).cue.rows.some(({ text }) => text === 'dlg.1941'),
        'approach response',
      )
  assert(firstPage && voice.order < firstPage.order)
  const afterWindow = game
    ? events.find(
        (row) => row.kind === 'dialogue' && row.cursor?.owner === 213 && row.cursor.ip === 5478,
      )
    : one(
        flow,
        (row) =>
          leaf(row)?.kind === 'dialog' &&
          leaf(row).cue.rows.some(({ text }) => text === 'dlg.1943'),
        'follow-up response',
      )
  const moves = events.filter(
    (row) =>
      row.kind === 'actor' &&
      row.id === 'e219' &&
      row.before &&
      reveal.order < row.order &&
      row.order < afterWindow.order &&
      !same(row.before.position, row.state.position) &&
      row.source === (game ? 'commit:applyRawOpcode' : 'commit:e.pos'),
  )
  assert(moves.length, 'slide has no physical movement')
  const approach = primary('e219', reveal.order, afterWindow.order)
  assert(approach[0]?.cast, 'first draw after reveal is absent')
  const onePerPose = distinct(approach, approachOf)
  const firstMovingDraw = onePerPose.find(({ cast }) => cast && !same(cast.position, approachFoot))
  assert(firstMovingDraw)
  const renderedPath = distinct(approach, ({ cast }) => cast?.position)
  const settled = renderedPath.find(({ cast }) => cast && same(cast.position, endFoot))
  assert(settled, 'slide did not present its destination')
  const firstPageDraw = game
    ? approach.find((row) => row.order > firstPage.order && row.cursor?.ip === 5474)
    : approach.find((row) =>
        causes.some(
          (event) =>
            event.phase === 'dialogue-presentation' &&
            event.renderId === row.renderId &&
            event.slots.some(
              (slot) => slot.owner?.occurrence?.id === firstPage.occurrence.id && slot.active,
            ),
        ),
      )
  assert(firstPageDraw, 'Ling’er first dialogue has no bound painted page')
  if (game) {
    // A world draw can carry the correct instruction pointer while the overlay
    // is still empty. Require the live slot on this very paint.
    const overlay = events.find(
      (row) => row.kind === 'dialogue-draw' && row.renderId === firstPageDraw.renderId,
    )
    assert(
      overlay &&
        overlay.order > firstPageDraw.order &&
        overlay.order < afterWindow.order &&
        overlay.slots.some(
          ({ active, cursor }) => active && cursor?.owner === 213 && cursor.ip === 5474,
        ),
      'L_5474 is missing its first active dialogue overlay',
    )
  }
  const arrivalFrames = onePerPose.filter(({ order }) => order <= firstPageDraw.order)
  const beforeApproach = game
    ? events.find((row) => row.kind === 'dialogue' && row.cursor?.ip === 5468)
    : flow.find(
        (row) =>
          leaf(row)?.kind === 'dialog' &&
          leaf(row).cue.rows.some(({ text }) => text === 'dlg.1939'),
      )
  const clear = game
    ? beforeApproach
    : causes.findLast(
        (row) =>
          row.phase === 'dialogue-clear-request' &&
          row.runId === run.runId &&
          beforeApproach.order < row.order &&
          row.order < reveal.order,
      )
  const clears = primary('e219', clear?.order ?? reveal.order, firstPage.order)
  const firstClearedDraw = clears[0]
  if (game) {
    const erased = events.find(
      (row) => row.kind === 'dialogue-draw' && row.renderId === firstClearedDraw?.renderId,
    )
    assert(
      erased &&
        firstClearedDraw.order < erased.order &&
        erased.order < firstPage.order &&
        erased.slots.length === 0,
      'L_5468 did not clear all slots on the first world paint',
    )
  }
  const stale = game
    ? events.filter(
        (row) =>
          clear.order < row.order &&
          row.order < firstPage.order &&
          ((row.kind === 'dialogue' && row.dialog) ||
            (row.kind === 'dialogue-draw' && row.slots.length > 0)),
      )
    : clears.filter(
        (row) =>
          !causes.some(
            (event) =>
              event.phase === 'dialogue-presentation' &&
              event.renderId === row.renderId &&
              event.slots.length === 0,
          ),
      )
  const finalThunder = game
    ? events.find((row) => row.kind === 'sound' && row.id === 107 && row.cursor?.ip === 5489)
    : flow.findLast((row) => leaf(row)?.kind === 'playSound' && leaf(row).asset === 'sound.pal.107')
  const nextNarration = game
    ? events.find((row) => row.kind === 'dialogue' && row.cursor?.ip === 5495)
    : flow.find(
        (row) =>
          leaf(row)?.kind === 'dialog' &&
          leaf(row).cue.rows.some(({ text }) => text === 'dlg.1946'),
      )
  const heldForDialogue = primary('e219', firstPageDraw.order, finalThunder.order)
  const restart = primary('e219', finalThunder.order, nextNarration.order)
  const starter = restart[0]
  const nextPhase = starter && restart.find(({ cast }) => cast?.frame !== starter.cast?.frame)
  return {
    touch: {
      returnWalk,
      input: sight(lastInput),
      run: sight(run),
      hide: sight(hide),
      firstFacing: sight(firstFacing),
      firstWait: firstWait && sight(firstWait),
      leadErrors,
      turns: turn.map(sight),
      firstLine: sight(firstLine),
      turnDraws,
      first: head[0],
      retained: head.filter((row) => row.order < turn[0].order),
      poseChanges: changedHead,
      intervals: offsets([head[0], ...turnDraws]).slice(1),
    },
    appearance: {
      reveal: sight(reveal),
      voice: sight(voice),
      firstPage: sight(firstPage),
      first: approach[0],
      firstMovingDraw,
      settled,
      moveCommits: moves.map((row) => ({
        ...sight(row),
        dx:
          literalPosition(row.state.position, game)[0] -
          literalPosition(row.before.position, game)[0],
      })),
      renderedPath: renderedPath.map(({ cast }) => cast?.position ?? null),
      arrivalFrames,
      firstPageDraw,
      clear: clear ? sight(clear) : null,
      firstClearedDraw,
      staleOrders: stale.map(({ order }) => order),
      dialogueHold: {
        paintCount: heldForDialogue.length,
        frames: [...new Set(heldForDialogue.map(({ cast }) => cast?.frame))],
      },
      resume: { sound: sight(finalThunder), first: starter ?? null, nextPhase: nextPhase ?? null },
      delayToFirstMove: firstMovingDraw.atMs - approach[0].atMs,
      delayToFirstPage: firstPage.atMs - approach[0].atMs,
    },
  }
}

// Game is an independent positive control for the same frame/sample predicates.
// The ±32ms candidate margin covers recording jitter of the first visible frame and next script beat.
function evaluate(proof, nativeLandingFrame = proof.touch.returnWalk.expectedLandingFrame) {
  const { touch, appearance: a } = proof
  const landing = ['right', touch.returnWalk.expectedLandingFrame]
  const path = [
    approachFoot,
    ...expectedSlideDeltas.map((_, index) => {
      const dx = expectedSlideDeltas.slice(0, index + 1).reduce((sum, step) => sum + step, 0)
      return [approachFoot[0] + dx, approachFoot[1] + dx / 2]
    }),
  ]
  const checks = {
    touchNativeCadence: touch.leadErrors.length === 0,
    touchLandingPhaseAgreement: touch.returnWalk.expectedLandingFrame === nativeLandingFrame,
    touchLandingFirstPaint:
      same(poseOf(touch.first), landing) &&
      touch.retained.length > 0 &&
      touch.retained.every((sample) => same(poseOf(sample), landing)),
    touchTurnOrder:
      same(
        touch.poseChanges.filter((sample) => sample.order > touch.turns[0].order).map(poseOf),
        turnFrames,
      ) && same(touch.turnDraws.map(poseOf), turnFrames),
    touchTurnCadence:
      touch.intervals.length === turnIntervals.length &&
      touch.intervals.every(([ms], i) => near(ms, turnIntervals[i], 32)),
    standBeforeSlide:
      same(approachOf(a.first), [...approachFoot, 'down', 0]) &&
      a.reveal.order < a.voice.order &&
      a.voice.order < a.first.order &&
      a.first.order < a.moveCommits[0].order,
    slideStartsOnFollowingBeat:
      same(approachOf(a.firstMovingDraw), [904, 1236, 'down', 0]) &&
      near(a.delayToFirstMove, 100, 32),
    slideDrawsEveryPosition:
      same(a.renderedPath, path) &&
      same(
        a.moveCommits.map(({ dx }) => dx),
        expectedSlideDeltas,
      ),
    slideFramesAndDwell:
      same(
        a.arrivalFrames.map(({ cast }) => cast?.frame),
        expectedArrivalFrames,
      ) &&
      offsets(a.arrivalFrames)
        .slice(1)
        .every(([ms]) => near(ms, 100, 32)),
    responseAfterSettle:
      a.settled.order < a.firstPage.order &&
      near(a.delayToFirstPage, 3200, 32) &&
      same(approachOf(a.firstPageDraw), [...endFoot, 'down', 3]),
    turnScreenClearBeforeQuestion: near(touch.firstLine.atMs - touch.turnDraws[3].atMs, 100, 32),
    clearBeforeAppearance:
      a.clear !== null &&
      a.firstClearedDraw &&
      a.staleOrders.length === 0 &&
      near(a.first.atMs - a.firstClearedDraw.atMs, 600, 32),
    dialogueHoldAndRestart:
      a.dialogueHold.paintCount > 0 &&
      same(a.dialogueHold.frames, [3]) &&
      a.resume.first?.cast?.frame === 3 &&
      a.resume.nextPhase?.cast?.frame === 0 &&
      near(a.resume.nextPhase.atMs - a.resume.first.atMs, 100, 32),
  }
  return { checks, rejected: Object.keys(checks).filter((key) => !checks[key]) }
}

export function compareFairyPoolOpening(gameTrace, reforgeTrace, commands) {
  assert.deepEqual(
    [5383, 5384].map((ip) => [commands[ip].opcode, commands[ip].operands]),
    [
      [73, [65535, 0, 0]],
      [21, [0, 0, 0]],
    ],
  )
  assert.deepEqual(
    [5385, 5387, 5389, 5468, 5472].map((ip) => commands[ip].operands[0]),
    [6, 0, 8, 6, 32],
  )
  const game = inspect(gameTrace, true)
  const reforge = inspect(reforgeTrace, false)
  const original = evaluate(game)
  assert.deepEqual(original.rejected, [], 'native 009 original did not satisfy its scene evidence')
  const candidate = evaluate(reforge, game.touch.returnWalk.expectedLandingFrame)
  const status = candidate.rejected.length ? 'rejected' : 'proved'
  return {
    status,
    reason: candidate.rejected.join(', ') || null,
    original,
    candidate,
    game,
    reforge,
  }
}
