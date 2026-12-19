import { describe, expect, test } from 'vitest'
import {
  dialogue,
  flowOf,
  preview,
  settle,
  target,
} from './__tests__/playback-canonical-fixtures.js'

describe('Canonical preview controls', () => {
  test('trigger activation keeps the camera while the next visible pose can take focus', async () => {
    const r = preview()
    const p = r.p
    await r.start(
      flowOf([
        { kind: 'clearDialog' },
        {
          kind: 'setEntityTriggerActivation',
          target,
          selection: { kind: 'use', value: { on: 'interact', range: 2 } },
        },
        dialogue('guard'),
        { kind: 'setEntityFacing', target, facing: 'up' },
        dialogue('after posing'),
      ]),
    )
    expect(p.view.dialog?.cue.rows).toEqual([{ text: 'guard' }])
    expect(p.poi).toEqual({ kind: 'player' })
    p.confirmDialog()
    await settle()
    expect(p.view.dialog?.cue.rows).toEqual([{ text: 'after posing' }])
    expect(p.poi).toEqual({ kind: 'entity', id: target.entity })
    r.unchanged()
  })

  test.each([
    { accepted: false, facing: 'left' },
    { accepted: true, facing: 'right' },
  ])('the explicit $accepted answer changes the leader pose', async ({ accepted, facing }) => {
    const { p, start, unchanged } = preview()
    await start(
      flowOf([
        {
          kind: 'confirm',
          onYes: [{ kind: 'setPartyFacing', facing: 'right' }],
          onNo: [{ kind: 'setPartyFacing', facing: 'left' }],
        },
      ]),
    )
    expect(p.view.confirm?.selectedYes).toBe(false)
    p.answerConfirm(accepted)
    await settle()
    expect(p.mode).toBe('done')
    expect(p.view.player.facing).toBe(facing)
    unchanged()
  })

  test('stopping an open prompt does not choose either arm', async () => {
    const { p, start, unchanged } = preview()
    await start(
      flowOf([
        {
          kind: 'confirm',
          onYes: [{ kind: 'giveMoney', delta: 1 }],
          onNo: [{ kind: 'giveMoney', delta: -1 }],
        },
      ]),
    )
    expect(p.view.confirm?.selectedYes).toBe(false)
    p.stop()
    p.answerConfirm(true)
    await settle()
    expect(p.mode).toBe('idle')
    expect(p.view.confirm).toBeNull()
    expect(p.view.logs).toEqual([])
    unchanged()
  })

  test('starts at the selected stage without executing the configured initial stage', async () => {
    const r = preview()
    await r.start(
      {
        kind: 'stages',
        initial: 'first',
        stages: [
          { id: 'first', body: [{ kind: 'giveMoney', delta: 101 }], next: 'second' },
          { id: 'second', body: [{ kind: 'giveMoney', delta: 7 }] },
        ],
      },
      { cursor: { kind: 'stage', stage: 'second' } },
    )
    expect(r.p.view.logs).toContain('💰 +7 钱')
    expect(r.p.view.logs.join('\n')).not.toContain('101')
    r.unchanged()
  })

  test('a paused start admits one command from the selected stage', async () => {
    const r = preview()
    await r.start(
      {
        kind: 'stages',
        initial: 'first',
        stages: [
          { id: 'first', body: [{ kind: 'giveMoney', delta: 101 }] },
          {
            id: 'selected',
            body: [
              { kind: 'giveMoney', delta: 7 },
              { kind: 'setPartyFacing', facing: 'up' },
            ],
          },
        ],
      },
      { cursor: { kind: 'stage', stage: 'selected' }, paused: true },
    )
    expect(r.p.stepNumber).toBe(0)
    r.p.step()
    await settle()
    expect(r.p.view.logs).toEqual(['💰 +7 钱'])
    expect(r.p.view.player.facing).toBe('down')
    expect(r.p.activePath).toBe('selected/0')
    r.p.step()
    await settle()
    expect(r.p.view.player.facing).toBe('up')
    expect(r.p.mode).toBe('done')
    r.unchanged()
  })

  test('idle controls leave the preview unchanged', () => {
    const r = preview(),
      p = r.p
    const fresh = structuredClone(p.view)
    p.pause()
    p.resume()
    p.confirmDialog()
    p.toggleConfirm()
    p.submitConfirm()
    p.answerConfirm(true)
    expect(p.view).toEqual(fresh)
    expect(p.mode).toBe('idle')
    expect(p.tick(1000)).toBe(false)
  })

  test('a paused command gate releases precisely one command after a wait', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'wait', ms: 10 },
        { kind: 'setPartyFacing', facing: 'left' },
        { kind: 'setPartyFacing', facing: 'right' },
      ]),
    )
    // Pause a real entered wait, so the next gate is a command gate, not a stage boundary.
    p.pause()
    expect(p.tick(10)).toBe(true)
    await settle()
    expect(p.view.player.facing).toBe('down')
    expect(p.mode).toBe('paused')
    p.step()
    await settle()
    expect(p.view.player.facing).toBe('left')
    expect(p.mode).toBe('paused')
    p.step()
    await settle()
    expect(p.view.player.facing).toBe('right')
    p.resume()
    await settle()
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test('resume releases the gate but never accepts an open dialogue', async () => {
    const r = preview(),
      p = r.p
    await r.start(flowOf([dialogue(), { kind: 'setPartyFacing', facing: 'up' }]), { paused: true })
    p.resume()
    await settle()
    expect(p.view.dialog?.cue.rows).toEqual([{ text: 'preview.question' }])
    p.pause()
    p.pause()
    p.resume()
    p.resume()
    await settle()
    expect(p.mode).toBe('running')
    expect(p.view.player.facing).toBe('down')
    expect(p.view.dialog?.cue.rows).toEqual([{ text: 'preview.question' }])
    p.step()
    await settle()
    expect(p.mode).toBe('done')
    expect(p.view.player.facing).toBe('up')
    r.unchanged()
  })

  test('dialogue step keeps the question under confirm; explicit submit chooses yes once', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        dialogue(),
        { kind: 'confirm', onYes: [], onNo: [{ kind: 'giveMoney', delta: -8 }] },
        { kind: 'giveMoney', delta: 5 },
      ]),
    )
    const cue = structuredClone(p.view.dialog?.cue)
    p.step()
    await settle()
    expect(p.view.heldDialog).toEqual(cue)
    expect(p.view.confirm?.selectedYes).toBe(false)
    p.toggleConfirm()
    expect(p.view.confirm?.selectedYes).toBe(true)
    p.step()
    await settle()
    expect(p.view.confirm?.selectedYes).toBe(true)
    expect(p.view.logs).toEqual([])
    p.submitConfirm()
    p.resume()
    await settle()
    expect(p.view.confirm).toBeNull()
    expect(p.view.heldDialog).toBeUndefined()
    expect(p.view.logs).toEqual(['💰 +5 钱'])
    p.submitConfirm()
    p.answerConfirm(false)
    await settle()
    expect(p.view.logs).toEqual(['💰 +5 钱'])
    r.unchanged()
  })

  test('submitConfirm uses the default no', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        dialogue(),
        { kind: 'confirm', onYes: [], onNo: [{ kind: 'giveMoney', delta: -1 }] },
      ]),
    )
    p.confirmDialog()
    await settle()
    p.submitConfirm()
    await settle()
    expect(p.view.logs).toEqual(['💰 -1 钱'])
    expect(p.mode).toBe('done')
    r.unchanged()
  })

  test('clearDialog discards the held question while the preview is in progress', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([dialogue('next'), { kind: 'clearDialog' }, { kind: 'giveMoney', delta: 2 }]),
      { paused: true },
    )
    p.step()
    await settle()
    p.confirmDialog()
    await settle()
    expect(p.view.heldDialog?.rows).toEqual([{ text: 'next' }])
    p.step()
    await settle()
    expect(p.mode).toBe('paused')
    expect(p.activePath).toBe('main/1')
    expect(p.view.heldDialog).toBeUndefined()
    expect(p.view.dialog).toBeNull()
    expect(p.view.logs).toEqual([])
    p.resume()
    await settle()
    expect(p.view.logs).toEqual(['💰 +2 钱'])
    r.unchanged()
  })

  test('pause during movement finishes that command but gates the following command', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'moveParty', to: { col: 1, row: 0, height: 2 }, speed: 'normal' },
        { kind: 'giveMoney', delta: 9 },
      ]),
    )
    p.pause()
    p.tick(260)
    await settle()
    expect(p.mode).toBe('paused')
    expect(p.view.player.pos).toEqual({ col: 1, row: 0, height: 2 })
    expect(p.view.logs).toEqual([])
    p.resume()
    await settle()
    expect(p.mode).toBe('done')
    expect(p.view.logs).toEqual(['💰 +9 钱'])
    r.unchanged()
  })

  test('stop at a command gate cannot execute its queued tail', async () => {
    const r = preview(),
      p = r.p
    await r.start(flowOf([{ kind: 'giveMoney', delta: 11 }]), { paused: true, ownerId: 'npc' })
    expect(p.poi).toEqual({ kind: 'entity', id: 'npc' })
    const reportedModes: string[] = []
    p.onUi = () => {
      reportedModes.push(p.mode)
    }
    p.stop()
    p.step()
    p.resume()
    await settle()
    expect(p.mode).toBe('idle')
    expect(p.view.logs).toEqual([])
    expect(p.activePath).toBeNull()
    expect(p.poi).toBeNull()
    expect(reportedModes.at(-1)).toBe('idle')
    r.unchanged()
  })

  test('replacing a live move cancels its tail without finalizing the new dialogue', async () => {
    const r = preview(),
      p = r.p
    await r.start(
      flowOf([
        { kind: 'moveParty', to: { col: 4, row: 0, height: 2 }, speed: 'slow' },
        { kind: 'giveMoney', delta: 99 },
      ]),
    )
    expect(p.tick(200)).toBe(true)
    expect(p.view.player.pos.col).toBe(0.5)
    await r.start(flowOf([dialogue('replacement')]))
    // Freeze the new dialogue's auto-read clock while proving the old move cannot return.
    p.pause()
    expect(p.tick(5000)).toBe(false)
    await settle()
    expect(p.mode).toBe('paused')
    expect(p.view.player.pos).toEqual(r.scene.entry.pos)
    expect(p.view.dialog?.cue.rows).toEqual([{ text: 'replacement' }])
    expect(p.view.logs).toEqual([])
    p.confirmDialog()
    await settle()
    expect(p.mode).toBe('done')
    r.unchanged()
  })
})

