import assert from 'node:assert/strict'
import { evidenceObserverScript } from './evidence-recorder.mjs'

// The page gets its own recorder and page identity map. The injected factory
// must not close over imports or share mutable state between browser contexts.
export function islandGameObserverScript(install) {
  return evidenceObserverScript(install, createIslandGameRecorder)
}

function createIslandGameRecorder(createRecorder) {
  const events = [],
    inputs = [],
    saveCaptures = [],
    saveCompletions = [],
    gameRestores = [],
    errors = []
  let overflow = false
  const recorder = createRecorder({
    context: () => ({ atMs: performance.now() }),
    errors,
    onOverflow: () => {
      overflow = true
    },
  })
  const append = recorder.append
  const position = ({ x, y }) => [x, y]
  const dialogState = (dialog) =>
    dialog && {
      phase: dialog.phase,
      text: dialog.currentLineText,
      lines: dialog.shownLines,
      title: dialog.titleText,
      style: dialog.style,
    }
  const cursorState = (cursor) =>
    cursor ? { owner: cursor.triggerOwnerId ?? null, ip: cursor.ip } : null
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  globalThis.__errandError = recorder.fail
  const payload = (gs) => ({ format: 'type-pal-save', gs: JSON.parse(JSON.stringify(gs)) })
  globalThis.__errandGameRestored = (gs) =>
    append(gameRestores, { source: 'commit:loadGameFromSlot', payload: payload(gs) }, 1)
  globalThis.__errandGameSaving = (slot, gs) => {
    const seq = saveCaptures.length
    append(
      saveCaptures,
      { source: 'before:Save.saveSlot:deepClone', slot, payload: payload(gs) },
      2,
    )
    return seq
  }
  globalThis.__errandGameSaved = (captureSeq) =>
    append(saveCompletions, { source: 'commit:Save.saveSlot', captureSeq }, 2)
  for (const type of ['keydown', 'keyup']) {
    globalThis.addEventListener(type, (event) => {
      const { key, repeat } = event
      const standingGait = globalThis.__routeStandingInput?.(event)
      append(inputs, { type, key, repeat, ...(standingGait && { standingGait }) }, 1_000)
    })
  }
  function worldFrame(render, drawActors, control) {
    if (!render?.actors || !render.view?.camera)
      throw new Error('missing completed world draw pass')
    const actors = Object.fromEntries(
      drawActors.map((id) => {
        const draw = render.actors[id]
        return [
          id,
          draw
            ? {
                assetId: draw.assetId,
                frame: draw.frame,
                frameResourceId: draw.frameResourceId,
                position: draw.position,
                facing: draw.facing,
                geometry: draw.geometry,
                drawOrder: draw.drawOrder,
              }
            : null,
        ]
      }),
    )
    return { actors, camera: render.view.camera, ...control }
  }

  const drawnPages = new WeakMap()
  let pageId = 0
  function dialogueSlots(gs, assets) {
    const slots = []
    for (const [box, active] of [
      [gs.dialogBoxKept, false],
      [gs.dialogBox, true],
    ]) {
      if (!box) continue
      if (!drawnPages.has(box)) {
        drawnPages.set(box, { page: ++pageId, cursor: cursorState(gs.eventCursor) })
      }
      const narration = box.style === 'narration'
      const shown = box.currentLineText?.slice(0, box.charsRevealed)
      const text = narration
        ? (box.currentLineText ?? box.shownLines[0] ?? '')
        : [...box.shownLines, ...(shown ? [shown] : [])].join('\n')
      if (!text && !box.titleText) continue
      slots.push({
        ...drawnPages.get(box),
        slot: box.style,
        active,
        phase: box.phase,
        text,
        title: box.titleText ?? null,
        portrait: assets.portraitFrames?.has(box.portraitIcon) ? box.portraitIcon : null,
      })
    }
    return slots
  }

  return {
    recorder,
    events,
    append,
    position,
    dialogState,
    cursorState,
    same,
    worldFrame,
    dialogueSlots,
    saveStatus: () => ({ captures: saveCaptures.length, completions: saveCompletions.length }),
    routeEvidence: () => ({ events, errors, overflow }),
    archive: () => ({
      events,
      inputs,
      saveCaptures,
      saveCompletions,
      gameRestores,
      resources: recorder.resources(),
      errors,
      overflow,
    }),
  }
}

export function assertIslandGameTrace(trace, fragment) {
  assert.equal(trace.overflow, false, `${fragment} Game trace exceeded its budget`)
  assert.deepEqual(trace.errors, [], `${fragment} Game observer error`)
  const orders = []
  for (const name of [
    'events',
    'inputs',
    'saveCaptures',
    'saveCompletions',
    'gameRestores',
    'resources',
  ]) {
    assert(Array.isArray(trace[name]), `${fragment} Game trace omitted ${name}`)
    trace[name].forEach(({ seq, order }, index) => {
      assert.equal(seq, index, `${fragment} Game lost ${name} record`)
      orders.push(order)
    })
  }
  orders.sort((left, right) => left - right)
  for (const [index, order] of orders.entries()) {
    assert.equal(order, index, `${fragment} Game trace has a gap`)
  }
}
