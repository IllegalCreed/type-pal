import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { checkBattleCapture } from './battle-capture.mjs'
import {
  makeReforgeDefeatSave,
  defeatScenario as spec,
} from './battle-scripted-defeat-scenario.mjs'
import { assertWorldBattleInputs } from './battle-world-inputs.mjs'
import { encodeEvidenceArtifact, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'

export const startParty = [[spec.player, spec.hp, spec.mp, 150, 100, 1, 0, '166']]
export const party = (state) =>
  state?.party?.map(({ id, hp, mp, maxHP, maxMP, level, exp, weapon }) => [
    id,
    hp,
    mp,
    maxHP,
    maxMP,
    level,
    exp,
    weapon,
  ])

async function checkSave(directory, report, engine) {
  assert.equal(report.save.path, 'input.json')
  assert.deepEqual(
    report.predecessor,
    { kind: 'canonical-world-save-fixture', ...report.save },
    'scripted defeat predecessor',
  )
  const save = await readEvidenceArtifact(directory, report.save)
  assert.equal(save.binding.status, 'verified')
  if (engine === 'reforge') {
    const expected = encodeEvidenceArtifact(await makeReforgeDefeatSave())
    assert.equal(save.sha256, expected.sha256, 'Reforge defeat checkpoint')
    return
  }
  // The boot snapshot is specific to this run. Check the scenario changes
  // against the disk actors and the exact bytes read back from the slot.
  const { gs, format, version } = save.value
  assert.match(report.save.canonicalSha256, /^[a-f0-9]{64}$/u)
  assert.deepEqual(
    [format, version, gs.wNumScene, gs.partyMembers, gs.dwCash, gs.inventory],
    ['type-pal-save', 1, spec.gameScene, [0], spec.money, [{ itemId: 115, count: 1 }]],
    'Game defeat checkpoint',
  )
  assert.deepEqual(
    [
      gs.PlayerRolesRuntime.rgwHP[0],
      gs.PlayerRolesRuntime.rgwMP[0],
      gs.wNumMusic,
      gs.wNumBattleMusic,
    ],
    [spec.hp, spec.mp, spec.sceneMusic, spec.battleMusic],
  )
  assert.deepEqual(gs.party, { x: 736, y: 496, facing: 'right' })
  assert.deepEqual(gs.camera, { x: 576, y: 384 })
  assert.deepEqual(
    gs.trail,
    Array.from({ length: 5 }, (_, i) => ({ x: 736 - 16 * i, y: 496 - 8 * i, dir: 'right' })),
  )
  for (const table of [gs.npcs, gs.allEventObjects]) {
    assert.deepEqual(
      table
        .filter(({ id }) => id === 1758 || id === 1759)
        .map(({ id, x, y, sState }) => [id, x, y, sState]),
      [
        [1758, 736, 512, 1],
        [1759, 768, 528, 1],
      ],
      'Game defeat trigger state',
    )
  }
}

function checkPage(row, trace) {
  const { initial, commandMenu, returned } = row
  assert.deepEqual(party(initial), startParty)
  assert.deepEqual(
    [
      initial.scene,
      initial.position,
      initial.inventory,
      initial.cash,
      initial.ready,
      initial.music,
      initial.facing,
    ],
    [
      spec.scene,
      [...spec.route.start, 0],
      spec.inventory,
      spec.money,
      true,
      spec.sceneMusic,
      'right',
    ],
  )
  assert.deepEqual(
    initial.actors,
    [
      { id: 'e1758', state: 1, position: [55, 9, 0] },
      { id: 'e1759', state: 1, position: [57, 9, 0] },
    ],
    'scripted defeat trigger',
  )
  assert.deepEqual(
    [
      commandMenu.scene,
      commandMenu.position,
      commandMenu.battle?.menu,
      commandMenu.battle?.slots.map(({ id }) => id),
    ],
    [spec.scene, [...spec.route.contact, 0], true, [spec.enemy]],
    'command menu for the thief',
  )
  const control = trace.events.find((event) => event.kind === 'world-control')
  assert(control, 'missing world control')
  assert.deepEqual(
    [
      returned.scene,
      returned.ready,
      returned.menuActive,
      returned.position,
      returned.party,
      returned.inventory,
      returned.cash,
      returned.music,
    ],
    [
      spec.scene,
      true,
      false,
      control.position,
      control.party,
      control.inventory,
      control.cash,
      control.music,
    ],
    'returned world after closing the menu',
  )
}

function checkLogicAdvances(actions, engine) {
  let prior = 0
  for (const { gameLogic, phase, kind } of actions) {
    if (engine !== 'game' || kind !== 'press') {
      assert.equal(gameLogic, undefined, 'unexpected Game frame')
      continue
    }
    // The title movie can run before the Game clock exists. A restore can
    // also reset it, so only compare successive frames within the story.
    if (phase === 'restore' && !gameLogic) continue
    const { dispatchedFrame, observedFrame } = gameLogic ?? {}
    assert(
      Number.isSafeInteger(dispatchedFrame) &&
        dispatchedFrame >= prior &&
        Number.isSafeInteger(observedFrame) &&
        observedFrame > dispatchedFrame,
      'missing Game logic advance',
    )
    if (phase !== 'restore') prior = observedFrame
  }
}

export async function readDefeatRecording(absolute, report, engine, profile) {
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const count = profile === 'verify' ? 2 : 1
  assert.equal(report.cases.length, count)
  assert.equal(report.name, `q2-scripted-defeat-${engine}-${profile}`)
  await checkSave(dirname(absolute), report, engine)
  const contexts = Array.from({ length: count }, (_, index) => `${spec.id}-${index + 1}`)
  assert.deepEqual(report.contexts, [
    ...(engine === 'game' ? [{ label: 'canonical-boot', initialDatabases: [] }] : []),
    ...contexts.map((label) => ({ label, initialDatabases: [] })),
  ])
  let cursor = 0
  const runs = []
  for (const [index, row] of report.cases.entries()) {
    assert.deepEqual([row.context, row.repetition], [contexts[index], index + 1])
    const { start, end } = row.actionRange
    assert(
      start === cursor && Number.isSafeInteger(end) && end > start && end <= report.actions.length,
      'unbound input range',
    )
    const actions = report.actions.slice(start, end)
    if (engine === 'game') assert.equal(row.slotReadback, report.save.sha256)
    else assert.equal(row.initial.checkpoint, 'loaded')
    assert.equal(row.raw.path, `${row.context}-trace.json`)
    const raw = await readEvidenceArtifact(dirname(absolute), row.raw)
    assert.equal(raw.binding.status, 'verified')
    assert(
      raw.value.events.some(({ kind }) => kind === 'entry-source'),
      'missing native battle entry',
    )
    const trace = raw.value
    if (start)
      assert(
        trace.timeOrigin > report.actions[start - 1].execution.completedAtMs,
        'expected independent page for scripted defeat',
      )
    // One step (down/up), one challenge, one defense, six pages, menu open/close.
    assertWorldBattleInputs(actions, {
      engine,
      context: row.context,
      origin: trace.timeOrigin,
      storyLength: 12,
    })
    checkLogicAdvances(actions, engine)
    checkPage(row, trace)
    runs.push({ trace, actions, artifact: row.raw })
    cursor = end
  }
  assert.equal(cursor, report.actions.length, 'unused receipts outside the cases')
  if (profile === 'capture')
    await checkBattleCapture(
      dirname(absolute),
      report,
      { event: 'before-story-battle', scene: spec.scene, grid: spec.route.start },
      {
        event: 'story-control-restored',
        engine,
        scene: spec.scene,
        world: report.cases[0].returned,
        grid: [...spec.route.contact, 0],
      },
    )
  return runs
}
