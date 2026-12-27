import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import {
  assertBaiheReturnStagePublication,
  assertBaiheStagePublication,
  assertGuiyinStagePublication,
  assertIngredientsStagePublication,
  assertJadeGateStagePublication,
  assertPrescriptionStagePublication,
  assertRecoveryStagePublication,
  assertTestingInnDepartureStagePublication,
  assertTestingSourceBridge,
  assertTestingStageEvidence,
  assertTestingStagePublication,
  isPublishedTestingStagePath,
} from './testing-source-bridge.mjs'
import { testingSourceRefIssues } from './testing-source-refs.mjs'

const catalogPath = 'docs/testing/catalog.json'
const evidencePaths = [
  'docs/testing/domains/phase1-runtime/dependencies/dependency-ownership/evidence.json',
  'docs/testing/domains/cross-phase/script-corrections/evidence.json',
  'docs/testing/domains/phase1-runtime/control-rotation/evidence.json',
]
const receipt = 'docs/tasks/evidence/source-binding/README.md'
const source = Buffer.from('export const owner = 2\n')
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const bytes = (value) => Buffer.from(JSON.stringify(value))
function fixture() {
  const oldHash = digest('export const owner = 1\n')
  const sources = new Map([[receipt, Buffer.from('# Limited source binding review\n')]])
  const entries = [
    ['phase1-dependency-ownership', ['core/inventory-state.ts', 'core/equipment-state.ts']],
    [
      'game-script-corrections',
      [
        'core/object-script-state.ts',
        'core/script-story-corrections.pal.test.ts',
        'core/script-topology-corrections.pal.test.ts',
        'shell/bootstrap.ts',
      ],
    ],
    ['game-input-rotation', ['localization/ui-text.ts']],
  ].map(([id, paths]) => ({
    id,
    status: 'current',
    sourceRefs: paths.map((path) => {
      const fullPath = `packages/game/src/${path}`
      sources.set(fullPath, source)
      return {
        path: fullPath,
        lines: '1',
        anchor: 'export const owner',
        role: 'owner',
        sha256: oldHash,
      }
    }),
    revision: {
      currentSha: 'a'.repeat(40),
      contentVersion: 22,
      minimumSaveVersion: 12,
      history: [{ action: 'frozen-execution', failed: 1 }],
    },
  }))
  const before = { schemaVersion: 2, entries }
  const current = structuredClone(before)
  for (const entry of current.entries) {
    const previousSourceRefs = structuredClone(entry.sourceRefs)
    for (const ref of entry.sourceRefs) ref.sha256 = digest(source)
    entry.revision.history.push({
      date: '2026-11-05',
      action: 'source-reference-bridge',
      base: 'b'.repeat(40),
      previousSourceRefs,
      scope: 'Source binding only; old runtime failure remains.',
      evidence: receipt,
    })
  }
  const beforeEvidence = entries.map((entry) => ({
    schemaVersion: 2,
    id: entry.id,
    status: entry.status,
    candidateSha: entry.revision.currentSha,
    sourceRefs: entry.sourceRefs,
    history: entry.revision.history,
    runtimeExecution: { performed: true, exit: 1 },
    artifacts: [{ path: 'frozen.raw', sha256: 'c'.repeat(64) }],
    claims: [{ status: 'runtime-backed', scope: 'original input' }],
  }))
  const currentEvidence = beforeEvidence.map((entry, i) => ({
    ...structuredClone(entry),
    sourceRefs: current.entries[i].sourceRefs,
    history: current.entries[i].revision.history,
  }))
  return {
    before,
    current,
    beforeEvidence,
    currentEvidence,
    sources,
    read: (path) => sources.get(path),
  }
}

test('catalog source bindings preserve every publication field and old failure history without mutating inputs', () => {
  const f = fixture()
  const before = bytes(f.before),
    current = bytes(f.current)
  assertTestingSourceBridge(catalogPath, before, current, f.read)
  assert.deepEqual(bytes(f.before), before)
  assert.deepEqual(bytes(f.current), current)
})

for (const [index, path] of evidencePaths.entries()) {
  test(`the paired native execution facts remain unchanged: ${path}`, () => {
    const f = fixture()
    assertTestingSourceBridge(
      path,
      bytes(f.beforeEvidence[index]),
      bytes(f.currentEvidence[index]),
      f.read,
    )
  })
}

