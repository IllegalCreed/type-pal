import { expect, test, vi } from 'vitest'
import { frameFixture } from './__tests__/runtime-frame-fixture.js'
import { RuntimeFrameSession } from './runtime-frame-session.js'

test('frame phases preserve synchronous order and route once after world advancement', () => {
  const f = frameFixture()
  f.state.pressed.add('Enter')
  f.tick(100)
  expect(f.events).toEqual([
    ['activate'],
    ['resume'],
    ['fade', 100],
    ['dialogue'],
    ['keys'],
    ['hostiles', 0],
    ['moves', 0, ['Enter']],
    ['mounts'],
    ['lifecycle', false, false],
    ['actions', 0],
    ['battle', 0, ['Enter'], 100],
    ['input', ['Enter'], 100],
    ['world'],
  ])
  expect(f.session.now).toBe(100)
})

test('battle ownership is sampled after world advancement and consumes rendering and input', () => {
  const f = frameFixture()
  f.ports.advanceMoves = () => {
    f.events.push(['moves'])
    f.state.battle = true
  }
  f.tick(100)
  expect(f.events.map((e) => e[0])).toEqual([
    'activate',
    'resume',
    'fade',
    'dialogue',
    'keys',
    'hostiles',
    'moves',
    'mounts',
    'lifecycle',
    'actions',
    'battle',
  ])
})

test('a world paint waiter survives a battle frame and resumes after the actual world draw', async () => {
  const f = frameFixture()
  const controller = new AbortController()
  const detach = vi.spyOn(controller.signal, 'removeEventListener')
  const settled = vi.fn(() => f.events.push(['next cue']))
  const done = f.session.waitForWorldPaint(controller.signal).then(settled)
  f.state.battle = true
  await f.tick(100)
  expect(settled).not.toHaveBeenCalled()

  f.state.battle = false
  await f.tick(116)
  await done
  expect(f.events.slice(-2)).toEqual([['world'], ['next cue']])
  controller.abort()
  await f.tick(132)
  expect(settled).toHaveBeenCalledTimes(1)
  expect(detach).toHaveBeenCalledTimes(1)
})

test('a visible-world waiter survives held output while ordinary paint waiters keep their contract', async () => {
  const f = frameFixture()
  let exposesWorld = false
  f.ports.presentWorld = (_now, reportVisibleWorldPaint) => {
    if (exposesWorld) reportVisibleWorldPaint?.()
  }
  const controller = new AbortController()
  const seen = vi.fn()
  const visible = f.session.waitForWorldPaint(controller.signal, true).then(seen)
  const ordinary = f.session.waitForWorldPaint(controller.signal)

  await f.tick(100)
  await ordinary
  expect(seen).not.toHaveBeenCalled()

  exposesWorld = true
  await f.tick(116)
  await visible
  expect(seen).toHaveBeenCalledOnce()
})

test('cancels a pending world paint waiter when its script is aborted', async () => {
  const f = frameFixture()
  const controller = new AbortController()
  const detach = vi.spyOn(controller.signal, 'removeEventListener')
  const done = f.session.waitForWorldPaint(controller.signal)
  controller.abort()
  await expect(done).rejects.toMatchObject({ name: 'AbortError' })
  await f.tick(100)
  expect(detach).toHaveBeenCalledTimes(1)
})

test('modal activation freezes the current frame while key consumption and world presentation continue', () => {
  const f = frameFixture()
  f.tick(100)
  f.events.length = 0
  f.ports.activateConfirm = () => {
    f.events.push(['activate'])
    f.state.frozen = true
  }
  f.tick(9100)
  expect(f.session.now).toBe(100)
  expect(f.events).toEqual([
    ['activate'],
    ['resume'],
    ['dialogue'],
    ['keys'],
    ['clearTicks'],
    ['battle', 0, [], 100],
    ['input', [], 9100],
    ['world'],
  ])
})

test('pause consumes wall time without catch-up and ordinary long frames stay capped', () => {
  const f = frameFixture()
  f.tick(100)
  f.state.frozen = true
  f.tick(10000)
  expect(f.session.now).toBe(100)
  f.state.frozen = false
  f.events.length = 0
  f.tick(10010)
  expect(f.session.now).toBe(110)
  expect(f.events).toContainEqual(['moves', 10, []])
  f.tick(30000)
  expect(f.session.now).toBe(210)
})

test('single step is consumed once and advances world but not fade or entity presentation', () => {
  const f = frameFixture()
  f.tick(100)
  f.session.setStepActive(true)
  f.tick(9000)
  expect(f.session.now).toBe(100)
  f.events.length = 0
  f.session.requestStep()
  f.tick(9001)
  expect(f.session.now).toBe(200)
  expect(f.events).toEqual([
    ['activate'],
    ['resume'],
    ['dialogue'],
    ['keys'],
    ['hostiles', 100],
    ['moves', 100, []],
    ['mounts'],
    ['lifecycle', false, true],
    ['battle', 100, [], 200],
    ['input', [], 9001],
    ['world'],
  ])
  f.events.length = 0
  f.tick(9500)
  expect(f.events).toContainEqual(['clearTicks'])
  expect(f.events.some((e) => e[0] === 'moves')).toBe(false)
  expect(f.session.now).toBe(200)
})

