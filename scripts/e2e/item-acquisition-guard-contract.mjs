import assert from 'node:assert/strict'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

/** These are the existing journeys' actual interaction positions, not preview overrides. */
export const ITEM_GUARD_SAMPLES = Object.freeze({
  e235: {
    fragment: '008',
    scene: 's017',
    position: [99, -14, 0],
    facing: 'up',
    emptyText: 'dlg.1575',
    items: ['108'],
  },
  e263: {
    fragment: '008',
    scene: 's017',
    position: [70, -17, 0],
    facing: 'right',
    emptyText: 'dlg.12222',
    items: ['67', '68', '69', '70', '71'],
  },
  e233: {
    fragment: '009',
    scene: 's016',
    position: [44, -11, 0],
    facing: 'left',
    items: ['99'],
  },
})

export function assertItemGuardSeed(payload, entity) {
  const sample = ITEM_GUARD_SAMPLES[entity]
  assert(sample, 'unknown acquisition guard sample')
  const [col, row, height] = sample.position
  assert.deepEqual(
    payload.position,
    {
      sceneId: sample.scene,
      pos: { col, row, height },
      facing: sample.facing,
    },
    'acquisition guard must start at its actual normal-route interaction',
  )
  for (const item of sample.items)
    assert.equal(
      payload.world.inventory.find(({ itemId }) => itemId === item)?.count,
      1,
      'guard requires the already collected normal-route reward',
    )
  return sample
}

/** Read-only native serialization at a normal-route boundary; no extra story input is issued. */
export async function captureItemGuardSeed(page, out, report, entity) {
  const { payload, order } = await page.evaluate(async () => {
    const payload = await window.__tpE2e.dumpSave()
    return { payload, order: window.__readErrandDrive(Number.MAX_SAFE_INTEGER).order }
  })
  const sample = assertItemGuardSeed(payload, entity)
  assert.equal(report.fragment, sample.fragment)
  assert(Number.isSafeInteger(order) && order >= 0)
  report.itemGuardSeeds ??= []
  assert(!report.itemGuardSeeds.some((seed) => seed.entity === entity), 'duplicate native seed')
  report.itemGuardSeeds.push({
    entity,
    captureOrder: order,
    source: 'normal-route:dumpSave',
    checkpoint: await writeEvidenceArtifact(out, `${entity}.collected.save.json`, payload),
  })
}

function successfulTriggerEnd(causes, start, label) {
  assert(Number.isSafeInteger(start.runId) && start.runId > 0, `${label} lacks a trigger identity`)
  const ends = causes.filter((e) => e.phase === 'run-ended' && e.runId === start.runId)
  assert.equal(ends.length, 1, `${label} lacks its unique completion`)
  const [end] = ends
  assert(end.order > start.order, `${label} ended before its trigger`)
  assert.equal(end.aborted, false, `${label} aborted`)
  assert.equal(end.resolved, true, `${label} did not resolve`)
  return end
}

// Establish the original acquisition before launching either independent restore.
export function verifyCollectedSeed(trace, seed, payload) {
  const sample = assertItemGuardSeed(payload, seed.entity)
  const starts = trace.causes.filter(
    (event) =>
      event.phase === 'run-started' &&
      event.author?.entity === seed.entity &&
      event.author?.scene === sample.scene &&
      event.author?.channel === 'trigger' &&
      event.order < seed.captureOrder,
  )
  assert.equal(starts.length, 1, 'guard seed lacks its unique actual acquisition trigger')
  const [start] = starts
  const end = successfulTriggerEnd(trace.causes, start, 'acquisition')
  assert(end.order <= seed.captureOrder, 'guard seed was captured before acquisition finished')
  const party = trace.events.findLast(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'party' &&
      event.scene === sample.scene &&
      event.order <= seed.captureOrder,
  )
  assert.deepEqual(party?.state.position, sample.position, 'seed moved away from native route')
  return sample
}

const leaf = (event) => event.occurrence?.command?.command
const rewardKinds = new Set(['giveItem', 'giveMoney'])
const openingKinds = new Set(['playSound', 'setEntityFrame', 'setEntityFacing'])

function emptyPromptPaints(causes, pages, { start, end, owned, emptyText, text, confirmOrder }) {
  assert(
    pages.some(({ page }) => page.pageTextIds?.includes(emptyText)),
    'empty search did not show the original empty prompt',
  )
  assert(
    pages.every(({ page }) => page.pageTextIds?.every((id) => id === emptyText)),
    'empty search displayed an acquisition or unexpected prompt',
  )
  assert(typeof text === 'string' && text.length > 0, 'empty prompt lacks source text')
  const painted = causes.filter(
    (event) =>
      event.phase === 'dialogue-presentation' &&
      event.source === 'draw' &&
      event.order > start.order &&
      event.order < end.order &&
      event.slots?.some(
        (slot) =>
          owned.has(slot.owner?.runId) &&
          slot.visibleText === text &&
          slot.pageTextIds?.length === 1 &&
          slot.pageTextIds[0] === emptyText,
      ),
  )
  assert(painted.length > 0, 'empty prompt never reached the actual renderer')
  assert(painted[0].order < confirmOrder, 'empty prompt must be drawn before confirmation')
  return painted.map(({ order }) => order)
}

