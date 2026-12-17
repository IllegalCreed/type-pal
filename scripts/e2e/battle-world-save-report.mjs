import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { beePostWin } from './battle-world-bee-scenario.mjs'
import {
  assertPostWinPredecessor,
  assertRestoredWorld,
  assertSavedWorld,
  badSaveToast,
  manualSaveSlots,
  savedPoses,
  saveWorldFacts,
} from './battle-world-save-contract.mjs'
import { inspectBeeRespawn } from './battle-world-save-respawn.mjs'
import {
  baseAfter,
  baseBefore,
  inspectWinProgression,
  readPermanentStats,
  rewardScrollBoundary,
} from './battle-world-save-rewards.mjs'
import { sha256 as hash } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'

const event = (raw, kind) => raw.events.filter((row) => row.kind === kind)
const repeatFacts = (entries) =>
  entries.map(([role, { type, target, targetSide }]) => [role, type, target, targetSide])
function loadRevealBoundary(paints, grid, context) {
  const final = paints.at(-1)
  assert(paints[0]?.peak > 0 && final?.peak > 0, `${context}: missing menu or ready world draw`)
  assert.deepEqual(final.grid, grid)
  assert(!final.frozen && final.opaqueCount === 4000)
  const lastBlack = paints.findLastIndex(
    ({ peak, opaqueCount }) => peak === 0 && opaqueCount === 4000,
  )
  assert(lastBlack > 0, `${context}: confirmed load never drew black`)
  const black = paints[lastBlack]
  const fromBlack = paints.slice(lastBlack + 1)
  const readyIndex = fromBlack.findIndex(({ frozen, mean }) => !frozen && mean >= final.mean * 0.98)
  assert(readyIndex > 0, `${context}: black cut straight to the ready world`)
  const ramp = fromBlack.slice(0, readyIndex)
  assert(
    ramp.every(({ frozen }) => frozen),
    `${context}: released control during the reveal`,
  )
  const distinct = ramp
    .map(({ mean }) => mean)
    .filter((mean, index, values) => index === 0 || mean !== values[index - 1])
  assert(
    distinct.length >= 8 &&
      distinct[0] <= final.mean * 0.15 &&
      distinct.at(-1) >= final.mean * 0.75,
    `${context}: missing the lightening steps of the saved scene`,
  )
  assert(
    distinct.slice(1).every((mean, index) => mean > distinct[index]),
    `${context}: the saved scene flickered during the reveal`,
  )
  for (const frame of ramp) assert.deepEqual(frame.grid, grid, `${context}: moved during reveal`)
  const ready = fromBlack[readyIndex]
  const revealMs = ready.atMs - black.atMs
  assert(revealMs >= 500 && revealMs <= 730, `${context}: reveal ${revealMs} ms`)
  return { blackAtMs: black.atMs, readyAtMs: ready.atMs, revealMs, shades: distinct.length }
}

async function readSavedSlots({ engine, postWin, load }, evidence, initial) {
  const slots = manualSaveSlots[engine]
  assert.deepEqual(
    evidence.saves.map(({ slot }) => slot),
    slots.slice(0, 2),
  )
  const saved = []
  const gameRepeat = []
  for (const [index, receipt] of evidence.saves.entries()) {
    const record = await load(receipt.record)
    const actual = saveWorldFacts(record.payload, engine, postWin)
    if (postWin)
      assert.deepEqual(
        readPermanentStats(record.payload, engine),
        baseAfter,
        'native saves persist only the base stat growth',
      )
    assert.deepEqual(actual, receipt.world)
    assertSavedWorld(actual, savedPoses[index], postWin)
    const [version, storedSlot] =
      engine === 'game'
        ? [record.payload.version, record.payload.gs.currentSaveSlot]
        : [record.payload.version, record.meta.slotId]
    assert.equal(version, engine === 'game' ? 1 : 12)
    assert.equal(storedSlot, receipt.slot)
    if (engine === 'game') {
      const repeats = record.payload.gs.prevBattleActions
      assert.equal(repeats.__gameNativeSave, 'Map', 'fresh copy must preserve native Map identity')
      const recent = repeatFacts(repeats.entries)
      assert.deepEqual(recent, [[4, 'attack', -1, 'enemy']])
      gameRepeat.push(recent)
    } else {
      assert.equal(record.payload.projectId, 'pal')
      assert.equal(record.thumb.type, 'image/png')
      assert.deepEqual(record.thumb.bytes.slice(0, 8), [137, 80, 78, 71, 13, 10, 26, 10])
    }
    assert(Number.isSafeInteger(record.meta.savedTimes))
    if (index === 1) assert.equal(record.meta.savedTimes, saved[0].savedTimes + 1)
    assert(actual.lifecycle.ticks <= initial.lifecycle.ticks)
    saved.push({ ...receipt, version, savedTimes: record.meta.savedTimes })
  }
  return { saved, gameRepeat }
}

