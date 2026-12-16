import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { verifyClosedAutomaticCycle } from './closed-automatic-cycle.mjs'
import { readCounterReports } from './evidence-counterexamples.mjs'
import { verifyInnGamePresentation } from './inn-presentation-intent.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import {
  actorTransitions,
  canonicalPosition,
  movementTransitions,
  renderedPoseEvidence,
} from './npc-transition-contract.mjs'
import { firstPatrolVisit } from './patrol-counter-window.mjs'
import { checkPendingPatrol, motionCounterexamples } from './patrol-motion-counterexamples.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { verifyStationaryAutomaticCycle } from './stationary-automatic-cycle.mjs'
import { verifyStoryMotion } from './story-motion-contract.mjs'
import { verifyStoryPoses } from './story-pose-contract.mjs'
import { storyProofPrefix } from './story-presentation-intent.mjs'

// Opt-in mutation experiment on real, independently recorded raw evidence.
// This diagnostic cannot publish acceptance or replace a fresh recording.
const { values } = parseArgs({
  options: {
    game: { type: 'string' },
    reforge: { type: 'string' },
    comparison: { type: 'string' },
    moving: { type: 'boolean', default: false },
  },
})
assert(values.game && values.reforge && values.comparison, 'three actual evidence paths required')
const comparison = JSON.parse(await readFile(values.comparison, 'utf8'))
assert.equal(comparison.fragment, '005', 'patrol requires the 005 comparison')
assert.equal(comparison.npc.storyTiming.status, 'passed', 'actual presentation bridge prerequisite')
for (const [engine, path] of [
  ['game', values.game],
  ['reforge', values.reforge],
])
  assert.deepEqual(
    comparison.children
      .filter((child) => child.engine === engine && child.case === 'story')
      .map((child) => child.report),
    [resolve(path)],
    'comparison belongs to another raw recording',
  )
const language = comparison.npc.storyTiming.automaticLanguages
assert.equal(language.status, 'proved')
const [gameEvidence, reforgeEvidence] = await readCounterReports('005', [
  values.game,
  values.reforge,
])
const fullGame = storyProofPrefix(gameEvidence.trace, gameEvidence.rawTrace)
const fullReforge = storyProofPrefix(reforgeEvidence.trace, reforgeEvidence.rawTrace)
// e85 returns to the scene. Keep its first activation separate from the
// projection and restart checks in stationary-visit-counter. e121 moves
// and needs its outgoing cached observation at the end of the full trace.
const original = language.bindings.find((b) =>
  values.moving
    ? b.scene === 's005' && b.entity === 'e121'
    : b.scene === 's004' && b.entity === 'e85',
)
assert(original, 'missing actual 005 cycle counter input')
const { game, reforge, binding } = values.moving
  ? { game: fullGame, reforge: fullReforge, binding: original }
  : firstPatrolVisit(fullGame, fullReforge, original)
const motion = values.moving
  ? verifyStoryMotion(
      reforge,
      verifyMotionSlotLifetimes(reforge.causes),
      language.bindings,
      movementTransitions,
      verifyRuntimeHandoffs(reforge),
    )
  : []
const receipts = { motion }
const verify = values.moving ? verifyClosedAutomaticCycle : verifyStationaryAutomaticCycle
const baseline = verify(game, reforge, binding, receipts)
const actor = binding.entity,
  id = Number(actor.slice(1)),
  first = game.causes.find((e) => e.order === baseline.sourceSeed),
  start = reforge.causes.find(
    (e) => e.runId === binding.runs[0].runId && e.phase === 'run-started',
  ),
  authoredInitial = reforge.events.findLast(
    (e) =>
      e.kind === 'actor' && e.id === actor && e.scene === binding.scene && e.order < start.order,
  )
