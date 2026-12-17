import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { checkBattleCapture } from './battle-capture.mjs'
import { reforgeFixture, spec } from './battle-enemy-escape-fixture.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'

async function checkCheckpoint(directory, report) {
  assert.equal(report.save.path, 'input.json')
  const { binding, value } = await readEvidenceArtifact(directory, report.save)
  assert.equal(binding.status, 'verified')
  if (report.engine === 'reforge') {
    assert.deepEqual(value, (await reforgeFixture()).payload, 'Reforge escape checkpoint')
    return
  }
  // The Game fixture starts with a native boot. Its timestamps vary, but the
  // encounter, both copies of the event state and the slot readback must agree.
  assert.match(report.save.canonicalSha256, /^[a-f0-9]{64}$/u)
  const { gs } = value
  assert.deepEqual(
    [value.format, value.version, gs.wNumScene, gs.partyMembers, gs.dwCash, gs.inventory],
    ['type-pal-save', 1, 37, [0, 2], 150, []],
  )
  assert.deepEqual(gs.party, { x: 992, y: 656, facing: 'right' })
  assert.deepEqual(gs.camera, { x: 832, y: 544 })
  assert.deepEqual(
    gs.trail,
    Array.from({ length: 5 }, (_, i) => ({ x: 992 - 16 * i, y: 656 - 8 * i, dir: 'right' })),
  )
  for (const table of [gs.npcs, gs.allEventObjects]) {
    assert.deepEqual(
      [601, 602, 603].map((id) => table.find((n) => n.id === id)?.sState),
      [0, 2, 0],
      'escape trigger state',
    )
  }
}

function checkInputs(actions, engine, context, origin) {
  assert(actions.length >= 5 && actions.every((a) => a.context === context), 'escape input context')
  let previous = origin - 2
  for (const { atMs, execution } of actions) {
    assert(Number.isSafeInteger(atMs) && atMs >= previous, 'escape input order')
    const completed = execution.completedAtMs
    assert(Number.isSafeInteger(completed) && completed >= atMs, 'escape input completion')
    let latest = atMs
    for (const edge of execution.dispatches ?? []) {
      assert(Number.isSafeInteger(edge.atMs) && latest <= edge.atMs, 'escape key edge order')
      latest = edge.execution.completedAtMs
      assert(
        Number.isSafeInteger(latest) && latest >= edge.atMs && latest <= completed,
        'escape key edge completion',
      )
    }
    previous = completed
  }
  const restore = actions.slice(0, -5)
  assert(
    actions.slice(-5).every((a) => a.scope === 'story'),
    'escape story scope',
  )
  if (engine === 'reforge') {
    assert.equal(restore.length, 0, 'unexpected input before URL checkpoint')
    return
  }
  assert(
    restore.every((a) => a.kind === 'press' && a.scope === 'boundary' && a.phase === 'restore'),
    'escape restore inputs',
  )
  const keys = restore.map((a) => a.key)
  assert(
    keys.slice(0, -3).every((k) => k === 'Enter'),
    'escape title prelude',
  )
  assert.deepEqual(keys.slice(-3), ['ArrowDown', 'Enter', 'Enter'], 'load escape slot one')
}

export async function readEscapeRecording({ path, value: report }, engine) {
  const directory = dirname(path)
  assert.deepEqual([report.engine, report.status, report.errors], [engine, 'passed', []])
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.name, `q2-enemy-escape-${engine}-${report.profile}`)
  assert.deepEqual(report.input, spec, 'escape fixture specification')
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const capture = report.profile === 'capture'
  const labels = Array.from({ length: capture ? 1 : 2 }, (_, i) => `half-snake-${i + 1}`)
  assert.deepEqual(
    report.cases.map((row) => row.context),
    labels,
  )
  assert.deepEqual(
    report.contexts,
    (engine === 'game' ? ['canonical-boot', ...labels] : labels).map((label) => ({
      label,
      initialDatabases: [],
    })),
  )
  await checkCheckpoint(directory, report)
  assert.equal(report.fragment, 'q2-enemy-escape')
  assert.deepEqual(report.predecessor, { kind: 'enemy-escape-fixture', ...report.save })
  if (capture)
    await checkBattleCapture(
      directory,
      report,
      { event: 'before-enemy-escape', scene: 's036', grid: [72, 10, 0] },
      { event: 'enemy-escape-scene-continuation', scene: 's037', grid: [76, 10, 0] },
    )
  const runs = []
  let next = 0
  for (const row of report.cases) {
    const { start, end } = row.actionRange
    assert.equal(start, next)
    assert(
      Number.isSafeInteger(end) && end > start && end <= report.actions.length,
      'escape input range',
    )
    assert.equal(row.raw.path, `${row.context}-trace.json`)
    const { binding, value: trace } = await readEvidenceArtifact(directory, row.raw)
    assert.equal(binding.status, 'verified')
    if (engine === 'game') assert.equal(row.slotReadback, report.save.sha256)
    if (start)
      assert(
        trace.timeOrigin > report.actions[start - 1].execution.completedAtMs,
        'expected independent escape page',
      )
    const actions = report.actions.slice(start, end)
    checkInputs(actions, engine, row.context, trace.timeOrigin)
    runs.push({ row, trace, actions })
    next = end
  }
  assert.equal(next, report.actions.length)
  return runs
}
