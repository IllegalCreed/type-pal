import { type RuntimeCommand, resolveAuthorDialogueTree } from '@type-pal/content'
import { expect, test } from 'vitest'
import { jinyuanForeground } from './__tests__/pal-auto-cases.js'
import { actors, autos, digest, observe, shared } from './__tests__/pal-auto-trace.js'
import { palAuthorScenes as scenes } from './pal-scene-fixture.js'
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }
import { compileRuntimeScriptFlow } from './runtime-script-compiler.js'
import { RuntimeScriptRunner, type ScriptRuntimeHost } from './runtime-script-runner.js'

test('the Yangzhou defeat trigger stages the scene before loading the new party', async () => {
  const target = { scene: 's093', entity: 'e1759' }
  const thief = scenes
    .find(({ id }) => id === target.scene)
    ?.entities.find(({ id }) => id === target.entity)
  const page = thief?.pages?.find(({ id }) => id === thief.initialPage)
  const trigger = page?.trigger && thief?.behaviors?.trigger?.[page.trigger]
  if (!thief || !trigger) throw new Error('missing Yangzhou thief touch trigger')
  expect(Object.keys(thief.behaviors?.trigger ?? {})).toEqual(['default'])
  expect(thief.behaviors?.auto ?? {}).toEqual({})

  const trace: RuntimeCommand[] = []
  const unexpected = (): never => {
    throw new Error('unexpected host action in the Yangzhou defeat trigger')
  }
  const host: ScriptRuntimeHost = {
    execute(command) {
      if (command.kind !== 'dialog' && command.kind !== 'clearDialog') trace.push(command)
    },
    async startBattle(request) {
      trace.push({ kind: 'startBattle', ...request })
      return 'defeat'
    },
    async wait(ms) {
      trace.push({ kind: 'wait', ms })
    },
    evalCondition: unexpected,
    confirm: unexpected,
    teleportOut: unexpected,
    waitWorldTick: unexpected,
    yieldMacroTask: async () => {},
  }
  const flow = compileRuntimeScriptFlow(resolveAuthorDialogueTree(trigger.flow, actors), {
    canonicalContentDigest: digest,
    timing: 'interactive',
  })
  await new RuntimeScriptRunner(host, new AbortController().signal, shared).runFlow(flow, {
    self: target,
    cursorController: { reachSafePoint: () => 'continue' },
  })

  // The party reload can suspend the trigger, so the first returning frame needs these poses first.
  expect(trace).toEqual([
    { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
    { kind: 'startBattle', enemyTeamId: 'team-29', fieldId: 24, boss: true },
    { kind: 'setEntityState', target: { scene: 's093', entity: 'e1758' }, state: 0 },
    { kind: 'teleportParty', pos: { col: 57, row: 8, height: 0 } },
    { kind: 'nudgeEntity', target, dx: -32, dy: -16 },
    { kind: 'setEntityFacing', target, facing: 'right' },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'setParty', members: ['lin-yueru', 'li-xiaoyao'] },
    { kind: 'wait', ms: 60 },
    { kind: 'setEntityLayer', target, layer: 13 },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityFacing', target, facing: 'down' },
    { kind: 'setEntityFrame', target, frame: 12 },
    { kind: 'playSound', asset: 'sound.pal.201' },
    ...Array.from({ length: 12 }, () => [
      { kind: 'wait', ms: 100 },
      { kind: 'nudgeEntity', target, dx: -6, dy: -12 },
    ]).flat(),
    { kind: 'setEntityState', target, state: 0 },
    { kind: 'moveParty', speed: 'run', to: { col: 55, row: 8, height: 0 } },
    { kind: 'setPartyFacing', facing: 'right' },
  ])
})

// L_6781 and L_6846 hand the cup and the farewell to the foreground.
// Keep the old save keys accounted for, and check the effects in their new owner.
test('raises the cup once and completes both halves of the farewell inside the room entry', async () => {
  for (const key of jinyuanForeground) {
    expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(4)
    expect(autos.has(key)).toBe(false)
  }
  const room = scenes.find((s) => s.id === 's026')
  const hook = room?.hooks?.onEnter?.variants['legacy-001']
  if (!hook) throw new Error('missing L_6781')
  const cup = { scene: 's026', entity: 'e505' }
  const guest = { scene: 's026', entity: 'e509' }
  expect(hook.flow.stages[0]?.entry?.prepare).toContainEqual({
    kind: 'setEntityState',
    target: cup,
    state: 1,
  })
  const { trace } = await observe(resolveAuthorDialogueTree(hook.flow, actors), {
    onEnter: true,
    effects: 180,
    timing: 'interactive',
    seed: 1,
    environment: false,
  })
  const drinks = trace.filter(
    ({ command: c }) =>
      c && 'target' in c && c.target !== 'self' && c.target?.entity === cup.entity,
  )
  // The host advances authored waits only. The first exchange starts at
  // 200 + 300, then three one-beat pauses separate the remaining toasts.
  expect(drinks).toEqual([
    { at: 200, command: { kind: 'setEntityFrame', target: cup, frame: 1 } },
    { at: 800, command: { kind: 'setEntityState', target: cup, state: 0 } },
  ])
  const farewell = trace.filter(
    ({ command: c }) =>
      c && 'target' in c && c.target !== 'self' && c.target?.entity === guest.entity,
  )
  const turn = (at: number, facing: string) => ({
    at,
    command: { kind: 'setEntityFacing', target: guest, facing },
  })
  const leave = (start: number, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const at = start + 200 * i
      return [
        { at, command: { kind: 'nudgeEntity', target: guest, dx: -4, dy: 2 } },
        { at, command: { kind: 'animEntity', target: guest } },
      ]
    }).flat()
  // The odd-tick L_6942 walk starts one beat after activation. At the door
  // Liu faces Li (up) before speaking. Key dwell is excluded from this clock.
  expect(farewell).toEqual([
    { at: 900, command: { kind: 'setEntityState', target: guest, state: 2 } },
    turn(1100, 'down'),
    ...leave(1100, 12),
    turn(3500, 'right'),
    turn(3600, 'up'),
    turn(3900, 'right'),
    turn(4000, 'down'),
    ...leave(4200, 4),
    { at: 4900, command: { kind: 'setEntityState', target: guest, state: 0 } },
  ])
  expect(trace.filter((row) => row.at === 3600)).toEqual([
    turn(3600, 'up'),
    {
      at: 3600,
      command: {
        kind: 'dialog',
        cue: {
          speaker: 'spk.刘晋元',
          portrait: { asset: 'portrait.pal.040', side: 'left' },
          rows: [{ text: 'dlg.2493' }],
          slot: 'top',
        },
      },
    },
    { at: 3600, command: { kind: 'clearDialog' } },
  ])
  expect(trace.filter((row) => row.command?.kind === 'nudgeParty')).toEqual(
    Array.from({ length: 12 }, (_, i) => ({
      at: 1400 + 100 * i,
      command: { kind: 'nudgeParty', dx: 4, dy: 2 },
    })),
  )
})
