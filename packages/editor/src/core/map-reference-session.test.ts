import { describe, expect, test } from 'vitest'
import { deferred } from './__tests__/author-save-fixture.js'
import { holdMapReads, openMapReferenceProject } from './__tests__/map-reference-project.js'
import { EditSession } from './edit-session.js'
import type { MapReferenceEdgeBatch } from './map-reference-facts.js'

describe('map reference ownership', () => {
  test('结构克隆/他 session state 整串拒收；当前 state 返回同一 batch', async () => {
    const lab = await openMapReferenceProject(1)
    const session = new EditSession(lab.state, {
      loadMap: (_id, path) => lab.readMapAtPath(path),
    })
    const viaCurrent = session.getCurrentMapReferenceBatch(session.getState())
    expect(viaCurrent).toBe(session.getMapReferenceBatch())
    expect(() => session.getCurrentMapReferenceBatch(structuredClone(lab.state))).toThrow(
      '地图引用许可不属于当前编辑会话。',
    )
    const other = new EditSession(structuredClone(lab.state), {
      loadMap: (_id, path) => lab.readMapAtPath(path),
    })
    expect(() => session.getCurrentMapReferenceBatch(other.getState())).toThrow(
      '地图引用许可不属于当前编辑会话。',
    )
  })
})

describe('unsubscribe during scanning', () => {
  test('扫描挂起期退订一个监听：幸存者收终态更新，退订者不再被调用', async () => {
    const lab = await openMapReferenceProject(1)
    const gate = holdMapReads(lab)
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    let keptCalls = 0
    let keptTerminal = false
    const kept = session.subscribeMapReferences(() => {
      keptCalls++
      const batch = session.getMapReferenceBatch()
      if (!batch.running && batch.done) keptTerminal = true
    })
    let removedCalls = 0
    const removed = session.subscribeMapReferences(() => {
      removedCalls++
    })
    const scanning = session.ensureMapReferencesIndexed()
    await gate.waitForReads(2)
    removed()
    const removedAt = removedCalls
    expect(removedCalls).toBeGreaterThan(0)
    for (const id of lab.mapIds) gate.release(id)
    await scanning
    kept()
    expect(keptCalls).toBeGreaterThan(removedAt)
    expect(keptTerminal).toBe(true)
    expect(removedCalls).toBe(removedAt)
    expect(session.getMapReferenceBatch()).toMatchObject({ completed: 2, total: 2, done: true })
  })
})

describe('independent reference notifications', () => {
  test('引用通知发生；全局订阅零调用且 version/historyVersion/dirty 不变', async () => {
    const lab = await openMapReferenceProject(1)
    const session = new EditSession(lab.state, {
      loadMap: (_id, path) => lab.readMapAtPath(path),
    })
    let globalCalls = 0
    const stopGlobal = session.subscribe(() => {
      globalCalls++
    })
    let refCalls = 0
    const stopRef = session.subscribeMapReferences(() => {
      refCalls++
    })
    const before = {
      version: session.getVersion(),
      history: session.getHistoryVersion(),
      dirty: session.isDirty(),
    }
    const batch = await session.ensureMapReferencesIndexed()
    expect(batch).toMatchObject({ completed: 2, total: 2, done: true })
    expect(refCalls).toBeGreaterThanOrEqual(2)
    expect(globalCalls).toBe(0)
    expect(session.getVersion()).toBe(before.version)
    expect(session.getHistoryVersion()).toBe(before.history)
    expect(session.isDirty()).toBe(before.dirty)
    stopGlobal()
    stopRef()
  })
})

describe('saved state and reference memoization', () => {
  test('markSaved 后 batch 同引用且 generation/refVersion 不变', async () => {
    const lab = await openMapReferenceProject(1)
    const session = new EditSession(lab.state, {
      loadMap: (_id, path) => lab.readMapAtPath(path),
    })
    await session.ensureMapReferencesIndexed()
    const before = session.getMapReferenceBatch()
    const generation = before.generation
    const refVersion = session.getMapReferenceVersion()
    let globalCalls = 0
    const stop = session.subscribe(() => {
      globalCalls++
    })
    session.markSaved()
    stop()
    expect(globalCalls).toBe(1)
    const after = session.getMapReferenceBatch()
    expect(after).toBe(before)
    expect(after.generation).toBe(generation)
    expect(session.getMapReferenceVersion()).toBe(refVersion)
  })
})

