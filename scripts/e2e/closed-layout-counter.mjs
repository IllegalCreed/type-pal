import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import { automaticLanguageGraphs } from './automatic-language-receipts.mjs'
import { verifyClosedAutomaticCycle } from './closed-automatic-cycle.mjs'
import { patrolMotionReceipts, readPatrolCycles } from './patrol-counter-input.mjs'
import { verifyRestoredAutomaticActivations } from './restored-automatic-cycle.mjs'

// Opt-in experiment on an actual first-visit prefix. Does not publish acceptance.
const { values } = parseArgs({
  options: {
    acceptance: { type: 'string' },
    restored: { type: 'boolean', default: false },
  },
})
assert(values.acceptance, 'actual 005 acceptance path required')
const { game, reforge, bindings } = await readPatrolCycles(values.acceptance)
const moduleUrl = new URL('./closed-automatic-cycle.mjs', import.meta.url),
  current = await readFile(moduleUrl, 'utf8'),
  period = 'const phasePeriod = root.nSpriteFrames === 3 ? 4 : root.nSpriteFrames'
assert.equal(current.split(period).length, 2, 'period mutation anchor changed')
const mutated = current
    .replace(period, 'const phasePeriod = 4')
    .replace(/from '([^']+)'/g, (whole, specifier) =>
      specifier.startsWith('.') ? `from '${new URL(specifier, moduleUrl).href}'` : whole,
    ),
  wrong = await import(`data:text/javascript;base64,${Buffer.from(mutated).toString('base64')}`)

function firstVisit(trace, binding, draws) {
  const visit = draws[0].sceneVisit,
    last = trace.worldRenders
      .filter((e) => e.scene === binding.scene && e.sceneVisit === visit)
      .at(-1)
  assert(last, 'actual first visit world draw missing')
  const clocks = trace.worldRenders.filter((e) => e.order <= last.order)
  return {
    ...trace,
    renderScope: { ...trace.renderScope, throughOrder: last.order },
    worldRenders: clocks,
    causes: trace.causes.filter((e) => e.order <= last.order),
    events: trace.events
      .filter((e) => e.order <= last.order)
      .map((e) => {
        if (
          e.kind !== 'actor-render' ||
          e.throughRenderId === undefined ||
          e.throughOrder <= last.order
        )
          return e
        const end = clocks
          .filter((c) => c.renderId >= e.renderId && c.renderId <= e.throughRenderId)
          .at(-1)
        assert(end, 'real span prefix lacks retained clock')
        return {
          ...e,
          throughRenderId: end.renderId,
          throughOrder: end.order,
          throughAtMs: end.atMs,
        }
      }),
  }
}
function checkCulledFrame(game, reforge, binding, receipts) {
  const actual = reforge.events.find(
    (event) =>
      event.kind === 'actor-render' &&
      event.id === binding.entity &&
      event.scene === binding.scene &&
      event.state.viewportCull &&
      event.order > reforge.renderScope.afterOrder,
  )
  assert(actual, 'actual viewport rejection required')
  const check = (selection, reason) => {
    const changed = { ...actual, state: { ...actual.state, viewportCull: selection } }
    const variant = {
      ...reforge,
      events: reforge.events.with(reforge.events.indexOf(actual), changed),
    }
    assert.throws(() => verifyClosedAutomaticCycle(game, variant, binding, receipts), reason)
  }
  const selection = actual.state.viewportCull
  check(
    { ...selection, frame: selection.frame ^ 1 },
    /closed authored draw loses primary current frame/,
  )
  check(
    { ...selection, resourceAssetId: 'sprite.pal.004' },
    /closed authored selection changed sprite/,
  )
  check({ ...selection, eventViewport: [1, 1] }, /closed authored viewport rejection is unproved/)
  check(undefined, /closed authored draw lacks visibility evidence/)
  const missing = { ...reforge, events: reforge.events.filter((event) => event !== actual) }
  assert.throws(
    () => verifyClosedAutomaticCycle(game, missing, binding, receipts),
    /lacks a pose for every world pass/,
  )
}

