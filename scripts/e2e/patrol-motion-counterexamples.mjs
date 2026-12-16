import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { verifyClosedAutomaticCycle } from './closed-automatic-cycle.mjs'
import { actorTransitions } from './npc-transition-contract.mjs'
import { patrolMotionReceipts } from './patrol-counter-input.mjs'
import { patrolBindingThrough, patrolPrefix } from './patrol-counter-window.mjs'

export function motionCounterexamples(game, reforge, binding, baseline, start, motion) {
  const actor = binding.entity
  const id = Number(actor.slice(1))

  const sourceTerminal = actorTransitions(game, actor, binding.scene).findLast(
      (event) => event.sceneVisit === baseline.sourceVisit,
    ),
    authoredTerminal = actorTransitions(reforge, actor, binding.scene).findLast(
      (event) => event.sceneVisit === baseline.authoredVisit,
    ),
    terminalMutation = (trace, terminal, mutate) => {
      const actual = trace.events.find(
          (event) => event.order === terminal.order && event.kind === 'actor',
        ),
        changed = structuredClone(actual)
      assert(actual, 'actual terminal counter input missing')
      mutate(changed.state)
      trace.events = trace.events.map((event) => (event === actual ? changed : event))
    }
  const firstStep = motion.find(
      (route) => route.actor === actor && route.scene === binding.scene && route.commits.length,
    ),
    sourceStep = game.causes.find(
      (event) =>
        event.phase === 'auto-step' &&
        event.actor === id &&
        event.scene === binding.scene &&
        !same(event.before.position, event.after.position),
    )
  assert(firstStep && sourceStep, 'actual displacement counter inputs missing')
  const changeRoute = (proofs, mutate) => {
    const changed = structuredClone(firstStep)
    mutate(changed)
    proofs.motion = proofs.motion.map((route) => (route === firstStep ? changed : route))
  }
  const changeSourceStep = (trace, mutate) => {
    const changed = structuredClone(sourceStep)
    mutate(changed.after, changed.before)
    trace.causes = trace.causes.with(trace.causes.indexOf(sourceStep), changed)
  }
  const cases = [
    [
      'uncaused authored intermediate facing',
      /closed authored observation \d+ loses causal facing/,
      (_g, r) => {
        const observed = r.events.find(
          (event) =>
            event.kind === 'actor' &&
            event.id === actor &&
            event.scene === binding.scene &&
            event.order > start.order &&
            event.order < firstStep.registration.order,
        )
        assert(observed, 'actual authored intermediate observation missing')
        terminalMutation(r, observed, (state) => {
          state.facing = 'up'
        })
      },
    ],
    [
      'uncaused source intermediate facing',
      /closed source observation loses causal position or facing/,
      (g) => {
        const observed = g.events.find(
          (event) =>
            event.kind === 'actor' &&
            event.id === actor &&
            event.scene === binding.scene &&
            event.order > baseline.sourceSeed &&
            event.order < sourceStep.order,
        )
        assert(observed, 'actual source intermediate observation missing')
        terminalMutation(g, observed, (state) => {
          state.facing = 'up'
        })
      },
    ],
    [
      'changed outgoing cached facing',
      /closed outgoing observation differs from its proved terminal/,
      (_g, r) => {
        const tail = r.events.findLast(
          (event) =>
            event.kind === 'actor' &&
            event.id === actor &&
            event.scene === binding.scene &&
            event.sceneVisit !== baseline.authoredVisit,
        )
        assert(tail, 'actual outgoing cached observation missing')
        terminalMutation(r, tail, (state) => {
          state.facing = state.facing === 'up' ? 'down' : 'up'
        })
      },
    ],
    [
      'borrowed source invocation',
      /closed source effect belongs to another invocation/,
      (g) => {
        const command = g.causes.find(
            (event) => event.phase === 'command' && event.autoCallId === sourceStep.autoCallId,
          ),
          changed = structuredClone(command)
        assert(command, 'actual source command counter missing')
        changed.autoCallId++
        g.causes = g.causes.map((event) => (event === command ? changed : event))
      },
    ],
    [
      'unknown terminal frame priority',
      /closed terminal frame input unknown/,
      (_g, r) =>
        terminalMutation(r, authoredTerminal, (state) => {
          delete state.frameDebug.override
        }),
    ],
    [
      'source terminal facing',
      /closed source terminal observation differs from last actual call/,
      (g) =>
        terminalMutation(g, sourceTerminal, (state) => {
          state.facing = state.facing === 'up' ? 'down' : 'up'
        }),
    ],
    [
      'source terminal current frame',
      /closed source terminal observation differs from last actual call/,
      (g) =>
        terminalMutation(g, sourceTerminal, (state) => {
          state.frame = (state.frame + 1) % 4
        }),
    ],
    [
      'authored terminal facing',
      /closed terminal loses primary facing/,
      (_g, r) =>
        terminalMutation(r, authoredTerminal, (state) => {
          state.facing = state.facing === 'up' ? 'down' : 'up'
        }),
    ],
    [
      'authored terminal current frame',
      /closed terminal loses primary current frame/,
      (_g, r) =>
        terminalMutation(r, authoredTerminal, (state) => {
          if (state.frameDebug.gait !== null) state.frameDebug.gait++
          else if (state.frameDebug.explicit !== null) state.frameDebug.explicit++
          else state.frameDebug.override = 1
        }),
    ],
    [
      'wrong source directional layout',
      /closed source layout differs from primary/,
      (g) =>
        changeSourceStep(g, (after) => {
          after.layout = 3
        }),
    ],
    [
      'missing source displacement',
      /source position escapes rooted cycle potential/,
      (g) =>
        changeSourceStep(g, (after, before) => {
          after.position = [...before.position]
        }),
    ],
    [
      'extra source displacement',
      /source position escapes rooted cycle potential/,
      (g) =>
        changeSourceStep(g, (after, before) => {
          after.position = after.position.map(
            (value, index) => value + (value - before.position[index]),
          )
        }),
    ],
    [
      'wrong source animation phase',
      /closed source effect loses primary current frame/,
      (g) =>
        changeSourceStep(g, (after) => {
          after.frame = (after.frame + 1) % 4
        }),
    ],
    [
      'wrong admitted slot origin',
      /closed step slot origin escapes graph potential/,
      (_g, _r, _b, proofs) =>
        changeRoute(proofs, (route) => {
          route.registration.poses[actor].state.position[0] += 0.25
        }),
    ],
    [
      'double actual slot stride',
      /closed step actual target escapes graph potential/,
      (_g, _r, _b, proofs) =>
        changeRoute(proofs, (route) => {
          route.commits[0].to[0] += route.commits[0].to[0] - route.commits[0].from[0]
          route.commits[0].to[1] += route.commits[0].to[1] - route.commits[0].from[1]
        }),
    ],
    [
      'dropped automatic slot',
      /closed step lacks its admitted actual slot/,
      (_g, _r, b) => {
        b.runs[0].leaves.find((leaf) => leaf.slot === firstStep.slotId).slot = 'droppedByAuthority'
      },
    ],
    [
      'uncommitted step projected as completed',
      /closed cycle passes an uncommitted step/,
      (_g, _r, _b, proofs) =>
        changeRoute(proofs, (route) => {
          route.commits = []
        }),
    ],
  ]
  return { cases, slot: firstStep }
}

