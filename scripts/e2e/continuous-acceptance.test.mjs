import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  assertComparisonReceipt,
  assertContinuousTapeBinding,
  prepareContinuousAcceptance,
} from './continuous-acceptance.mjs'
import { CONTINUOUS_STORY_FRAGMENTS, continuousStoryPlan } from './continuous-story.mjs'

test('persisted receipt matches the JSON wire form, but dropped meaningful fields and non-passing verdicts fail', () => {
  const current = {
    status: 'passed',
    comparison: { holdIntent: undefined, findings: [], effects: { state: 'proved' } },
  }
  const saved = { status: 'passed', comparison: { findings: [], effects: { state: 'proved' } } }
  assertComparisonReceipt(saved, current)
  delete saved.comparison.effects
  assert.throws(() => assertComparisonReceipt(saved, current), /not bound/)
  const failed = { ...current, status: 'needs-review' }
  assert.throws(
    () => assertComparisonReceipt(JSON.parse(JSON.stringify(failed)), failed),
    /not accepted/,
  )
})

test('tape binding uses independently accepted reports: every plan field, menu input and predecessor must match', async () => {
  // This unit tests binding, not proof of gameplay. File/proof admission uses the actual offline verifier.
  const digest = (value) => createHash('sha256').update(value).digest('hex')
  const checkpoint = (engine, fragment) => digest(`${engine}-${fragment}-save`)
  const validated = CONTINUOUS_STORY_FRAGMENTS.map(({ id }, index, fragments) => ({
    fragment: id,
    paths: [`/game/${id}.json`, `/reforge/${id}.json`],
    reports: ['game', 'reforge'].map((engine) => ({
      engine,
      fragment: id,
      status: 'passed',
      case: 'story',
      ...(!['004', '005'].includes(id) ? { checkpoint: { sha256: checkpoint(engine, id) } } : {}),
      ...(index
        ? {
            predecessor: {
              report: `/${engine}/${fragments[index - 1].id}${['004', '005'].includes(fragments[index - 1].id) ? '-saves' : ''}.json`,
              sha256: checkpoint(engine, fragments[index - 1].id),
            },
          }
        : {}),
      actions: [
        { kind: 'press', key: 'Escape', scope: 'story' },
        { key: 'F5', scope: 'boundary' },
      ],
    })),
  }))
  const handoffs = ['004', '005'].flatMap((fragment) =>
    ['game', 'reforge'].map((engine) => ({
      fragment,
      engine,
      report: {
        path: `/${engine}/${fragment}-saves.json`,
        sha256: digest(`${engine}/${fragment}`),
        byteLength: 200,
      },
      checkpoint: checkpoint(engine, fragment),
      artifacts: [],
    })),
  )
  const tape = {
    kind: 'continuous-story-action-tape',
    mode: 'story-only',
    boundary: { fragmentLoad: false, fragmentSave: false },
    handoffs: structuredClone(handoffs),
    plan: structuredClone(
      continuousStoryPlan({
        gameReports: validated.map((v) => v.reports[0]),
        reforgeReports: validated.map((v) => v.reports[1]),
      }),
    ),
    actions: Object.fromEntries(
      ['game', 'reforge'].map((engine) => [
        engine,
        validated.map((v) => ({
          fragment: v.fragment,
          actions: [{ kind: 'press', key: 'Escape', reason: '' }],
        })),
      ]),
    ),
  }
  assertContinuousTapeBinding(tape, validated, handoffs)
  const reject = (mutate, reason) => {
    const copy = structuredClone(tape)
    mutate(copy)
    assert.throws(() => assertContinuousTapeBinding(copy, validated, handoffs), reason)
  }
  reject((x) => x.plan.order.reverse(), /tape plan differs/)
  reject((x) => {
    x.actions.reforge[0].actions[0].key = 'Enter'
  }, /tape inputs differ/)
  reject(
    (x) => {
      x.boundary.fragmentLoad = true
    },
    { actual: { fragmentLoad: true, fragmentSave: false }, expected: tape.boundary },
  )
  reject((x) => {
    x.handoffs[0].report.path = '/game/004.json'
  }, /tape save handoffs differ/)
  // Change the accepted side and the plan together so only the independent chain can reject it.
  const mismatched = (fragment, index, change, reason) => {
    const wrong = structuredClone(validated)
    change(wrong.find((v) => v.fragment === fragment).reports[index].predecessor)
    const wrongTape = structuredClone(tape)
    wrongTape.plan = continuousStoryPlan({
      gameReports: wrong.map((v) => v.reports[0]),
      reforgeReports: wrong.map((v) => v.reports[1]),
    })
    assert.throws(() => assertContinuousTapeBinding(wrongTape, wrong, handoffs), reason)
  }
  mismatched(
    '002',
    0,
    (p) => {
      p.sha256 = checkpoint('reforge', '001')
    },
    /predecessor checkpoint differs/,
  )
  mismatched(
    '005',
    1,
    (p) => {
      p.report = '/reforge/004.json'
    },
    /predecessor report chain differs/,
  )
  mismatched(
    '006',
    1,
    (p) => {
      p.sha256 = checkpoint('game', '005')
    },
    /predecessor checkpoint differs/,
  )
  await assert.rejects(prepareContinuousAcceptance(undefined), /six ordered dual-track/)
})
