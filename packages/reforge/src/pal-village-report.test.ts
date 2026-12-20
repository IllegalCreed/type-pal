import { expect, test } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import { applyPalInventoryEffect } from './__tests__/pal-corrections-harness.js'
import { dialogueRows, palInteraction } from './__tests__/pal-interaction-fixture.js'
import { digest, hostOptions } from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { palPartyWorld, palReferences, palScene } from './pal-scene-fixture.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

const village = palScene('s004')
function behaviors(id: string) {
  return expectDefined(village.entities.find((entity) => entity.id === id)?.behaviors)
}

const xianglan = { scene: 's004', entity: 'e83' }
const reportRows = [282, 283, 284, 286, 288, 289, 290, 292, 293].map((id) => `dlg.${id}`)

test('进村指令选择并调用香兰，报信和催促同属她的两步触发方案', () => {
  const hook = expectDefined(village.hooks?.onEnter?.variants['legacy-003']).flow
  if (hook.kind !== 'stages') throw new Error('village entry must use ordinary steps')
  expect(hook.stages).toHaveLength(1)
  expect(hook.stages[0]).toMatchObject({
    body: [
      {
        kind: 'selectEntityBehavior',
        target: xianglan,
        channel: 'trigger',
        selection: { kind: 'use', value: 'report-aunt-illness' },
      },
      { kind: 'runEntityTrigger', target: xianglan },
    ],
    next: { kind: 'complete' },
  })
  const actor = behaviors('e83')
  const source = expectDefined(actor.trigger?.['report-aunt-illness']).flow
  expect(source.initial).toBe('report')
  expect(source.stages.map((stage) => [stage.id, stage.next])).toEqual([
    ['report', 'urge-return'],
    ['urge-return', undefined],
  ])
  expect(source.stages.every((stage) => Boolean(stage.label?.trim()))).toBe(true)
  const first = expectDefined(source.stages[0]).body
  expect(first.flatMap((c) => (c.kind === 'dialog' ? dialogueRows([c]) : []))).toEqual(reportRows)
  expect(first.slice(0, 8)).toEqual([
    {
      kind: 'selectEntityBehavior',
      target: xianglan,
      channel: 'auto',
      selection: { kind: 'disabled' },
    },
    { kind: 'setEntityPosRelParty', target: xianglan, dcol: -0.5, drow: 7.5 },
    { kind: 'setEntityFacing', target: xianglan, facing: 'up' },
    { kind: 'setEntityFrame', target: xianglan, frame: 0 },
    {
      kind: 'setEntityTriggerActivation',
      target: xianglan,
      selection: { kind: 'use', value: { on: 'interact', range: 3 } },
    },
    {
      kind: 'moveEntity',
      target: xianglan,
      to: { col: 139.5, row: 34, height: 0 },
      speed: 'normal',
    },
    { kind: 'setEntityFacing', target: xianglan, facing: 'up' },
    { kind: 'setEntityFrame', target: xianglan, frame: 0 },
  ])
  expect(
    first.flatMap((command, index) =>
      command.kind === 'wait' ? [[index, first[index - 1]?.kind, command.ms]] : [],
    ),
  ).toEqual([
    [10, 'clearDialog', 100],
    [13, 'clearDialog', 100],
  ])
  expect(
    first.filter(
      (command) =>
        command.kind === 'selectEntityBehavior' &&
        command.target.scene === 's004' &&
        command.target.entity === 'e83' &&
        command.channel === 'trigger',
    ),
  ).toEqual([])
  expect(actor.auto).not.toHaveProperty('legacy-001')
  expect(actor.trigger).not.toHaveProperty('legacy-002')
  expect(actor.trigger).toHaveProperty('legacy-001')
  expect(actor.trigger).toHaveProperty('legacy-003')
  const stroll = expectDefined(actor.auto?.default)
  expect(stroll.label).toBe('村中闲逛')
  if (stroll.flow.kind !== 'stages') throw new Error('village stroll keeps its existing steps')
  expect(stroll.flow.stages).toHaveLength(1)
  expect(stroll.flow.stages[0]?.body[0]).toMatchObject({ kind: 'loop', mode: 'forever' })
  expect(stroll.flow.stages[0]?.label).toBeTruthy()
})

async function afterIslandNews() {
  const market = palInteraction('s005', palPartyWorld(['li-xiaoyao']))
  market.world.money = 550
  await market.activate('e124')
  await market.activate('e123')
  return market.world
}

