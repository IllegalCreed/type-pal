import { type EntityAddress, emptyWorldScriptState } from '@type-pal/content'
import { expect, test } from 'vitest'
import native from './__tests__/pal-deer-trap-ticks.json' with { type: 'json' }
import { makeTestWorld } from './__tests__/party-inventory-fixture.js'
import { areEntityPositionsNear } from './entity-proximity.js'
import { palReferences, palScene } from './pal-scene-fixture.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

for (const evidence of native.runs)
  test(`鹿茸陷阱初近${evidence.initialNear}与真实P1 check/call/hide边界一致且只捕获一次`, async () => {
    const definition = palScene('s048')
    const trap = definition.entities.find((entity) => entity.id === 'e797')
    if (!trap) throw new Error('missing trap')
    const origin = trap.pos
    const positions = new Map([
      ['e797', { ...origin }],
      ['e796', { ...origin, col: origin.col + (evidence.initialNear ? 0 : 4) }],
    ])
    const world = { ...makeTestWorld(), script: emptyWorldScriptState() }
    const controller = new AbortController()
    let time = 0
    const effects: { at: number; command: RuntimeLeafCommand }[] = []
    const waits: { at: number; poll: boolean }[] = []
    function advanceTime(ms: number) {
      time += ms
      if (!evidence.initialNear && time === evidence.nearAt) {
        expect(effects.every((e) => e.command.kind === 'wait')).toBe(true)
        positions.set('e796', { ...origin })
      }
    }
    const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, '9'.repeat(64), {
      lifecycleReferences: palReferences,
      currentSceneId: () => definition.id,
      currentSceneSessionId: () => `trap-${evidence.initialNear}`,
      scene: palScene,
      gameplayNow: () => time,
      executeEffect(command, context) {
        effects.push({ at: time, command })
        if (command.kind === 'wait') {
          waits.push({ at: time, poll: context.pollWorldPosition === true })
          advanceTime(command.ms)
        }
      },
      query: {
        hasItem: () => true,
        ownsItem: () => true,
        itemEquipped: () => true,
        money: () => 0,
        inParty: () => false,
        allFullHp: () => true,
        entityInScene: () => true,
        facingEntity: () => true,
        entitiesNear(from: EntityAddress, to: EntityAddress, range: number) {
          if (from.scene !== definition.id || to.scene !== definition.id) return false
          return areEntityPositionsNear(positions.get(from.entity), positions.get(to.entity), range)
        },
      },
      wait: async (ms) => advanceTime(ms),
      waitWorldTick: async () => {
        time += 100
      },
      yieldMacroTask: async () => {},
      confirm: async () => true,
      startBattle: async () => 'victory',
      teleportOut: async () => false,
    })
    expect(
      await runtime.runEntityBehavior(definition, 'e797', 'auto', { signal: controller.signal }),
    ).toBe(true)
    const nativeCapture = evidence.trace.find((row) => row.deerTrigger === 'L_10433')
    const nativeHide = evidence.trace.find((row) => row.trapState === 0)
    if (!nativeCapture) throw new Error('missing capture tick')
    // Only the pre-contact queries share the world clock. Both the capture
    // and the trap's disappearance retain a full beat of their own.
    expect(waits).toEqual(
      evidence.trace
        .filter((row) => row.trapState !== 0)
        .map(({ at }) => ({
          at,
          poll: at < evidence.nearAt,
        })),
    )
    expect(nativeCapture).toMatchObject({
      at: evidence.nearAt + 100,
      deerFrame: 16,
      deerActivation: 1,
      sounds: [14],
    })
    const deer = { scene: 's048', entity: 'e796' }
    expect(effects.map((e) => e.command)).toEqual(
      expect.arrayContaining([
        { kind: 'setEntityFrame', target: deer, frame: nativeCapture.deerFrame },
        {
          kind: 'setEntityTriggerActivation',
          target: deer,
          selection: {
            kind: 'use',
            value: { on: 'interact', range: nativeCapture.deerActivation },
          },
        },
      ]),
    )
    expect(world.script.entityState.s048?.e797).toBe(0)
    expect(nativeHide?.at).toBe(evidence.nearAt + 200)
    for (const row of evidence.trace) {
      let deerFrame = 0,
        trapState = 1
      for (const { at, command } of effects) {
        if (at > row.at) break
        if (
          command.kind === 'setEntityFrame' &&
          command.target !== 'self' &&
          command.target.entity === 'e796'
        )
          deerFrame = command.frame
        if (command.kind === 'setEntityState' && command.target.entity === 'e797')
          trapState = command.state
      }
      expect([deerFrame, trapState]).toEqual([row.deerFrame, row.trapState])
    }
    expect(
      effects
        .filter((effect) => effect.command.kind !== 'wait')
        .map((effect) => [effect.at, effect.command.kind]),
    ).toEqual([
      [nativeCapture.at, 'selectEntityBehavior'],
      [nativeCapture.at, 'selectEntityBehavior'],
      [nativeCapture.at, 'setEntityTriggerActivation'],
      [nativeCapture.at, 'setEntityFacing'],
      [nativeCapture.at, 'setEntityFrame'],
      [nativeCapture.at, 'playSound'],
      [nativeCapture.at, 'selectEntityPage'],
      [nativeHide?.at, 'setEntityState'],
    ])
    expect(
      effects
        .filter((effect) => effect.command.kind === 'playSound')
        .map((effect) => effect.command),
    ).toEqual([{ kind: 'playSound', asset: 'sound.pal.014' }])
    expect(world.script.behaviors.entities?.s048?.e796?.trigger?.selection).toBeUndefined()
    expect(world.script.behaviors.entities?.s048?.e796?.page).toBe('caught')
    expect(world.script.behaviors.entities?.s048?.e797?.auto?.cursor?.at).toEqual({
      kind: 'completed',
    })
    expect(
      await runtime.runEntityBehavior(definition, 'e797', 'auto', { signal: controller.signal }),
    ).toBe(false)
  })
