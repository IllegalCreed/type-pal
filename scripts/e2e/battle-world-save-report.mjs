import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { checkBattleCapture } from './battle-capture.mjs'
import { beeCases, beePostWin, beeWorldInput } from './battle-world-bee-scenario.mjs'
import { assertBeeVictoryTrace } from './battle-world-bee-trace.mjs'
import { assertPageInputTimes, assertWorldBattleInputs } from './battle-world-inputs.mjs'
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
import { assertWorldTimeline } from './battle-world-timeline.mjs'
import { sha256 as hash } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'

const event = (raw, kind) => raw.events.filter((row) => row.kind === kind)
const repeatFacts = (entries) =>
  entries.map(([role, { type, target, targetSide }]) => [role, type, target, targetSide])
export function loadRevealBoundary(paints, grid, context) {
  assert(
    paints.every(
      ({ atMs }, index) =>
        Number.isFinite(atMs) && atMs >= 0 && (!index || atMs >= paints[index - 1].atMs),
    ),
    'load paint time order',
  )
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

function checkTitleInputs(keys, engine, slotIndex) {
  const game = engine === 'game'
  // Game can have opening videos. Reforge lists auto and quick before manual slots.
  const title = keys.filter(({ phase }) => phase === 'post-battle-restart')
  const prelude = game ? title.filter(({ reason }) => reason === 'skip title prelude') : []
  const expected = [
    ...prelude.map(() => 'Enter'),
    game ? 'ArrowDown' : 'ArrowUp',
    'Enter',
    ...Array(slotIndex + (game ? 0 : 2)).fill('ArrowDown'),
    'Enter',
  ]
  assert.deepEqual(keys.slice(0, title.length), title, 'title inputs must precede world controls')
  assert.deepEqual(
    title.map(({ kind, key }) => [kind, key]),
    expected.map((key) => ['press', key]),
    'title input sequence must select the requested manual slot',
  )
  const last = title.at(-1)
  assert.equal(last.reason, 'load selected slot from title', 'title restore confirmation')
  return last
}

async function checkRespawnPath(
  { engine, load, loadScreen },
  { respawn, label, origin, savedTicks, freshKeys },
) {
  assert(respawn, 'missing the restored native enemy lifecycle')
  const raw = await load(respawn.raw)
  assert.equal(raw.timeOrigin, origin, 'respawn page identity')
  const checked = inspectBeeRespawn(raw, savedTicks, engine)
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
    freshKeys.filter(({ phase }) => phase === 'post-battle-learned-spell').map(({ key }) => key),
    ['ArrowLeft', 'Enter'],
  )
}

async function checkTitleLoads(
  recording,
  { label, postBattleSave: evidence },
  scope,
  saved,
  gameRepeat,
) {
  const { engine, postWin, load } = recording
  const slots = manualSaveSlots[engine]
  const isGame = engine === 'game'
  const loadReveal = []
  assert.deepEqual(
    evidence.fresh.map(({ slot }) => slot),
    slots.slice(0, 2),
  )
  for (const [index, fresh] of evidence.fresh.entries()) {
    const context = `${label}/restart-slot-${index + 1}`
    const freshKeys = scope.filter(({ context: label }) => label === context)
    assert.deepEqual(
      fresh.transferred,
      saved.map(({ slot, record: { sha256, byteLength } }) => ({ slot, sha256, byteLength })),
    )
    const freshTrace = await load(fresh.trace)
    assertWorldTimeline(freshTrace, ['events'])
    assertPageInputTimes(freshKeys, freshTrace.timeOrigin)
    const last = checkTitleInputs(freshKeys, engine, index)
    assert(
      freshTrace.timeOrigin + fresh.event.atMs >= last.atMs - 2,
      'title restore precedes confirmation',
    )
    assert.equal(freshTrace.events.length, 1)
    assert.deepEqual(freshTrace.events[0], fresh.event)
    assert.deepEqual([fresh.event.kind, fresh.event.slot], ['restore-committed', fresh.slot])
    assertSavedWorld(fresh.world, savedPoses[index], postWin)
    assertRestoredWorld(saved[index].world, fresh.world, 3)
    for (const state of [fresh.restoredAt, fresh.resumedAt]) {
      assert(state.ready && state.hidden, 'restore must keep the defeated bee hidden')
      assert.deepEqual(state.grid, savedPoses[index].grid, 'restore pose')
      assert(Number.isSafeInteger(state.clock) && state.clock >= 0, 'restore clock')
      assert(
        Number.isSafeInteger(state.ticks) &&
          state.ticks > 0 &&
          state.ticks <= saved[index].world.lifecycle.ticks,
        'restore timer',
      )
    }
    assert(
      fresh.resumedAt.clock > fresh.restoredAt.clock &&
        fresh.resumedAt.ticks < fresh.restoredAt.ticks,
      'resume countdown',
    )
    if (isGame) assert.deepEqual(repeatFacts(fresh.restoredAt.repeat), gameRepeat[index])
    loadReveal.push(
      loadRevealBoundary(
        fresh.loadPaint,
        savedPoses[index].grid,
        `${engine} title slot ${index + 1}`,
      ),
    )
    if (postWin && index === 0) {
      await checkRespawnPath(recording, {
        respawn: fresh.respawn,
        label,
        origin: freshTrace.timeOrigin,
        savedTicks: saved[index].world.lifecycle.ticks,
        freshKeys,
      })
    }
  }
  return loadReveal
}