describe('concurrent scans share one read', () => {
  test('a subscriber requesting the same map scan at start joins the active scan', async () => {
    const lab = await openMapReferenceProject(0)
    const session = new EditSession(lab.state, {
      loadMap: (_id, path) => lab.readMapAtPath(path),
    })
    const observed: Array<{ running: boolean; completed: number }> = []
    let requested = false
    let reentered: ReturnType<EditSession['ensureMapReferencesIndexed']> | undefined
    const unsubscribe = session.subscribeMapReferences(() => {
      const { running, completed } = session.getMapReferenceBatch()
      observed.push({ running, completed })
      if (running && !requested) {
        requested = true
        reentered = session.ensureMapReferencesIndexed()
      }
    })
    try {
      const [first, second] = await Promise.all([session.ensureMapReferencesIndexed(), reentered])
      expect(first).toMatchObject({ done: true, completed: 1, failures: [] })
      expect(second).toBe(first)
      expect(observed).toEqual([
        { running: true, completed: 0 },
        { running: false, completed: 1 },
      ])
      expect(session.getMapDocumentStatus('start')).toEqual({ state: 'unloaded' })
      expect(session.isDirty()).toBe(false)
    } finally {
      unsubscribe()
    }
  })

  test('同一挂起扫描上第二个 ensure：每图恰读一次、单次 initial-terminal 通知、同结果 batch', async () => {
    const lab = await openMapReferenceProject(2)
    const gate = holdMapReads(lab)
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    const batches: MapReferenceEdgeBatch[] = []
    const stop = session.subscribeMapReferences(() => {
      batches.push(session.getMapReferenceBatch())
    })
    const first = session.ensureMapReferencesIndexed()
    await gate.waitForReads(3)
    const second = session.ensureMapReferencesIndexed()
    for (const id of lab.mapIds) gate.release(id)
    const [b1, b2] = await Promise.all([first, second])
    stop()
    expect([...gate.started].sort()).toEqual([...lab.mapIds].sort())
    expect(b1).toEqual(b2)
    expect(b1).toMatchObject({ completed: 3, total: 3, done: true, running: false })
    const runningWindows = batches.filter((batch) => batch.running)
    expect(runningWindows).toHaveLength(1)
  })
})

describe('failed reads are retained', () => {
  test('一次失败后默认 ensure：零新读取、同失败快照、generation 不变', async () => {
    const lab = await openMapReferenceProject(1)
    const gate = holdMapReads(lab, (id) =>
      id === 'indexed-1' ? new Error('磁盘读取失败') : undefined,
    )
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    const first = session.ensureMapReferencesIndexed()
    await gate.waitForReads(2)
    gate.release('start')
    const failed = await first
    expect(failed.failures).toEqual([
      expect.objectContaining({ mapId: 'indexed-1', message: '磁盘读取失败' }),
    ])
    const callsAfterFirst = gate.started.length
    const generationAfterFirst = failed.generation
    const second = await session.ensureMapReferencesIndexed()
    expect(gate.started.length).toBe(callsAfterFirst)
    expect(second.failures).toEqual(failed.failures)
    expect(second.generation).toBe(generationAfterFirst)
    expect(second.done).toBe(true)
    expect(second.completed).toBe(2)
  })
})

describe('explicit retry of failed reads', () => {
  test('先失败后 retryFailures:true 健康读取：done、零失败、覆盖完整、无 dirty/history', async () => {
    const lab = await openMapReferenceProject(1)
    let failOnce = true
    const gate = holdMapReads(lab, (id) => {
      if (id !== 'indexed-1' || !failOnce) return undefined
      failOnce = false
      return new Error('磁盘读取失败')
    })
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    const firstScan = session.ensureMapReferencesIndexed()
    await gate.waitForReads(2)
    gate.release('start')
    await firstScan
    const historyBefore = session.getHistoryVersion()
    const versionBefore = session.getVersion()
    const retry = session.ensureMapReferencesIndexed({ retryFailures: true })
    await gate.waitForReads(3)
    gate.release('indexed-1')
    const retried = await retry
    expect(retried).toMatchObject({ completed: 2, total: 2, done: true, failures: [] })
    expect(retried.coverage.map((entry) => entry.mapId).sort()).toEqual([...lab.mapIds].sort())
    expect(session.isDirty()).toBe(false)
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getVersion()).toBe(versionBefore)
    expect(Object.keys(session.getState().maps)).toEqual([])
  })
})

describe('messages from non-Error rejections', () => {
  test('loadMap 拒绝自有字符串：fail-closed 消息恰为 String(cause)', async () => {
    const lab = await openMapReferenceProject(1)
    const gate = holdMapReads(lab, (id) => (id === 'indexed-1' ? 'owned-io-refusal' : undefined))
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    const scanning = session.ensureMapReferencesIndexed()
    await gate.waitForReads(2)
    gate.release('start')
    const batch = await scanning
    expect(batch.failures).toEqual([
      expect.objectContaining({ mapId: 'indexed-1', message: 'owned-io-refusal' }),
    ])
    expect(batch.failures[0]?.message).not.toMatch(/Error|undefined/)
  })
})