test('报信须等走近，香兰返程时仍能单独触发催促，回到原地后自动行动结束', async () => {
  const world = await afterIslandNews()
  const script = expectDefined(world.script)
  const approachEntered = deferred()
  const approachFinished = deferred()
  const returnEntered = deferred()
  const returnFinished = deferred()
  const executed: RuntimeLeafCommand[] = []
  const spokenAt: Array<{
    speaker: string | undefined
    rows: string[]
    col?: number
    row?: number
    facing: string
  }> = []
  let facing = 'down'

  const base = hostOptions(village)
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, digest, {
    ...base,
    query: {
      ...base.query,
      money: () => world.money,
      inParty: (id) => world.party.some((member) => member.id === id),
    },
    lifecycleReferences: palReferences,
    currentSceneId: () => village.id,
    scene: palScene,
    entityPosRelativeToParty: (_target, dcol, drow) => ({
      col: 140 + dcol,
      row: 31 + drow,
      height: 0,
    }),
    executeEffect: async (command, context) => {
      executed.push(command)
      applyPalInventoryEffect(world, command)
      if (command.kind === 'moveEntity' && context.timing === 'interactive') {
        approachEntered.resolve()
        await approachFinished.promise
      }
      if (command.kind === 'moveEntity' && context.timing === 'auto') {
        returnEntered.resolve()
        await returnFinished.promise
      }
      if (
        command.kind === 'setEntityFacing' &&
        command.target !== 'self' &&
        command.target.scene === 's004' &&
        command.target.entity === 'e83'
      )
        facing = command.facing
      if (command.kind === 'dialog') {
        expect(context.self).toEqual(xianglan)
        const pos = script.entityPos?.s004?.e83
        spokenAt.push({
          speaker: command.cue.speaker,
          rows: command.cue.rows.map((row) => {
            if (!('text' in row)) throw new Error('unexpected reward row in errand dialogue')
            return row.text
          }),
          col: pos?.col,
          row: pos?.row,
          facing,
        })
      }
    },
  })
  const signal = new AbortController().signal
  const entry = runtime.runSceneHook(village, 'onEnter', { signal })
  await Promise.race([
    approachEntered.promise,
    entry.then(() => {
      throw new Error('entry completed without awaiting the approach')
    }),
  ])
  try {
    expect(spokenAt).toEqual([])
    expect(script.entityPos?.s004?.e83).toEqual({ col: 139.5, row: 38.5, height: 0 })
    expect(script.behaviors.entities?.s004?.e83?.auto?.selection).toEqual({ kind: 'disabled' })
  } finally {
    approachFinished.resolve()
  }
  expect(await entry).toBe(true)
  expect(spokenAt.flatMap((page) => page.rows)).toEqual(reportRows)
  expect(spokenAt.map((page) => page.speaker)).toEqual([
    'spk.香兰',
    'spk.李逍遥',
    'spk.香兰',
    'spk.李逍遥',
  ])
  expect(
    spokenAt.every((page) => page.col === 139.5 && page.row === 34 && page.facing === 'up'),
  ).toBe(true)
  expect(script.behaviors.entities?.s004?.e83?.trigger?.cursor?.at).toEqual({
    kind: 'stage',
    stage: 'urge-return',
  })
  expect(script.behaviors.scenes?.s004?.onEnter?.cursor?.at).toEqual({ kind: 'completed' })
  expect(await runtime.runSceneHook(village, 'onEnter', { signal })).toBe(false)
  expect(script.entityState).toMatchObject({
    s004: { e76: 0 },
    s002: { e34: 1, e35: 2, e36: 2 },
    s010: { e191: 0 },
    s001: { e19: 0, e24: 0 },
  })
  for (const [sceneId, entityId, value] of [
    ['s004', 'e84', 'legacy-006'],
    ['s004', 'e86', 'legacy-003'],
    ['s001', 'e25', 'legacy-002'],
    ['s001', 'e26', 'legacy-002'],
  ] as const)
    expect(script.behaviors.entities?.[sceneId]?.[entityId]?.trigger?.selection).toEqual({
      kind: 'use',
      value,
    })
  expect(
    executed.filter((command) => command.kind === 'stopMusic' || command.kind === 'playMusic'),
  ).toEqual([{ kind: 'stopMusic' }, { kind: 'playMusic', asset: 'music.pal.087' }])
  expect(world.money).toBe(550)
  expect(world.inventory).toEqual([])

  const returning = runtime.runEntityBehavior(village, 'e83', 'auto', { signal })
  await Promise.race([
    returnEntered.promise,
    returning.then(() => {
      throw new Error('return completed without moving')
    }),
  ])
  try {
    expect(
      runtime.coordinator.isOwnerActive({
        kind: 'entity-behavior',
        target: xianglan,
        channel: 'auto',
      }),
    ).toBe(true)
    expect(
      runtime.coordinator.isOwnerActive({
        kind: 'entity-behavior',
        target: xianglan,
        channel: 'trigger',
      }),
    ).toBe(false)
    const beforeRepeat = executed.length
    expect(await runtime.runEntityBehavior(village, 'e83', 'trigger', { signal })).toBe(true)
    expect(dialogueRows(executed.slice(beforeRepeat))).toEqual(['dlg.302', 'dlg.303'])
    expect(executed.slice(beforeRepeat).every((command) => command.kind === 'dialog')).toBe(true)
  } finally {
    returnFinished.resolve()
  }
  expect(await returning).toBe(true)
  expect(script.entityPos?.s004?.e83).toEqual({ col: 158, row: 61, height: 0 })
  expect(facing).toBe('down')
  expect(script.behaviors.entities?.s004?.e83?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  expect(await runtime.runEntityBehavior(village, 'e83', 'auto', { signal })).toBe(false)
})