async function checkInvalidLoads(
  { engine, load, postWin },
  { traces, writes, restored, fromOrigin },
  saved,
  receipt,
) {
  const slots = manualSaveSlots[engine]
  const isGame = engine === 'game'
  const attempts = fromOrigin
    .filter(({ reason }) =>
      ['attempt empty manual slot', 'attempt malformed manual slot'].includes(reason),
    )
    .map(({ reason, key, phase }) => [reason, key, phase])
  assert.deepEqual(
    attempts,
    [...(isGame ? ['attempt empty manual slot'] : []), 'attempt malformed manual slot'].map(
      (reason) => [reason, 'Enter', 'post-battle-load-invalid'],
    ),
  )
  const [fault, unexpected] = event(traces, 'toast-drawn')
  assert(fault && !unexpected)
  assert(writes.at(-1).order < fault.order && fault.order < restored[0].order)
  const empty = event(traces, 'empty-slot')
  assert.equal(empty.length, isGame ? 1 : 0)
  if (isGame) {
    assert.match(receipt.portableError, /dwCash/u)
    assert.deepEqual([receipt.empty.slot, empty[0].slot], [slots[2], slots[2]])
    assert.deepEqual(receipt.empty.event, empty[0])
    assert(writes.at(-1).order < empty[0].order && empty[0].order < fault.order)
  }
  const malformed = receipt.malformed
  assert.deepEqual(malformed.event, fault)
  assert.deepEqual(
    [malformed.slot, malformed.field, malformed.value, fault.text],
    [slots[1], isGame ? 'gs.dwCash' : 'world.money', 'corrupt-cash', badSaveToast],
  )
  const original = await load(saved[1].record)
  const corrupt = await load(malformed.input)
  if (isGame) original.payload.gs.dwCash = malformed.value
  else original.payload.world.money = malformed.value
  assert.deepEqual(corrupt, original, 'the corrupt slot should differ only in its cash value')
  for (const rejected of [malformed, ...(isGame ? [receipt.empty] : [])]) {
    assertSavedWorld(rejected.before, savedPoses[1], postWin)
    assert.deepEqual(rejected.after, rejected.before)
    assert.equal(rejected.menu.mode, 'load')
  }
}

