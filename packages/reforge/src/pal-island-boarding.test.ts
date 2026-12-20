import { expect, test } from 'vitest'
// 89133ca0f 摘录的 123 号记录与 18 条指令。提取物摘要只标识当时的输入，干净检出无需原盘。
import primary from './__tests__/pal-errand-primary.json' with { type: 'json' }
import { dialogueRows, palInteraction } from './__tests__/pal-interaction-fixture.js'
import { digest, hostOptions } from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { palPartyWorld, palScene } from './pal-scene-fixture.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

test('诊病时洪大夫先面向队伍再开口，隐去之前不固定转向', async () => {
  const commands = await palInteraction('s002').activate('e35')
  const firstDialogue = commands.findIndex((command) => command.kind === 'dialog')
  expect(firstDialogue).toBeGreaterThan(0)
  expect(commands.slice(0, firstDialogue)).toEqual([
    { kind: 'faceEntityToParty', target: { scene: 's002', entity: 'e35' } },
    { kind: 'setEntityFrame', target: { scene: 's002', entity: 'e35' }, frame: 0 },
  ])
  const hidden = commands.findIndex(
    (command) =>
      command.kind === 'setEntityState' &&
      command.target.scene === 's002' &&
      command.target.entity === 'e35' &&
      command.state === 0,
  )
  expect(hidden).toBeGreaterThan(firstDialogue)
  expect(
    commands
      .slice(firstDialogue, hidden)
      .filter(
        (command) =>
          command.kind === 'setEntityFacing' &&
          (command.target === 'self' ||
            (command.target.scene === 's002' && command.target.entity === 'e35')),
      ),
  ).toEqual([])
})

test('王小虎三次触发均在首句前转身', async () => {
  const run = palInteraction('s002')
  for (const firstLine of ['dlg.307', 'dlg.336', 'dlg.339']) {
    const result = await run.activate('e36')
    const firstDialogue = result.findIndex((command) => command.kind === 'dialog')
    expect(dialogueRows(result)[0]).toBe(firstLine)
    expect(result.slice(0, 2)).toEqual([
      { kind: 'faceEntityToParty', target: { scene: 's002', entity: 'e36' } },
      { kind: 'setEntityFrame', target: { scene: 's002', entity: 'e36' }, frame: 0 },
    ])
    expect(firstDialogue).toBeGreaterThan(1)
  }
})

async function afterDiagnosis() {
  const run = palInteraction('s002', palPartyWorld(['li-xiaoyao']))
  await run.activate('e35')
  run.enter('s005')
  return run
}

test('洪大夫恢复张四的原盘阻挡状态并接通登船对话', async () => {
  const run = await afterDiagnosis()
  const source = primary.zhangSi
  expect(source.id).toBe(123)
  expect(source.sState).toBe(2)
  expect(
    run.effects.filter(
      (command) =>
        command.kind === 'setEntityState' &&
        command.target.scene === 's005' &&
        command.target.entity === 'e123',
    ),
  ).toEqual([
    { kind: 'setEntityState', target: { scene: 's005', entity: 'e123' }, state: source.sState },
  ])

  expect(run.world.script?.entityState.s005?.e123).toBe(source.sState)
  expect(run.world.script?.behaviors.entities?.s005?.e123?.trigger?.selection).toEqual({
    kind: 'use',
    value: 'legacy-002',
  })
})

test('张四先面向队伍，再向右和下各走四步，启用船的触碰方案', async () => {
  const run = await afterDiagnosis()
  const commands = await run.activate('e123')
  const target = { scene: 's005', entity: 'e123' }
  expect(commands.slice(0, 2)).toEqual([
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ])
  expect(dialogueRows(commands)[0]).toBe('dlg.533')
  expect(
    commands.flatMap((command) =>
      command.kind === 'stepEntity' &&
      command.target.scene === 's005' &&
      command.target.entity === 'e123'
        ? [command.dir]
        : [],
    ),
  ).toEqual(['right', 'right', 'right', 'right', 'down', 'down', 'down', 'down'])

  expect(run.world.script?.behaviors.entities?.s005?.e116).toMatchObject({
    trigger: { selection: { kind: 'use', value: 'legacy-001' } },
    triggerActivation: { kind: 'use', value: { on: 'touch', range: 2 } },
  })
})

