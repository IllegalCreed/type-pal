import { type FlowCursor, resolveAuthorDialogueTree, validateActors } from '@type-pal/content'
import { expect, test } from 'vitest'
import authorActors from '../../../projects/pal/content/actors.json' with { type: 'json' }
import { innCommandHost, innEntity } from './__tests__/inn-script.js'
import { recordScriptHost } from './__tests__/script-host-adapter-fixture.js'
import { expectDefined } from './defined.js'
import { MotionRuntimeCoordinator } from './motion-runtime-coordinator.js'
import { compileRuntimeScriptFlow, type RuntimeLeafCommand } from './runtime-script-compiler.js'
import { RuntimeScriptRunner } from './runtime-script-runner.js'
import { executeScriptHostEffect } from './script-host-adapter.js'

const participants = ['e59', 'e60', 'e61']
const dialogueRows = [
  25, 27, 29, 30, 32, 33, 34, 36, 37, 38, 40, 41, 43, 45, 46, 47, 49, 50, 51, 53,
]

function initialBody(entity: string, channel: 'trigger' | 'auto', behavior: string) {
  const flow = innEntity('s003', entity).behaviors?.[channel]?.[behavior]?.flow
  if (flow?.kind !== 'stages') throw new Error(`缺少客栈方案 ${entity}/${behavior}`)
  return expectDefined(flow.stages.find((stage) => stage.id === flow.initial)).body
}

async function receiveGuests() {
  const flow = innEntity('s003', 'e56').behaviors?.trigger?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('缺少李大娘的接客方案')
  const actors = Object.fromEntries(validateActors(authorActors).map((actor) => [actor.id, actor]))
  const motion = new MotionRuntimeCoordinator<'script'>()
  const rows: string[] = []
  const snapshots: { at: string; held: string[] }[] = []
  const departures: RuntimeLeafCommand[] = []
  const rewards: number[] = []
  const cursors: FlowCursor[] = []
  const authorityCommands: string[] = []
  const commands: RuntimeLeafCommand[] = []
  const held = () => [...motion.authority.keys()].sort()

  // 通过游戏使用的适配器按场景分派控制指令。只观察占用窗口，不推进实际步态。
  const { host: controls } = recordScriptHost({
    takeEntity(id) {
      motion.setAuthority(id, 'script')
      authorityCommands.push(`take:${id}`)
    },
    releaseEntity(id) {
      if (id === undefined) throw new Error('接客须逐人归还')
      motion.releaseAuthority(id)
      authorityCommands.push(`release:${id}`)
    },
  })
  const host = innCommandHost(async (command, context, signal) => {
    commands.push(command)
    switch (command.kind) {
      case 'takeEntity':
      case 'releaseEntity':
        await executeScriptHostEffect(controls, command, context, signal, {
          currentSceneId: () => 's003',
        })
        break
      case 'dialog':
        for (const row of command.cue.rows) {
          if (!('text' in row)) throw new Error('unexpected reward row in the inn choreography')
          rows.push(row.text)
          snapshots.push({ at: row.text, held: held() })
        }
        break
      case 'giveMoney':
        rewards.push(command.delta)
        snapshots.push({ at: 'money', held: held() })
        break
      case 'wait':
        snapshots.push({ at: `wait:${command.ms}`, held: held() })
        break
      case 'selectEntityBehavior':
        if (command.channel === 'auto') departures.push(command)
        break
    }
  })
  const runner = new RuntimeScriptRunner(host, new AbortController().signal)
  await runner.runFlow(
    compileRuntimeScriptFlow(resolveAuthorDialogueTree(flow, actors), {
      canonicalContentDigest: 'a'.repeat(64),
      timing: 'interactive',
    }),
    {
      self: { scene: 's003', entity: 'e56' },
      cursorController: {
        reachSafePoint(cursor) {
          cursors.push(cursor)
          return 'continue'
        },
      },
    },
  )
  return {
    snapshots,
    rows,
    rewards,
    departures,
    cursors,
    authorityCommands,
    commands,
    held: held(),
  }
}

