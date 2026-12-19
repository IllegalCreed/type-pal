import type { EntityDef } from '@type-pal/content'
import { expect, test } from 'vitest'
import { instantiateMainBindings } from './__tests__/main-binding-fixture.js'
import {
  DeferredTouchTrigger,
  type DeferredTouchTriggerClaim,
  watchTouchReplacement,
} from './deferred-trigger.js'

const sceneSessionId = 's001:1'

function touchClaim(): DeferredTouchTriggerClaim {
  return {
    sceneSessionId,
    entityId: 'door',
    triggerRevision: 3,
  }
}

function fixture() {
  const pending = new DeferredTouchTrigger()
  const delivered: DeferredTouchTriggerClaim[] = []
  const options: Parameters<typeof pending.drain>[0] = {
    sceneSessionId,
    busy: false,
    disposition: () => 'ready',
    fire: (claim) => {
      delivered.push(claim)
      return true
    },
  }
  return { pending, delivered, options }
}

test('a busy runner holds the first landing and delivers it only once after it frees the slot', () => {
  const { pending, delivered, options } = fixture()
  const accepted = touchClaim()
  expect(pending.enqueue(accepted)).toBe(true)
  expect(pending.enqueue({ ...touchClaim(), entityId: 'another-door' })).toBe(false)

  expect(pending.drain({ ...options, busy: true })).toBe('held')
  expect(pending.pending).toBe(true)
  expect(delivered).toEqual([])

  const delivery = pending.drain(options)
  if (typeof delivery === 'string') throw new Error(`未交付触碰事件 ${delivery}`)
  expect(delivery.kind).toBe('started')
  expect(delivered).toEqual([accepted])
  expect(pending.pending).toBe(false)
  expect(pending.blocksAutoSafePoint).toBe(true)
  delivery.release()
  expect(pending.blocksAutoSafePoint).toBe(false)
  expect(pending.drain(options)).toBe('empty')
  expect(delivered).toEqual([accepted])
})

test('a change of scene session discards the landing before consulting its disposition', () => {
  const { pending, delivered, options } = fixture()
  const checked: string[] = []
  pending.enqueue(touchClaim())
  expect(
    pending.drain({
      ...options,
      sceneSessionId: 's001:2',
      disposition(claim) {
        checked.push(claim.entityId)
        return 'ready'
      },
    }),
  ).toBe('dropped')
  expect(checked).toEqual([])
  expect(pending.drain(options)).toBe('empty')
  expect(delivered).toEqual([])
})

test('invalidating one target only discards a claim for that entity', () => {
  const { pending, delivered, options } = fixture()
  pending.enqueue(touchClaim())
  expect(pending.clearEntity('other')).toBe(false)
  expect(pending.pending).toBe(true)
  expect(pending.clearEntity('door')).toBe(true)
  expect(pending.drain(options)).toBe('empty')
  expect(delivered).toEqual([])
})

test('a landing that fails the live disposition check is never delivered', () => {
  const { pending, delivered, options } = fixture()
  pending.enqueue(touchClaim())
  expect(pending.drain({ ...options, disposition: () => 'drop' })).toBe('dropped')
  expect(pending.drain(options)).toBe('empty')
  expect(delivered).toEqual([])
})

test('a temporarily suspended target keeps the same landing until it can trigger', () => {
  const { pending, delivered, options } = fixture()
  const accepted = touchClaim()
  pending.enqueue(accepted)
  expect(pending.drain({ ...options, disposition: () => 'hold' })).toBe('held')
  expect(pending.pending).toBe(true)
  expect(delivered).toEqual([])
  expect(pending.drain(options)).toMatchObject({ kind: 'started' })
  expect(delivered).toEqual([accepted])
})

test('teardown clears a queued landing so the next scene can accept a new one', () => {
  const { pending, delivered, options } = fixture()
  pending.enqueue(touchClaim())
  expect(pending.drain({ ...options, busy: true })).toBe('held')
  expect(pending.blocksAutoSafePoint).toBe(true)
  pending.clear()
  expect(pending.drain(options)).toBe('empty')
  expect(pending.blocksAutoSafePoint).toBe(false)
  expect(delivered).toEqual([])

  const nextScene = { ...touchClaim(), sceneSessionId: 's002:1' }
  expect(pending.enqueue(nextScene)).toBe(true)
  expect(pending.drain({ ...options, sceneSessionId: nextScene.sceneSessionId })).toMatchObject({
    kind: 'started',
  })
  expect(delivered).toEqual([nextScene])
})

test('teardown also releases the fence for an already delivered landing', () => {
  const { pending, delivered, options } = fixture()
  const accepted = touchClaim()
  pending.enqueue(accepted)
  expect(pending.drain(options)).toMatchObject({ kind: 'started' })
  expect(pending.pending).toBe(false)
  expect(pending.blocksAutoSafePoint).toBe(true)

  pending.clear()
  expect(pending.blocksAutoSafePoint).toBe(false)
  expect(pending.drain(options)).toBe('empty')
  expect(delivered).toEqual([accepted])
})

test('a target that cannot start releases the landing without adding a delivery fence', () => {
  const { pending, delivered, options } = fixture()
  const attempts: string[] = []
  pending.enqueue(touchClaim())
  expect(
    pending.drain({
      ...options,
      fire: ({ entityId }) => {
        attempts.push(entityId)
        return false
      },
    }),
  ).toBe('dropped')
  expect(attempts).toEqual(['door'])
  expect(pending.blocksAutoSafePoint).toBe(false)
  expect(pending.drain(options)).toBe('empty')
  expect(delivered).toEqual([])
})