function stagePublicationFixture() {
  const f = fixture()
  f.before._governance = { entryReadings: [], runtimeExecutionPerformed: false }
  f.current._governance = structuredClone(f.before._governance)
  const published = structuredClone(f.current)
  const additions = new Map()
  for (const [id, slug] of [
    ['007', '007-island-entrance'],
    ['008', '008-fairy-island-maze'],
    ['009', '009-fairy-island-pool'],
  ]) {
    const stage = {
      id: `e2e-${id}`,
      kind: 'e2e-stage',
      canonical: `e2e/stages/${slug}/report.md`,
      index: `e2e/stages/${slug}/README.md`,
      evidence: `e2e/evidence/e2e-${id}.json`,
    }
    published.entries.push(stage)
    published._governance.entryReadings.push({ id: stage.id, conclusion: `Review of ${stage.id}` })
    for (const [path, templateId] of [
      [stage.canonical, 'test-run-report-v1'],
      [stage.index, 'test-e2e-stage-v1'],
      [stage.evidence, 'test-machine-evidence-v1'],
    ]) {
      additions.set(`docs/testing/${path}`, { templateId })
    }
  }
  return {
    ...f,
    published,
    additions,
    check: () => assertTestingStagePublication(bytes(f.current), bytes(published), additions),
  }
}

test('only the separate publication layer accepts the three stages and their admitted pairs', () => {
  const f = stagePublicationFixture()
  assertTestingSourceBridge(catalogPath, bytes(f.before), bytes(f.current), f.read)
  f.check()
  assert.throws(
    () => assertTestingSourceBridge(catalogPath, bytes(f.before), bytes(f.published), f.read),
    /catalog membership changed/,
  )
  f.additions.delete('docs/testing/e2e/evidence/e2e-008.json')
  assert.throws(f.check, /requires an admitted pair: e2e\/evidence\/e2e-008.json/)
})

test('publication cannot modify existing entries or governance, or widen the approved suffix', () => {
  for (const [mutate, reason] of [
    [
      (f) => {
        f.published.entries[0].status = 'verified'
      },
      /changed existing catalog facts/,
    ],
    [
      (f) => {
        f.published._governance.runtimeExecutionPerformed = true
      },
      /changed existing catalog facts/,
    ],
    [
      (f) => {
        f.published.entries.at(-1).evidence = 'e2e/evidence/e2e-010.json'
      },
      /three admitted stage entries/,
    ],
    [
      (f) => {
        f.published._governance.entryReadings.reverse()
      },
      /reading for each appended stage in order/,
    ],
    [
      (f) => {
        f.published._governance.entryReadings.at(-1).conclusion = ' '
      },
      /concrete reading conclusion/,
    ],
  ]) {
    const f = stagePublicationFixture()
    mutate(f)
    assert.throws(f.check, reason)
  }
})

test('023 appends its own paired execution while retaining every previously accepted catalog fact', () => {
  const f = stagePublicationFixture()
  const before = bytes(f.published)
  const current = structuredClone(f.published)
  const stage = {
    id: 'e2e-023',
    kind: 'e2e-stage',
    canonical: 'e2e/stages/023-inn-departure/report.md',
    index: 'e2e/stages/023-inn-departure/README.md',
    evidence: 'e2e/evidence/e2e-023.json',
  }
  current.entries.push(stage)
  current._governance.entryReadings.push({ id: stage.id, conclusion: '023 original run reviewed.' })
  const stageEvidence = `docs/testing/${stage.evidence}`
  const additions = new Map([
    [`docs/testing/${stage.canonical}`, { templateId: 'test-run-report-v1' }],
    [`docs/testing/${stage.index}`, { templateId: 'test-e2e-stage-v1' }],
    [stageEvidence, { templateId: 'test-machine-evidence-v1' }],
  ])
  assertTestingInnDepartureStagePublication(before, bytes(current), additions)
  assert.equal(
    isPublishedTestingStagePath(stageEvidence),
    false,
    '023 is absent from the 010 snapshot',
  )
  const evidence = {
    id: stage.id,
    schemaVersion: 2,
    kind: 'runtime-execution',
    runtimeExecution: { performed: true },
    _governance: { variant: 'execution' },
    claims: [{ result: 'runtime-backed' }],
  }
  assertTestingStageEvidence(stageEvidence, bytes(evidence))
  assert.throws(
    () => assertTestingStageEvidence(stageEvidence, bytes({ ...evidence, id: 'e2e-022' })),
    /testing stage evidence identity differs/,
  )
  assert.throws(
    () =>
      assertTestingStageEvidence(
        stageEvidence,
        bytes({ ...evidence, runtimeExecution: { performed: false } }),
      ),
    /must declare its actual native execution/,
  )

  const changedPast = structuredClone(current)
  changedPast.entries[0].status = 'rework'
  assert.throws(
    () => assertTestingInnDepartureStagePublication(before, bytes(changedPast), additions),
    /changed existing catalog facts/,
  )
  const extraStage = structuredClone(current)
  extraStage.entries.push({ ...stage, id: 'e2e-024' })
  assert.throws(
    () => assertTestingInnDepartureStagePublication(before, bytes(extraStage), additions),
    /only the admitted 023 stage entry may be appended/,
  )
  additions.delete(stageEvidence)
  assert.throws(
    () => assertTestingInnDepartureStagePublication(before, bytes(current), additions),
    /requires an admitted pair: e2e\/evidence\/e2e-023.json/,
  )
})