async function checkTitleLoads(
  { engine, postWin, load, loadScreen, contexts },
  { label, postBattleSave: evidence },
  scope,
  saved,
  gameRepeat,
) {
  const slots = manualSaveSlots[engine]
  const isGame = engine === 'game'
  const loadReveal = []
  assert.deepEqual(
    evidence.fresh.map(({ slot }) => slot),
    slots.slice(0, 2),
  )
  for (const [index, fresh] of evidence.fresh.entries()) {
    const context = `${label}/restart-slot-${index + 1}`
    const original = contexts.find(({ label }) => label === context)
    assert.deepEqual(original?.initialDatabases, [])
    const freshKeys = scope.filter(({ context: label }) => label === context)
    assert(
      freshKeys.some(
        ({ reason, key }) => reason === 'load selected slot from title' && key === 'Enter',
      ),
    )
    assert.deepEqual(
      fresh.transferred,
      saved.map(({ slot, record: { sha256, byteLength } }) => ({ slot, sha256, byteLength })),
    )
    const freshTrace = await load(fresh.trace)
    assert.equal(freshTrace.overflow, false)
    assert.deepEqual(freshTrace.errors, [])
    assert.equal(freshTrace.events.length, 1)
    assert.deepEqual(freshTrace.events[0], fresh.event)
    assert.deepEqual([fresh.event.kind, fresh.event.slot], ['restore-committed', fresh.slot])
    assertSavedWorld(fresh.world, savedPoses[index], postWin)
    assertRestoredWorld(saved[index].world, fresh.world, 3)
    assert(fresh.restoredAt.ready && fresh.resumedAt.ready && fresh.resumedAt.hidden)
    assert(fresh.resumedAt.clock > fresh.restoredAt.clock)
    assert(fresh.resumedAt.ticks < fresh.restoredAt.ticks)
    if (isGame) assert.deepEqual(repeatFacts(fresh.restoredAt.repeat), gameRepeat[index])
    loadReveal.push(
      loadRevealBoundary(
        fresh.loadPaint,
        savedPoses[index].grid,
        `${engine} title slot ${index + 1}`,
      ),
    )
    if (postWin && index === 0) {
      const respawn = fresh.respawn
      assert(respawn, 'missing the restored native enemy lifecycle')
      const raw = await load(respawn.raw)
      const checked = inspectBeeRespawn(raw, saved[index].world.lifecycle.ticks, engine)
      assert.deepEqual(checked, respawn.summary)
      await loadScreen(respawn.screen, `${label}-learned-magic.png`)
      const walk = freshKeys.filter(({ phase }) => phase === 'post-battle-respawn')
      assert.deepEqual(
        walk.map(({ kind, key }) => [kind, key]),
        ['ArrowUp', 'ArrowUp', 'ArrowDown'].flatMap((key) => [
          ['down', key],
          ['up', key],
        ]),
      )
      assert(walk[0].atMs > raw.timeOrigin + checked.expired.atMs)
      assert.deepEqual(
        freshKeys
          .filter(({ phase }) => phase === 'post-battle-learned-spell')
          .map(({ key }) => key),
        ['ArrowLeft', 'Enter'],
      )
    }
  }
  return loadReveal
}

