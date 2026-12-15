import assert from 'node:assert/strict'
import bedroom from '../../projects/pal/content/scenes/s001.json' with { type: 'json' }
import { verifyOpeningDialogue, verifyOpeningGameDialogue } from './dialogue-execution.mjs'
import { verifyFiniteScriptRuns } from './script-execution-contract.mjs'
import { authoredTerminalCursor, verifyScriptTerminalReceipt } from './script-terminal-intent.mjs'
import { verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'
import { verifyOpeningDrawClocks, verifyOpeningMotionCadence } from './world-paint-clock.mjs'

export { verifyDialoguePreparation } from './dialogue-execution.mjs'
export { indexWaitReceipts } from './script-wait-receipt.mjs'
// Keep the existing named imports usable by the island, Suzhou and opening
// checkers. Shared checks live with their clocks, waits and dialogue receipts.
export { verifyReforgeWorldPaintInterval } from './world-paint-clock.mjs'
export {
  verifyOpeningDialogue,
  verifyOpeningDrawClocks,
  verifyOpeningGameDialogue,
  verifyOpeningMotionCadence,
  verifyOpeningWaitReceipt,
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const leaf = (event) => event.occurrence?.command?.command
const room = (trace) => (trace.causes ?? []).filter((event) => event.scene === 's001')

/** The bedroom entry and aunt's finite departure, not startup loadScene or ambient loops. */
function verifyOpeningRoomTerminals(trace) {
  const bindings = verifyFiniteScriptRuns(trace.causes, [
    {
      name: '001 卧房进场',
      scene: 's001',
      self: null,
      timing: 'interactive',
      flow: bedroom.hooks.onEnter.variants.default.flow,
    },
    {
      name: '001 李大娘离房',
      scene: 's001',
      self: { scene: 's001', entity: 'e10' },
      timing: 'auto',
      flow: bedroom.entities.find((e) => e.id === 'e10').behaviors.auto['leave-bedroom'].flow,
    },
  ])
  return bindings.map(({ name, commands, command, stage }) => ({
    name,
    commands,
    ...verifyScriptTerminalReceipt(command, trace.causes, trace.worldRenders, {
      cursor: authoredTerminalCursor(stage),
      decision: 'continue',
    }),
  }))
}

/** 001's explicit choreography contract. Source waits become either fixed beats or
 * awaited motion milestones; equal dwell totals cannot compensate a missing authored beat.
 */
export function compareOpeningHoldIntent(game, reforge, { renders, moves, position }) {
  const a = room(game),
    b = room(reforge)
  if (!a.length || !b.length)
    return { status: 'missing', reason: 'record current causal observations' }
  const result = {
    status: 'needs-review',
    fixedWaits: [],
    motionMilestones: [],
    dialogues: [],
    errors: [],
  }
  try {
    result.terminals = verifyOpeningRoomTerminals(reforge)
    const clocks = (trace) => trace.worldRenders.filter((event) => event.scene === 's001')
    for (const trace of [game, reforge]) verifyOpeningDrawClocks(trace.causes, clocks(trace))
    const waits = (events, trace) =>
      events
        .filter((event) => event.phase === 'wait-start')
        .map((start) => verifyOpeningWaitReceipt(start, events, clocks(trace)))
    const ga = waits(a, game),
      rb = waits(b, reforge)
    const moving = [],
      fixed = []
    for (const receipt of ga) {
      const changes = moves(game, 'e10', 's001').filter(
        (event) => event.order > receipt.start.order && event.order < receipt.end.order,
      )
      ;(changes.length ? moving : fixed).push({ ...receipt, changes })
    }
    // Source L_3649/3652/3656/3662: let aunt walk, change clothes, ask, turn/reply, then follow.
    // The new author waits for movement itself; these are not discarded timer observations.
    const expected = [
      [-23, -20, 8],
      [-20, -18.5, 4],
      [-18.5, -17, 4],
      [-17, -12.5, 12],
    ]
    assert.equal(moving.length, expected.length, 'unclassified moving wait')
    const motions = b.filter(
      (event) =>
        event.phase === 'command' &&
        event.occurrence?.self === null &&
        leaf(event)?.kind === 'moveEntity' &&
        leaf(event).target?.entity === 'e10',
    )
    assert.equal(motions.length, 4, 'missing/extra aunt motion milestone')
    result.motionCadence = []
    const allMoves = moves(reforge, 'e10', 's001')
    for (const [index, receipt] of moving.entries()) {
      const [from, to, ticks] = expected[index],
        motion = motions[index],
        target = leaf(motion).to
      assert.deepEqual(position(receipt.start.poses.e10.state.position), [60, from])
      assert.deepEqual(position(receipt.end.poses.e10.state.position), [60, to])
      assert.equal(receipt.start.frames, ticks)
      assert.equal(receipt.changes.length, ticks, 'original motion beat missing')
      assert.deepEqual(position(motion.poses.e10.state.position), [60, from])
      assert.deepEqual([target.col, target.row, target.height], [60, index === 3 ? -12.875 : to, 0])
      assert.equal(leaf(motion).speed, 'normal')
      const next = b.find(
        (event) =>
          event.phase === 'command' && event.runId === motion.runId && event.order > motion.order,
      )
      assert(next, 'motion has no actual continuation')
      result.motionCadence.push(
        verifyOpeningMotionCadence(
          reforge.causes,
          clocks(reforge),
          allMoves,
          motion.order,
          next.order,
        ),
      )
      result.motionMilestones.push({
        gameWait: receipt.start.order,
        reforgeCommand: motion.order,
        from: [60, from],
        to: [60, to],
        responsibility:
          index === 3
            ? 'release before next batch; party and aunt start together'
            : 'await actual movement',
      })
    }
    const party = moves(reforge, 'party', 's001').find((event) => event.order > motions[3].order)
    const together =
      party && renders(reforge, 'e10', 's001').find((event) => event.order > party.order)
    assert(
      together && same(together.position, [60, -12.5]) && together.frame === 0 && together.visible,
      'party did not begin in the intended aunt movement batch',
    )
    const release = b.find(
      (event) =>
        event.phase === 'command' &&
        event.order > motions[3].order &&
        leaf(event)?.kind === 'releaseEntity' &&
        leaf(event).target?.entity === 'e10',
    )
    assert(release, 'missing explicit aunt release')
    result.motionCadence.push(
      verifyOpeningMotionCadence(
        reforge.causes,
        clocks(reforge),
        allMoves,
        release.order,
        allMoves.at(-1).order,
      ),
    )
    assert.equal(
      result.motionCadence.reduce((sum, part) => sum + part.steps, 0),
      allMoves.length,
      'unclassified aunt motion',
    )
    const rfFixed = rb.filter(({ start }) => start.occurrence?.self === null)
    assert.equal(fixed.length, rfFixed.length, 'fixed pose beat missing/added')
    for (const [index, left] of fixed.entries()) {
      const right = rfFixed[index]
      const ms =
        left.start.type === 'frames'
          ? left.start.frames * 100
          : left.start.type === 'redraw' && left.start.ms === 60
            ? 100
            : left.start.ms
      assert.equal(right.start.ms, ms, `fixed beat ${index}: declared timing differs`)
      const poses = {}
      for (const id of ['e8', 'e10', 'e11']) {
        const l = renders(game, id, 's001').find((event) => event.order > left.start.order)
        const r = renders(reforge, id, 's001').find((event) => event.order > right.start.order)
        assert(l && r, `beat ${index}: ${id} draw missing`)
        const pose = (e) => ({
          position: e.position,
          facing: e.facing,
          frame: e.frame,
          visible: e.visible,
        })
        assert.deepEqual(
          pose(l),
          pose(r),
          `beat ${index}: ${id} wait belongs to a different displayed pose`,
        )
        poses[id] = { game: l.order, reforge: r.order, pose: pose(l) }
      }
      result.fixedWaits.push({
        game: left.start.order,
        reforge: right.start.order,
        ms,
        source:
          left.start.type === 'redraw'
            ? '60ms source redraw represented by one 100ms author beat'
            : 'source frame wait × 100ms',
        poses,
      })
    }
    const automatic = rb.filter(({ start }) => start.occurrence?.self !== null)
    assert.equal(automatic.length, 2, 'unexpected automatic waits')
    assert(
      automatic.every(({ start }) => start.ms === 100 && start.occurrence?.self?.entity === 'e10'),
      'aunt exit/visibility beats changed',
    )
    result.dialogues = verifyOpeningDialogue(
      b,
      clocks(reforge),
      reforge.pages.filter((event) => event.scene === 's001'),
    )
    result.gameDialogueInputs = verifyOpeningGameDialogue(a)
    result.status = 'passed'
  } catch (error) {
    result.errors.push(error.message)
  }
  return result
}
