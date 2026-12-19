import type { EntityDef } from '@type-pal/content'
import { sameGrid } from './collision.js'

/**
 * A field contact can reveal an actor whose range already includes the landing.
 * Without a scripted step only a swap on the same tile can take over. Save the
 * actual instances and footprints so a relocated actor cannot inherit a contact.
 */
export function watchTouchReplacement(
  owner: EntityDef,
  entities: readonly EntityDef[],
  coversLanding?: (actor: EntityDef) => boolean,
) {
  const origin = { ...owner.pos }
  const candidates = new Map<EntityDef, EntityDef['pos']>()
  for (const actor of entities) {
    if (actor === owner || !actor.hidden || actor.pages?.[0]?.trigger?.on !== 'touch') continue
    if (sameGrid(actor.pos, origin) || coversLanding?.(actor))
      candidates.set(actor, { ...actor.pos })
  }
  if (!candidates.size) return undefined
  return (actor: EntityDef, moved = false) => {
    const pos = candidates.get(actor)
    return (
      !!pos &&
      (moved || sameGrid(pos, origin)) &&
      owner.hidden === true &&
      sameGrid(owner.pos, origin) &&
      !actor.hidden &&
      sameGrid(actor.pos, pos)
    )
  }
}

/** A same-scene touch landing that could not acquire the single interactive runner immediately. */
export interface DeferredTouchTriggerClaim<TPosition> {
  sceneSessionId: string
  entityId: string
  landingTick: number
  landing: TPosition
}

interface TouchDelivery {
  kind: 'started'
  release(): void
}

type DeferredTouchDrainResult = 'empty' | 'held' | 'dropped' | TouchDelivery
export type DeferredTouchClaimDisposition = 'ready' | 'hold' | 'drop'

/**
 * Keeps at most one player landing claim until the current runner releases its slot.
 *
 * The player cannot produce a second legitimate landing while this claim is live: the motion
 * adapter disables passive yield and an interactive runner already suppresses direct input. Keeping
 * this as a separate state machine makes "landing committed now, trigger delivered later" explicit
 * without coupling NPC world motion to dialogue time.
 */
export class DeferredTouchTrigger<TPosition> {
  private claim: DeferredTouchTriggerClaim<TPosition> | null = null
  private deliveryFence: TouchDelivery | null = null

  enqueue(claim: DeferredTouchTriggerClaim<TPosition>): boolean {
    if (this.claim) return false
    this.claim = claim
    return true
  }

  clear(): void {
    this.claim = null
    this.deliveryFence = null
  }

  clearEntity(entityId: string): boolean {
    if (this.claim?.entityId !== entityId) return false
    this.claim = null
    return true
  }

  get pending(): boolean {
    return this.claim !== null
  }

  /**
   * The claim stays an auto safe-point barrier until its newly started trigger has received one
   * microtask/macrotask execution opportunity. This lets a first take/hide/suspend command become
   * visible without coupling the current world tick to dialogue duration.
   */
  get blocksAutoSafePoint(): boolean {
    return this.claim !== null || this.deliveryFence !== null
  }

  drain(options: {
    sceneSessionId: string
    busy: boolean
    disposition: (claim: DeferredTouchTriggerClaim<TPosition>) => DeferredTouchClaimDisposition
    fire: (claim: DeferredTouchTriggerClaim<TPosition>) => boolean
  }): DeferredTouchDrainResult {
    const claim = this.claim
    if (!claim) return 'empty'
    if (claim.sceneSessionId !== options.sceneSessionId) {
      this.claim = null
      return 'dropped'
    }
    const disposition = options.disposition(claim)
    if (disposition === 'drop') {
      this.claim = null
      return 'dropped'
    }
    if (disposition === 'hold') return 'held'
    if (options.busy) return 'held'
    this.claim = null
    if (!options.fire(claim)) return 'dropped'
    // The timeout may outlive a scene or even a second visit to the same entity.
    const delivery: TouchDelivery = {
      kind: 'started',
      release: () => {
        if (this.deliveryFence === delivery) this.deliveryFence = null
      },
    }
    this.deliveryFence = delivery
    return delivery
  }
}
