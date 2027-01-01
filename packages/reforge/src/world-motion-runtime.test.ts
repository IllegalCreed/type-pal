import type { GridPos } from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import { ForegroundPoseCadence, WorldMotionRuntime } from './world-motion-runtime.js'

const pos = (col: number, row = 0): GridPos => ({ col, row, height: 0 })

describe('WorldMotionRuntime ownership', () => {
  test('foreground steps and explicit poses keep their score across late refreshes', () => {
    const cadence = new ForegroundPoseCadence()
    const step = { kind: 'nudgeParty', dx: 0, dy: -16 } as const
    const pose = { kind: 'setPartyFacing', facing: 'down', gesture: 4 } as const
    const wait = { kind: 'wait', ms: 100 } as const
    const issue = (now: number, command: Parameters<typeof cadence.observe>[0]) =>
      cadence.observe(command, now, 's001')
    issue(200, step)
    const first = issue(200, wait)
    expect(first?.ms).toBe(100)
    first?.settled(316.6)
    issue(316.6, step)
    const second = issue(316.6, wait)
    expect(second?.ms).toBeCloseTo(83.4)
    second?.settled(400)
    cadence.clear()
    // Actual ladder clock from 018. The second pose must end at 600 ms,
    // even though the first 400 ms timer settled 16.7 ms late.
    issue(1237022.1, { ...pose, gesture: 3 })
    issue(1237022.1, { ...wait, ms: 400 })?.settled(1237438.8)
    issue(1237438.8, pose)
    const held = issue(1237438.8, { ...wait, ms: 200 })
    expect(held?.ms).toBeCloseTo(183.3)
    held?.settled(1237772.1)
    issue(1237772.1, step)
    issue(1237772.1, pose)
    issue(1237772.1, { kind: 'clearDialog' })
    const stalled = issue(1237772.1, wait)
    expect(stalled?.ms).toBe(50)
    stalled?.settled(1237840)
    expect(issue(1237840, wait)).toBeUndefined()
    issue(1237840, pose)
    expect(issue(1237840, { ...wait, alignWorldCadence: true })).toBeUndefined()
  })

  test('party turns following an aligned wait stay on its beats until ownership changes', () => {
    const cadence = new ForegroundPoseCadence()
    const screen = { battle: false, dialogVisible: false, heldDialog: false, uncovered: true }
    const issue = (now: number, command: Parameters<typeof cadence.observe>[0], scene = 's206') =>
      cadence.observeForeground(command, now, scene, screen)
    const turn = { kind: 'setPartyFacing', facing: 'down' } as const
    const aligned = { kind: 'wait', ms: 1600, alignWorldCadence: true } as const
    const wait = { kind: 'wait', ms: 400 } as const

    // At the guard post, waiting 400 ms from the first late wake submitted
    // a frame of the guard's twentieth step with the follower still facing left.
    const first = issue(31661.6, aligned)
    expect(first?.ms).toBe(1600)
    first?.settled(33278.2)
    issue(33278.2, turn)
    const second = issue(33278.2, wait)
    expect(second?.ms).toBeCloseTo(383.4)
    second?.settled(33678.3)
    issue(33678.3, { ...turn, member: 1 })
    const third = issue(33678.3, { ...wait, ms: 800 })
    expect(third?.ms).toBeCloseTo(783.3)
    third?.settled(34700)
    issue(34700, turn)
    expect(issue(34700, wait)?.ms).toBe(200)

    issue(35000, aligned)?.settled(36601)
    issue(36601, turn, 's207')
    expect(issue(36601, wait, 's207')).toBeUndefined()
    issue(40000, aligned)?.settled(41601)
    cadence.observeForeground(turn, 41601, 's206', { ...screen, heldDialog: true })
    expect(issue(41601, wait)).toBeUndefined()
    issue(42000, aligned)?.settled(43601)
    issue(43617, turn)
    expect(issue(43617, wait)).toBeUndefined()
  })

  test('a sound inside one throw keeps its deadline without borrowing time from the next actor', () => {
    const cadence = new ForegroundPoseCadence()
    const target = { scene: 's003', entity: 'e58' }
    const step = { kind: 'nudgeEntity', target, dx: -16, dy: -8 } as const
    const wait = { kind: 'wait', ms: 100 } as const
    cadence.observe(step, 46448.9, target.scene)
    const launch = cadence.observe(wait, 46448.9, target.scene)
    expect(launch?.ms).toBe(100)
    launch?.settled(46565.6)
    cadence.observe({ kind: 'clearDialog' }, 46565.6, target.scene)
    cadence.observe({ kind: 'playSound', asset: 'sound.pal.090' }, 46565.6, target.scene)
    const landing = cadence.observe({ kind: 'wait', ms: 200 }, 46565.6, target.scene)
    expect(landing?.ms).toBeCloseTo(183.3)
    landing?.settled(46765.5)
    cadence.observe({ ...step, target: { ...target, entity: 'e57' } }, 46765.5, target.scene)
    expect(cadence.observe(wait, 46765.5, target.scene)?.ms).toBe(100)
  })

  test('owns the one-tick cadence, carry remainder and frozen-frame reset', () => {
    const motion = new WorldMotionRuntime(100)
    expect(motion.advanceCadence(60, false)).toBe(false)
    expect(motion.worldTick).toBe(0)
    expect(motion.advanceCadence(50, false)).toBe(true)
    expect(motion.worldTick).toBe(1)
    expect(motion.worldTicksThisFrame).toBe(1)
    expect(motion.elapsedWorldBeatMs).toBe(10)
    expect(motion.advanceCadence(1000, true)).toBe(false)
    expect(motion.worldTicksThisFrame).toBe(0)
    expect(motion.elapsedWorldBeatMs).toBe(10)
    expect(motion.advanceCadence(89, false)).toBe(false)
    expect(motion.advanceCadence(1, false)).toBe(true)
    expect(motion.worldTick).toBe(2)
    motion.resetCadence()
    expect(motion.advanceCadence(99, false)).toBe(false)
    // A complete beat held for the next commit is not partial progress
    // that a proximity poll may subtract from its own wait.
    expect(motion.advanceCadence(101, false)).toBe(true)
    expect(motion.elapsedWorldBeatMs).toBe(0)
    expect(motion.advanceCadence(0, false)).toBe(true)
  })

  test('party move replacement wakes the old waiter while abort rejects only the current waiter', async () => {
    const motion = new WorldMotionRuntime(100)
    const firstSignal = new AbortController()
    const first = motion.schedulePartyMove(pos(3), 'slow', firstSignal.signal)
    const secondSignal = new AbortController()
    const second = motion.schedulePartyMove(pos(7), 'fast', secondSignal.signal)
    await first
    expect(motion.partyMove).toMatchObject({ to: pos(7), speed: 'fast' })

    secondSignal.abort()
    await expect(second).rejects.toMatchObject({ name: 'AbortError' })
    expect(motion.partyMove).toBeNull()
    firstSignal.abort()
  })

  test('party endpoint completion detaches the abort listener before waking its waiter', async () => {
    const motion = new WorldMotionRuntime(100)
    const controller = new AbortController()
    const detach = vi.spyOn(controller.signal, 'removeEventListener')
    const done = motion.schedulePartyMove(pos(2), 'normal', controller.signal)
    const slot = motion.partyMove
    expect(slot).not.toBeNull()
    motion.completePartyMove(slot!)
    await done
    expect(motion.partyMove).toBeNull()
    expect(detach).toHaveBeenCalledOnce()
    controller.abort()
  })

  test('a RAF timestamp at the auto wait deadline commits the same world beat', () => {
    // 027 street recording. The timer for the previous step expires at 4472.4,
    // while subtracting the absolute RAF stamps gives 99.99999999999955 ms.
    const motion = new WorldMotionRuntime(100)
    expect(motion.advanceCadence(83.29999999999973, false)).toBe(false)
    expect(motion.advanceCadence(4472.4 - 4455.7, false)).toBe(true)
    expect(motion.advanceCadence(99.9, false)).toBe(false)
    expect(motion.advanceCadence(0.1, false)).toBe(true)
    expect(motion.worldTick).toBe(2)
  })

  test('a stalled frame drops backlog beyond one world tick', () => {
    const motion = new WorldMotionRuntime(100)
    // dt=250（≥2×stepMs 的停顿帧）：只走一拍，150 剩余被钳为 0
    expect(motion.advanceCadence(250, false)).toBe(true)
    expect(motion.worldTick).toBe(1)
    expect(motion.worldTicksThisFrame).toBe(1)
    // 余数已丢弃：紧接的 99ms 帧不得提前成拍
    expect(motion.advanceCadence(99, false)).toBe(false)
    expect(motion.worldTick).toBe(1)
    expect(motion.worldTicksThisFrame).toBe(0)
    // 重新积满整步才走下一拍
    expect(motion.advanceCadence(100, false)).toBe(true)
    expect(motion.worldTick).toBe(2)
  })

  test('a replaced party move cannot complete the current move', async () => {
    const motion = new WorldMotionRuntime(100)
    const firstSignal = new AbortController()
    const first = motion.schedulePartyMove(pos(3), 'slow', firstSignal.signal)
    const firstSlot = motion.partyMove
    expect(firstSlot).not.toBeNull()
    const secondSignal = new AbortController()
    const second = motion.schedulePartyMove(pos(7), 'fast', secondSignal.signal)
    await first // 替换即兑现旧等待者（existing-proof 臂的正控）
    const secondSlot = motion.partyMove
    expect(secondSlot).toMatchObject({ to: pos(7), speed: 'fast' })
    let secondSettled = false
    void second.then(() => {
      secondSettled = true
    })
    motion.completePartyMove(firstSlot!) // 陈旧槽：身份守卫必须挡下，不得兑现新等待者
    await Promise.resolve()
    expect(secondSettled).toBe(false)
    expect(motion.partyMove).toBe(secondSlot)
    motion.completePartyMove(secondSlot!) // 当前槽：兑现并清槽
    await second
    expect(secondSettled).toBe(true)
    expect(motion.partyMove).toBeNull()
    firstSignal.abort()
    secondSignal.abort()
  })

  test('stopping the script completes its party move before a late abort', async () => {
    const motion = new WorldMotionRuntime(100)
    const controller = new AbortController()
    const detached = vi.spyOn(controller.signal, 'removeEventListener')
    const moving = motion.schedulePartyMove(pos(5), 'normal', controller.signal)
    expect(motion.partyMove).not.toBeNull()
    motion.resolvePartyMove()
    controller.abort()
    await expect(moving).resolves.toBeUndefined()
    expect(detached).toHaveBeenCalledExactlyOnceWith('abort', expect.any(Function))
    expect(motion.partyMove).toBeNull()
  })
})
