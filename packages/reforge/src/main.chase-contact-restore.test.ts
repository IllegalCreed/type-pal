// @vitest-environment jsdom

import type { AuthorCommand, AuthorScriptFlow } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import {
  bootSaveScenario,
  npc,
  pauseSwitch,
  reloadQuickSlot,
  saveFirstManualSlot,
  target,
} from './__tests__/runtime-shell/automatic-save.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import {
  hostileEncounterClaimed,
  pendingChase,
} from './__tests__/runtime-shell/motion-observation.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { saveInFlight } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'

interface ContactScenario {
  mode: string
  shared: boolean
  between?: boolean
  interruption?: { kind: 'hideEntity' | 'suspendEntity'; entity: 'owner' | 'npc' }
}
const contactCases: ContactScenario[] = [
  { mode: 'self', shared: false },
  {
    mode: 'shared-suspended-owner',
    shared: true,
    interruption: { kind: 'suspendEntity', entity: 'owner' },
  },
  { mode: 'between-chase-leaves', shared: false, between: true },
  { mode: 'self-hidden-owner', shared: false, interruption: { kind: 'hideEntity', entity: 'npc' } },
  {
    mode: 'shared-hidden-target',
    shared: true,
    interruption: { kind: 'hideEntity', entity: 'npc' },
  },
]

function contactScene({ shared, between, interruption }: ContactScenario) {
  const first = shellScene('a')
  const owner = { scene: 'a', entity: shared ? 'owner' : 'npc' }
  const flow: AuthorScriptFlow = {
    kind: 'stages',
    initial: 'first',
    stages: [
      {
        id: 'first',
        body: [
          shared
            ? { kind: 'callScript', script: 'chase-target', self: target }
            : { kind: 'chasePlayer', range: 8, speed: 1 },
          ...(between
            ? ([{ kind: 'wait', ms: 1000 }, { kind: 'chasePlayer' }] satisfies AuthorCommand[])
            : []),
          { kind: 'giveMoney', delta: 7 },
        ],
        next: { kind: 'complete' },
      },
    ],
  }
  const behavior = {
    pages: [
      {
        id: 'normal',
        label: 'Normal',
        auto: 'chase',
        ...(between
          ? { trigger: 'greet', triggerActivation: { on: 'interact' as const, range: 1 } }
          : {}),
      },
    ],
    initialPage: 'normal',
    behaviors: {
      auto: { chase: { label: 'Authored chase', order: 0, flow } },
      ...(between
        ? {
            trigger: {
              greet: {
                label: 'Authored contact',
                order: 0,
                flow: {
                  kind: 'stages' as const,
                  initial: 'first',
                  stages: [
                    {
                      id: 'first',
                      body: [
                        { kind: 'giveMoney', delta: 5 },
                        { kind: 'setEntityPos', target, pos: { col: 7, row: 7, height: 0 } },
                      ] satisfies AuthorCommand[],
                    },
                  ],
                },
              },
            },
          }
        : {}),
    },
  }
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: 3.25, row: 2, height: 0 },
      hostile: {
        enemyTeamId: 'encounter',
        onVictory: { kind: 'remain' },
        onPlayerFlee: { kind: 'remain' },
      },
      ...(!shared ? behavior : {}),
    },
  ]
  if (shared)
    first.entities.push({
      id: 'owner',
      sprite: 'walker',
      pos: { col: 8, row: 8, height: 0 },
      ...behavior,
    })

  if (interruption)
    first.entities.push(pauseSwitch({ scene: 'a', entity: interruption.entity }, interruption.kind))
  return { first, owner }
}

