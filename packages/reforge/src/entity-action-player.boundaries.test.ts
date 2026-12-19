import { type SpriteActionDef, type SpriteDef, validateSprites } from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import {
  EntityActionPlayer,
  resolveSpriteActionBinding,
  resolveSpriteActionPosition,
} from './entity-action-player.js'

const sprite = () =>
  ({
    id: 'sp-1',
    label: '精灵一',
    asset: 'sprite.sp-1',
    layout: { kind: 'static' },
    poses: {
      walk: {
        label: '走',
        steps: [
          { frame: 0, durationMs: 100, cues: [{ kind: 'sound', asset: 'sfx.step0' }] },
          { frame: 1, durationMs: 100 },
          { frame: 2, durationMs: 100, cues: [{ kind: 'sound', asset: 'sfx.step2' }] },
        ],
        loopFrom: 1,
      },
      once: {
        label: '单次',
        steps: [
          { frame: 5, durationMs: 50, cues: [{ kind: 'sound', asset: 'sfx.once-a' }] },
          { frame: 6, durationMs: 50, cues: [{ kind: 'sound', asset: 'sfx.once-b' }] },
        ],
      },
    },
  }) satisfies SpriteDef

const bind = (action: string, loop = false, startAtMs?: number) => ({
  sprite: 'sp-1',
  action,
  loop,
  ...(startAtMs !== undefined ? { startAtMs } : {}),
})

describe('精灵、动作和源帧的复合引用', () => {
  test('校验实际帧数，沿用动作定义，复制调用方的绑定', () => {
    const s = sprite()
    validateSprites([s])
    const request = bind('walk')
    const resolved = resolveSpriteActionBinding(s, request, 3)
    request.action = 'once'
    expect(resolved.action).toBe(s.poses.walk)
    expect(resolved.binding).toEqual(bind('walk'))
    expect(() => resolveSpriteActionBinding(s, bind('walk'), 2)).toThrow(
      'steps[2].frame=2 超出实际 2 帧',
    )
    for (const count of [0, 1.5])
      expect(() => resolveSpriteActionBinding(s, bind('walk'), count)).toThrow(
        `实际源帧数无效 (${count})`,
      )
  })

  test('分别指出精灵不匹配和缺少的动作', () => {
    const s = sprite()
    expect(() => resolveSpriteActionBinding(s, { ...bind('walk'), sprite: 'other' })).toThrow(
      '实体精灵为 "sp-1"，动作声明却引用 "other"',
    )
    expect(() => resolveSpriteActionBinding(s, bind('missing'))).toThrow(
      '动作 "sp-1/missing" 不存在',
    )
  })

  test('拒绝空时间线、非正时长和越界循环起点', () => {
    const s = sprite()
    const resolve = (patch: Partial<SpriteActionDef>) =>
      resolveSpriteActionBinding(
        { ...s, poses: { walk: { ...s.poses.walk, ...patch } } },
        bind('walk'),
      )
    expect(() => resolve({ steps: [] })).toThrow('steps 不能为空')
    expect(() => resolve({ steps: [{ frame: 0, durationMs: 0 }] })).toThrow(
      'steps[0].durationMs 必须为正有限数',
    )
    expect(() => resolve({ loopFrom: 3 })).toThrow('loopFrom 越界')
  })
})

test('越过末尾的单次动作立即兑现，不安装覆盖也不补发历史声音', async () => {
  const cues = vi.fn()
  const player = new EntityActionPlayer(cues)
  const s = sprite()
  await player.play('npc', resolveSpriteActionBinding(s, bind('once', false, 150)))
  expect(player.hasOverride('npc')).toBe(false)
  expect(player.frame('npc')).toBeUndefined()
  player.advance(1000)
  expect(cues).not.toHaveBeenCalled()
})

describe('无基础轨时结束单次动作', () => {
  const makePlayer = () => {
    const cue = vi.fn()
    const player = new EntityActionPlayer(cue)
    const resolved = resolveSpriteActionBinding(sprite(), bind('once'))
    return { player, cue, resolved }
  }
  test('自然结束后不重复两步的声音，也不残留画面', async () => {
    const { player, cue, resolved } = makePlayer()
    const done = player.play('e1', resolved)
    player.advance(50)
    player.advance(50)
    await expect(done).resolves.toBeUndefined()
    player.advance(100)
    expect(cue.mock.calls).toEqual([
      ['e1', { kind: 'sound', asset: 'sfx.once-a' }],
      ['e1', { kind: 'sound', asset: 'sfx.once-b' }],
    ])
    expect(player.frame('e1')).toBeUndefined()
  })
  test('清除实体后结束等待，释放覆盖轨', async () => {
    const { player, resolved } = makePlayer()
    const waiting = player.play('e1', resolved)
    player.clearEntity('e1')
    await expect(waiting).resolves.toBeUndefined()
    expect(player.frame('e1')).toBeUndefined()
  })
})

