import assert from 'node:assert/strict'

export const FAIRY_MAZE_GAME_TRACE_TARGETS = [
  'packages/game/src/core/event-system.ts',
  'packages/game/src/core/save/api.ts',
  'packages/game/src/core/scene-system.ts',
  'packages/game/src/present/present.ts',
  'packages/game/src/shell/bootstrap.ts',
]

/** Keep actual player commits, raft legs, floor animation, inputs and save boundaries. */
export function installFairyMazeGameObserver(_causal, createRecorder) {
  const events = [],
    inputs = [],
    saveCaptures = [],
    saveCompletions = [],
    gameRestores = [],
    errors = []
  let overflow = false,
    ready = false,
    floorFrame
  const recorder = createRecorder({
    context: (value) => draws.context(value),
    errors,
    onOverflow: () => {
      overflow = true
    },
  })
  const { append, resources } = recorder
  const committed = new Map()
  const draws = recorder.createWorldDrawRecorder({
    append,
    poses: events,
    poseLimit: 16_000,
    causalClock: () => null,
    onVisit: () => {
      ready = false
      committed.clear()
    },
  })
  const position = ({ x, y }) => [x, y]
  const npcState = (npc) =>
    npc && {
      state: npc.sState,
      position: position(npc),
      entry: npc.triggerResume?.ip ?? null,
      mode: npc.triggerMode,
      frame: npc.scriptedFrame ?? null,
    }

  globalThis.__fairyMazeGameRead = () => {
    const gs = globalThis.__tpgs
    if (!gs) return null
    const top = gs.menuStack?.at(-1),
      dialog = gs.dialogBox
    return {
      scene: gs.wNumScene,
      position: position(gs.party),
      facing: gs.party.facing,
      ready: globalThis.__routeGameReadiness(gs).routeReady,
      menu: top && {
        kind: top.kind,
        cursor: top.state?.selection?.cursor ?? top.state?.cursor,
        phase: top.state?.phase,
        items: top.state?.inventory?.map(({ itemId }) => itemId),
      },
      dialog: dialog && {
        phase: dialog.phase,
        text: dialog.currentLineText,
        lines: dialog.shownLines,
        title: dialog.titleText,
      },
      objects: Object.fromEntries(
        gs.allEventObjects
          .filter(({ id }) => id >= 235 && id <= 263)
          .map((npc) => [npc.id, npcState(npc)]),
      ),
      inventory: gs.inventory,
    }
  }

  // These hooks come from the existing Game source transforms. Only their retained facts differ.
  globalThis.__errandGame = (gs, source, render) => {
    if (!gs || ![17, 18, 19].includes(gs.wNumScene)) return
    try {
      const scene = `s${String(gs.wNumScene - 1).padStart(3, '0')}`
      const tick = gs.frameNum
      draws.sceneBoundary({ scene, tick, instance: gs.npcs })
      const { sceneVisit } = draws
      const party = { ...recorder.gameParty(gs), visible: true }
      const actors = {}
      if (scene === 's017') {
        for (const npc of gs.npcs) {
          if (npc.id < 237 || npc.id > 242) continue
          actors[`e${npc.id}`] = {
            ...npcState(npc),
            sprite: npc.spriteNum,
            facing: npc.facing ?? 'down',
            visible: (npc.sState === undefined || npc.sState > 0) && (npc.sVanishTime ?? 0) <= 0,
          }
        }
      }
      // The rider commit stays immediately before the raft-motion row in the same call.
      actors.party = party
      const state = { scene, tick, actors, renderEvidence: render }
      draws.startPoint(source, state)
      const { routeReady, routeDialogue } = globalThis.__routeGameReadiness(gs)
      globalThis.__routeObserve(source, {
        scene,
        sceneVisit,
        actors: { party },
        routeReady,
        routeDialogue,
      })
      const context = { source, scene, sceneVisit, tick }
      for (const [id, actor] of Object.entries(actors)) {
        const before = committed.get(id) ?? null
        if (JSON.stringify(before) !== JSON.stringify(actor)) {
          const row = append(events, { ...context, kind: 'actor', id, before, state: actor })
          if (row) committed.set(id, row.state)
        }
        if (source === 'render:world') draws.retainRender(source, state, id, actor)
      }
      const cursor = gs.eventCursor,
        owner = cursor?.triggerOwnerId
      if (
        owner >= 243 &&
        owner <= 259 &&
        (source === 'commit:partyRideEventObject' || source === 'commit:partyWalkTo')
      ) {
        append(events, {
          ...context,
          kind: 'raft-motion',
          owner,
          ip: cursor.ip,
          party: party.position,
          raft: position(gs.npcs.find(({ id }) => id === owner)),
        })
      }
      if (routeReady && !ready) {
        append(events, {
          ...context,
          kind: 'ready',
          position: party.position,
          facing: party.facing,
        })
      }
      ready = routeReady
      if (scene === 's017') {
        const floor = gs.npcs.find(({ id }) => id === 262)
        if (
          floor?.sState === 1 &&
          Number.isInteger(floor.scriptedFrame) &&
          floorFrame !== floor.scriptedFrame
        ) {
          floorFrame = floor.scriptedFrame
          append(events, { ...context, kind: 'floor-frame', id: floor.id, frame: floorFrame })
        }
      }
    } catch (error) {
      recorder.fail(error)
    } finally {
      draws.finishPoint()
    }
  }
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
  globalThis.__fairyMazeGameSaveStatus = () => ({
    captures: saveCaptures.length,
    completions: saveCompletions.length,
  })

  for (const type of ['keydown', 'keyup']) {
    globalThis.addEventListener(type, ({ key, repeat }) =>
      append(inputs, { type, key, repeat }, 1_000),
    )
  }
  globalThis.__fairyMazeGameRouteEvidence = () => ({ events, errors, overflow })
  globalThis.__fairyMazeGameArchive = () => ({
    events,
    inputs,
    saveCaptures,
    saveCompletions,
    gameRestores,
    worldRenders: draws.worldRenders,
    resources: resources(),
    errors,
    overflow,
  })
}

export function assertFairyMazeGameTrace(trace) {
  assert.equal(trace.overflow, false, '008 Game trace exceeded its budget')
  assert.deepEqual(trace.errors, [], '008 Game trace observer error')
  const ordered = []
  const lists = ['events', 'inputs', 'saveCaptures', 'saveCompletions', 'gameRestores']
  if (trace.worldRenders !== undefined) lists.push('worldRenders')
  if (trace.resources !== undefined) lists.push('resources')
  for (const name of lists) {
    trace[name].forEach((event, index) => {
      assert.equal(event.seq, index, `008 Game lost ${name} record`)
      ordered.push(event)
    })
  }
  ordered.sort((a, b) => a.order - b.order)
  ordered.forEach(({ order }, index) => {
    assert.equal(order, index, '008 Game trace has a gap')
  })
}

export function assertFairyMazeGameFreshTrace(trace) {
  assertFairyMazeGameTrace(trace)
  assert.equal(trace.gameRestores.length, 1, '008 fresh context did not restore once')
  assert(
    !trace.events.some(({ kind, before }) => kind === 'actor' && before),
    '008 fresh context changed an actor after its native initial state',
  )
  assert(!trace.inputs.some(({ key }) => key === 'F5'), '008 fresh context issued a save key')
}
