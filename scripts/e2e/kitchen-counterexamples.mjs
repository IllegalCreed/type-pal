import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { isDirectCommand } from '../direct-command.mjs'
import { evidenceCounterexamples } from './evidence-counterexamples.mjs'
import {
  actorTransitions,
  compareNpcStateTraces,
  readNpcTrace,
} from './npc-transition-contract.mjs'

function remove(rows, target) {
  const index = rows.indexOf(target)
  assert(index >= 0, 'counter requires a recorded target')
  rows.splice(index, 1)
}

function gameCounters() {
  return [
    [
      'game missing interior automatic invocation',
      'sourceCycle: 003 lost auto invocation or unauthored pose write',
      (g) => {
        // The first scoped invocation has no preceding receipt. Break a captured
        // before/after chain, not an unobserved initialization boundary.
        const calls = g.causes.filter((e) => e.phase === 'auto-step' && e.actor === 62)
        const target = calls.find((e, index) => index > 0 && e.before.idle === 4)
        assert(target, 'counter requires an interior automatic invocation')
        remove(g.causes, target)
      },
    ],
    [
      'game actual ambient frame detached from source auto',
      'sourceCycle: 003 actual Taoist frame detached from source auto',
      (g) => {
        g.events.find(
          (e) => e.kind === 'actor-render' && e.id === 'e62' && e.state.frame === 0,
        ).state.frame = 1
      },
    ],
    [
      'game coherent but unauthored turn-point leg lift',
      'sourceWalk: 003 source walk has unauthored stationary pose reset',
      (g) => {
        const a = g.events.filter((e) => e.kind === 'actor' && e.id === 'e56')
        const at = a.findIndex((e) => e.source === 'observe:causal' && e.state.autoIp === 387)
        assert(
          at >= 0 && a[at + 1],
          'turn counter requires the observed transition and its successor',
        )
        const from = a[at].order,
          to = a[at + 1].order
        a[at].state.localFrame = 1
        a[at].state.frame = 4
        a[at + 1].before.localFrame = 1
        a[at + 1].before.frame = 4
        for (const e of g.events.filter(
          (e) => e.kind === 'actor-render' && e.id === 'e56' && e.order > from && e.order < to,
        ))
          e.state.frame = 4
        for (const e of g.causes.filter((e) => e.order > from && e.order < to)) {
          if (e.poses?.e56) {
            e.poses.e56.state.frame = 4
            e.poses.e56.state.localFrame = 1
          }
        }
      },
    ],
    [
      'game ambient hold coherently changed in both actor and draw',
      'sourceCycle: 003 source auto receipt detached from actor frame',
      (g) => {
        const steps = g.causes.filter((e) => e.phase === 'auto-step' && e.actor === 62)
        const start = steps.find((e) => e.before.ip === 737)
        assert(start, 'missing start of source cycle')
        const finish = steps.find((e) => e.order > start.order && e.before.ip === 735)
        assert(finish, 'missing end of source cycle')
        for (const e of g.events.filter(
          (e) => e.id === 'e62' && e.order >= start.order && e.order < finish.order,
        )) {
          if (e.kind === 'actor') {
            e.state.localFrame = 1
            e.state.frame = 1
            if (e.before) {
              e.before.localFrame = 1
              e.before.frame = 1
            }
          }
          if (e.kind === 'actor-render' && e.state.frame !== null) e.state.frame = 1
        }
        for (const e of g.causes.filter(
          (e) => e.order >= start.order && e.order < finish.order && e.poses?.e62,
        )) {
          e.poses.e62.state.frame = 1
          e.poses.e62.state.localFrame = 1
        }
      },
    ],
  ]
}

const self = (event) => event.occurrence?.self?.entity
const body = (event) => event.occurrence?.command?.command