const activeSceneEvidence = 'docs/testing/domains/runtime/scene/active-scene/evidence.json'
const cameraTestPath = 'packages/reforge/src/world-camera.test.ts'
const cameraAnchor = "test('pre-aborted request rejects"
const cameraTest = `${cameraAnchor}', () => {})\n`

function activeSceneCameraFixture(currentSource, lines) {
  const original = {
    path: cameraTestPath,
    lines: '1',
    anchor: cameraAnchor,
    role: 'oracle',
    sha256: digest(cameraTest),
  }
  const before = {
    id: 'runtime-active-scene',
    sourceRefs: [original],
    history: [],
    claims: [
      {
        id: 'runtime-active-scene-source-contract',
        result: 'source-backed',
        evidence: [`${cameraTestPath}:1`],
      },
    ],
  }
  const current = structuredClone(before)
  current.sourceRefs[0].lines = lines
  current.sourceRefs[0].sha256 = digest(currentSource)
  current.claims[0].evidence[0] = `${cameraTestPath}:${lines}`
  current.history.push({
    date: '2026-11-06',
    action: 'source-reference-bridge',
    base: 'b'.repeat(40),
    previousSourceRefs: [original],
    scope: 'Same source-backed pre-abort claim.',
    evidence: receipt,
  })
  const sources = new Map([
    [receipt, Buffer.from('# Limited source binding review\n')],
    [cameraTestPath, Buffer.from(currentSource)],
  ])
  return {
    current,
    check: () =>
      assertTestingSourceBridge(activeSceneEvidence, bytes(before), bytes(current), (path) =>
        sources.get(path),
      ),
  }
}

test('the active-scene claim pointer follows its moved camera oracle only at the matching range', () => {
  const f = activeSceneCameraFixture(`\n${cameraTest}`, '2')
  f.check()
  for (const range of ['1', '3']) {
    f.current.claims[0].evidence[0] = `${cameraTestPath}:${range}`
    assert.throws(f.check, /must follow the moved camera oracle/)
  }
})

test('the moved camera oracle does not permit a different claim result', () => {
  const f = activeSceneCameraFixture(`\n${cameraTest}`, '2')
  f.current.claims[0].result = 'runtime-backed'
  assert.throws(f.check, /publication, execution or unrelated/)
})

test('a hash-only camera source refresh does not permit changing its claim pointer', () => {
  const f = activeSceneCameraFixture(`${cameraTest}// oracle stays on the same line\n`, '1')
  f.check()
  f.current.claims[0].evidence[0] = `${cameraTestPath}:2`
  assert.throws(f.check, /publication, execution or unrelated/)
})