async function inspectRun(row, recording) {
  const { engine, profile, load, actions, postWin } = recording
  assert.equal(row.seed, postWin ? beePostWin.seed : 99)
  const story = await load(row.raw)
  assert.equal(story.overflow, false)
  assert.deepEqual(story.errors, [])
  const rawBattle = engine === 'game' ? story.native : story
  const contact =
    engine === 'game'
      ? rawBattle.handoff.filter((item) => item.stage === 'contact')
      : event(rawBattle, 'contact')
  assert.equal(contact.length, 1)
  assert.deepEqual(row.grants, [1, 1])
  const rewardScroll = rewardScrollBoundary(engine, story)
  const progression = postWin ? inspectWinProgression(story, engine) : undefined
  const evidence = row.postBattleSave
  const initial = await load(evidence.initial)
  assertSavedWorld(initial, savedPoses[0], postWin)
  const traces = await load(evidence.raw)
  assert.equal(traces.overflow, false)
  assert.deepEqual(traces.errors, [])
  const scope = actions.slice(evidence.actionRange.start, evidence.actionRange.end)
  assert(evidence.actionRange.start >= row.actionRange.end)
  assert.equal(evidence.actionRange.end - evidence.actionRange.start, scope.length)
  assert(
    scope.length > 0 &&
      scope.every(
        ({ scope, context }) =>
          scope === 'boundary' &&
          (context === row.label || context.startsWith(`${row.label}/restart-slot-`)),
      ),
  )
  const fromOrigin = scope.filter(({ context }) => context === row.label)
  assert.deepEqual(
    fromOrigin
      .filter(({ reason }) =>
        ['commit manual save in selected slot', 'restore slot 1 from altered active pose'].includes(
          reason,
        ),
      )
      .map(({ key, phase }) => [key, phase]),
    [
      ['Enter', 'post-battle-save'],
      ['Enter', 'post-battle-save'],
      ['Enter', 'post-battle-load'],
    ],
  )
  assert.deepEqual(
    fromOrigin
      .filter(({ phase }) => phase === 'post-battle-move')
      .map(({ kind, key }) => [kind, key]),
    [
      ['down', 'ArrowLeft'],
      ['up', 'ArrowLeft'],
    ],
  )
  const slots = manualSaveSlots[engine]
  const { saved, gameRepeat } = await readSavedSlots(recording, evidence, initial)
  const writes = event(traces, 'write-committed')
  assert.deepEqual(
    writes.map(({ slot }) => slot),
    slots.slice(0, 2),
  )
  const restored = event(traces, 'restore-committed')
  assert.deepEqual(
    restored.map(({ slot }) => slot),
    [slots[0]],
  )
  assert(writes.at(-1).order < restored[0].order)
  assertSavedWorld(evidence.beforeInGameRestore, savedPoses[1], postWin)
  assertSavedWorld(evidence.restoredInGame, savedPoses[0], postWin)
  assertRestoredWorld(saved[0].world, evidence.restoredInGame, 3)
  const loadReveal = [
    loadRevealBoundary(evidence.loadPaint, savedPoses[0].grid, `${engine} world menu`),
  ]
  let optional
  if (profile === 'verify') {
    await checkInvalidLoads(
      recording,
      { traces, writes, restored, fromOrigin },
      saved,
      evidence.invalid,
    )
    loadReveal.push(...(await checkTitleLoads(recording, row, scope, saved, gameRepeat)))
    optional = { invalid: evidence.invalid, fresh: evidence.fresh }
  } else {
    assert.equal(evidence.invalid, undefined)
    assert.equal(evidence.fresh, undefined)
  }
  return {
    label: row.label,
    initial,
    saved,
    restored: evidence.restoredInGame,
    raw: evidence.raw,
    nativeBattle: row.raw,
    rewardScroll,
    loadReveal,
    ...(progression && { progression }),
    ...(optional ?? {}),
  }
}

export async function readWorldSaveRuns(absolute, report, engine, profile, postWin) {
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const expectedRuns = profile === 'verify' ? 2 : 1
  assert.deepEqual(
    report.cases.map(({ label }) => label),
    Array.from(
      { length: expectedRuns },
      (_, index) => `seed-${postWin ? beePostWin.seed : 99}-run-${index + 1}`,
    ),
  )
  const load = async (reference) => {
    const { value, binding } = await readEvidenceArtifact(dirname(absolute), reference)
    assert.equal(binding.status, 'verified')
    return value
  }
  const loadScreen = async (reference, expectedPath) => {
    assert.equal(reference.path, expectedPath)
    const png = await readFile(resolve(dirname(absolute), expectedPath))
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
    assert.equal(reference.byteLength, png.byteLength)
    assert.equal(reference.sha256, hash(png))
  }
  const initial = await load(report.save)
  const predecessor = saveWorldFacts(initial, engine, postWin)
  assert.deepEqual(
    [predecessor.grid, predecessor.money, predecessor.inventory, predecessor.party[0].exp],
    [[93, 45], 0, [], postWin ? beePostWin.before.exp : 0],
    'the real checkpoint must precede the victory rewards',
  )
  if (postWin) {
    assertPostWinPredecessor(predecessor)
    assert.deepEqual(readPermanentStats(initial, engine), baseBefore)
  }
  const recording = {
    engine,
    profile,
    load,
    loadScreen,
    actions: report.actions,
    contexts: report.contexts,
    postWin,
  }
  const runs = []
  let actionIndex = 0
  for (const row of report.cases) {
    assert.equal(row.actionRange.start, actionIndex, 'unbound battle input range')
    assert.equal(row.postBattleSave.actionRange.start, row.actionRange.end)
    runs.push(await inspectRun(row, recording))
    actionIndex = row.postBattleSave.actionRange.end
  }
  assert.equal(actionIndex, report.actions.length, 'unused native inputs')
  return runs
}
