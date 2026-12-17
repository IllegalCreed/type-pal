import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import vm from 'node:vm'
import { validateBattleTrace } from './battle-trace-contract.mjs'
import {
  assertRejection,
  battleState,
  medicineOracle,
  random,
  recordMedicineBattle,
  traceSandbox,
  useMedicine,
} from './battle-trace-fixture.mjs'
import { installBattleTraceObserver } from './battle-trace-observer.mjs'
import { createEvidenceRecorder } from './evidence-recorder.mjs'

describe('battle evidence observer', () => {
  test('the browser serialization installs the shared recorder and returns detached sealed facts', () => {
    const page = traceSandbox('reforge', 'medicine-then-victory')
    const observer = page.__battleEvidence
    assert(Object.isFrozen(observer))
    observer.start(battleState(50, 30, 2), 'start')
    observer.random(0.2, 'random')
    observer.terminal({
      result: 'victory',
      settlementCount: 1,
      after: battleState(125, 0, 1, 1, 13),
      source: 'terminal',
    })
    const first = observer.read()
    first.start.state.players[0].hp = 0
    assert.equal(observer.read().start.state.players[0].hp, 50)
    assert.equal(first.randomDraws[0].index, 0)
    assert.deepEqual(
      [first.start.order, first.randomDraws[0].order, first.terminal.order],
      [0, 1, 2],
    )
    observer.command({ ...useMedicine, source: 'late-command' })
    assert.match(observer.read().errors[0], /sealed/)
    assert.equal(observer.read().commands.length, 0)
    assert.equal(page.__battleTraceContext, undefined)
  })

  test('the shared byte budget reports overflow instead of passing a truncated recording', () => {
    const page = {
      performance,
      structuredClone,
      TextEncoder,
      context: { scenarioId: 'medicine-then-victory', runId: 'bounded', engine: 'game', random },
    }
    // Both functions must run inside the page. The recorder also installs a sprite hook.
    vm.runInNewContext(
      `(${installBattleTraceObserver})(context, options => (${createEvidenceRecorder})({ ...options, budgets: { events: 1 } }))`,
      page,
    )
    page.__battleEvidence.start(battleState(50, 30, 2), 'start')
    const trace = page.__battleEvidence.read()
    assert.equal(trace.overflow, true)
    const verdict = validateBattleTrace(trace, medicineOracle())
    assertRejection(verdict, 'integrity', 'collector-integrity')
  })

  test('records enemy hit brightness from the completed draw even when the sprite pose stays fixed', () => {
    for (const [engine, colorField] of [
      ['game', 'iColorShift'],
      ['reforge', 'colorShift'],
    ]) {
      const observer = traceSandbox(engine, 'medicine-then-victory', {
        observeEnemyColorShift: true,
      }).__battleEvidence
      observer.start(battleState(50, 30, 2), 'battle:start')
      for (const [beat, shift] of [0, 6, 0].entries()) {
        observer.beginFrame('battle:render', { clockMs: beat * 40 })
        const draw = { x: 100, y: 110, [colorField]: shift }
        observer.labelFighter(draw, 'enemy', 0, false, 2)
        observer.fighterDrawn(draw)
        const undrawn = { ...draw, [colorField]: 9 }
        observer.labelFighter(undrawn, 'enemy', 1, false, 2)
        observer.endFrame()
      }
      assert.deepEqual(
        observer
          .read()
          .presentations.map(({ payload }) =>
            payload.enemies.map(({ slot, colorShift }) => [slot, colorShift]),
          ),
        [[[0, 0]], [[0, 6]], [[0, 0]]],
      )
    }
  })

  test('callers cannot replace recording identity or omit a fact source', () => {
    const { observer } = recordMedicineBattle()
    const fresh = traceSandbox('game', 'medicine-then-victory').__battleEvidence
    fresh.start(battleState(50, 30, 2), 'start')
    fresh.command({ ...useMedicine, engine: 'reforge', source: 'commit' })
    fresh.presentation({ kind: 'draw' })
    assert.equal(fresh.read().engine, 'game')
    assert.equal(fresh.read().commands.length, 0)
    assert.equal(fresh.read().presentations.length, 0)
    assert.match(fresh.read().errors.join('\n'), /cannot replace evidence engine/)
    assert.match(fresh.read().errors.join('\n'), /source is required/)
    assert.equal(observer.read().errors.length, 0)
  })
})

test('dream-snake observations distinguish frozen target draws from the source endpoint', () => {
  const observer = traceSandbox('reforge', 'dream-snake', {
    observePlayerAppearance: true,
  }).__battleEvidence
  observer.start({}, 'start')
  const old = { x: 190, y: 172, frame: 5, colorShift: 10, sprite: { frames: [{}] } }
  const target = { x: 200, y: 176, colorShift: 0 }
  const player = (draw, appearance, frameIndex) => {
    observer.labelFighter(draw, 'player', 0, false, undefined, appearance)
    observer.fighterDrawn(draw, frameIndex)
  }
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 0 })
  player(old, 'player-fighter-1', 0)
  observer.endFrame()
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 16 })
  player(target, 'player-fighter-5', 5)
  observer.appearanceTransitionDrawn(1, 72, 0, old, 'player-fighter-1')
  observer.endFrame()
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 32 })
  observer.appearanceTransitionDrawn(2, 72, 0, old, 'player-fighter-1')
  observer.endFrame()
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 48 })
  player(target, 'player-fighter-5', 1)
  observer.endFrame()
  const { presentations, errors } = observer.read()
  assert.deepEqual(errors, [])
  assert.deepEqual(
    presentations.map(({ payload }) => [
      payload.players[0].appearance,
      payload.players[0].frameIndex,
      payload.appearanceTransition?.step,
    ]),
    [
      ['player-fighter-1', 0, undefined],
      ['player-fighter-5', 5, 1],
      ['player-fighter-5', 5, 2],
      ['player-fighter-5', 1, undefined],
    ],
  )
  assert.deepEqual(presentations[2].payload.appearanceTransition.source, {
    slot: 0,
    x: 190,
    y: 172,
    appearance: 'player-fighter-1',
    frameIndex: 0,
    colorShift: 10,
  })
})