const catalogRefusals = [
  [
    'publication status',
    (f) => {
      f.current.entries[0].status = 'verified'
    },
    /publication/,
  ],
  [
    'candidate revision',
    (f) => {
      f.current.entries[0].revision.currentSha = '0'.repeat(40)
    },
    /publication/,
  ],
  [
    'member order',
    (f) => {
      f.current.entries.reverse()
    },
    /ID\/order/,
  ],
  [
    'added member',
    (f) => {
      f.current.entries.push(structuredClone(f.current.entries[0]))
    },
    /membership/,
  ],
  [
    'reference path',
    (f) => {
      f.current.entries[0].sourceRefs[0].path = 'packages/game/src/core/game-state.ts'
    },
    /only reference/,
  ],
  [
    'reference anchor',
    (f) => {
      f.current.entries[0].sourceRefs[0].anchor = 'different owner'
    },
    /only reference/,
  ],
  [
    'invalid line range',
    (f) => {
      f.current.entries[0].sourceRefs[0].lines = '0'
    },
    /invalid sourceRef lines/,
  ],
  [
    'wrong source hash',
    (f) => {
      f.current.entries[0].sourceRefs[0].sha256 = '0'.repeat(64)
    },
    /sourceRef hash mismatch/,
  ],
  [
    'old failure erased',
    (f) => {
      f.current.entries[0].revision.history[0].failed = 0
    },
    /old history changed/,
  ],
  [
    'history removal',
    (f) => {
      f.current.entries[0].revision.history.shift()
    },
    /exactly one/,
  ],
  [
    'forged previous references',
    (f) => {
      f.current.entries[0].revision.history.at(-1).previousSourceRefs.pop()
    },
    /previousSourceRefs/,
  ],
  [
    'extra execution claim',
    (f) => {
      f.current.entries[0].revision.history.at(-1).passed = true
    },
    /unexpected bridge history/,
  ],
  [
    'invalid date',
    (f) => {
      f.current.entries[0].revision.history.at(-1).date = '2026-13-40'
    },
    /date\/base/,
  ],
  [
    'missing receipt',
    (f) => {
      f.sources.delete(receipt)
    },
    /evidence missing/,
  ],
]
for (const [label, mutate, reason] of catalogRefusals) {
  test(`the finite catalog bridge rejects ${label}`, () => {
    const f = fixture()
    mutate(f)
    assert.throws(
      () => assertTestingSourceBridge(catalogPath, bytes(f.before), bytes(f.current), f.read),
      reason,
    )
  })
}

test('an evidence carrier cannot rewrite original execution, artifact or claim facts', () => {
  for (const mutate of [
    (e) => {
      e.runtimeExecution.exit = 0
    },
    (e) => {
      e.artifacts[0].sha256 = '0'.repeat(64)
    },
    (e) => {
      e.claims[0].scope = 'newly verified browser execution'
    },
  ]) {
    const f = fixture()
    mutate(f.currentEvidence[0])
    assert.throws(
      () =>
        assertTestingSourceBridge(
          evidencePaths[0],
          bytes(f.beforeEvidence[0]),
          bytes(f.currentEvidence[0]),
          f.read,
        ),
      /publication, execution or unrelated/,
    )
  }
})

test('arbitrary JSON, unadmitted source domains and duplicate JSON keys cannot borrow the bridge', () => {
  const f = fixture()
  assert.throws(
    () =>
      assertTestingSourceBridge(
        'docs/tasks/evidence/arbitrary.json',
        bytes(f.before),
        bytes(f.current),
        f.read,
      ),
    /unadmitted/,
  )
  for (const value of [f.before, f.current])
    value.entries[0].sourceRefs[0].path = 'packages/game/src/core/game-state.ts'
  assert.throws(
    () => assertTestingSourceBridge(catalogPath, bytes(f.before), bytes(f.current), f.read),
    /outside admitted/,
  )
  const duplicate = Buffer.from('{"entries":[],"entries":[]}')
  assert.throws(
    () => assertTestingSourceBridge(catalogPath, bytes(f.before), duplicate, f.read),
    /duplicate/,
  )
})

test('source validation preserves path/range errors and only reads bytes after those checks', () => {
  let reads = 0
  const sources = {
    has: () => true,
    read: () => {
      reads++
      return source
    },
  }
  assert.deepEqual(
    testingSourceRefIssues([{ path: '../outside', lines: '1' }], 'caller', sources),
    ['caller: every sourceRef needs path and lines'],
  )
  assert.deepEqual(testingSourceRefIssues([{ path: 'inside.ts', lines: '0' }], 'caller', sources), [
    'caller: invalid sourceRef lines inside.ts:0',
  ])
  assert.equal(reads, 0)
})

