// @vitest-environment jsdom
import type { AuthorCommand } from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  checkbox,
  choose,
  commandForm,
  input,
  row,
} from './__tests__/script-command-dialog-fixture.js'

const stepScope = {
  kind: 'flow',
  currentStep: 'arrival',
  steps: [{ id: 'arrival', label: '到达' }],
} as const

test('the foreground timeline exposes the camera and actor actions and preserves them when renamed', async () => {
  const command: Extract<AuthorCommand, { kind: 'sceneTimeline' }> = {
    kind: 'sceneTimeline',
    label: '进门',
    tracks: [
      {
        id: 'camera',
        label: '镜头',
        cues: [
          {
            atMs: 0,
            body: [{ kind: 'cameraPan', dx: 4, dy: 2, frames: 3, startImmediately: true }],
          },
        ],
      },
      {
        id: 'fade',
        label: '幕布',
        cues: [{ atMs: 0, body: [{ kind: 'fade', dir: 'in', ms: 300 }] }],
      },
      {
        id: 'party',
        label: '队伍',
        cues: [
          { atMs: 0, body: [{ kind: 'nudgeParty', dx: -8, dy: 4 }] },
          { atMs: 100, body: [{ kind: 'setPartyFacing', facing: 'right' }] },
        ],
      },
      {
        id: 'actor',
        label: '守卫',
        target: { scene: 'start', entity: 'npc' },
        cues: [
          {
            atMs: 0,
            body: [
              { kind: 'setEntityState', state: 1 },
              { kind: 'setEntityFacing', facing: 'left' },
              { kind: 'setEntityFrame', frame: 2 },
            ],
          },
          {
            atMs: 100,
            repeat: { count: 2, intervalMs: 100 },
            body: [{ kind: 'nudgeEntity', dx: -4, dy: 2 }, { kind: 'animEntity' }],
          },
          { atMs: 300, body: [{ kind: 'releaseEntity' }] },
        ],
      },
    ],
  }
  const form = await commandForm(command, {
    includeEntity: true,
    commandScope: stepScope,
    requireLeafFormRow: false,
  })
  const text = document.querySelector('[role="dialog"]')?.textContent
  expect(text).toContain('镜头平移 4, 2，共 3 拍')
  expect(text).toContain('淡入 300 毫秒')
  expect(text).toContain('队伍移动 -8, 4')
  expect(text).toContain('队长转向 right')
  expect(text).toContain('实体状态 1、转向 left、定姿 2')
  expect(text).toContain('移动 -4, 2、推进步态')
  expect(text).toContain('每 100 毫秒一次，共 2 次')
  expect(text).toContain('归还实体控制')
  await input('演出名称', '城门入场')
  await form.finish({ ...command, label: '城门入场' })
})

test.each([
  { previous: {}, value: 100, saved: { intervalMs: 100 } },
  { previous: { intervalMs: 100 }, value: '', saved: {} },
])('the foreground repeat interval round-trips as $value without changing the body', async ({
  previous,
  value,
  saved,
}) => {
  const repeat: Extract<AuthorCommand, { kind: 'repeat' }> = {
    kind: 'repeat',
    count: 3,
    body: [{ kind: 'nudgeParty', dx: 2, dy: 1, layer: 0 }],
  }
  const form = await commandForm(
    { ...repeat, ...previous },
    {
      commandScope: stepScope,
      requireLeafFormRow: false,
    },
  )
  await input('前景重复间隔（毫秒，可留空）', value)
  await form.finish({ ...repeat, ...saved })
})

test('teleport arrival formation can be authored without changing the failure branch', async () => {
  const command: Extract<AuthorCommand, { kind: 'teleportOut' }> = {
    kind: 'teleportOut',
    onFail: [
      {
        kind: 'dialog',
        cue: { identity: { kind: 'narration' }, rows: [{ text: '这里无法传送' }] },
      },
    ],
  }
  const form = await commandForm(command)
  expect(row('落地队形').textContent).toContain('场景默认')
  await choose('落地队形', '聚拢到队首')
  await form.finish({ ...command, gatherParty: true })
})

test('the camera can begin on the authored scene beat while retaining its motion budget', async () => {
  const command: Extract<AuthorCommand, { kind: 'cameraPan' }> = {
    kind: 'cameraPan',
    dx: 4,
    dy: 2,
    frames: 3,
  }
  const form = await commandForm(command, { commandScope: stepScope })
  expect(row('镜头起步').textContent).toContain('下一运行帧')
  await choose('镜头起步', '与场景动作同帧')
  expect(row('队伍画面').textContent).toContain('留在原地')
  await choose('队伍画面', '随镜头移动')
  await form.finish({ ...command, startImmediately: true, carryParty: true })
})

test.each([
  { kind: 'script' } as const,
  { ...stepScope, automatic: true },
])('a pan in $kind without foreground ownership only edits the camera', async (commandScope) => {
  const pan = { kind: 'cameraPan', dx: 0, dy: -4, frames: 16 } as const
  const form = await commandForm(pan, { commandScope })
  expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain('队伍画面')
  await choose('镜头起步', '与场景动作同帧')
  await form.finish({ ...pan, startImmediately: true })
})

test('the world-beat chase control keeps its authored speed and range', async () => {
  const command: Extract<AuthorCommand, { kind: 'chasePlayer' }> = {
    kind: 'chasePlayer',
    speed: 2,
    range: 3,
  }
  const form = await commandForm(command, {
    includeEntity: true,
    commandScope: stepScope,
    requireLeafFormRow: false,
  })
  await checkbox('按世界拍直接追逐')
  await form.finish({ ...command, worldStep: true })
})