const results = []
for (const original of bindings.filter((b) => {
  const graph = automaticLanguageGraphs(b).source
  return (
    objects.eventObjects.find((o) => `e${o.id}` === b.entity)?.nSpriteFrames === 2 &&
    graph.nodes.some((node) => node.value?.kind === 'step') &&
    graph.nodes.every((node) => node.value?.kind !== 'frame' || node.value.value < 4)
  )
})) {
  const g = firstVisit(game, original, original.gameDraws),
    r = firstVisit(reforge, original, original.draws),
    through = r.renderScope.throughOrder,
    binding = {
      ...original,
      sourceCalls: original.sourceCalls.filter((c) => c.to <= g.renderScope.throughOrder),
      gameDraws: original.gameDraws.filter((d) => d.order <= g.renderScope.throughOrder),
      draws: original.draws.filter((d) => d.order <= through),
      runs: original.runs
        .filter((run) => r.causes.some((e) => e.phase === 'run-started' && e.runId === run.runId))
        .map((run) => ({
          ...run,
          outcome: 'proved-prefix',
          leaves: run.leaves
            .filter((leaf) => leaf.command <= through)
            .map((leaf) => ({
              ...leaf,
              completed: leaf.completed > through ? null : leaf.completed,
            })),
        })),
    },
    receipts = patrolMotionReceipts(r, binding)
  let restored = null
  if (values.restored) {
    const fullReceipts = patrolMotionReceipts(reforge, original)
    restored = verifyRestoredAutomaticActivations(game, reforge, original, fullReceipts)
    const staging = restored.restorations[0].staging,
      changedOrder = staging.at(1),
      changed = reforge.events.find(
        (event) =>
          event.kind === 'actor' &&
          event.scene === original.scene &&
          event.sceneVisit === restored.restorations[0].sceneVisit &&
          event.order === changedOrder,
      )
    assert(changed, 'actual restored staging counter input missing')
    const wrongStaging = {
      ...reforge,
      events: reforge.events.map((event) => {
        if (event !== changed) return event
        const variant = structuredClone(event)
        variant.state.position[0] += 1
        return variant
      }),
    }
    assert.throws(
      () => verifyRestoredAutomaticActivations(game, wrongStaging, original, fullReceipts),
      /staging loses causal position/,
      'restored projection staging must retain its own position evidence',
    )
  }
  const base = verifyClosedAutomaticCycle(g, r, binding, receipts)
  console.log(
    JSON.stringify({
      entity: binding.entity,
      base: 'proved',
      sourceCutoff: g.renderScope.throughOrder,
      authoredCutoff: through,
      sourceCalls: base.sourceCalls,
      gameDraws: base.gameDraws,
      reforgeDraws: base.reforgeDraws,
    }),
  )
  results.push({
    closed: base,
    restored,
  })
  assert.throws(
    () => wrong.verifyClosedAutomaticCycle(g, r, binding, receipts),
    /closed source effect loses primary current frame/,
    'mod4 cannot impersonate actual layout2 progression',
  )
  checkCulledFrame(g, r, binding, receipts)
  for (const [engine, trace] of [
    ['game', g],
    ['reforge', r],
  ]) {
    const actual = trace.events.find(
      (e) =>
        e.kind === 'actor-render' &&
        e.source === 'render:world' &&
        e.id === binding.entity &&
        e.scene === binding.scene &&
        e.state.drawStatus === 'drawn' &&
        (e.throughOrder ?? e.order) > trace.renderScope.afterOrder &&
        e.order <= trace.renderScope.throughOrder,
    )
    assert(actual, 'actual visible frame counter input missing')
    const changed = structuredClone(actual)
    changed.state.frame ^= 1
    const variant = { ...trace, events: trace.events.map((e) => (e === actual ? changed : e)) }
    assert.throws(
      () =>
        verifyClosedAutomaticCycle(
          engine === 'game' ? variant : g,
          engine === 'reforge' ? variant : r,
          binding,
          receipts,
        ),
      engine === 'game'
        ? /closed source draw loses causal current frame/
        : /closed authored draw loses primary current frame/,
      `${engine} actual layout2 drawn frame`,
    )
  }
}
assert.equal(results.length, 2, 'experiment requires both actual layout2 moving actors')
console.log(
  JSON.stringify({
    status: 'diagnostic-prefix-passed',
    results,
    note: 'No original files changed, no cross-visit or final E2E acceptance credit.',
  }),
)
