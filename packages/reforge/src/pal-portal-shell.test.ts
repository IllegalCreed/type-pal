// @vitest-environment jsdom
import type { RuntimeCommand } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { key } from './__tests__/runtime-shell/driver.js'
import { shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { advance, installShellHost, state } from './__tests__/runtime-shell/scenarios.js'
import { palPresentationHost } from './pal-presentation-host.js'

import { palScene, palStageBody } from './pal-scene-fixture.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})

function children(body: RuntimeCommand[]): RuntimeCommand[] {
  return body.flatMap((command) => {
    if (command.kind === 'branch')
      return [command, ...children(command.then), ...children(command.else ?? [])]
    if (command.kind === 'confirm')
      return [command, ...children(command.onYes), ...children(command.onNo)]
    if (command.kind === 'loop' || command.kind === 'repeat')
      return [command, ...children(command.body)]
    return [command]
  })
}
// Destination numbers come from the original loadScene operands at each
// address. The author project numbers scenes from zero.
const cases = [
  {
    scene: 's025',
    entity: 'e492',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 6519,
    destination: 24,
    outMs: 600,
  },
  // L12565/68 change the field and position without a fade opcode.
  {
    scene: 's068',
    entity: 'e1367',
    behavior: 'default',
    stage: 'initial',
    ip: 12565,
    destination: 70,
    outMs: 0,
    landing: { col: 133, row: 98, height: 0 },
  },
  {
    scene: 's069',
    entity: 'e1370',
    behavior: 'default',
    stage: 'initial',
    ip: 12568,
    destination: 69,
    outMs: 0,
    landing: { col: 50, row: 18, height: 0 },
  },
  {
    scene: 's084',
    entity: 'e1577',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 13021,
    destination: 89,
    outMs: 600,
  },
  {
    scene: 's115',
    entity: 'e2135',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 15635,
    destination: 119,
    outMs: 600,
  },
  {
    scene: 's180',
    entity: 'e2960',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 25096,
    destination: 183,
    outMs: 600,
  },
  {
    scene: 's176',
    entity: 'e2916',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 27729,
    destination: 175,
    outMs: 600,
  },
  {
    scene: 's206',
    entity: 'e3458',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 28871,
    destination: 203,
    outMs: 600,
  },
  {
    scene: 's084',
    entity: 'e1609',
    behavior: 'default',
    stage: 'initial',
    ip: 13410,
    destination: 93,
    outMs: 600,
  },
  {
    scene: 's145',
    entity: 'e2399',
    behavior: 'default',
    stage: 'initial',
    ip: 23971,
    destination: 170,
    outMs: 1200,
  },
  {
    scene: 's179',
    entity: 'e2953',
    behavior: 'default',
    stage: 'initial',
    ip: 25955,
    destination: 187,
    outMs: 600,
  },
  {
    scene: 's186',
    entity: 'e3131',
    behavior: 'default',
    stage: 'initial',
    ip: 25960,
    destination: 180,
    outMs: 600,
  },
  {
    scene: 's186',
    entity: 'e3132',
    behavior: 'default',
    stage: 'initial',
    ip: 25965,
    destination: 193,
    outMs: 600,
  },
  {
    scene: 's192',
    entity: 'e3244',
    behavior: 'default',
    stage: 'initial',
    ip: 25970,
    destination: 187,
    outMs: 600,
  },
  {
    scene: 's186',
    entity: 'e3133',
    behavior: 'c8-ada8a05f3c2f',
    stage: 'main',
    ip: 25168,
    destination: 181,
    outMs: 600,
  },
  {
    scene: 's268',
    entity: 'e4673',
    behavior: 'c8-b3088e3c8aaf',
    stage: 'stage-1',
    ip: 34617,
    destination: 274,
    outMs: 600,
  },
  {
    scene: 's128',
    entity: 'e2245',
    behavior: 'legacy-001',
    stage: 'initial',
    ip: 19359,
    destination: 120,
    outMs: 600,
  },
  {
    scene: 's128',
    entity: 'e2245',
    behavior: 'legacy-001',
    stage: 'decision-001',
    ip: 19359,
    destination: 120,
    outMs: 600,
  },
]

const towerDreamEntry = palScene('s169').hooks?.onEnter?.variants.default?.flow.stages.find(
  ({ id }) => id === 'initial',
)?.entry
function portal(row: (typeof cases)[number]) {
  const commands = children(palStageBody(row.scene, row.entity, row.behavior, row.stage))
  const loads = commands.filter((command) => command.kind === 'loadScene')
  expect(loads).toHaveLength(1)
  const load = loads[0]!
  expect(load.scene).toBe(`s${String(row.destination - 1).padStart(3, '0')}`)
  return { load, late: commands.slice(commands.indexOf(load) + 1) }
}
test.each(cases)('$scene/$entity/$stage 位置与朝向随切场请求一起提交', (row) => {
  const { load, late } = portal(row)
  if (row.ip === 23971) {
    expect(load).toEqual({ kind: 'loadScene', scene: 's169' })
    expect(towerDreamEntry).toEqual({
      prepare: [
        { kind: 'setAmbience', ambience: 'warm' },
        { kind: 'setActorSprite', actor: 'li-xiaoyao', sprite: 'sprite-193' },
        { kind: 'setPartyFacing', facing: 'down', gesture: 12 },
        { kind: 'teleportParty', pos: { col: 111, height: 0, row: 75 } },
        // Original event-object frames at the first s169 redraw (L24714).
        { kind: 'setEntityFrame', target: { scene: 's169', entity: 'e2849' }, frame: 12 },
        { kind: 'setEntityFrame', target: { scene: 's169', entity: 'e2850' }, frame: 13 },
      ],
      reveal: { kind: 'fade', outMs: 1200, inMs: 600, color: 'black' },
    })
  } else {
    expect(load.transition).toEqual({
      kind: 'source',
      outMs: row.outMs,
      inMs: row.landing ? 0 : 600,
      color: 'black',
      evidenceId: `pal-load-scene-${row.ip}`,
    })
  }
  if (row.landing) {
    if (!load.entryId) throw new Error(`missing L${row.ip} landing`)
    expect(palScene(load.scene).entries?.[load.entryId]?.pos).toEqual(row.landing)
    expect(late).toEqual([])
  }
  expect(late.filter((command) => command.kind === 'fade' && command.dir === 'out')).toEqual([])
  expect(
    late.filter((command) => command.kind === 'teleportParty' || command.kind === 'setPartyFacing'),
  ).toEqual([])
  if (row.entity === 'e1609') {
    // L13411 seeds the trail before L13412 turns only the leader.
    // Putting the facing on loadScene would rotate the whole formation.
    expect(load.facing).toBeUndefined()
    const scene = palScene(load.scene)
    expect(load.entryId && scene.entries?.[load.entryId]?.pos).toEqual({
      col: 35,
      row: 3,
      height: 0,
    })
    const hook = scene.hooks?.onEnter
    expect(hook?.initial).toBe('default')
    const flow = hook?.variants.default?.flow
    expect(flow?.stages.find((s) => s.id === flow.initial)?.entry).toEqual({
      prepare: [{ kind: 'setPartyFacing', facing: 'right' }],
      reveal: { kind: 'fade', outMs: 600, inMs: 600 },
    })
  }
  if (row.entity === 'e3133') expect(load.pos).toEqual({ col: 158, row: 54, height: 0 })
})

test.each(
  cases,
)('$scene/$entity/$stage canonical activation produces the complete atomic load request', async (row) => {
  const run = palPresentationHost(row.scene)
  if (row.entity === 'e2245') {
    run.enter('s108')
    expect(await run.activate('e2005')).toBe(true)
    run.enter('s128')
    if (row.stage === 'decision-001') {
      run.choices.push(false)
      expect(await run.activate('e2245')).toBe(true)
      expect(run.choices).toEqual([])
      expect(run.effects.some((e) => e.command.kind === 'loadScene')).toBe(false)
      expect(run.world.money).toBe(99999)
    }
  } else if (row.behavior !== 'default') await run.install(row.entity, row.behavior)
  run.effects.length = 0
  expect(await run.activate(row.entity)).toBe(true)
  const requests = run.effects
    .map((e) => e.command)
    .filter((command) => command.kind === 'loadScene')
  expect(requests).toEqual([portal(row).load])
  if (row.entity === 'e2245') expect(run.world.money).toBe(84999)
  expect(
    run.effects.some((effect) => effect.command.kind === 'fade' && effect.command.dir === 'out'),
  ).toBe(false)
})

test('收费道士不足不会请求目标scene或source事务，真实caller及再次询价都保持失败路径', async () => {
  const run = palPresentationHost('s108')
  expect(await run.activate('e2005')).toBe(true)
  run.enter('s128')
  run.world.money = 14999
  for (let i = 0; i < 2; i++) {
    run.effects.length = 0
    expect(await run.activate('e2245')).toBe(true)
    expect(run.world.money).toBe(14999)
    expect(run.effects.some((effect) => effect.command.kind === 'loadScene')).toBe(false)
  }
})

for (const row of cases.filter((r) => r.ip === 6519 || r.ip === 23971))
  test(`${row.scene} canonical ${row.outMs}/600 profile keeps source scene until commit and fades in target`, async () => {
    const { load: source } = portal(row)
    host = await installShellHost()
    const { SupersedingFadeDriver } = await import('./fade-driver.js')
    const fades = vi.spyOn(SupersedingFadeDriver.prototype, 'begin')
    const first = shellScene('a')
    first.entities = [
      {
        id: 'portal',
        pos: { col: 2, row: 3, height: 0 },
        sprite: 'walker',
        pages: [
          {
            id: 'normal',
            label: 'Normal',
            trigger: 'go',
            triggerActivation: { on: 'interact', range: 1 },
          },
        ],
        initialPage: 'normal',
        behaviors: {
          trigger: {
            go: {
              label: 'Canonical transition',
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'first',
                stages: [
                  {
                    id: 'first',
                    body: [
                      {
                        kind: 'loadScene',
                        scene: 'b',
                        pos: { col: 4, row: 3, height: 0 },
                        facing: 'up',
                        transition: source.transition,
                      },
                    ],
                  },
                ],
              },
            },
          },
        },
      },
    ]
    const second = shellScene('b')
    if (row.ip === 23971) {
      if (!towerDreamEntry) throw new Error('missing tower dream entry')
      second.hooks = {
        onEnter: {
          initial: 'dream',
          variants: {
            dream: {
              label: 'Dream',
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'first',
                stages: [
                  {
                    id: 'first',
                    body: [],
                    entry: { prepare: [], reveal: towerDreamEntry.reveal },
                  },
                ],
              },
            },
          },
        },
      }
    }
    const fixture = await shellProject({ first, second })
    await (await import('./main.js')).bootGame(fixture.project, {
      kind: 'project',
      projectId: 'shell-project',
    })
    await host.frame(100)
    fades.mockClear()
    await key(host, ' ')
    expect(state().sceneId).toBe('a')
    await advance(host, () => state().sceneId === 'b' && !state().script.running, 100)
    expect(state().player.pos).toEqual({ col: 4, row: 3, height: 0 })
    expect(fades.mock.calls.map(([target, , duration]) => [target, duration])).toEqual([
      [1, row.outMs],
      [0, 600],
    ])
  })