test('a touch can give its spot only to a newly visible trigger on the same tile', () => {
  const actor = (id: string, hidden: boolean): EntityDef => ({
    id,
    hidden,
    pos: { col: 93, row: 36, height: 0 },
    sprite: id,
    pages: [
      { trigger: { on: 'touch', range: 2, stages: [{ body: [{ kind: 'wait', ms: 100 }] }] } },
    ],
  })
  const owner = actor('performer', false)
  const successor = actor('speaker', true)
  const existing = actor('other', false)
  const watch = watchTouchReplacement(owner, [owner, successor, existing])
  expect(watch).toBeDefined()
  successor.hidden = false
  expect(watch?.(successor)).toBe(false)
  owner.hidden = true
  expect(watch?.(existing)).toBe(false)
  expect(watch?.(successor)).toBe(true)
  successor.pos.col++
  expect(watch?.(successor)).toBe(false)
  owner.hidden = false
  successor.hidden = true
  expect(watchTouchReplacement(owner, [owner, successor])).toBeUndefined()
})

test('a scripted step inside overlapping touch ranges can hand off to a newly visible actor', () => {
  const actor = (id: string, row: number, hidden: boolean): EntityDef => ({
    id,
    hidden,
    pos: { col: 93, row, height: 0 },
    sprite: id,
    pages: [
      { trigger: { on: 'touch', range: 3, stages: [{ body: [{ kind: 'wait', ms: 100 }] }] } },
    ],
  })
  const owner = actor('bound', 33, false)
  const next = actor('unbound', 36, true)
  const prior = actor('visible', 36, false)
  const far = actor('far', 37, true)
  const watch = watchTouchReplacement(owner, [owner, next, prior, far], (e) => e.pos.row <= 36)
  next.hidden = false
  far.hidden = false
  expect(watch?.(next, true)).toBe(false)
  owner.hidden = true
  expect(watch?.(next, false)).toBe(false)
  expect(watch?.(next, true)).toBe(true)
  expect(watch?.(prior, true)).toBe(false)
  expect(watch?.(far, true)).toBe(false)
  expect(watch?.({ ...next }, true)).toBe(false)
  next.pos.row--
  expect(watch?.(next, true)).toBe(false)
})

function touchHost() {
  const callbacks: Array<() => void> = []
  const actor: EntityDef = {
    id: 'door',
    pos: { col: 4, row: 7, height: 0 },
    sprite: 'door',
    pages: [
      { trigger: { on: 'touch', range: 1, stages: [{ body: [{ kind: 'wait', ms: 100 }] }] } },
    ],
  }
  const fired: string[] = []
  const activeScene = { scene: { entities: [actor] } }
  let session = 's001:1'
  const bindings = instantiateMainBindings<{
    pendingTouchTrigger: DeferredTouchTrigger
    entityTriggerRevision: Map<string, number>
    enqueuePendingTouchTrigger(e: EntityDef): void
    drainPendingTouchTrigger(): boolean
  }>(
    [
      'pendingTouchTrigger',
      'entityTriggerRevision',
      'enqueuePendingTouchTrigger',
      'drainPendingTouchTrigger',
    ],
    [],
    {
      DeferredTouchTrigger,
      currentMotionSceneSessionId: () => session,
      activeScene,
      entityMotionPermanentlyRemoved: () => false,
      lifecycleEntryFor: () => undefined,
      entityLifecycleGates: () => ({ visible: true }),
      worldTriggerDeliveryBusy: () => false,
      fireTrigger: (e: EntityDef) => {
        fired.push(`${session}/${e.id}`)
        return true
      },
      setTimeout: (cb: () => void) => callbacks.push(cb),
    },
  )
  return {
    ...bindings,
    actor,
    callbacks,
    fired,
    reenter() {
      bindings.pendingTouchTrigger.clear()
      session = 's001:2'
      const next = structuredClone(actor)
      activeScene.scene = { entities: [next] }
      return next
    },
  }
}

test('落地后的移动不取消触碰，同一实体换了触发脚本则丢弃旧请求', () => {
  const host = touchHost()
  const { actor, entityTriggerRevision, fired } = host
  entityTriggerRevision.set(actor.id, 3)
  host.enqueuePendingTouchTrigger(actor)
  entityTriggerRevision.set(actor.id, 4)
  expect(host.drainPendingTouchTrigger()).toBe(false)
  expect(host.pendingTouchTrigger.pending).toBe(false)
  expect(fired).toEqual([])

  host.enqueuePendingTouchTrigger(actor)
  actor.pos.col += 10
  expect(host.drainPendingTouchTrigger()).toBe(true)
  expect(fired).toEqual(['s001:1/door'])
})

test('旧场景的延迟触碰回调不会解除新场景的自动行动屏障', () => {
  const {
    pendingTouchTrigger,
    enqueuePendingTouchTrigger,
    drainPendingTouchTrigger,
    reenter,
    actor,
    callbacks,
    fired,
  } = touchHost()
  enqueuePendingTouchTrigger(actor)
  expect(drainPendingTouchTrigger()).toBe(true)
  enqueuePendingTouchTrigger(reenter())
  expect(drainPendingTouchTrigger()).toBe(true)
  expect(fired).toEqual(['s001:1/door', 's001:2/door'])
  expect(callbacks).toHaveLength(2)
  callbacks[0]!()
  expect(pendingTouchTrigger.blocksAutoSafePoint).toBe(true)
  callbacks[1]!()
  expect(pendingTouchTrigger.blocksAutoSafePoint).toBe(false)
})