function reforgeCounters() {
  const automatic = (event, phase) =>
    event.phase === phase && self(event) === 'e62' && event.occurrence.timing === 'auto'
  return [
    [
      'reforge wrong intermediate walking frame',
      'motionCadence: e56: discontinuous actual walking frame',
      (r) => {
        r.events.find(
          (e) => e.kind === 'actor-render' && e.id === 'e56' && e.state.frame === 4,
        ).state.frame = 3
      },
    ],
    [
      'reforge lost actor draw span',
      'presentation: e56: incomplete actual draw coverage',
      (r) => {
        remove(
          r.events,
          r.events.find((e) => e.kind === 'actor-render' && e.id === 'e56'),
        )
      },
    ],
    [
      'reforge missing movement commit',
      'motionCadence: e56: missed/added eligible movement',
      (r) => {
        const move = actorTransitions(r, 'e56', 's003').find(
          (e) => e.before && !isDeepStrictEqual(e.state.position, e.before.position),
        )
        remove(
          r.events,
          r.events.find((e) => e.order === move.order),
        )
      },
    ],
    [
      'reforge changed auto hold duration',
      'automaticWaits: runtime timer deadline differs',
      (r) => {
        r.causes.find((e) => automatic(e, 'wait-start')).ms += 100
      },
    ],
    [
      'reforge missing auto timer registration',
      'automaticWaits: runtime consumption lacks live actual timer',
      (r) => {
        remove(
          r.causes,
          r.causes.find((e) => automatic(e, 'wait-start')),
        )
      },
    ],
    [
      'reforge take consumed remaining time',
      'automaticTake: pause lost remaining time',
      (r) => {
        const pause = r.causes.find((e) => automatic(e, 'wait-pause') && e.remainingMs > 0)
        assert(pause, 'counter requires a paused automatic timer with time remaining')
        pause.remainingMs = 0
      },
    ],
    [
      'reforge missing restore-boundary timer',
      'automaticWaits: runtime consumption lacks live actual timer',
      (r) => {
        const end = r.causes.find((e) => automatic(e, 'wait-end'))
        remove(
          r.initialCauses,
          r.initialCauses.find((e) => e.phase === 'wait-start' && e.waitId === end.waitId),
        )
      },
    ],
    [
      'reforge wrong terminal cursor',
      'bindings: terminal author successor differs',
      (r) => {
        settled(r, 'e56', 'interactive').cursor = { kind: 'stage', stage: 'wrong' }
      },
    ],
    [
      'reforge terminal belongs to another scene visit',
      'bindings: terminal scene visit changed',
      (r) => {
        settled(r, 'e47', 'interactive').sceneVisit++
      },
    ],
    [
      'reforge missing portrait completion',
      'dialogues: dialogue IO receipt incomplete/repeated',
      (r) => {
        remove(
          r.causes,
          r.causes.find((e) => e.phase === 'io-end' && self(e) === 'e56'),
        )
      },
    ],
    [
      'reforge portrait from another scene visit',
      'dialogues: dialogue IO scene/visit changed',
      (r) => {
        r.causes.find((e) => e.phase === 'io-start' && self(e) === 'e56').sceneVisit++
      },
    ],
    [
      'reforge missing whole authored dialogue',
      'dialogues: rendered page has no dialogue command/consumption receipt',
      (r) => {
        const cmd = r.causes.find(
          (e) => e.phase === 'command' && self(e) === 'e56' && body(e)?.kind === 'dialog',
        )
        assert(cmd, 'missing dialogue for counter')
        r.causes = r.causes.filter(
          (e) => e.occurrence?.id !== cmd.occurrence.id || e.runId !== cmd.runId,
        )
      },
    ],
    [
      'stair repeat lost an executed body command',
      'bindings: 003 楼梯演出:',
      (r) => {
        remove(
          r.causes,
          r.causes.find(
            (e) => e.phase === 'command' && self(e) === 'e47' && e.occurrence.path.length > 2,
          ),
        )
      },
    ],
  ]
}

function receipt(trace, actor, timing, phase) {
  const row = trace.causes.find(
    (e) => e.phase === phase && self(e) === actor && e.occurrence.timing === timing,
  )
  assert(row, `counter requires ${actor}/${timing} ${phase}`)
  return row
}

function settled(trace, actor, timing) {
  return receipt(trace, actor, timing, 'stage-settled')
}

function terminalCounters() {
  const cases = []
  // A final wait requires successful completion by its first eligible paint.
  // The other finite runs are checked by the script execution model.
  for (const [actor, timing, endsInWait] of [
    ['e47', 'interactive', true],
    ['e56', 'interactive', true],
    ['e19', 'interactive', false],
    ['e62', 'interactive', false],
    ['e56', 'auto', false],
  ]) {
    const label = `${actor}/${timing}`
    const end = (r) => receipt(r, actor, timing, 'run-ended')
    const missedWait = 'bindings: terminal flow did not finish before first draw'
    cases.push(
      [
        `${label} stopped terminal`,
        endsInWait
          ? 'bindings: terminal activation stopped or lost ownership'
          : 'bindings: terminal decision differs from ownership evidence',
        (r) => {
          settled(r, actor, timing).decision = 'stop'
        },
      ],
      [
        `${label} missing successful end`,
        endsInWait ? missedWait : 'bindings: finite script lacks unique successful end',
        (r) => remove(r.causes, end(r)),
      ],
      [
        `${label} aborted successful end`,
        endsInWait ? missedWait : 'bindings: finite script aborted instead of completing',
        (r) => {
          end(r).aborted = true
        },
      ],
    )
  }
  return cases
}

