import { assertIslandGameTrace } from './island-game-observer.mjs'

export const FAIRY_POOL_GAME_TRACE_TARGETS = [
  'packages/game/src/core/event-system.ts',
  'packages/game/src/core/save/api.ts',
  'packages/game/src/core/scene-system.ts',
  'packages/game/src/present/present.ts',
  'packages/game/src/shell/bootstrap.ts',
]

/** Record the peach grove's actual input, script, actor, draw and save boundaries. */
export function installFairyPoolGameObserver(createIslandGameRecorder, createRecorder) {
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
  const relevant = [212, 213, 216, 217, 218, 219, 220, 221, 233]
  const drawActors = ['party', ...relevant.map((id) => `e${id}`)]
  let previous,
    previousDraw,
    previousNpcs,
    previousOverlay,
    worldDraw,
    renderId = 0,
    lastOverlayRenderId = 0,
    sceneVisit = 0
  const actorState = (npc) => ({
    state: npc.sState,
    position: position(npc),
    facing: npc.facing ?? null,
    sprite: npc.spriteNum,
    entry: npc.triggerResume?.ip ?? null,
    auto: npc.autoCursor?.ip ?? null,
    mode: npc.triggerMode,
    frame: npc.scriptedFrame ?? null,
    vanishTime: npc.sVanishTime ?? 0,
  })
  const sceneActors = (gs) =>
    Object.fromEntries(
      gs.npcs.filter(({ id }) => relevant.includes(id)).map((npc) => [npc.id, actorState(npc)]),
    )
  globalThis.__fairyPoolGameRead = () => {
    const gs = globalThis.__tpgs
    if (!gs) return null
    const top = gs.menuStack?.at(-1)
    return {
      scene: gs.wNumScene,
      tick: gs.frameNum,
      position: position(gs.party),
      facing: gs.party.facing,
      ready: globalThis.__routeGameReadiness(gs).routeReady,
      menu: top && {
        kind: top.kind,
        cursor: top.state?.selection?.cursor ?? top.state?.cursor,
      },
      dialog: dialogState(gs.dialogBox),
      cursor: cursorState(gs.eventCursor),
      objects: sceneActors(gs),
      inventory: gs.inventory,
    }
  }

  globalThis.__errandGame = (gs, source, render) => {
    if (!gs || gs.wNumScene !== 17) return
    try {
      const scene = 's016'
      if (gs.npcs !== previousNpcs) {
        sceneVisit++
        previousNpcs = gs.npcs
      }
      const { routeReady, routeDialogue } = globalThis.__routeGameReadiness(gs)
      const party = recorder.gameParty(gs)
      const context = { source, scene, sceneVisit, tick: gs.frameNum }
      const cursor = cursorState(gs.eventCursor)
      const control = { ready: routeReady, cursor }
      globalThis.__routeObserve(source, {
        scene,
        sceneVisit,
        actors: { party },
        routeReady,
        routeDialogue,
      })
      if (!same(previous?.party, party)) {
        append(events, {
          ...context,
          kind: 'actor',
          id: 'party',
          before: previous?.party,
          state: party,
          ...control,
        })
      }
      const objects = sceneActors(gs)
      for (const [id, state] of Object.entries(objects)) {
        const before = previous?.objects[id]
        if (!same(before, state))
          append(events, { ...context, kind: 'actor', id: `e${id}`, before, state, ...control })
      }
      if (routeReady && !previous?.ready) {
        append(events, { ...context, kind: 'ready', ...party })
      }
      if (!same(previous?.cursor, cursor)) {
        append(events, { ...context, kind: 'cursor', before: previous?.cursor, ...control })
      }
      const dialog = dialogState(gs.dialogBox)
      if (!same(previous?.dialog, dialog)) {
        append(events, { ...context, kind: 'dialogue', dialog, ...control })
      }
      const herbCount = gs.inventory.find(({ itemId }) => itemId === 99)?.count ?? 0
      if (herbCount !== previous?.herbCount) {
        append(events, { ...context, kind: 'herb-count', count: herbCount, ...control })
      }
      const sounds = gs.pendingSounds?.length ?? 0
      if (source === 'commit:applyRawOpcode' && sounds > (previous?.sounds ?? 0)) {
        for (const id of gs.pendingSounds.slice(previous?.sounds ?? 0)) {
          append(events, {
            ...context,
            kind: 'sound',
            id,
            ...(id === 107 && { lightningPosition: objects[218]?.position }),
            ...control,
          })
        }
      }
      previous = { party, objects, ...control, dialog, herbCount, sounds }

      if (source === 'render:world') {
        const frame = worldFrame(render, drawActors, control)
        renderId++
        if (!same(previousDraw, frame)) {
          worldDraw = append(events, {
            ...context,
            kind: 'world-draw',
            renderId,
            ...frame,
          })
          previousDraw = frame
        } else if (worldDraw) {
          recorder.extend(worldDraw, { throughRenderId: renderId })
        }
      }
    } catch (error) {
      recorder.fail(error)
    }
  }
  globalThis.__openingCauseDialogueDraw = (engine, gs, assets) => {
    if (engine !== 'game' || gs.wNumScene !== 17) return
    try {
      const slots = dialogueSlots(gs, assets)
      if (!same(previousOverlay, slots)) {
        append(events, {
          kind: 'dialogue-draw',
          source: 'draw:drawDialogOverlay',
          scene: 's016',
          tick: gs.frameNum,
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
  globalThis.__fairyPoolGameSaveStatus = saveStatus
  globalThis.__fairyPoolGameRouteEvidence = routeEvidence
  globalThis.__fairyPoolGameArchive = archive
}

export function assertFairyPoolGameTrace(trace) {
  assertIslandGameTrace(trace, '009')
}