assert(first && authoredInitial, 'actual source and authored seeds required')
const cases = [
  [
    'source activation position',
    /stationary source activation position differs/,
    (g) => {
      const changed = structuredClone(first)
      changed.before.position[0] += 4
      g.causes = g.causes.map((e) => (e === first ? changed : e))
    },
  ],
  [
    'borrowed old authored seed',
    /stationary authored seed borrowed an old observation/,
    (_g, r) => {
      const newer = structuredClone(authoredInitial)
      newer.order = start.order - 0.5
      newer.state.frameDebug.override = 1
      r.events = [...r.events, newer].sort((a, b) => a.order - b.order)
    },
  ],
  [
    'actual authored activation frame',
    /stationary actual authored activation frame differs/,
    (_g, r) => {
      const newer = structuredClone(authoredInitial)
      newer.order = start.order - 0.5
      newer.state.frameDebug.override = 1
      const run = structuredClone(start)
      run.poses[actor] = { state: newer.state, commitOrder: newer.order }
      r.events = [...r.events, newer].sort((a, b) => a.order - b.order)
      r.causes = r.causes.map((e) => (e === start ? run : e))
    },
  ],
  [
    'unproved actual continuation',
    /automatic language control: loop-control-word/,
    (_g, r) => {
      const resumed = fullReforge.causes.find((e) => e.phase === 'run-started' && e.resume)
      assert(resumed, 'recording lacks a real continuation counter input')
      const changed = structuredClone(start)
      changed.resume = structuredClone(resumed.resume)
      r.causes = r.causes.map((e) => (e === start ? changed : e))
    },
  ],
  [
    'second active visit',
    /stationary cycle crosses scene visits/,
    (_g, _r, b) => {
      b.draws.at(-1).sceneVisit++
    },
  ],
  [
    'omitted source call',
    /stationary source call omitted/,
    (_g, _r, b) => {
      b.sourceCalls.pop()
    },
  ],
  [
    'omitted leaf',
    /stationary authored proof omits a leaf/,
    (_g, _r, b) => {
      b.runs[0].leaves.pop()
    },
  ],
  [
    'omitted draw',
    /stationary draw proof omits a frame/,
    (_g, _r, b) => {
      b.draws.pop()
    },
  ],
  [
    'duplicate draw',
    /stationary draw proof repeats a frame/,
    (_g, _r, b) => {
      b.draws.push(structuredClone(b.draws.at(-1)))
    },
  ],
  [
    'duplicate call',
    /stationary source proof repeats a call/,
    (_g, _r, b) => {
      b.sourceCalls.push(structuredClone(b.sourceCalls.at(-1)))
    },
  ],
  [
    'duplicate leaf',
    /stationary authored proof repeats a leaf/,
    (_g, _r, b) => {
      b.runs[0].leaves.push(structuredClone(b.runs[0].leaves.at(-1)))
    },
  ],
  [
    'missing actual setter',
    /automatic language control: loop-control-word/,
    (_g, r) => {
      const setter = r.causes.find(
        (e) =>
          e.phase === 'command' &&
          e.runId === start.runId &&
          e.occurrence?.command?.command?.kind === 'setEntityFrame',
      )
      assert(setter, 'missing actual frame setter input')
      r.causes = r.causes.filter((e) => e !== setter)
    },
  ],
  [
    'wrong actual waiting duration',
    /automatic language control: loop-control-word/,
    (_g, r) => {
      const wait = r.causes.find(
          (e) =>
            e.phase === 'command' &&
            e.runId === start.runId &&
            e.occurrence?.command?.command?.kind === 'wait',
        ),
        changed = structuredClone(wait)
      changed.occurrence.command.command.ms += 100
      r.causes = r.causes.map((e) => (e === wait ? changed : e))
    },
  ],
  [
    'outside selector',
    /automatic language control: loop-control-word/,
    (_g, r) => {
      const selector = r.causes.find(
          (e) =>
            e.phase === 'command' &&
            e.occurrence?.command?.command?.kind === 'selectEntityBehavior',
        ),
        changed = structuredClone(selector)
      changed.occurrence.command.command.target = { scene: binding.scene, entity: actor }
      r.causes = r.causes.map((e) => (e === selector ? changed : e))
    },
  ],
  [
    'outside authority',
    /stationary authority changed/,
    (_g, r) => {
      // The first-visit prefix need not contain an authority transfer.
      // Insert a copy of a real one into the active interval.
      const authority = fullReforge.causes.find((e) => e.phase === 'authority-changed')
      assert(authority, 'missing actual authority counter input')
      const changed = {
        ...authority,
        actor,
        scene: binding.scene,
        sceneVisit: start.sceneVisit,
        order: start.order + 0.5,
      }
      r.causes = [...r.causes, changed].sort((a, b) => a.order - b.order)
    },
  ],
  [
    'outside source writer',
    /stationary source incoming writer/,
    (g) => {
      const writer = fullGame.causes.find(
        (e) =>
          e.phase === 'command' &&
          e.command?.opcode === 135 &&
          [0, 65535].includes(e.command.operands[0]),
      )
      assert(writer, 'missing actual source writer counter input')
      const changed = {
        ...writer,
        actor: id,
        currentEventObjectId: id,
        channel: 'trigger',
        scene: binding.scene,
        sceneVisit: first.sceneVisit,
        order: first.order + 0.5,
      }
      g.causes = [...g.causes, changed].sort((a, b) => a.order - b.order)
    },
  ],
]
const moving = values.moving
  ? motionCounterexamples(game, reforge, binding, baseline, start, motion)
  : null