function kitchenEndCounters() {
  const cases = []
  for (const phase of ['stage-settled', 'run-ended']) {
    const get = (r) => receipt(r, 'e19', 'interactive', phase)
    for (const [field, reason, change] of [
      [
        'occurrence',
        'end belongs to another command',
        (e) => {
          e.occurrence.id++
        },
      ],
      [
        'engine',
        'end engine changed',
        (e) => {
          e.engine = 'game'
        },
      ],
      [
        'scene',
        'end scene changed',
        (e) => {
          e.scene = 's003'
        },
      ],
      [
        'visit',
        'end scene visit changed',
        (e) => {
          e.sceneVisit++
        },
      ],
      [
        'clock',
        'end missed ready frame',
        (e) => {
          e.clock.frameId++
        },
      ],
    ])
      cases.push([`e19 ${phase} wrong ${field}`, `bindings: ${reason}`, (r) => change(get(r))])
    const missing = phase === 'run-ended' ? 'successful end' : 'terminal receipt'
    cases.push([
      `e19 duplicated ${phase}`,
      `bindings: finite script lacks unique ${missing}`,
      (r) => {
        const row = get(r)
        r.causes.splice(r.causes.indexOf(row), 0, structuredClone(row))
      },
    ])
  }
  cases.push([
    'e19 successful end after its first available draw',
    'bindings: finite script did not finish before first available draw',
    (r) => {
      const end = receipt(r, 'e19', 'interactive', 'run-ended')
      end.order = r.worldRenders.find((e) => e.order > end.order).order + 1
    },
  ])
  return cases
}

/** A broken mutation or comparator exception is not a rejected obligation. */
function counterexample(game, reforge, engine, [name, reason, mutate]) {
  const pair = { game: structuredClone(game), reforge: structuredClone(reforge) }
  mutate(pair[engine])
  const result = compareNpcStateTraces(pair.game, pair.reforge, '003')
  const errors = result.kitchenTiming.errors
  assert(
    errors.some((error) => error.startsWith(reason)),
    `${name}: expected ${reason}, got ${errors.map((e) => e.slice(0, 125)).join(', ')}`,
  )
  assert(result.findings.length, `no top-level finding for ${name}`)
  return {
    name,
    status: 'rejected',
    errors: [...errors, ...result.findings.map((e) => `${e.id ?? ''}:${e.field ?? e.type}`)],
  }
}

function kitchenCounterexamples(game, reforge) {
  assert.deepEqual(
    compareNpcStateTraces(game, reforge, '003').findings,
    [],
    'counterexamples require a passing real baseline',
  )
  return [
    ...evidenceCounterexamples(game, reforge, '003'),
    ...gameCounters().map((item) => counterexample(game, reforge, 'game', item)),
    ...[...reforgeCounters(), ...terminalCounters(), ...kitchenEndCounters()].map((item) =>
      counterexample(game, reforge, 'reforge', item),
    ),
  ]
}

if (isDirectCommand(import.meta.url)) {
  const args = process.argv.slice(2)
  assert.equal(
    args.length,
    3,
    'usage: kitchen-counterexamples.mjs GAME_REPORT REFORGE_REPORT OUTPUT_JSON',
  )
  const [game, reforge] = await Promise.all(args.slice(0, 2).map(readNpcTrace))
  const recordings = [game, reforge]
  const inputs = recordings.map(({ report, reportSha256, artifactBinding }, index) => {
    const engine = ['game', 'reforge'][index]
    assert.equal(report.engine, engine, '003 counterexample engine order changed')
    assert.equal(report.fragment, '003', 'expected kitchen fragment')
    assert.equal(report.status, 'passed', `003 requires a passed ${engine} report`)
    assert.equal(artifactBinding.status, 'verified', 'kitchen trace requires a digest and size')
    // Bind the bytes read with the trace, even if a path changes while the variants run.
    return { path: args[index], sha256: reportSha256 }
  })
  const results = kitchenCounterexamples(game.trace, reforge.trace)
  const report = { status: 'passed', inputs, results }
  await writeFile(args[2], `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' })
  console.log(
    `003 real-trace counterexamples: ${results.length}/${results.length} rejected; ${args[2]}`,
  )
}
