import { type RuntimeCommand, resolveAuthorDialogueTree } from '@type-pal/content'
import { expect, test } from 'vitest'
import { eastRoomExit, jinyuanForeground } from './__tests__/pal-auto-cases.js'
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
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityTriggerActivation', target, selection: { kind: 'disabled' } },
    { kind: 'startBattle', enemyTeamId: 'team-29', fieldId: 24, boss: true },
    { kind: 'setEntityState', target: { scene: 's093', entity: 'e1758' }, state: 0 },
    { kind: 'teleportParty', pos: { col: 57, row: 8, height: 0 } },
    { kind: 'nudgeEntity', target, dx: -32, dy: -16 },
    { kind: 'setEntityFacing', target, facing: 'right' },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'setParty', members: ['lin-yueru', 'li-xiaoyao'] },
    { kind: 'wait', ms: 100 },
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

async function tournamentEntry(id: string) {
  const hook = scenes.find((scene) => scene.id === id)?.hooks?.onEnter?.variants.default
  if (!hook) throw new Error(`missing tournament entry ${id}`)
  const { trace } = await observe(resolveAuthorDialogueTree(hook.flow, actors), {
    onEnter: true,
    effects: 300,
    timing: 'interactive',
    seed: 1,
    environment: false,
  })
  return trace
}

test('keeps the two parts of Liu’s departure on opposite sides of Li’s call', async () => {
  const trace = await tournamentEntry('s034')
  const moves = trace.flatMap(({ at, command: c }) =>
    c?.kind === 'nudgeEntity' && c.target.entity === 'e576' ? [[at, c.dx, c.dy]] : [],
  )
  const call = trace.find(
    ({ command: c }) =>
      c?.kind === 'dialog' && c.cue.rows.some((r) => 'text' in r && r.text === 'dlg.2947'),
  )
  if (!call || !moves[0]) throw new Error('missing farewell')
  const [start] = moves[0]
  if (start === undefined) throw new Error('missing arrival')
  // L_8454 snaps across the remaining ten pixels. L_8340 and L_8342 yield four
  // beats each, then L_8346 yields twenty more after the player advances the line.
  expect(moves).toEqual([
    ...Array.from({ length: 17 }, (_, i) => [start + 100 * i, -6, -3]),
    [start + 1700, -10, -5],
    ...Array.from({ length: 14 }, (_, i) => [call.at - 700 + 200 * i, 8, 4]),
  ])
  expect(
    trace.filter(({ command: c }) => c?.kind === 'setEntityState' && c.target.entity === 'e576'),
  ).toEqual([
    {
      at: start - 100,
      command: { kind: 'setEntityState', target: { scene: 's034', entity: 'e576' }, state: 2 },
    },
    {
      at: call.at + 2000,
      command: { kind: 'setEntityState', target: { scene: 's034', entity: 'e576' }, state: 0 },
    },
  ])
})

test('stages the attendants after the greeting and hands off only the last two steps', async () => {
  // L_8449 loads the room directly. Its own reveal supersedes the source transition,
  // unlike the hall whose preceding L_8115 has already faded the stage to black.
  const entry = scenes.find(({ id }) => id === 's038')?.hooks?.onEnter?.variants.default?.flow
    .stages[0]?.entry
  expect(entry).toEqual({
    prepare: [
      { kind: 'playMusic', asset: 'music.pal.051' },
      { kind: 'teleportParty', pos: { col: 115, row: 19, height: 0 } },
      { kind: 'setPartyFacing', facing: 'right' },
    ],
    reveal: { kind: 'fade', color: 'black', outMs: 600, inMs: 600 },
  })
  const trace = await tournamentEntry('s038')
  const lines = trace.filter(({ command: c }) => c?.kind === 'dialog')
  expect(lines).toMatchObject([
    { at: 0, command: { cue: { speaker: 'spk.春兰', slot: 'top' } } },
    { at: 4100, command: { cue: { speaker: 'spk.李逍遥' } } },
  ])
  const steps = trace.filter(({ command: c }) => c?.kind === 'nudgeEntity')
  // L_9042 waits a beat. Both attendants alternate, then the second is still
  // 16 px short of the door when the player regains control at L_8482.
  expect(steps).toEqual(
    Array.from({ length: 40 }, (_, i) => ({
      at: 100 * (i + 1),
      command: {
        kind: 'nudgeEntity',
        target: { scene: 's038', entity: i % 2 ? 'e624' : 'e623' },
        dx: -8,
        dy: 4,
      },
    })),
  )
  const target = { scene: 's038', entity: 'e624' }
  expect(trace.at(-1)).toEqual({
    at: 4100,
    command: {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'leave-room' },
    },
  })
  const tail = autos.get(eastRoomExit)
  if (!tail) throw new Error('missing door exit')
  const result = await observe(tail, { seed: 1, environment: false })
  expect(
    result.trace.filter(
      ({ command: c }) => c?.kind === 'nudgeEntity' || c?.kind === 'setEntityState',
    ),
  ).toEqual([
    { at: 100, command: { kind: 'nudgeEntity', target, dx: -8, dy: 4 } },
    { at: 300, command: { kind: 'nudgeEntity', target, dx: -8, dy: 4 } },
    { at: 400, command: { kind: 'setEntityState', target, state: 0 } },
  ])
  expect(result.cursor?.kind).toBe('completed')
})

test('the Lin residence alarm clears Dongmei’s call before her sixteen-step entrance', async () => {
  const owner = scenes.find((s) => s.id === 's034')?.entities.find((e) => e.id === 'e573')
  const flow = owner?.behaviors?.trigger?.['legacy-001']?.flow
  if (!flow) throw new Error('missing L_8656 front hall trigger')
  const { trace } = await observe(resolveAuthorDialogueTree(flow, actors), {
    effects: 180,
    timing: 'interactive',
    seed: 1,
    environment: false,
  })
  const target = { scene: 's034', entity: 'e581' }
  const address = (id: number) =>
    trace.findIndex(({ command: c }) => {
      const row = c?.kind === 'dialog' ? c.cue.rows[0] : undefined
      return !!row && 'text' in row && row.text === `dlg.${id}`
    })
  const call = address(3135)
  const reply = address(3137)
  expect(call).toBeGreaterThan(0)
  expect(reply).toBeGreaterThan(call)
  const start = trace[call]?.at
  if (start === undefined) throw new Error('missing Dongmei call')
  expect(trace.slice(call + 1, reply)).toEqual([
    { at: start, command: { kind: 'clearDialog' } },
    ...Array.from({ length: 16 }, (_, i) => {
      const at = start + (i + 1) * 100
      return [
        ...(i === 8 ? [{ at, command: { kind: 'setEntityFacing', target, facing: 'up' } }] : []),
        { at, command: { kind: 'nudgeEntity', target, dx: 6, dy: i < 8 ? 3 : -3 } },
        { at, command: { kind: 'animEntity', target } },
        ...(i === 5 ? [{ at, command: { kind: 'setPartyFacing', facing: 'down' } }] : []),
      ]
    }).flat(),
  ])
  expect(trace[reply]?.at).toBe(start + 1600)
  expect(trace.slice(address(3145) + 1).map((row) => row.command)).toEqual([
    { kind: 'clearDialog' },
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's034', entity: 'e575' },
      channel: 'auto',
      selection: { kind: 'use', value: 'legacy-001' },
    },
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'stand-aside' },
    },
    { kind: 'playMusic', asset: 'music.pal.034' },
  ])
})