function checkBeeApproach({ engine, actions, postWin }, row, story) {
  const trace = engine === 'game' ? story.native : story
  const game = engine === 'game'
  const keys = actions.slice(row.actionRange.start, row.actionRange.end)
  const confirm = game ? 'Space' : 'Enter'
  const expected = [
    ['world-approach', 'down', 'ArrowRight'],
    ['world-approach', 'up', 'ArrowRight'],
    ['battle', 'press', confirm],
    ...Array(postWin ? 3 : 1).fill(['settlement', 'press', confirm]),
    ['world-control', 'press', 'Escape'],
    ['world-control', 'press', 'Escape'],
  ]
  assertWorldBattleInputs(keys, {
    engine,
    context: row.label,
    origin: trace.timeOrigin,
    storyLength: expected.length,
  })
  assert.deepEqual(
    keys.slice(-expected.length).map(({ phase, kind, key }) => [phase, kind, key]),
    expected,
    'battle key sequence',
  )
  assertBeeVictoryTrace(story, engine, keys)
  const contacts = game
    ? trace.handoff.filter((item) => item.stage === 'contact')
    : event(trace, 'contact')
  assert.equal(contacts.length, 1, 'one bee contact')
  const [hit] = contacts
  if (game)
    assert.deepEqual(
      [hit.scene, hit.entityId, hit.entry, hit.grid],
      [7, beeWorldInput.enemy, 41142, beeWorldInput.stop],
      'Game bee contact',
    )
  else
    assert.deepEqual(
      [hit.scene, hit.entity, hit.team, [hit.player.col, hit.player.row]],
      [beeWorldInput.scene, beeWorldInput.enemy, 'team-4', beeWorldInput.stop],
      'Reforge bee contact',
    )
}

function checkBoundaryKeys(scope, engine, label, profile) {
  const contexts = saveContexts(label, profile)
  let index = 0
  for (const key of scope) {
    if (key.context !== contexts[index]) index++
    assert(
      index < contexts.length && contexts[index] === key.context && key.scope === 'boundary',
      'unexpected save input context',
    )
    // A load may reset Game's frame counter. Require a change, not an increase.
    if (engine === 'game' && key.kind === 'press' && key.reason !== 'skip title prelude') {
      const { dispatchedFrame, observedFrame } = key.gameLogic ?? {}
      assert(
        Number.isSafeInteger(dispatchedFrame) &&
          dispatchedFrame >= 0 &&
          Number.isSafeInteger(observedFrame) &&
          observedFrame > 0 &&
          observedFrame !== dispatchedFrame,
        'missing Game logic frame',
      )
    } else assert.equal(key.gameLogic, undefined, 'unexpected Game logic frame')
  }
  assert(index === contexts.length - 1, 'incomplete save input contexts')
}

function saveContexts(label, profile) {
  return profile === 'capture'
    ? [label]
    : [label, `${label}/restart-slot-1`, `${label}/restart-slot-2`]
}

