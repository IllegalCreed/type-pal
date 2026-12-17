import { assertIslandGameTrace } from './island-game-observer.mjs'

/** Keep the actual native inputs, caller, draws and durable saves of the three 010 scenes. */
export function installWaterMoonPalaceGameObserver(createIslandGameRecorder, createRecorder) {
  const scenes = {
    17: { id: 's016', actors: [211, 216, 221] },
    20: { id: 's019', actors: [267, 268, 270] },
    21: { id: 's020', actors: [341, 342, 348, 362, 363] },
  }
  const items = [61, 179, 273]
  const {
    recorder,
    events,
    append,
    position,
    dialogState,
    cursorState,
    same,
    worldFrame,
    dialogueSlots,
    saveStatus,
    routeEvidence,
    archive,
  } = createIslandGameRecorder(createRecorder)
  const sceneActors = (gs) =>
    Object.fromEntries(
      gs.npcs
        .filter(({ id }) => scenes[gs.wNumScene]?.actors.includes(id))
        .map((npc) => [
          npc.id,
          {
            state: npc.sState,
            position: position(npc),
            facing: npc.facing,
            sprite: npc.spriteNum,
            entry: npc.triggerResume?.ip ?? null,
            auto: npc.autoCursor?.ip ?? null,
            mode: npc.triggerMode,
            frame: npc.scriptedFrame ?? null,
          },
        ]),
    )
  const counts = (gs) =>
    Object.fromEntries(
      items.map((id) => [id, gs.inventory.find(({ itemId }) => itemId === id)?.count ?? 0]),
    )
  const vitals = (gs) =>
    gs.partyMembers.map((role) => ({
      role,
      hp: gs.PlayerRolesRuntime.rgwHP[role],
      maxHp: gs.PlayerRolesRuntime.rgwMaxHP[role],
      mp: gs.PlayerRolesRuntime.rgwMP[role],
      maxMp: gs.PlayerRolesRuntime.rgwMaxMP[role],
    }))

  let previousNpcs,
    previousScene,
    previous,
    previousDraw,
    previousOverlay,
    worldDraw,
    pendingRecovery
  let sceneVisit = 0,
    renderId = 0,
    lastOverlayRenderId = 0
  const context = (gs) => ({
    scene: scenes[gs.wNumScene].id,
    sceneVisit,
    tick: gs.frameNum,
    gameTimeMs: gs.nowMs,
  })

  globalThis.__waterMoonGameRead = () => {
    const gs = globalThis.__tpgs
    if (!gs) return null
    const top = gs.menuStack?.at(-1)
    return {
      scene: gs.wNumScene,
      tick: gs.frameNum,
      position: position(gs.party),
      facing: gs.party.facing,
      ready: globalThis.__routeGameReadiness(gs).routeReady,
      menu: top && { kind: top.kind, cursor: top.state?.selection?.cursor ?? top.state?.cursor },
      dialog: dialogState(gs.dialogBox),
      cursor: cursorState(gs.eventCursor),
      objects: sceneActors(gs),
      inventory: gs.inventory,
      counts: counts(gs),
      vitals: vitals(gs),
    }
  }

  globalThis.__openingCauseGame = (gs, kind, cursor, entry) => {
    const scene = scenes[gs.wNumScene]
    if (kind !== 'command' || !scene) return
    if (entry.channel !== 'onEnter' && !scene.actors.includes(entry.actor)) return
    try {
      const data = { kind, source: 'dispatch:GameScript', ...context(gs), ...entry }
      const recorded = append(events, data)
      if (
        recorded &&
        entry.channel === 'trigger' &&
        entry.actor === 362 &&
        entry.command.op === 'raw' &&
        entry.command.opcode === 29
      )
        pendingRecovery = { cursor, commandOrder: recorded.order, ip: entry.ip, before: vitals(gs) }
    } catch (error) {
      recorder.fail(error)
    }
  }

  globalThis.__errandGame = (gs, source, render) => {
    const scene = gs && scenes[gs.wNumScene]
    if (!scene) return
    try {
      if (gs.npcs !== previousNpcs || scene.id !== previousScene) {
        sceneVisit++
        previousNpcs = gs.npcs
        previousScene = scene.id
        previous = undefined
        previousDraw = undefined
        previousOverlay = undefined
      }
      const party = recorder.gameParty(gs)
      const { routeReady, routeDialogue } = globalThis.__routeGameReadiness(gs)
      const cursor = cursorState(gs.eventCursor)
      const control = { ready: routeReady, cursor }
      const base = { ...context(gs), source }
      globalThis.__routeObserve(source, {
        scene: scene.id,
        sceneVisit,
        actors: { party },
        routeReady,
        routeDialogue,
      })
      if (!same(previous?.party, party))
        append(events, {
          ...base,
          kind: 'actor',
          id: 'party',
          before: previous?.party,
          state: party,
          ...control,
        })
      const objects = sceneActors(gs)
      for (const [id, state] of Object.entries(objects)) {
        const before = previous?.objects[id]
        if (!same(before, state))
          append(events, { ...base, kind: 'actor', id: `e${id}`, before, state, ...control })
      }
      if (!same(previous?.cursor ?? null, cursor))
        append(events, { ...base, kind: 'cursor', before: previous?.cursor ?? null, ...control })
      if (routeReady && !previous?.ready)
        append(events, { ...base, kind: 'ready', ...party, counts: counts(gs), vitals: vitals(gs) })
      const dialog = dialogState(gs.dialogBox)
      if (!same(previous?.dialog, dialog))
        append(events, { ...base, kind: 'dialogue', dialog, ...control })
      const inventory = counts(gs)
      if (!same(previous?.inventory, inventory))
        append(events, { ...base, kind: 'inventory', counts: inventory, ...control })
      if (
        source === 'commit:applyRawOpcode' &&
        pendingRecovery &&
        gs.eventCursor === pendingRecovery.cursor &&
        gs.eventCursor.ip === pendingRecovery.ip
      ) {
        append(events, {
          ...base,
          kind: 'water-recovery',
          commandOrder: pendingRecovery.commandOrder,
          before: pendingRecovery.before,
          after: vitals(gs),
          ...control,
        })
        pendingRecovery = undefined
      }
      previous = { party, objects, ...control, dialog, inventory }

      if (source === 'render:world') {
        const frame = worldFrame(render, ['party', ...scene.actors.map((id) => `e${id}`)], control)
        renderId++
        if (!same(previousDraw, frame)) {
          worldDraw = append(events, { ...base, kind: 'world-draw', renderId, ...frame })
          previousDraw = frame
        } else if (worldDraw) {
          recorder.extend(worldDraw, { throughRenderId: renderId, throughAtMs: performance.now() })
        }
      }
    } catch (error) {
      recorder.fail(error)
    }
  }

  globalThis.__openingCauseDialogueDraw = (engine, gs, assets) => {
    if (engine !== 'game' || !scenes[gs.wNumScene]) return
    try {
      const slots = dialogueSlots(gs, assets)
      if (!same(previousOverlay, slots)) {
        append(events, {
          ...context(gs),
          kind: 'dialogue-draw',
          source: 'draw:drawDialogOverlay',
          renderId: renderId > lastOverlayRenderId ? renderId : null,
          slots,
        })
        previousOverlay = slots
      }
      lastOverlayRenderId = renderId
    } catch (error) {
      recorder.fail(error)
    }
  }

  globalThis.__waterMoonGameSaveStatus = saveStatus
  globalThis.__waterMoonGameRouteEvidence = routeEvidence
  globalThis.__waterMoonGameArchive = archive
}

export function assertWaterMoonPalaceGameTrace(trace) {
  assertIslandGameTrace(trace, '010')
}