function assertParticipantWindows(snapshots: { at: string; held: string[] }[]): void {
  const start = snapshots.findIndex((snapshot) => snapshot.at === 'dlg.32')
  const end = snapshots.findIndex((snapshot) => snapshot.at === 'dlg.51')
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  for (const [index, snapshot] of snapshots.entries()) {
    const participating = (index >= start && index <= end) || snapshot.at === 'dlg.53'
    expect(snapshot.held, snapshot.at).toEqual(participating ? participants : [])
  }
}

test('李大娘先转向来客，右扇和左扇依次隐藏并各停一拍', async () => {
  const { commands } = await receiveGuests()
  const at = commands.findIndex((c) => c.kind === 'dialog')
  expect(at).toBeGreaterThanOrEqual(2)
  const target = { scene: 's003', entity: 'e56' }
  expect(commands.slice(at - 2, at)).toEqual([
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ])
  const firstDoor = commands.findIndex(
    (c) => c.kind === 'setEntityState' && c.target.entity === 'e55',
  )
  expect(firstDoor).toBeGreaterThan(at)
  expect(commands.slice(firstDoor, firstDoor + 6)).toEqual(
    ['e55', 'e54'].flatMap((entity) => [
      { kind: 'setEntityState', target: { scene: 's003', entity }, state: 0 },
      { kind: 'clearDialog' },
      { kind: 'wait', ms: 100 },
    ]),
  )
})

test('开门随从走到走廊拐点后向右转，停一拍再出发', () => {
  const target = { scene: 's003', entity: 'e60' }
  const opener = initialBody('e60', 'auto', 'legacy-003')
  expect(opener.slice(1, 6)).toEqual([
    { kind: 'moveEntity', target, speed: 'slow', to: { col: 119, row: 45, height: 0 } },
    { kind: 'setEntityFacing', facing: 'right', target },
    { kind: 'setEntityFrame', frame: 0, target },
    { kind: 'wait', ms: 100 },
    { kind: 'moveEntity', target, speed: 'slow', to: { col: 134, row: 45, height: 0 } },
  ])
})

test('随从错峰出发，开门指令连续执行，随行者转身前后分别等待', () => {
  const opener = initialBody('e60', 'auto', 'legacy-003')
  const follower = initialBody('e61', 'auto', 'legacy-003')
  expect(opener[0]).toEqual({ kind: 'wait', ms: 200 })
  expect(follower[0]).toEqual({ kind: 'wait', ms: 400 })
  for (const [commands, entity] of [
    [opener, 'e60'],
    [follower, 'e61'],
  ] as const) {
    const turn = commands.findIndex(
      (command) => command.kind === 'setEntityFacing' && command.facing === 'up',
    )
    expect(turn).toBeGreaterThan(0)
    expect(commands[turn]).toEqual({
      kind: 'setEntityFacing',
      facing: 'up',
      target: { scene: 's003', entity },
    })
    expect(commands[turn + 1]).toEqual({
      kind: 'setEntityFrame',
      frame: 0,
      target: { scene: 's003', entity },
    })
  }
  const door = opener.findIndex(
    (command) => command.kind === 'setEntityState' && command.target.entity === 'e73',
  )
  expect(door).toBeGreaterThan(0)
  expect(opener.slice(door, door + 6).map((command) => command.kind)).toEqual([
    'setEntityState',
    'setEntityFacing',
    'selectEntityPage',
    'setEntityState',
    'setEntityFacing',
    'selectEntityPage',
  ])
  const turn = follower.findIndex(
    (command) => command.kind === 'setEntityFacing' && command.facing === 'up',
  )
  expect(follower[turn - 1]).toEqual({ kind: 'wait', ms: 300 })
  expect(follower[turn + 2]).toEqual({ kind: 'wait', ms: 400 })
})