if (moving) cases.push(...moving.cases)
for (const [name, reason, mutate] of cases) {
  const g = { ...game },
    r = { ...reforge },
    b = structuredClone(binding),
    changedReceipts = { ...receipts }
  mutate(g, r, b, changedReceipts)
  assert.throws(() => verify(g, r, b, changedReceipts), reason, name)
  console.log(`rejected: ${name}`)
}
// The formal certificate caller first recomputes actual presentation. Exercise
// that same real draw gate rather than feed a forged previously-passed proof.
const resources = await checkSpriteResources(reforgeEvidence.trace, 'reforge', resolve('.'))
assert.equal(resources.status, 'proved')
const verifyDraws = (r) =>
  verifyStoryPoses(
    r,
    [{ scene: binding.scene, entity: actor }],
    motion.filter((route) => route.actor === actor && route.scene === binding.scene),
    { projections: [] },
    { frames: [] },
    resources.frameCounts,
    renderedPoseEvidence,
    actorTransitions,
  )
assert.equal(verifyDraws(reforge).actors[0].draws, baseline.reforgeDraws)
const actorRender = (e) => e.kind === 'actor-render' && e.id === actor && e.scene === binding.scene
const draw =
  reforge.events.find((e) => actorRender(e) && e.state.frame !== null) ??
  reforge.events.find((e) => actorRender(e) && e.state.viewportCull)
assert(draw, 'missing actual Reforge draw or viewport selection')
const changedDraw = structuredClone(draw)
const culled = changedDraw.state.frame === null
if (culled) changedDraw.state.viewportCull.frame ^= 1
else changedDraw.state.frame = changedDraw.state.frame === 0 ? 1 : 0
assert.throws(
  () =>
    verifyDraws({ ...reforge, events: reforge.events.map((e) => (e === draw ? changedDraw : e)) }),
  culled ? /invalid event viewport rejection/ : /incorrect actual rendered frame/,
)
console.log('rejected: wrong actual Reforge draw')
const verifySourceDraws = (g) =>
  verifyInnGamePresentation(g, renderedPoseEvidence, actorTransitions, canonicalPosition, {
    scene: binding.scene,
    actors: [actor],
  })
assert.equal(verifySourceDraws(game)[0].draws, baseline.gameDraws)
const sourceDraw =
  game.events.find((e) => actorRender(e) && e.state.frame !== null) ?? game.events.find(actorRender)
assert(sourceDraw, 'missing actual Game world render')
const changedSourceDraw = structuredClone(sourceDraw)
changedSourceDraw.state.frame = changedSourceDraw.state.frame === 0 ? 1 : 0
assert.throws(
  () =>
    verifySourceDraws({
      ...game,
      events: game.events.map((e) => (e === sourceDraw ? changedSourceDraw : e)),
    }),
  /unexplained actual frame/,
)
console.log('rejected: wrong actual Game draw')
if (moving) {
  checkPendingPatrol(game, reforge, binding, moving.slot)
  console.log(
    'proved: actual pending-slot prefix stays at origin; rejected: prematurely projected endpoint',
  )
}
console.log(
  JSON.stringify({
    status: 'diagnostic-counter-passed',
    baseline,
    rejected: cases.length + 2 + (moving ? 1 : 0),
    authoredFrameCounter: culled ? 'culled-selection-mutation' : 'visible-frame-mutation',
    sourceFrameCounter:
      sourceDraw.state.frame === null ? 'culled-frame-insertion' : 'visible-frame-mutation',
    gameTraceSha256: gameEvidence.traceSha256,
    reforgeTraceSha256: reforgeEvidence.traceSha256,
  }),
)
