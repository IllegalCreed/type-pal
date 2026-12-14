import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { repoRoot } from './browser-journey.mjs'
import { createEvidenceRecorder, evidenceObserverScript } from './evidence-recorder.mjs'
import { assertMealAttendantReturn } from './meal-contract.mjs'
import { installMealObserver } from './meal-observer.mjs'
import { instrumentMealTrace } from './meal-trace-plugin.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('004 complete return uses terminal plus actual draw events, retaining all eight steps and frames', async () => {
  for (const engine of ['game', 'reforge']) {
    const host = {},
      causes = []
    let emit,
      timeout,
      cleared = 0,
      settled = false
    new Function(
      'globalThis',
      'causal',
      'recorder',
      'setTimeout',
      'clearTimeout',
      `(${installMealObserver})(causal, recorder)`,
    )(
      host,
      ({ append }) => {
        emit = (value) =>
          append(causes, { kind: 'cause', engine, scene: 's001', sceneVisit: 1, ...value }, 100)
        return { read: () => structuredClone(causes), clock: () => null }
      },
      createEvidenceRecorder,
      (callback) => {
        timeout = callback
        return 1
      },
      () => cleared++,
    )
    const point = (col) => (engine === 'game' ? [(col - 24) * 16, (col + 24) * 8] : [col, 24, 0])
    const actor = { position: point(109), facing: 'left', visible: true, autoIp: 541 }
    const state = {
      scene: 's001',
      actors: { e26: actor },
      control: true,
      persistent: {},
      money: 0,
      inventory: [],
    }
    const draw = (frame) => {
      state.renderEvidence = completedWorldDraw({
        engine,
        actors: { e26: { position: actor.position, facing: 'left', frame } },
      })
      host.__mealPoint('render:world', state)
    }
    host.__mealPoint('commit:input', state)
    emit({
      phase: 'command',
      channel: 'trigger',
      occurrence: {
        command:
          engine === 'game'
            ? { opcode: 0x24, operands: [27, 541, 0] }
            : {
                command: {
                  kind: 'selectEntityBehavior',
                  target: { entity: 'e26' },
                  channel: 'auto',
                  selection: { kind: 'use', value: 'legacy-003' },
                },
              },
      },
    })
    if (engine === 'reforge')
      emit({
        phase: 'run-started',
        runId: 40,
        author: { channel: 'auto', entity: 'e26', behavior: 'legacy-003' },
      })
    const request = {
      engine,
      scene: 's001',
      id: 'e26',
      position: point(107),
      facing: 'left',
      frame: 3,
      autoIp: 543,
      behavior: 'legacy-003',
    }
    const waiting = host.__mealWaitActorRender(request).then((value) => {
      settled = true
      return value
    })
    for (let index = 0; index < 8; index++) {
      actor.position = point(109 - (index + 1) / 4)
      host.__mealPoint('commit:move', state)
      draw([4, 3, 5, 3][index % 4])
    }
    await Promise.resolve()
    assert.equal(settled, false, 'position and frame alone are not completion')
    actor.autoIp = 543
    emit(
      engine === 'game'
        ? { phase: 'auto-step', actor: 26, after: { ip: 543 } }
        : {
            phase: 'run-ended',
            runId: 40,
            aborted: false,
            resolved: true,
            occurrence: { command: { kind: 'finishStep', next: { kind: 'complete' } } },
            world: {
              script: {
                behaviors: {
                  entities: {
                    s001: {
                      e26: {
                        auto: { cursor: { behavior: 'legacy-003', at: { kind: 'completed' } } },
                      },
                    },
                  },
                },
              },
            },
          },
    )
    host.__mealPoint('commit:terminal', state)
    await Promise.resolve()
    assert.equal(settled, false, 'terminal commit is not a rendered final pose')
    draw(4)
    await Promise.resolve()
    assert.equal(settled, false, 'wrong final frame must not resolve')
    draw(3)
    const receipt = await waiting
    assert.equal(cleared, 1)
    host.__mealSetInputPhase('guest-room-exit')
    const trace = host.__readMealEvidence()
    assert.equal(assertMealAttendantReturn(trace, engine, receipt).steps, 8)
    for (const [expected, corrupt] of [
      [
        /all eight committed steps/,
        (raw) => {
          raw.events.splice(
            raw.events.findIndex((event) => event.kind === 'actor' && event.before),
            1,
          )
        },
      ],
      [
        /lost its actual walking frame/,
        (raw) => {
          raw.events.find((event) => event.kind === 'actor-render').state.frame = 0
        },
      ],
      [
        /room exit began/,
        (raw) => {
          raw.phases[0].order = receipt.order - 1
        },
      ],
      [
        /different visit/,
        (raw) => {
          raw.causes.at(-1).sceneVisit++
        },
      ],
      [
        /actual final walking-frame draw/,
        (raw) => {
          raw.events.at(-1).state.frame = 4
        },
      ],
      [
        /restored player control/,
        (raw) => {
          raw.events.find((event) => event.kind === 'control').state = false
        },
      ],
      ...(engine === 'reforge'
        ? [
            [
              /attendant must complete/,
              (raw) => {
                raw.causes.at(-1).occurrence.command = { kind: 'wait', ms: 140 }
              },
            ],
            [
              /return cursor is not completed/,
              (raw) => {
                raw.causes.at(-1).world.script.behaviors.entities.s001.e26.auto.cursor.at = {
                  kind: 'stage',
                  stage: 'routine',
                }
              },
            ],
          ]
        : []),
    ]) {
      const wrong = structuredClone(trace)
      corrupt(wrong)
      assert.throws(() => assertMealAttendantReturn(wrong, engine, receipt), expected)
    }
    assert.deepEqual(
      await host.__mealWaitActorRender(request),
      receipt,
      'late registration consumes the same actual draw',
    )
    host.__e2eSceneBoundary({ scene: 's003' })
    const stale = host.__mealWaitActorRender(request)
    timeout()
    await assert.rejects(stale, /did not complete/)
    host.__mealError('actual collector failure')
    await assert.rejects(host.__mealWaitActorRender(request), /observer failed/)
  }
})
test('004 pickup waits for the actual native cooking command, its own auto call and a later draw', async (t) => {
  const require = createRequire(new URL('../../packages/reforge/package.json', import.meta.url)),
    { createServer } = await import(require.resolve('vite')),
    cacheDir = await mkdtemp(join(tmpdir(), 'pal-pickup-return-'))
  const old = new Map()
  let server, api
  t.after(async () => {
    try {
      api?.setGlobalEvents([])
    } finally {
      for (const [key, descriptor] of old) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor)
        else delete globalThis[key]
      }
      try {
        await server?.close()
      } finally {
        await rm(cacheDir, { recursive: true, force: true })
      }
    }
  })
  server = await createServer({
    configFile: false,
    cacheDir,
    root: repoRoot,
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [
      {
        name: 'native-meal-test',
        enforce: 'pre',
        transform(source, id) {
          const file = 'packages/game/src/core/event-system.ts'
          return id.endsWith(`/${file}`)
            ? { code: instrumentMealTrace(source, file).code, map: null }
            : null
        },
      },
    ],
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    appType: 'custom',
  })
  api = await server.ssrLoadModule('/packages/game/src/core/event-system.ts')
  const { createInitialGameState } = await server.ssrLoadModule(
      '/packages/game/src/core/game-state.ts',
    ),
    original = JSON.parse(
      readFileSync(new URL('../../data/extracted/events/all.json', import.meta.url)),
    ).segments[0].commands
  for (const defect of [null, 'wrong-setter', 'missing-command', 'wrong-owner', 'stale-draw']) {
    const host = {}
    let timeout,
      settled = false
    new Function(
      'globalThis',
      'setTimeout',
      'clearTimeout',
      evidenceObserverScript(installMealObserver, createScriptCausalObserver),
    )(
      host,
      (callback) => {
        timeout = callback
        return 1
      },
      () => {},
    )
    if (defect === 'missing-command' || defect === 'wrong-owner') {
      const record = host.__openingCauseGame
      host.__openingCauseGame = (gs, phase, cursor, data) => {
        if (defect === 'missing-command' && phase === 'command') return
        record(
          gs,
          phase,
          defect === 'wrong-owner' && phase === 'auto-step' ? { ...cursor } : cursor,
          data,
        )
      }
    }
    for (const [key, value] of Object.entries(host)) {
      if (!old.has(key)) old.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
      globalThis[key] = value
    }
    const gs = createInitialGameState({ x: 640, y: 1136, facing: 'right' }),
      npc = {
        id: 19,
        x: 704,
        y: 1072,
        spriteNum: 21,
        sState: 2,
        facing: 'down',
        scriptedFrame: 0,
        nSpriteFrames: 3,
        autoCursor: { ip: 35631 },
      },
      commands = structuredClone(original)
    gs.wNumScene = 2
    gs.npcs = [npc]
    gs.allEventObjects = JSON.parse(
      readFileSync(new URL('../../data/extracted/data/event-objects.json', import.meta.url)),
    ).eventObjects.map((object) => ({
      ...object,
      facing: ['down', 'left', 'up', 'right'][object.direction],
      scriptedFrame: object.currentFrameNum,
    }))
    assert.equal(gs.allEventObjects[19].id, npc.id)
    gs.allEventObjects[19] = npc
    if (defect === 'wrong-setter') commands[35630].operands[0] = 0
    api.setGlobalEvents(commands)
    const draw = () =>
        host.__mealGame(
          gs,
          'render:world',
          completedWorldDraw({
            engine: 'game',
            actors: {
              e19: {
                position: [npc.x, npc.y],
                facing: npc.facing,
                frame: npc.facing === 'up' ? 6 : 0,
              },
            },
          }),
        ),
      tick = () => api.tickAutoScripts(gs)
    host.__mealGame(gs, 'commit:pickup')
    const marker = host.__mealSetInputPhase('pickup')
    const request = {
      engine: 'game',
      scene: 's001',
      id: 'e19',
      position: [704, 1072],
      facing: 'up',
      frame: 6,
      autoIp: 35631,
      afterOrder: marker.order,
      sourceCall: { ip: 35630, command: original[35630] },
    }
    tick()
    draw()
    assert.deepEqual(host.__readMealEvidence().errors, [], defect)
    const waiting = host.__mealWaitActorRender(request).then((value) => {
      settled = true
      return value
    })
    await Promise.resolve()
    assert.equal(settled, false, 'reset alone cannot complete the pose')
    tick()
    if (defect !== 'stale-draw') draw()
    await Promise.resolve()
    if (defect) {
      timeout()
      await assert.rejects(waiting, /did not complete/)
    } else {
      const receipt = await waiting
      assert(receipt.sourceOrder > marker.order)
      assert(receipt.terminalOrder > receipt.sourceOrder)
      assert(receipt.order > receipt.terminalOrder)
      assert.equal(npc.facing, 'up')
      assert.deepEqual(host.__readMealEvidence().errors, [])
      const cutoff = host.__mealSetInputPhase('carry-save'),
        stale = host.__mealWaitActorRender({ ...request, afterOrder: cutoff.order })
      timeout()
      await assert.rejects(stale, /did not complete/)
      const unbound = host.__mealWaitActorRender({ ...request, afterOrder: undefined })
      timeout()
      await assert.rejects(unbound, /did not complete/)
    }
  }
})