function delayedTurn(ms: number, facing: 'left' | 'right') {
  return flowOf([
    { kind: 'setPartyFacing', facing: 'up' },
    { kind: 'wait', ms },
    { kind: 'setPartyFacing', facing },
  ])
}

test('换源后旧等待不再改变新预览的朝向', async () => {
  const { p, start, unchanged } = preview()
  await start(delayedTurn(400, 'right'))
  p.tick(100)
  await settle()
  expect(p.activePath).toBe('main/1')
  expect(p.view.player.facing).toBe('up')
  expect(p.mode).toBe('running')
  await start(delayedTurn(80, 'left'))
  p.tick(79)
  await settle()
  expect(p.view.player.facing).toBe('up')
  p.tick(1)
  await settle()
  expect(p.mode).toBe('done')
  expect(p.view.player.facing).toBe('left')
  p.tick(1200)
  await settle()
  expect(p.mode).toBe('done')
  expect(p.view.player.facing).toBe('left')
  unchanged()
})

test('等待中重置后清除高亮和镜头，后续推进不能再执行尾指令', async () => {
  const { p, start, unchanged } = preview()
  await start(delayedTurn(400, 'right'))
  expect(p.activePath).toBe('main/1')
  expect(p.poi).toEqual({ kind: 'player' })
  expect(p.mode).toBe('running')
  const modes: string[] = []
  p.onUi = () => modes.push(p.mode)
  p.stop()
  expect(modes.at(-1)).toBe('idle')
  expect(p.activePath).toBeNull()
  expect(p.poi).toBeNull()
  const initial = structuredClone(p.view)
  expect(initial.player.facing).toBe('down')
  p.tick(1000)
  await settle()
  expect(p.mode).toBe('idle')
  expect(p.view).toEqual(initial)
  unchanged()
})

test('空预览只在自己仍是当前播放时结束，不清空刚启动的正式对白', async () => {
  const { p, start, unchanged } = preview()
  p.playEmpty(true, 'npc')
  expect(p.mode).toBe('paused')
  expect(p.poi).toEqual({ kind: 'entity', id: 'npc' })
  await settle()
  expect(p.mode).toBe('done')
  expect(p.activePath).toBeNull()
  expect(p.view.logs).toEqual([])
  p.playEmpty(false)
  await start(flowOf([dialogue('new scene')]))
  expect(p.mode).toBe('running')
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'new scene' }])
  unchanged()
})
