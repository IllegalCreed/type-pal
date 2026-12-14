import { describe, expect, test } from 'vitest'
import { dialogue, flowOf, preview, settle } from './__tests__/playback-canonical-fixtures.js'

describe('preview command stepping', () => {
  test('empty stages finish without a step, and replacing a queued step cannot mutate the new run', async () => {
    const r = preview()
    await r.start(flowOf([]), { paused: true })
    expect(r.p.mode).toBe('done')
    await r.start(flowOf([{ kind: 'giveMoney', delta: 90 }]), { paused: true })
    r.p.step()
    await r.start(flowOf([dialogue('新句')]), { paused: true })
    expect(r.p.view.dialog).toBeNull()
    expect(r.p.view.logs).toEqual([])
    r.p.step()
    await settle()
    expect(r.p.view.dialog?.cue.rows[0]).toMatchObject({ text: '新句' })
    expect(r.p.view.logs).toEqual([])
    r.p.stop()
    await settle()
    expect(r.p.mode).toBe('idle')
  })

  test('branch and shared call steps stop at each highlighted command, including the shared body', async () => {
    const r = preview()
    await r.start(
      flowOf([
        {
          kind: 'branch',
          cond: { kind: 'flag', flag: 'open', is: false },
          then: [{ kind: 'callScript', script: 'shared/user/turn' }],
          else: [{ kind: 'giveMoney', delta: 99 }],
        },
        { kind: 'setPartyFacing', facing: 'up' },
      ]),
      {
        paused: true,
        sharedScripts: {
          'shared/user/turn': {
            name: '转向',
            self: 'none',
            body: [{ kind: 'setPartyFacing', facing: 'left' }],
          },
        },
      },
    )
    for (const [path, facing] of [
      ['main/0', 'down'],
      ['main/0/branch/0', 'down'],
      ['main/0/branch/0/call:shared/user/turn/0', 'left'],
    ]) {
      r.p.step()
      await settle()
      expect(r.p.activePath).toBe(path)
      expect(r.p.view.player.facing).toBe(facing)
      expect(r.p.mode).toBe('paused')
    }
    r.p.step()
    await settle()
    expect(r.p.view.player.facing).toBe('up')
    expect(r.p.view.logs).toEqual([])
    expect(r.p.mode).toBe('done')
    r.unchanged()
  })

  test('the first click executes one command and the last command needs no empty finish click', async () => {
    const r = preview()
    const started = r.start(
      flowOf([
        { kind: 'setPartyFacing', facing: 'left' },
        { kind: 'setPartyFacing', facing: 'right' },
      ]),
      { paused: true },
    )
    r.p.step()
    await started
    expect(r.p.view.player.facing).toBe('left')
    expect(r.p.activePath).toBe('main/0')
    expect(r.p.stepNumber).toBe(1)
    expect(r.p.mode).toBe('paused')
    r.p.step()
    await settle()
    expect(r.p.view.player.facing).toBe('right')
    expect(r.p.mode).toBe('done')
    expect(r.p.stepNumber).toBe(2)
    r.unchanged()
  })

  test('stepping an in-flight move finishes it but rapid clicks cannot queue extra commands', async () => {
    const r = preview()
    await r.start(
      flowOf([
        { kind: 'moveParty', to: { col: 1, row: 0, height: 2 }, speed: 'normal' },
        { kind: 'giveMoney', delta: 9 },
        { kind: 'giveMoney', delta: 8 },
      ]),
    )
    r.p.step()
    r.p.step()
    r.p.tick(260)
    await settle()
    expect(r.p.view.player.pos).toEqual({ col: 1, row: 0, height: 2 })
    expect(r.p.mode).toBe('paused')
    expect(r.p.view.logs).toEqual([])
    r.p.step()
    r.p.step()
    await settle()
    expect(r.p.view.logs).toEqual(['💰 +9 钱'])
    r.p.resume()
    await settle()
    expect(r.p.view.logs).toEqual(['💰 +9 钱', '💰 +8 钱'])
  })

  test('entry and final safe points do not consume extra steps', async () => {
    const r = preview()
    await r.start(
      {
        kind: 'stages',
        initial: 'entry',
        stages: [
          {
            id: 'entry',
            entry: {
              prepare: [{ kind: 'setPartyFacing', facing: 'left' }],
              reveal: { kind: 'cut' },
            },
            body: [{ kind: 'setPartyFacing', facing: 'up' }],
          },
        ],
      },
      { paused: true, allowSceneEntry: true, runSceneEntry: true },
    )
    r.p.step()
    await settle()
    expect(r.p.view.player.facing).toBe('left')
    expect(r.p.view.logs).toEqual(['入场呈现：直接切换'])
    expect(r.p.mode).toBe('paused')
    r.p.step()
    await settle()
    expect(r.p.view.player.facing).toBe('up')
    expect(r.p.mode).toBe('done')
  })
})