describe('覆盖时切换基础轨', () => {
  test('覆盖结束后恢复到新基础轨，不接回旧轨', async () => {
    const player = new EntityActionPlayer()
    const sp = sprite()
    player.replaceScene([{ entity: 'e1', ...resolveSpriteActionBinding(sp, bind('walk', true)) }])
    expect(player.frame('e1')).toBe(0) // 旧基础轨 frame 0
    // 覆盖进行中替换基础轨
    const end = player.play('e1', resolveSpriteActionBinding(sp, bind('once')))
    // 删除基础轨：覆盖仍在
    player.syncBases([])
    expect(player.capture()[0]?.base).toBeUndefined()
    expect(player.hasOverride('e1')).toBe(true)
    // 恢复新基础轨并让覆盖自然结束
    player.syncBases([{ entity: 'e1', ...resolveSpriteActionBinding(sp, bind('walk', true, 100)) }])
    player.advance(100) // once 总长 100 → 覆盖结束（余量为 0，基础轨未动）
    await end
    expect(player.hasOverride('e1')).toBe(false)
    expect(player.frame('e1')).toBe(0) // 基础轨仍在 intro 段（loopFrom=1 前的 step0）
    player.advance(100) // intro 结束 → 实例循环相位 startAtMs=100 生效
    expect(player.frame('e1')).toBe(2) // 相位 100ms 落在循环（step1 起）的 step2 边界
    // stop(reset=true) 重建到自身 intro 起点
    player.stop('e1', true)
    expect(player.frame('e1')).toBe(0)
  })
})

describe('旧 signal 迟到 abort 不删新覆盖', () => {
  test('新请求接管后旧 signal abort：新覆盖存活并完成；stop 后迟到 abort 无副作用', async () => {
    const player = new EntityActionPlayer()
    const sp = sprite()
    const oldSignal = new AbortController()
    const first = player.play('e1', resolveSpriteActionBinding(sp, bind('once')), oldSignal.signal)
    const second = player.play('e1', resolveSpriteActionBinding(sp, bind('walk', true)))
    oldSignal.abort() // 旧 signal 迟到：不得删除新覆盖
    expect(player.hasOverride('e1')).toBe(true)
    await expect(first).resolves.toBeUndefined() // 旧 waiter 被新请求兑现（非 abort）
    player.advance(1000) // 循环覆盖继续存在（不会自然结束）
    expect(player.hasOverride('e1')).toBe(true)
    player.stop('e1', false) // stop 收尾循环覆盖
    await expect(second).resolves.toBeUndefined()
    expect(player.hasOverride('e1')).toBe(false)
    // stop 后再 abort 一个已被替换的 signal：无异常、无状态残留
    const controller = new AbortController()
    const pending = player.play(
      'e1',
      resolveSpriteActionBinding(sp, bind('once')),
      controller.signal,
    )
    player.stop('e1', false)
    controller.abort()
    await expect(pending).resolves.toBeUndefined()
    expect(player.frame('e1')).toBeUndefined()
  })
})

describe('相位和增量边界', () => {
  test('精确边界/半步 startAtMs 的帧号；dt=0 no-op；非法 dt 拒绝', () => {
    const action = sprite().poses.walk
    // 边界：startAtMs=100 恰好进入 step1
    expect(resolveSpriteActionPosition(action, 0, false, 100)).toMatchObject({
      stepIndex: 1,
      frame: 1,
      finished: false,
    })
    // 半步：startAtMs=150 在 step1 中段
    expect(resolveSpriteActionPosition(action, 0, false, 150)).toMatchObject({
      stepIndex: 1,
      elapsedInStepMs: 50,
      frame: 1,
    })
    // 非循环越尾 → 末步 finished
    expect(resolveSpriteActionPosition(action, 0, false, 1000)).toMatchObject({
      stepIndex: 2,
      finished: true,
    })
    const player = new EntityActionPlayer()
    player.replaceScene([
      { entity: 'e1', ...resolveSpriteActionBinding(sprite(), bind('walk', true)) },
    ])
    const before = player.capture()
    player.advance(0) // no-op
    expect(player.capture()).toEqual(before)
    expect(() => player.advance(-1)).toThrow('dtMs 必须为非负有限数')
    expect(() => player.advance(Number.NaN)).toThrow('dtMs 必须为非负有限数')
  })
  test('完整 cue 轨迹按步序一次发出（walk：step0 与 step2 的 sound）', () => {
    const cues: string[] = []
    const player = new EntityActionPlayer((_entity, cue) => {
      if (cue.kind === 'sound') cues.push(cue.asset)
    })
    player.replaceScene([
      { entity: 'e1', ...resolveSpriteActionBinding(sprite(), bind('walk', true)) },
    ])
    player.advance(100) // 跨 step0→1 边界
    player.advance(100) // 跨 step1→2 边界
    player.advance(100) // 循环回 loopFrom=1
    expect(cues).toEqual(['sfx.step0', 'sfx.step2']) // 每步 cue 恰一次、按序
  })
})