test.each(
  contactCases,
)('F9 preserves $mode chase eligibility and the saved contact claim', async (options) => {
  const { first, owner } = contactScene(options)
  const { shared, between, interruption } = options
  const hidden = interruption?.kind === 'hideEntity'
  const paused = interruption?.entity
  const { host, assertInputUnchanged } = await bootSaveScenario({
    first,
    sharedScripts: {
      'chase-target': {
        name: 'Chase target',
        description: '',
        self: 'required',
        body: [{ kind: 'chasePlayer', range: 8, speed: 1 }],
      },
    },
  })
  await vi.waitFor(() => expect(pendingChase()).toEqual(['npc']), { interval: 1 })
  await host.frame(100)
  expect(npc().pos).toEqual({ col: 2.25, row: 2, height: 0 })
  if (between)
    await advance(
      host,
      () =>
        state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames[0]?.index ===
        1,
    )
  if (paused) {
    await key(host, 'Enter', 1)
    await vi.waitFor(
      () =>
        expect(state().world.entityLifecycles?.a?.[paused]?.phase).toBe(
          hidden ? 'despawned' : 'suspended',
        ),
      { interval: 1 },
    )
    expect(state().script.running).toBe(false)
  }
  const { store, saved } = await saveInFlight(host)
  expect(
    saved.world.script?.behaviors.entities?.a?.[owner.entity]?.auto?.cursor?.resume?.frames,
  ).toEqual(
    between
      ? [{ index: 1 }]
      : [
          ...(shared ? [{ index: 0 }] : []),
          { index: 0, control: { kind: 'leaf', command: 'chasePlayer', phase: 'continuation' } },
        ],
  )
  expect(pendingChase()).toEqual(hidden ? [] : ['npc'])
  expect(state().renderDebug.inBattle).toBe(false)
  expect(saved.sceneRuntime.a?.chaseClaims).toEqual(
    hidden ? [] : [{ owner, target, behavior: 'chase' }],
  )

  await reloadQuickSlot(host)
  if (hidden && paused) {
    // 重新写槽，以第二次实际提交的现场核对离场目标是否无故恢复接触。
    const afterLoad = pendingChase()
    await key(host, 'F5', 1)
    await vi.waitFor(
      async () =>
        expect((await store.listMeta()).find((entry) => entry.slotId === 'quick')?.savedTimes).toBe(
          2,
        ),
      { interval: 1 },
    )
    const resaved = await store.getPayload('quick')
    expect(resaved?.sceneRuntime.a?.chaseClaims).toEqual([])
    expect(afterLoad).toEqual([])
    expect(resaved?.world.script?.behaviors.entities?.a?.[owner.entity]?.auto?.cursor).toEqual(
      saved.world.script?.behaviors.entities?.a?.[owner.entity]?.auto?.cursor,
    )
    expect(state().world.entityLifecycles?.a?.[paused]?.phase).toBe('despawned')
    expect(state().world.money).toBe(50)
    expect(state().world.script?.behaviors.entities?.a?.[owner.entity]?.auto?.cursor?.at).toEqual(
      saved.world.script?.behaviors.entities?.a?.[owner.entity]?.auto?.cursor?.at,
    )
    await key(host, 'Enter', 1)
    await advance(host, () => state().world.money === 57)
    expect(npc().hidden).not.toBe(true)
    expect(state().renderDebug.inBattle).toBe(false)
    expect(state().world.script?.behaviors.entities?.a?.[owner.entity]?.auto?.cursor?.at).toEqual({
      kind: 'completed',
    })
    assertInputUnchanged()
    return
  }
  expect(pendingChase()).toEqual(['npc'])
  await host.frame(100)
  await drain()
  await host.settleIO()
  expect(state().world.money).toBe(50)
  expect(hostileEncounterClaimed()).toBe(false)
  expect(state().renderDebug.inBattle).toBe(false)
  if (interruption) await key(host, 'Enter', 1)
  await advance(host, () => state().world.money === (between ? 62 : 57))
  if (between) expect(pendingChase()).toEqual([])
  assertInputUnchanged()
})

function contactWithReward(body: AuthorCommand[]) {
  const first = shellScene('a')
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: 3, row: 2, height: 0 },
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          auto: 'chase',
          trigger: 'greet',
          triggerActivation: { on: 'interact', range: 1 },
        },
      ],
      initialPage: 'normal',
      behaviors: {
        auto: {
          chase: {
            label: 'Chase once',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'first',
              stages: [
                {
                  id: 'first',
                  body,
                  next: { kind: 'complete' },
                },
              ],
            },
          },
        },
        trigger: {
          greet: {
            label: 'Greet',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'first',
              stages: [{ id: 'first', body: [{ kind: 'giveMoney', delta: 5 }] }],
            },
          },
        },
      },
    },
  ]

  return first
}
test('a completed chase-trigger interaction is saved during its pacing wait and never rewards twice after F9', async () => {
  const first = contactWithReward([{ kind: 'chasePlayer' }, { kind: 'giveMoney', delta: 7 }])
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await advance(
    host,
    () =>
      state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames[0]?.control
        ?.kind === 'leaf',
  )
  expect(state().world.money).toBe(55)
  expect(state().script.running).toBe(false)

  const { saved } = await saveInFlight(host)
  expect(saved.world.money).toBe(55)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual([
    { index: 0, control: { kind: 'leaf', command: 'chasePlayer', phase: 'done' } },
  ])

  await advance(host, () => state().world.money === 62)
  await reloadQuickSlot(host)
  expect(state().world.money).toBe(55)
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )
  expect(state().world.money).toBe(62)
  assertInputUnchanged()
})

test.each([
  { mode: 'before the first chase', between: false },
  { mode: 'between two chases', between: true },
])('manual save freezes the contact $mode and replays it exactly once after restoring', async ({
  mode,
  between,
}) => {
  const { first, owner } = between
    ? contactScene({ mode, shared: false, between })
    : {
        first: contactWithReward([
          { kind: 'wait', ms: 200 },
          { kind: 'chasePlayer' },
          { kind: 'giveMoney', delta: 7 },
        ]),
        owner: target,
      }
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await drain()
  if (between) {
    await vi.waitFor(() => expect(pendingChase()).toEqual(['npc']), { interval: 1 })
    await host.frame(100)
    expect(npc().pos).toEqual({ col: 2.25, row: 2, height: 0 })
    await advance(
      host,
      () =>
        state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames[0]?.index ===
        1,
    )
  }
  const claims = between ? [{ owner, target, behavior: 'chase' }] : []
  const frames = [{ index: between ? 1 : 0 }]
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual(
    frames,
  )
  const { store, saved } = await saveFirstManualSlot(host)
  expect(saved.world.money).toBe(50)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual(
    frames,
  )
  expect(saved.sceneRuntime.a?.chaseClaims).toEqual(claims)
  for (let layer = 0; layer < 4 && state().renderDebug.menuActive; layer++)
    await key(host, 'Escape', 1)
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )
  expect(state().world.money).toBe(62)
  // Hub remembers system, system remembers save, and the only populated browser slot is m01.
  for (const value of ['Escape', 'Enter', 'ArrowDown', 'Enter', 'Enter']) await key(host, value, 1)

  await vi.waitFor(() => expect(state().world.money).toBe(50), { interval: 1 })
  expect(state().renderDebug.menuActive).toBe(false)
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )
  expect(state().world.money).toBe(62)
  expect(await store.getPayload('m01')).toEqual(saved)
  assertInputUnchanged()
})