test('malformed native roots, catalog entries and appended events fail at their object boundary', () => {
  const f = fixture()
  assert.throws(
    () => assertTestingSourceBridge(catalogPath, bytes(f.before), Buffer.from('null'), f.read),
    /native bridge objects required/,
  )
  const badEntry = structuredClone(f.current)
  badEntry.entries[0] = null
  assert.throws(
    () => assertTestingSourceBridge(catalogPath, bytes(f.before), bytes(badEntry), f.read),
    /catalog entry object required/,
  )
  const badEvent = structuredClone(f.current)
  badEvent.entries[0].revision.history[1] = null
  assert.throws(
    () => assertTestingSourceBridge(catalogPath, bytes(f.before), bytes(badEvent), f.read),
    /bridge history event required/,
  )
})

test('037 through 041 each append their own evidence and preserve earlier publications', () => {
  const f = stagePublicationFixture()
  const before = bytes(f.published)
  const stage = {
    id: 'e2e-037',
    kind: 'e2e-stage',
    canonical: 'e2e/stages/037-baihe-arrival/report.md',
    index: 'e2e/stages/037-baihe-arrival/README.md',
    evidence: 'e2e/evidence/e2e-037.json',
  }
  const appended = structuredClone(f.published)
  appended.entries.push(stage)
  appended._governance.entryReadings.push({
    id: stage.id,
    conclusion: 'Verified arrival at the village.',
  })
  const additions = new Map([
    [`docs/testing/${stage.canonical}`, { templateId: 'test-run-report-v1' }],
    [`docs/testing/${stage.index}`, { templateId: 'test-e2e-stage-v1' }],
    [`docs/testing/${stage.evidence}`, { templateId: 'test-machine-evidence-v1' }],
  ])
  const check = () => assertBaiheStagePublication(before, bytes(appended), additions)
  check()
  assert.throws(
    () => assertTestingInnDepartureStagePublication(before, bytes(appended), additions),
    /admitted 023/,
  )
  const next = structuredClone(appended)
  const prescription = {
    id: 'e2e-038',
    kind: 'e2e-stage',
    canonical: 'e2e/stages/038-baihe-prescription/report.md',
    index: 'e2e/stages/038-baihe-prescription/README.md',
    evidence: 'e2e/evidence/e2e-038.json',
  }
  next.entries.push(prescription)
  next._governance.entryReadings.push({
    id: prescription.id,
    conclusion: 'Checked the bedside conversation and return to the courtyard.',
  })
  const publish = () => assertPrescriptionStagePublication(bytes(appended), bytes(next), additions)
  for (const key of ['canonical', 'index', 'evidence'])
    additions.set(`docs/testing/${prescription[key]}`, additions.get(`docs/testing/${stage[key]}`))
  publish()
  const ingredients = {
    id: 'e2e-039',
    kind: 'e2e-stage',
    canonical: 'e2e/stages/039-baihe-ingredients/report.md',
    index: 'e2e/stages/039-baihe-ingredients/README.md',
    evidence: 'e2e/evidence/e2e-039.json',
  }
  const last = structuredClone(next)
  last.entries.push(ingredients)
  last._governance.entryReadings.push({
    id: ingredients.id,
    conclusion: 'Checked the three ingredients, the returned rod and the completed medicine.',
  })
  const brew = () => assertIngredientsStagePublication(bytes(next), bytes(last), additions)
  for (const key of ['canonical', 'index', 'evidence'])
    additions.set(`docs/testing/${ingredients[key]}`, additions.get(`docs/testing/${stage[key]}`))
  brew()
  const recovery = {
    id: 'e2e-040',
    kind: 'e2e-stage',
    canonical: 'e2e/stages/040-baihe-recovery/report.md',
    index: 'e2e/stages/040-baihe-recovery/README.md',
    evidence: 'e2e/evidence/e2e-040.json',
  }
  const jadeGate = {
    id: 'e2e-041',
    kind: 'e2e-stage',
    canonical: 'e2e/stages/041-jade-gate/report.md',
    index: 'e2e/stages/041-jade-gate/README.md',
    evidence: 'e2e/evidence/e2e-041.json',
  }
  const present = structuredClone(last)
  present.entries.push(recovery)
  present._governance.entryReadings.push({
    id: recovery.id,
    conclusion: 'Checked the medicine, recovery and handoff to the party of three.',
  })
  const recover = () => assertRecoveryStagePublication(bytes(last), bytes(present), additions)
  for (const key of ['canonical', 'index', 'evidence'])
    additions.set(`docs/testing/${recovery[key]}`, additions.get(`docs/testing/${stage[key]}`))
  recover()
  const gate = structuredClone(present)
  gate.entries.push(jadeGate)
  gate._governance.entryReadings.push({
    id: jadeGate.id,
    conclusion: 'Checked the mountain path, encounters and the monk returning at the gate.',
  })
  const publishGate = () => assertJadeGateStagePublication(bytes(present), bytes(gate), additions)
  for (const key of ['canonical', 'index', 'evidence'])
    additions.set(`docs/testing/${jadeGate[key]}`, additions.get(`docs/testing/${stage[key]}`))
  publishGate()
  gate.entries.at(-2).title = 'changed earlier stage'
  assert.throws(publishGate, /changed existing catalog facts/)
  gate.entries[gate.entries.length - 2] = structuredClone(recovery)
  jadeGate.evidence = recovery.evidence
  assert.throws(publishGate, /admitted 041/)
  present.entries.at(-2).title = 'changed earlier stage'
  assert.throws(recover, /changed existing catalog facts/)
  present.entries[present.entries.length - 2] = structuredClone(ingredients)
  recovery.evidence = ingredients.evidence
  assert.throws(recover, /admitted 040/)
  last.entries.at(-2).title = 'changed earlier stage'
  assert.throws(brew, /changed existing catalog facts/)
  last.entries[last.entries.length - 2] = structuredClone(prescription)
  ingredients.evidence = prescription.evidence
  assert.throws(brew, /admitted 039/)
  next.entries.at(-2).title = 'silently replaced'
  assert.throws(publish, /changed existing catalog facts/)
  next.entries[next.entries.length - 2] = structuredClone(stage)
  prescription.evidence = stage.evidence
  assert.throws(publish, /admitted 038/)
  stage.evidence = 'e2e/evidence/e2e-023.json'
  assert.throws(check, /admitted 037/)
  stage.evidence = 'e2e/evidence/e2e-037.json'
  appended.entries[0].title = 'unrelated'
  assert.throws(check, /changed existing catalog facts/)
})