test.each([
  'disable',
  'reset',
] as const)('%s step mode clears a queued step without replay', (mode) => {
  const f = frameFixture()
  f.tick(100)
  f.session.setStepActive(true)
  f.session.requestStep()
  if (mode === 'disable') f.session.setStepActive(false)
  else f.session.resetStep()
  f.tick(110)
  expect(f.session.stepActive).toBe(false)
  expect(f.session.now).toBe(110)
})

test('step request under a modal preserves existing lifecycle arguments without advancing presentation', () => {
  const f = frameFixture()
  f.tick(100)
  f.state.frozen = true
  f.session.setStepActive(true)
  f.session.requestStep()
  f.events.length = 0
  f.tick(1000)
  expect(f.events).toContainEqual(['lifecycle', true, true])
  expect(f.events.some((e) => e[0] === 'fade' || e[0] === 'actions')).toBe(false)
  expect(f.session.now).toBe(200)
})

test('waits settle once in reverse registration order at the gameplay deadline and detach abort listeners', async () => {
  const f = frameFixture()
  f.tick(100)
  const signal = new AbortController(),
    remove = vi.spyOn(signal.signal, 'removeEventListener')
  const order: string[] = []
  const a = f.session.wait(100, signal.signal).then(() => order.push('a'))
  const b = f.session.wait(100, signal.signal).then(() => order.push('b'))
  f.tick(199)
  await Promise.resolve()
  expect(order).toEqual([])
  f.tick(200)
  await Promise.all([a, b])
  expect(order).toEqual(['b', 'a'])
  expect(remove).toHaveBeenCalledTimes(2)
  signal.abort()
  f.tick(300)
  f.session.clearWaits()
  expect(order).toEqual(['b', 'a'])
})

test.each([
  0, 1_500,
])('startup waits preserve their requested time at first frame %i', async (firstFrame) => {
  const f = frameFixture()
  const signal = new AbortController().signal
  const events: string[] = []
  const paused = f.session.scheduleWait(125, signal)
  paused.setPaused(true)
  const active = f.session.scheduleWait(125, signal)
  active.setPaused(true)
  active.setPaused(false)
  const complete = Promise.all([
    f.session.wait(0, signal).then(() => events.push('zero')),
    active.done.then(() => events.push('active')),
    paused.done.then(() => events.push('paused')),
  ])
  await f.tick(firstFrame)
  expect(events).toEqual(['zero'])
  expect([active.remainingMs, paused.remainingMs]).toEqual([125, 125])
  await f.tick(firstFrame + 100)
  expect([active.remainingMs, paused.remainingMs]).toEqual([25, 125])
  paused.setPaused(false)
  await f.tick(firstFrame + 125)
  expect(events).toEqual(['zero', 'active'])
  expect(paused.remainingMs).toBe(100)
  await f.tick(firstFrame + 225)
  await complete
  expect(events).toEqual(['zero', 'active', 'paused'])
})

test('a first-frame step spends one step from an existing script wait', async () => {
  const frame = frameFixture()
  const wait = frame.session.scheduleWait(150, new AbortController().signal)
  frame.session.setStepActive(true)
  frame.session.requestStep()

  await frame.tick(1500)

  expect(frame.session.now).toBe(1500)
  expect(wait.remainingMs).toBe(50)
  await frame.tick(2500)
  expect(wait.remainingMs).toBe(50)

  frame.session.requestStep()
  await frame.tick(2501)
  expect(frame.session.now).toBe(1600)
  expect(wait.remainingMs).toBe(0)
  await wait.done
})

test('aborted wait rejects with the existing protocol while unrelated pending wait can finish', async () => {
  const f = frameFixture()
  f.tick(100)
  const a = new AbortController(),
    b = new AbortController()
  const remove = vi.spyOn(a.signal, 'removeEventListener')
  const cancelled = f.session.wait(200, a.signal).catch((error) => error)
  const live = f.session.wait(200, b.signal)
  a.abort()
  expect(await cancelled).toMatchObject({
    name: 'AbortError',
    message: '脚本等待所属 runner 已取消',
  })
  expect(remove).toHaveBeenCalledTimes(1)
  f.tick(200)
  f.tick(300)
  await live
})