async function inspectRun(row, recording, story) {
  const { engine, profile, load, actions, postWin } = recording
  assert.equal(row.seed, postWin ? beePostWin.seed : 99)
  const rawBattle = engine === 'game' ? story.native : story
  assert.equal(story.seed, row.seed, 'recording seed')
  checkBeeApproach(recording, row, story)
  const rewardScroll = rewardScrollBoundary(engine, story)
  const progression = postWin ? inspectWinProgression(story, engine) : undefined
  const evidence = row.postBattleSave
  const initial = await load(evidence.initial)
  assertSavedWorld(initial, savedPoses[0], postWin)
  const traces = await load(evidence.raw)
  assertWorldTimeline(traces, ['events'])
  assert.equal(traces.timeOrigin, rawBattle.timeOrigin, 'save and fight from different pages')
  const scope = actions.slice(evidence.actionRange.start, evidence.actionRange.end)
  checkBoundaryKeys(scope, engine, row.label, profile)
  const fromOrigin = scope.filter(({ context }) => context === row.label)
  assertPageInputTimes(fromOrigin, traces.timeOrigin)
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
  const saves = fromOrigin.filter((row) => row.reason === 'commit manual save in selected slot')
  for (const [i, write] of writes.entries()) {
    assert(traces.timeOrigin + write.atMs >= saves[i]?.atMs - 2, 'write commit precedes save key')
  }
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

function checkRunPaths(row, profile, postWin) {
  const save = row.postBattleSave
  assert.equal(row.raw.path, `${row.label}-trace.json`, 'battle recording path')
  assert.equal(save.initial.path, `${row.label}-post-battle-before-save.json`, 'save initial path')
  assert.equal(save.raw.path, `${row.label}-post-battle-save-trace.json`, 'save trace path')
  for (const [slot, value] of save.saves.entries())
    assert.equal(value.record.path, `${row.label}-slot-${slot + 1}.json`, 'slot file path')
  if (profile === 'verify') {
    assert.equal(
      save.invalid.malformed.input.path,
      `${row.label}-corrupt-slot.json`,
      'corrupt input path',
    )
    for (const [slot, value] of save.fresh.entries())
      assert.equal(
        value.trace.path,
        `${row.label}-restored-slot-${slot + 1}.json`,
        'restore trace path',
      )
    if (postWin)
      assert.equal(save.fresh[0].respawn.raw.path, `${row.label}-respawn.json`, 'respawn path')
  }
}

function checkPredecessor(initial, engine, postWin) {
  const predecessor = saveWorldFacts(initial, engine, postWin)
  assert.deepEqual(
    [
      predecessor.scene,
      predecessor.grid,
      predecessor.facing,
      predecessor.money,
      predecessor.inventory,
      predecessor.lifecycle.hidden,
    ],
    [beeWorldInput.scene, beeWorldInput.start, 'right', 0, [], false],
    'the real checkpoint must precede the victory rewards',
  )
  if (postWin) {
    assertPostWinPredecessor(predecessor)
    assert.deepEqual(readPermanentStats(initial, engine), baseBefore)
  } else {
    const { id, hp, mp, maxHP, maxMP, weapon, level } = beeWorldInput.party[0]
    assert.deepEqual(
      predecessor.party,
      [{ id, hp, mp, maxHP, maxMP, level, weapon: String(weapon), exp: 0 }],
      'starting party at bee checkpoint',
    )
  }
}

export async function readWorldSaveRuns(absolute, report, engine, profile, postWin) {
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.inputExecution, { status: 'passed', actions: report.actions.length })
  const scenario = postWin ? beePostWin : beeCases.find(({ seed }) => seed === 99)
  const plan = postWin
    ? { ...beeWorldInput, party: [beePostWin.before], postWin: true }
    : beeWorldInput
  assert.deepEqual(report.input, plan, 'battle input plan')
  assert.equal(report.fragment, 'q2-world-bee', 'battle scenario')
  assert.deepEqual(
    report.predecessor,
    { kind: 'canonical-world-save-fixture', ...report.save },
    'save predecessor',
  )
  assert.equal(report.save.path, `${engine}-input.json`, 'checkpoint path')
  const labels = Array.from(
    { length: profile === 'verify' ? 2 : 1 },
    (_, i) => `seed-${scenario.seed}-run-${i + 1}`,
  )
  assert.deepEqual(
    report.cases.map((row) => row.label),
    labels,
    'battle scenario runs',
  )
  const contexts = labels.flatMap((label) => saveContexts(label, profile))
  if (engine === 'game') contexts.unshift('canonical-scene-baseline')
  assert.deepEqual(
    report.contexts,
    contexts.map((label) => ({ label, initialDatabases: [] })),
    'save contexts and initial databases',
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
  checkPredecessor(initial, engine, postWin)
  const recording = {
    engine,
    profile,
    load,
    loadScreen,
    actions: report.actions,
    postWin,
  }
  const runs = []
  let actionIndex = 0
  for (const [index, row] of report.cases.entries()) {
    assert.deepEqual(
      [row.seed, row.rolls, row.grants, row.repetition],
      [scenario.seed, scenario.rolls, scenario.grants, index + 1],
      'battle scenario seed and repetition',
    )
    if (engine === 'game')
      assert.equal(row.slotReadback, report.save.sha256, 'Game checkpoint slot')
    const save = row.postBattleSave
    const { end } = row.actionRange
    assert(
      Number.isSafeInteger(end) && row.actionRange.start === actionIndex && end > actionIndex,
      'unbound battle input range',
    )
    assert(
      Number.isSafeInteger(save.actionRange.end) &&
        save.actionRange.start === end &&
        save.actionRange.end > end &&
        save.actionRange.end <= report.actions.length,
      'unbound save input range',
    )
    checkRunPaths(row, profile, postWin)
    const story = await load(row.raw)
    runs.push(await inspectRun(row, recording, story))
    if (profile === 'capture') {
      const { seed } = scenario
      const { scene, start, stop } = beeWorldInput
      await checkBattleCapture(
        dirname(absolute),
        report,
        { event: 'before-world-movement', seed, scene, grid: start },
        { event: 'after-post-battle-save-and-load', seed, scene, grid: stop },
        (engine === 'game' ? story.native : story).handoff,
      )
    }
    actionIndex = row.postBattleSave.actionRange.end
  }
  assert.equal(actionIndex, report.actions.length, 'unused native inputs')
  return runs
}