export function checkPendingPatrol(game, reforge, binding, slot) {
  const actor = binding.entity
  const through = slot.registration.order,
    prefix = patrolPrefix(reforge, through),
    receipts = patrolMotionReceipts(prefix, binding),
    prefixBinding = patrolBindingThrough(binding, game, prefix)
  const provedPrefix = verifyClosedAutomaticCycle(game, prefix, prefixBinding, receipts)
  assert.equal(provedPrefix.steps, 1)
  assert.equal(
    provedPrefix.committedSteps,
    0,
    'actual pending-slot prefix must not invent displacement',
  )
  const terminal = prefix.events.findLast(
      (event) => event.kind === 'actor' && event.id === actor && event.scene === binding.scene,
    ),
    prematurelyMoved = structuredClone(terminal)
  prematurelyMoved.order = through - 0.25
  const dir = slot.registration.occurrence.command.command.dir,
    delta = { down: [0, 0.25], left: [-0.25, 0], up: [0, -0.25], right: [0.25, 0] }[dir]
  prematurelyMoved.state.position = prematurelyMoved.state.position.map(
    (value, index) => value + (delta[index] ?? 0),
  )
  assert.throws(
    () =>
      verifyClosedAutomaticCycle(
        game,
        {
          ...prefix,
          events: [...prefix.events, prematurelyMoved].sort((a, b) => a.order - b.order),
        },
        prefixBinding,
        receipts,
      ),
    /terminal position advances an uncommitted step/,
  )
}