test('苗人头领先走向大厅出口，单独对话先接管再切换自动行为，末句后归还', () => {
  const target = { scene: 's003', entity: 'e59' }
  // 1166 的目的像素为 (1040,1672)，对话打断时的停留处不代表终点。
  expect(initialBody('e59', 'auto', 'legacy-001')[0]).toEqual({
    kind: 'moveEntity',
    target,
    speed: 'slow',
    to: { col: 137, row: 72, height: 0 },
  })
  const body = initialBody('e59', 'trigger', 'legacy-001')
  expect(body[0]).toEqual({ kind: 'takeEntity', target })
  expect(body.at(-1)).toEqual({ kind: 'releaseEntity', target })
  expect(body.filter((c) => c.kind === 'takeEntity' || c.kind === 'releaseEntity')).toHaveLength(2)
  const dialog = body.findIndex((c) => c.kind === 'dialog')
  expect(dialog).toBeGreaterThan(1)
  expect(
    body
      .slice(1, dialog)
      .filter(
        (c) =>
          ((c.kind === 'selectEntityBehavior' && c.channel === 'auto') ||
            c.kind === 'setEntityFacing') &&
          c.target !== 'self' &&
          c.target.entity === target.entity,
      ),
  ).toEqual([
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'use', value: 'legacy-002' },
    },
    { kind: 'setEntityFacing', target, facing: 'left' },
  ])
})

test('takes only the three participants for dialogue and releases during the authored movement beats', async () => {
  const result = await receiveGuests()
  assertParticipantWindows(result.snapshots)
  expect(result.authorityCommands).toEqual([
    ...participants.map((id) => `take:${id}`),
    ...participants.map((id) => `release:${id}`),
    ...participants.map((id) => `take:${id}`),
    ...participants.map((id) => `release:${id}`),
  ])
  const boundaries = [
    'dlg.25',
    'dlg.27',
    'dlg.29',
    'dlg.32',
    'dlg.38',
    'dlg.40',
    'dlg.43',
    'dlg.45',
    'dlg.51',
    'dlg.53',
  ]
  const schedule = result.commands.flatMap((command, index) => {
    if (command.kind === 'dialog')
      return command.cue.rows.flatMap((row) =>
        'text' in row && boundaries.includes(row.text) ? [row.text] : [],
      )
    if (command.kind !== 'wait') return []
    const previous = result.commands[index - 1]
    return [`${previous?.kind === 'clearDialog' ? 'clear' : 'wait'}:${command.ms}`]
  })
  // The original reception holds the cleared frame at L_301, L_323 and L_331.
  expect(schedule).toEqual([
    'dlg.25',
    'wait:100',
    'wait:320',
    'clear:100',
    'clear:100',
    'wait:320',
    'clear:100',
    'dlg.27',
    'clear:100',
    'clear:100',
    'dlg.29',
    'wait:1000',
    'wait:1500',
    'dlg.32',
    'dlg.38',
    'clear:100',
    'dlg.40',
    'dlg.43',
    'clear:100',
    'dlg.45',
    'clear:100',
    'dlg.51',
    'wait:800',
    'wait:100',
    'dlg.53',
  ])
  expect(result.held).toEqual([])
})

test('keeps the actual dialogue, reward, initial auto dispatch and next activation', async () => {
  const result = await receiveGuests()
  expect(result.rows).toEqual(dialogueRows.map((id) => `dlg.${id}`))
  expect(result.rewards).toEqual([500])
  expect(result.departures).toEqual(
    ['e56', ...participants].map((entity) => ({
      kind: 'selectEntityBehavior',
      target: { scene: 's003', entity },
      channel: 'auto',
      selection: { kind: 'use', value: entity === 'e56' ? 'legacy-006' : 'legacy-003' },
    })),
  )
  expect(result.cursors).toEqual([{ kind: 'stage', stage: 'legacy-002' }])
  const order = result.snapshots.map((entry) => entry.at)
  expect(order.indexOf('money')).toBeGreaterThan(order.indexOf('dlg.50'))
  expect(order.indexOf('money')).toBeLessThan(order.indexOf('dlg.51'))
})