describe('progress before terminal state', () => {
  test('9 图挂起：快照出现 completed=8/running=true，随后终态 completed=9', async () => {
    const lab = await openMapReferenceProject(8)
    const gate = holdMapReads(lab)
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    const snapshots: { completed: number; running: boolean; done: boolean }[] = []
    const eightCompleted = deferred()
    const stop = session.subscribeMapReferences(() => {
      const batch = session.getMapReferenceBatch()
      snapshots.push({ completed: batch.completed, running: batch.running, done: batch.done })
      if (batch.completed === 8 && batch.running) eightCompleted.resolve()
    })
    const scanning = session.ensureMapReferencesIndexed()
    await gate.waitForReads(6)
    for (const id of lab.mapIds.slice(0, 8)) gate.release(id)
    await eightCompleted.promise
    const progressIndex = snapshots.findIndex((s) => s.completed === 8 && s.running)
    gate.release('indexed-8')
    const final = await scanning
    stop()
    const finalIndex = snapshots.findIndex((s) => s.completed === 9 && !s.running)
    expect(progressIndex).toBeGreaterThanOrEqual(0)
    expect(finalIndex).toBeGreaterThan(progressIndex)
    expect(final).toMatchObject({ completed: 9, total: 9, done: true, running: false })
  })
})

describe('bounded map reader concurrency', () => {
  test('8 图按住前 6：放行 1 张后恰第 7 张开始、第 8 张仍排队', async () => {
    const lab = await openMapReferenceProject(7)
    const gate = holdMapReads(lab)
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    const scanning = session.ensureMapReferencesIndexed()
    await gate.waitForReads(6)
    expect(new Set(gate.started).size).toBe(6)
    gate.release('start')
    await gate.waitForReads(7)
    expect(new Set(gate.started.slice(0, 7)).size).toBe(7)
    expect(gate.started.length).toBe(7)
    for (const id of lab.mapIds.slice(1)) gate.release(id)
    await gate.waitForReads(8)
    gate.release('indexed-7')
    const batch = await scanning
    expect(batch).toMatchObject({ completed: 8, total: 8, done: true })
    expect(new Set(gate.started).size).toBe(8)
    expect(gate.peakActiveReads).toBe(6)
  })
})

describe('scanning without observers', () => {
  test('扫描中途退订唯一监听：全部地图完成、batch/refVersion 正确', async () => {
    const lab = await openMapReferenceProject(1)
    const gate = holdMapReads(lab)
    const session = new EditSession(lab.state, { loadMap: gate.loadMap })
    let calls = 0
    const stop = session.subscribeMapReferences(() => {
      calls++
    })
    const scanning = session.ensureMapReferencesIndexed()
    await gate.waitForReads(2)
    const versionAtUnsubscribe = session.getMapReferenceVersion()
    stop()
    const callsAtUnsubscribe = calls
    for (const id of lab.mapIds) gate.release(id)
    const batch = await scanning
    expect(calls).toBe(callsAtUnsubscribe)
    expect(batch).toMatchObject({ completed: 2, total: 2, done: true, running: false })
    expect(session.getMapReferenceVersion()).toBeGreaterThan(versionAtUnsubscribe)
    expect(
      session
        .getMapReferenceBatch()
        .coverage.map((entry) => entry.mapId)
        .sort(),
    ).toEqual([...lab.mapIds].sort())
  })
})

describe('unconfigured map loader', () => {
  test('无 loadMap 选项：每图恰抛未配置消息、不完成健康批、零 hydrate/history', async () => {
    const lab = await openMapReferenceProject(2)
    const session = new EditSession(lab.state)
    const mapsBefore = session.getState().maps
    const historyBefore = session.getHistoryVersion()
    const versionBefore = session.getVersion()
    const batch = await session.ensureMapReferencesIndexed()
    expect(batch.failures.map((f) => [f.mapId, f.message]).sort()).toEqual([
      ['indexed-1', '未配置地图加载器，无法读取 "indexed-1"'],
      ['indexed-2', '未配置地图加载器，无法读取 "indexed-2"'],
      ['start', '未配置地图加载器，无法读取 "start"'],
    ])
    expect(batch.completed).toBe(3)
    expect(batch.facts).toEqual([])
    expect(session.getState().maps).toBe(mapsBefore)
    expect(Object.keys(session.getState().maps)).toEqual([])
    expect(session.getHistoryVersion()).toBe(historyBefore)
    expect(session.getVersion()).toBe(versionBefore)
    expect(session.isDirty()).toBe(false)
  })
})