test('a paused timer retains its remainder across repeated ownership notifications and detaches on abort', async () => {
  const f = frameFixture()
  await f.tick(100)
  const controller = new AbortController()
  const timer = f.session.scheduleWait(300, controller.signal)
  const done = vi.fn()
  const pending = timer.done.then(done, (error) => error)
  await f.tick(200)
  timer.setPaused(true)
  expect(timer.remainingMs).toBe(200)
  await f.tick(300)
  timer.setPaused(true)
  await f.tick(400)
  expect(timer.remainingMs).toBe(200)
  expect(done).not.toHaveBeenCalled()
  timer.setPaused(false)
  await f.tick(500)
  timer.setPaused(false)
  expect(timer.remainingMs).toBe(100)
  await f.tick(600)
  await pending
  expect(done).toHaveBeenCalledTimes(1)
  expect(timer.remainingMs).toBe(0)

  const cancelled = f.session.scheduleWait(300, controller.signal)
  const rejected = cancelled.done.catch((error) => error)
  cancelled.setPaused(true)
  controller.abort()
  expect(await rejected).toMatchObject({ name: 'AbortError' })
  cancelled.setPaused(false)
  await f.tick(700)
  f.session.clearWaits()
  expect(cancelled.remainingMs).toBe(0)
  expect(done).toHaveBeenCalledTimes(1)
})

test('pre-aborted signal never leaves a waiter and clear keeps that rejection identity', async () => {
  const f = frameFixture(),
    controller = new AbortController()
  controller.abort()
  const result = f.session.wait(100, controller.signal).catch((error) => error)
  f.session.clearWaits()
  f.tick(1000)
  expect(await result).toMatchObject({ name: 'AbortError' })
})

test('clear resolves remaining waits without waiting for time and never replaces an existing abort error', async () => {
  const f = frameFixture(),
    controller = new AbortController()
  const cancelled = f.session.wait(99999, controller.signal).catch((error) => error)
  const live = f.session.wait(99999, new AbortController().signal).then(
    () => 'resolved',
    () => 'rejected',
  )
  controller.abort()
  const failure = await cancelled
  f.session.clearWaits()
  expect(await live).toBe('resolved')
  expect(await cancelled).toBe(failure)
  f.session.clearWaits()
})

test('modal freezes wait completion; leaving it does not accumulate hidden wall time', async () => {
  const f = frameFixture()
  f.tick(100)
  let completed = false
  const wait = f.session.wait(50, new AbortController().signal).then(() => {
    completed = true
  })
  f.state.frozen = true
  f.tick(10000)
  await Promise.resolve()
  expect(completed).toBe(false)
  f.state.frozen = false
  f.tick(10040)
  await Promise.resolve()
  expect(completed).toBe(false)
  f.tick(10050)
  await wait
  expect(completed).toBe(true)
})

test('a failed frame rejects without later input or render work', async () => {
  const f = frameFixture(),
    error = new Error('frame failure')
  f.ports.advanceMoves = () => {
    throw error
  }
  await expect(f.tick(100)).rejects.toBe(error)
  expect(f.events.map((e) => e[0])).toEqual([
    'activate',
    'resume',
    'fade',
    'dialogue',
    'keys',
    'hostiles',
  ])
})

test('new frame sessions have independent clocks, single-step requests and wait queues', async () => {
  const f = frameFixture(),
    other = new RuntimeFrameSession(100)
  f.tick(100)
  f.session.setStepActive(true)
  f.session.requestStep()
  let settled = false
  const wait = f.session.wait(10, new AbortController().signal).then(() => {
    settled = true
  })
  other.clearWaits()
  await Promise.resolve()
  expect(settled).toBe(false)
  expect(other.now).toBe(0)
  expect(other.stepActive).toBe(false)
  f.tick(200)
  await wait
  expect(f.session.now).toBe(200)
})

test('混合截止时间的等待按到期子集逆向结算,零毫秒等待在下一帧边界先行完成', async () => {
  const f = frameFixture()
  f.tick(100)
  const order: string[] = []
  const a = f.session.wait(50, new AbortController().signal).then(() => order.push('a'))
  const b = f.session.wait(50, new AbortController().signal).then(() => order.push('b'))
  const zero = f.session.wait(0, new AbortController().signal).then(() => order.push('z'))
  const late = f.session.wait(150, new AbortController().signal).then(() => order.push('l'))
  f.tick(150)
  await Promise.all([a, b, zero])
  // 到期子集(z/b/a)按注册逆序结算且含 >= 边界;未到期的 l 保持挂起,不因他人到期被连带结算。
  expect(order).toEqual(['z', 'b', 'a'])
  f.tick(250)
  await late
  expect(order).toEqual(['z', 'b', 'a', 'l'])
})

test('暂停后恢复的淡入从 gameplay 时间推进,不采用墙钟时间', () => {
  const f = frameFixture()
  f.tick(100)
  f.events.length = 0
  f.state.frozen = true
  f.tick(5000)
  // 冻结帧不推淡入。
  expect(f.events.some((event) => event[0] === 'fade')).toBe(false)
  f.events.length = 0
  f.state.frozen = false
  f.tick(5100)
  // 恢复帧的淡入收到 gameplay now(200),绝非 realNow(5100)或冻结前的旧时刻。
  expect(f.events.filter((event) => event[0] === 'fade')).toEqual([['fade', 200]])
})