test('chapter publications cannot borrow evidence, skip predecessors or rewrite older readings', () => {
  const { published } = stagePublicationFixture()
  const next = structuredClone(published)
  const additions = new Map()
  function append(number, module, title, prior, verify) {
    const before = bytes(next)
    const dir = `e2e/stages/${number}-${module}`
    const entry = {
      id: `e2e-${number}`,
      kind: 'e2e-stage',
      module,
      title,
      dependsOn: ['e2e-contract', prior],
      canonical: `${dir}/report.md`,
      index: `${dir}/README.md`,
      evidence: `e2e/evidence/e2e-${number}.json`,
    }
    next.entries.push(entry)
    next._governance.entryReadings.push({ id: entry.id, conclusion: `Reviewed ${title}.` })
    additions.set(`docs/testing/${entry.canonical}`, { templateId: 'test-run-report-v1' })
    additions.set(`docs/testing/${entry.index}`, { templateId: 'test-e2e-stage-v1' })
    additions.set(`docs/testing/${entry.evidence}`, { templateId: 'test-machine-evidence-v1' })
    const publish = () => verify(before, bytes(next), additions)
    publish()
    const evidence = entry.evidence
    entry.evidence = `e2e/evidence/${prior}.json`
    assert.throws(publish, new RegExp(`admitted ${number}`, 'u'))
    entry.evidence = evidence
    const reading = next._governance.entryReadings[0]
    const saved = reading.conclusion
    reading.conclusion = 'Changed old verdict'
    assert.throws(publish, /changed existing catalog facts/)
    reading.conclusion = saved
    return { entry, publish }
  }
  append(
    '042-052',
    'baihe-return',
    '玉佛寺、将军冢与赤鬼王战后回村',
    'e2e-041',
    assertBaiheReturnStagePublication,
  )
  const { entry, publish } = append(
    '053-065',
    'guiyin',
    '鬼阴山、鬼阴坛与扬州城外',
    'e2e-042-052',
    assertGuiyinStagePublication,
  )
  entry.dependsOn[1] = 'e2e-041'
  assert.throws(publish, /Guiyin predecessor differs/)
  entry.dependsOn[1] = 'e2e-042-052'
  publish()
  const path = `docs/testing/${entry.evidence}`
  assert.throws(
    () => assertTestingStageEvidence(path, bytes({ id: 'e2e-042-052' })),
    /identity differs/,
  )
  additions.delete(path)
  assert.throws(publish, /requires an admitted pair/)
})