test('上船时先固定队员再固定队长朝下，离岸途中不转向', async () => {
  expect(primary.boardingPoses).toMatchObject([
    { ip: 1511, command: { opcode: 0x15, operands: [0, 0, 1] } },
    { ip: 1513, command: { opcode: 0x15, operands: [0, 0, 0] } },
  ])

  const run = await afterDiagnosis()
  await run.activate('e123')
  const commands = await run.activate('e116')
  const firstRide = commands.findIndex((c) => c.kind === 'ride')
  expect(firstRide).toBeGreaterThan(0)
  expect(commands.slice(0, firstRide).filter((c) => c.kind === 'setPartyFacing')).toEqual([
    { kind: 'setPartyFacing', facing: 'down', member: 1 },
    { kind: 'setPartyFacing', facing: 'down' },
  ])
  // 现行演出将 1516 的乘船过程拆段以切换划桨帧，途中不再改变队伍朝向。
  const carrier = { scene: 's005', entity: 'e116' }
  const route = [51.75, 51.5, 50.5, 47.5, 46.5, 43.5, 42.5, 39.5, 38.5, 35.5, 34.5, 34.25, 34]
  expect(
    commands.slice(firstRide).filter((c) => c.kind === 'ride' || c.kind === 'setPartyFacing'),
  ).toEqual([
    ...route.map((row) => ({
      kind: 'ride',
      target: carrier,
      to: { col: 126, row, height: 0 },
      speed: 'slow',
    })),
    { kind: 'setPartyFacing', facing: 'down' },
  ])
})

test('离岸从 36154 的余程接回完整划桨循环，只有 0x6c 前进一帧', async () => {
  const rower = { scene: 's005', entity: 'e117' }
  const flow = expectDefined(
    palScene(rower.scene).entities.find((e) => e.id === rower.entity)?.behaviors?.auto?.[
      'row-away'
    ],
  ).flow
  const stage = expectDefined(flow.stages.find((s) => s.id === flow.initial))
  expect(stage.body.map((c) => c.kind)).toEqual(['repeat', 'loop'])
  expect(stage.body[1]).toMatchObject({ kind: 'loop', mode: 'forever' })

  // SSS 以有符号短整数记位移，两条指令都移动当前对象，只有 0x6c 调用 NPCWalkOneStep。
  const { from, toExclusive, commands } = primary.rowingCycle
  expect([from, toExclusive, commands.length]).toEqual([36147, 36163, 16])
  // 再读下一圈的首拍，防止完整周期尾部多走或多等。
  const expected = [
    ...commands.slice(36154 - from),
    ...commands,
    expectDefined(commands[0]),
  ].flatMap(({ op, opcode, operands }) => {
    expect(op).toBe('raw')
    expect([0x6c, 0x7d]).toContain(opcode)
    expect(operands).toEqual([65535, 4, 65534])
    return [
      { kind: 'nudgeEntity', target: rower, dx: 4, dy: -2 },
      ...(opcode === 0x6c ? [{ kind: 'animEntity', target: rower }] : []),
      { kind: 'wait', ms: 100 },
    ]
  })
  const actual: RuntimeLeafCommand[] = []
  const controller = new AbortController()
  // 从洪大夫选中的触发方案出发，实际登船后的世界决定恢复哪个自动行为。
  const run = await afterDiagnosis()
  await run.activate('e123')
  await run.activate('e116')
  const market = palScene('s005')
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    run.world,
    digest,
    hostOptions(market, {
      currentSceneId: () => market.id,
      executeEffect(command) {
        actual.push(command)
        if (actual.length === expected.length) controller.abort()
      },
    }),
  )
  await expect(
    runtime.runEntityBehavior(market, rower.entity, 'auto', { signal: controller.signal }),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(actual).toEqual(expected)
})