/** Audit native effects and actual presentation as well as the unchanged final inventory.
 * Each restored context records two separate searches. Only empty prompts need confirmation.
 */
export function assertItemGuardRepeats({ trace, entity, ranges, before, after, locale }) {
  const sample = assertItemGuardSeed(before, entity)
  assertItemGuardSeed(after, entity)
  assert.deepEqual(after.world.inventory, before.world.inventory, 'repeat changed inventory')
  assert.equal(after.world.money, before.world.money, 'repeat changed money')
  assert.equal(ranges.length, 2, 'guard requires two separate native repeat attempts')
  const starts = trace.causes.filter((event) => event.phase === 'run-started')
  const proofs = []
  for (const [index, range] of ranges.entries()) {
    assert(range.startOrder < range.endOrder, 'repeat range has no observed runtime progress')
    if (index) assert(ranges[index - 1].endOrder <= range.startOrder)
    const within = ({ order }) => range.startOrder < order && order <= range.endOrder
    const keys = trace.inputs.filter(within)
    // The host presses Enter once to search and once more only for an empty prompt.
    assert(keys.every(({ key, repeat }) => key === 'Enter' && repeat === false))
    assert.deepEqual(
      keys.map(({ type }) => type),
      sample.emptyText ? ['keydown', 'keyup', 'keydown', 'keyup'] : ['keydown', 'keyup'],
      'repeat native keys do not match the search and confirmation',
    )
    assert(trace.worldRenders.some(within), 'repeat attempt did not reach an actual world render')
    const triggers = starts.filter((event) => within(event) && event.author?.channel === 'trigger')
    const effects = trace.causes.filter(
      (event) => within(event) && ['command', 'leaf-completed'].includes(event.phase),
    )
    assert(
      effects.every((event) => !rewardKinds.has(leaf(event)?.kind)),
      'repeat executed a reward even though its final inventory may match',
    )
    const draws = trace.events.filter(
      (event) =>
        event.kind === 'actor-render' &&
        event.id === entity &&
        event.scene === sample.scene &&
        event.order <= range.endOrder &&
        (event.throughOrder ?? event.order) > range.startOrder,
    )
    const pages = trace.pages.filter((event) => within(event) && event.page)
    if (!sample.emptyText) {
      assert.equal(triggers.length, 0, 'collected visible object dispatched another trigger')
      assert.equal(pages.length, 0, 'collected visible object displayed another prompt')
      assert(draws.length > 0, 'hidden object lacks actual renderer evidence')
      assert(
        draws.every(({ state }) => !state.visible && state.drawStatus === 'not-drawn'),
        'collected visible object respawned or was drawn',
      )
      proofs.push({ ...range, nativeKeys: keys.length, hiddenDraws: draws.length })
      continue
    }
    assert.equal(triggers.length, 1, 'empty search must dispatch exactly one real trigger')
    const [start] = triggers
    assert.equal(start.author.entity, entity)
    assert.equal(start.author.scene, sample.scene)
    const owned = new Set([start.runId])
    for (const run of starts) if (owned.has(run.parentRunId)) owned.add(run.runId)
    assert(
      effects
        .filter((event) => owned.has(event.runId))
        .every((event) => !openingKinds.has(leaf(event)?.kind)),
      'empty search reopened the object',
    )
    const end = successfulTriggerEnd(trace.causes, start, 'empty search')
    assert(within(end), 'empty search did not complete within this attempt')
    assert(
      keys[0].order < start.order && keys[2].order < end.order,
      'empty search did not bracket its prompt',
    )
    const painted = emptyPromptPaints(trace.causes, pages, {
      start,
      end,
      owned,
      emptyText: sample.emptyText,
      text: locale[sample.emptyText],
      confirmOrder: keys[2].order,
    })
    if (entity === 'e263') {
      assert(draws.length > 0, 'opened chest lacks actual renderer evidence')
      assert(
        draws.every(
          ({ state }) =>
            state.visible &&
            state.drawStatus === 'drawn' &&
            state.frame === 1 &&
            state.facing === 'down',
        ),
        'empty chest lost its opened pose',
      )
    }
    proofs.push({
      ...range,
      runId: start.runId,
      nativeKeys: keys.length,
      emptyText: sample.emptyText,
      painted,
    })
  }
  return proofs
}