test('香兰在单个自动步骤里按路线返回，末尾停止', () => {
  const source = expectDefined(behaviors('e83').auto?.['legacy-002']).flow
  if (source.kind !== 'stages') throw new Error('return must be one ordinary step')
  expect(source.stages).toHaveLength(1)
  expect(source.stages[0]?.label).toBeTruthy()
  expect(source.stages[0]?.next).toEqual({ kind: 'complete' })
  const body = expectDefined(source.stages[0]).body
  const pose = (facing: 'right' | 'up' | 'down') => [
    { kind: 'setEntityFacing', target: xianglan, facing },
    { kind: 'setEntityFrame', target: xianglan, frame: 0 },
  ]
  const move = (col: number, row: number, speed: 'slow' | 'normal' | 'fast') => ({
    kind: 'moveEntity',
    target: xianglan,
    to: { col, row, height: 0 },
    speed,
  })
  expect(body).toEqual([
    { kind: 'wait', ms: 200 },
    ...pose('right'),
    { kind: 'wait', ms: 100 },
    move(139.5, 43.5, 'slow'),
    { kind: 'wait', ms: 100 },
    move(140, 44, 'fast'),
    { kind: 'wait', ms: 100 },
    ...pose('right'),
    { kind: 'wait', ms: 100 },
    ...pose('up'),
    { kind: 'wait', ms: 3100 },
    ...pose('down'),
    { kind: 'wait', ms: 400 },
    move(157, 44, 'slow'),
    { kind: 'wait', ms: 100 },
    move(157, 49, 'slow'),
    { kind: 'wait', ms: 2200 },
    move(158, 49, 'normal'),
    move(158, 61, 'normal'),
    { kind: 'wait', ms: 200 },
    ...pose('down'),
    { kind: 'finishStep', next: { kind: 'complete' } },
  ])
})

test('小虎巡逻只循环一组路线，秀兰转身有停顿且会先停再恢复同伴的自动动作', () => {
  const xiaohu = expectDefined(behaviors('e76').auto?.default).flow
  const xiulan = expectDefined(behaviors('e84').auto?.default).flow
  if (xiaohu.kind !== 'stages' || xiulan.kind !== 'stages') throw new Error('ambient flow missing')
  const patrol = expectDefined(xiaohu.stages[0]).body
  expect(patrol).toHaveLength(1)
  expect(patrol[0]).toMatchObject({ kind: 'loop', mode: 'forever' })
  if (patrol[0]?.kind !== 'loop') throw new Error('patrol is not a loop')
  const patrolBody = patrol[0].body
  const patrolMoves = patrolBody.filter((c) => c.kind === 'moveEntity')
  expect(patrolMoves).toHaveLength(12)
  expect(patrolMoves.slice(0, 2)).toEqual(
    [140, 139].map((col) => ({
      kind: 'moveEntity',
      target: { scene: 's004', entity: 'e76' },
      speed: 'slow',
      to: { col, row: 58, height: 0 },
    })),
  )
  expect(patrolBody.filter((command) => command.kind === 'wait')).toEqual([
    { kind: 'wait', ms: 100 },
  ])
  const kitchen = expectDefined(xiulan.stages[0]).body
  expect(kitchen[0]).toMatchObject({ kind: 'loop', mode: 'forever' })
  if (kitchen[0]?.kind !== 'loop') throw new Error('kitchen route is not a loop')
  expect(kitchen[0].body.slice(0, 6)).toEqual([
    { kind: 'wait', ms: 1500 },
    {
      kind: 'setEntityFacing',
      target: { scene: 's004', entity: 'e84' },
      facing: 'right',
    },
    { kind: 'setEntityFrame', target: { scene: 's004', entity: 'e84' }, frame: 0 },
    { kind: 'wait', ms: 300 },
    {
      kind: 'setEntityFacing',
      target: { scene: 's004', entity: 'e84' },
      facing: 'down',
    },
    { kind: 'setEntityFrame', target: { scene: 's004', entity: 'e84' }, frame: 0 },
  ])
  expect(kitchen[0].body.filter((command) => command.kind === 'selectEntityBehavior')).toEqual([
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's004', entity: 'e82' },
      channel: 'auto',
      selection: { kind: 'disabled' },
    },
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's004', entity: 'e82' },
      channel: 'auto',
      selection: { kind: 'use', value: 'legacy-001' },
    },
  ])
})
