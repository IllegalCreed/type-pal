import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { createSnapshotGraph } from './snapshot-graph.mjs'

export function errandCausalObserverScript(options = {}) {
  return `(${installErrandObserver})(${createScriptCausalObserver}, ${createEvidenceRecorder}, ${createSnapshotGraph}, ${JSON.stringify(options)})`
}

/** Sparse committed state plus actual rendered dialogue. No runtime writes. */
export function installErrandObserver(
  createCausalObserver,
  createRecorder,
  createGraph,
  {
    compactReforgeScenes = [],
    recordSpace = false,
    recordDispatchClock = false,
    longDialogue = false,
    actorChanged,
    sparseRefresh = false,
  } = {},
) {
  const compactScenes = new Set(compactReforgeScenes)
  const snapshots = createGraph()
  const sceneLifecyclePhases = {
    'commit:scene-materialized': 'materialized',
    'before:scene-projection': 'projecting',
    'commit:scene-ready': 'ready',
    'failed:scene-projection': 'failed',
  }
  let reportedVisit = 0
  const events = [],
    pages = [],
    restoreCommits = [],
    gameRestores = [],
    saveCaptures = [],
    saveCompletions = [],
    errors = [],
    inputs = []
  const actorJson = new Map()
  // A looping prop revisits the same poses thousands of times. Retain every
  // commit, pointing only at an earlier full state of this actor on this visit.
  // Eviction only changes compression. Live callers always see detached states.
  const recentPoses = new Map()
  const prior = new Map()
  let priorProgress, progressJson
  let final = null,
    order = 0,
    overflow = false,
    control,
    controlReceipt,
    overflowDetails = null,
    attempted = null
  const stop = (details) => {
    overflow = true
    overflowDetails ??= details
    globalThis.__routeRecorderOverflow?.(overflowDetails)
  }
  const recorder = createRecorder({
    // Dense long dialogues (e.g. the garden at full capture speed) can exceed
    // 96 MiB at 130k events. Keep all commits and the independent 200k ceiling.
    budgets: {
      events: (longDialogue ? 192 : 64) * 1024 * 1024,
      causes: (longDialogue ? 320 : 96) * 1024 * 1024,
      atomicSnapshots: 32 * 1024 * 1024,
    },
    context: (value) => draws.context(value),
    errors,
    onOverflow: () =>
      stop({ attempted, byteSizes: recorder.byteSizes(), snapshots: snapshots.stats() }),
  })
  const fail = recorder.fail
  const recordSpriteFrame = globalThis.__e2eRecordSpriteFrame
  globalThis.__e2eRecordSpriteFrame = (frame) => (overflow ? null : recordSpriteFrame(frame))
  const append = (list, value, limit = 200_000, causalRecord = false) => {
    if (overflow) return
    attempted = { kind: value.kind, count: list.length, limit }
    let packed
    try {
      packed = causalRecord ? snapshots.pack(value) : value
    } catch (error) {
      fail(error)
      stop({ attempted, reason: String(error), snapshots: snapshots.stats() })
      return
    }
    const event = recorder.append(list, packed, limit)
    attempted = null
    order = recorder.nextOrder
    return event
  }
  const draws = recorder.createWorldDrawRecorder({
    append,
    poses: events,
    poseLimit: 200_000,
    causalClock: () => causal?.clock() ?? null,
    onVisit: () => {
      control = undefined
      snapshots.resetPoses()
      const party = prior.get('party')
      if (party) snapshots.commitPose('party', party.state, party.order)
    },
  })
  const { startPoint, retainRender, worldRenders } = draws
  globalThis.__e2eSceneBoundary = draws.sceneBoundary
  const appendObserved = (value) => append(events, value)
  // Persistent actor snapshots are large and mostly unchanged on each boat step. Store a
  // lossless key delta internally; exported progress events retain their full before/state DTO.
  // The native DTO below has scalar fields apart from position and the
  // resumable trigger. Never trust object identity for a live cursor.
  const sameGameNpc = (a, b) =>
    a.position[0] === b.position[0] &&
    a.position[1] === b.position[1] &&
    a.facing === b.facing &&
    a.visible === b.visible &&
    a.state === b.state &&
    a.sprite === b.sprite &&
    a.frame === b.frame &&
    a.trigger === b.trigger &&
    a.resume === null &&
    b.resume === null &&
    a.auto === b.auto &&
    a.autoIp === b.autoIp &&
    a.triggerMode === b.triggerMode
  const point = (source, state, game = false) => {
    if (overflow) return
    try {
      startPoint(source, state)
      if (!['s001', 's002', 's003', 's004', 's005', 's014'].includes(state.scene)) return
      const beforeOrder = order
      const newVisit = reportedVisit !== draws.sceneVisit
      if (newVisit) {
        reportedVisit = draws.sceneVisit
        appendObserved({ kind: 'scene', source, scene: state.scene })
      }
      // The recorder already detached each committed actor. Compare the entire
      // current projection to those exact bytes, including nested script cursors.
      // Keep the latest pose even for actors with a sparse commit policy.
      const actors = Object.create(null)
      for (const [id, actor] of Object.entries(state.actors)) {
        const key = id === 'party' ? 'party' : `${draws.sceneVisit}/${state.scene}/${id}`,
          previous = prior.get(key),
          before = previous?.state
        if (game && !actorChanged && id !== 'party' && before && sameGameNpc(actor, before)) {
          actors[id] = before
          if (source === 'render:world') retainRender(source, state, id, actor)
          continue
        }
        const bytes = JSON.stringify(actor),
          changed = actorJson.get(key) !== bytes
        let detached = changed ? undefined : before
        if (
          before &&
          changed &&
          JSON.stringify(before.position) !== JSON.stringify(actor.position) &&
          !source.startsWith('commit:') &&
          !source.startsWith('tick:') &&
          !source.startsWith('before:')
        )
          fail(`unobserved committed move ${key} at ${source}`)
        if (
          (id === 'party' &&
            (newVisit || (!sparseRefresh && source === 'commit:refreshRuntimeProjection'))) ||
          (actorChanged ? actorChanged(id, before, actor, state, changed) : changed)
        ) {
          const poseKey =
            id !== 'party' && bytes.length <= 2048 ? JSON.stringify([key, bytes]) : null
          const original = poseKey && recentPoses.get(poseKey)
          const committed = appendObserved({
            kind: 'actor',
            source,
            scene: state.scene,
            id,
            // NPC animation changes can continue at full speed during the paired
            // gate. The immediately preceding detached commit owns these bytes.
            ...(previous && id !== 'party'
              ? { beforeSeq: previous.seq }
              : { before: before ?? null }),
            ...(original ? { stateSeq: original.seq } : { state: actor }),
          })
          if (committed) {
            if (poseKey && !original) {
              if (recentPoses.size >= 1024) recentPoses.delete(recentPoses.keys().next().value)
              recentPoses.set(poseKey, committed)
            }
            detached = original ? original.state : committed.state
            actorJson.set(key, bytes)
            prior.set(key, { state: detached, seq: committed.seq, order: committed.order })
            snapshots.commitPose(id, detached, committed.order)
          }
        }
        actors[id] = detached ?? structuredClone(actor)
        if (source === 'render:world') retainRender(source, state, id, actor)
      }
      const phase = Object.hasOwn(sceneLifecyclePhases, source)
        ? sceneLifecyclePhases[source]
        : null
      if (phase)
        appendObserved({
          kind: 'scene-lifecycle',
          phase,
          source,
          scene: state.scene,
          sceneVisit: draws.sceneVisit,
          tick: draws.tick,
        })
      if (control !== state.control) {
        controlReceipt = appendObserved({
          kind: 'control',
          scene: state.scene,
          source,
          before: control ?? null,
          state: state.control,
        })
        control = state.control
      }
      const progress = { money: state.money, persistent: state.persistent, hooks: state.hooks }
      const progressBytes = JSON.stringify(progress)
      if (progressJson !== progressBytes) {
        progressJson = progressBytes
        append(events, {
          kind: 'progress',
          source,
          scene: state.scene,
          delta: snapshots.progressDelta(priorProgress, progress),
        })
        priorProgress = structuredClone(progress)
      }
      if (!sparseRefresh || source !== 'commit:refreshRuntimeProjection' || order !== beforeOrder) {
        final = structuredClone({ ...state, actors: null, persistent: null, hooks: null })
        final.persistent = priorProgress.persistent
        final.hooks = priorProgress.hooks
        final.actors = actors
      }
      globalThis.__routeObserve?.(source, { ...state, sceneVisit: draws.sceneVisit })
    } catch (error) {
      fail(error)
    } finally {
      draws.finishPoint()
    }
  }
  const rendered = (engine, page) => {
    if (!final) return
    if (
      pages.at(-1)?.sceneVisit !== draws.sceneVisit ||
      JSON.stringify(pages.at(-1)?.page) !== JSON.stringify(page)
    )
      append(
        pages,
        {
          kind: 'page',
          engine,
          scene: final.scene,
          sceneVisit: draws.sceneVisit,
          page,
          actors: final.actors,
          control: final.control,
        },
        800,
      )
  }
  globalThis.__errandPoint = point
  globalThis.__errandError = fail
  globalThis.__errandRestoreCommitted = (payload, inputPayload, loadId) =>
    append(restoreCommits, { payload, inputPayload, loadId, source: 'commit:restorePayload' }, 1)
  const gamePayload = (gs) => ({ format: 'type-pal-save', gs: JSON.parse(JSON.stringify(gs)) })
  globalThis.__errandGameRestored = (gs) =>
    append(gameRestores, { payload: gamePayload(gs), source: 'commit:loadGameFromSlot' }, 1)
  globalThis.__errandGameSaving = (slot, gs) => {
    const seq = saveCaptures.length
    append(
      saveCaptures,
      { slot, payload: gamePayload(gs), source: 'before:Save.saveSlot:deepClone' },
      3,
    )
    return seq
  }
  globalThis.__errandGameSaved = (captureSeq) =>
    append(saveCompletions, { captureSeq, source: 'commit:Save.saveSlot' }, 3)
  globalThis.__errandRendered = (page) => {
    try {
      rendered('reforge', page && page.phase !== 'typing' ? causal.reforgePage(page) : null)
    } catch (error) {
      fail(error)
    }
  }
  const pinnedIds = new Set([
    19, 35, 36, 44, 59, 60, 61, 62, 83, 84, 94, 95, 115, 116, 117, 123, 124, 127, 203,
  ])
  globalThis.__errandGame = (gs, source, renderEvidence) => {
    if (gs)
      globalThis.__e2eSceneBoundary({
        scene: `s${String(gs.wNumScene - 1).padStart(3, '0')}`,
        instance: gs.npcs,
        tick: gs.frameNum,
      })
    if (!gs || ![2, 3, 4, 5, 6, 15].includes(gs.wNumScene)) return
    try {
      const actor = (e) => ({
        position: [e.x, e.y],
        facing: e.facing,
        visible: e.sState > 0,
        state: e.sState,
        sprite: e.spriteNum,
        frame: e.scriptedFrame ?? 0,
        trigger: e.triggerLabel ?? null,
        resume: e.triggerResume ?? null,
        auto: e.autoLabel ?? null,
        autoIp: e.autoCursor?.ip ?? null,
        triggerMode: e.triggerMode,
      })
      const persistent = {},
        npcs = {
          party: {
            position: [gs.party.x, gs.party.y],
            facing: gs.party.facing,
            visible: true,
            walking: gs.walkingFrame.walking,
            sprite: gs.PlayerRolesRuntime.rgwSpriteNum[gs.partyMembers[0]],
            scriptedFrame: gs.partyScriptedFrame[0] ?? null,
          },
        }
      for (const e of gs.allEventObjects)
        if (e.id <= 203 && pinnedIds.has(e.id)) persistent[`e${e.id}`] = actor(e)
      for (const e of gs.npcs) npcs[`e${e.id}`] = actor(e)
      if (!npcs.e203 && persistent.e203) npcs.e203 = persistent.e203
      point(
        source,
        {
          tick: gs.frameNum ?? null,
          renderEvidence: renderEvidence ?? null,
          scene: `s${String(gs.wNumScene - 1).padStart(3, '0')}`,
          actors: npcs,
          persistent,
          hooks: gs.sceneOnEnterOverride ?? {},
          money: gs.dwCash,
          control: gs.mode === 'explore' && !gs.eventCursor && !gs.dialogBox && !gs.sceneLoading,
          ...globalThis.__routeGameReadiness?.(gs),
        },
        true,
      )
    } catch (error) {
      fail(error)
    }
  }
  globalThis.__errandGameRendered = (gs) => {
    try {
      if (!gs || ![2, 3, 4, 5, 6, 15].includes(gs.wNumScene)) return
      const d = gs.dialogBox
      if (!d) {
        rendered('game', null)
        return
      }
      const lines = [...d.shownLines]
      if (
        d.currentLineText !== null &&
        (d.style === 'narration' || d.charsRevealed >= d.currentLineText.length)
      )
        lines.push(d.currentLineText)
      rendered(
        'game',
        lines.length
          ? {
              instance: causal.gamePageId(d),
              lines,
              title: d.titleText ?? null,
              slot: d.style,
            }
          : null,
      )
    } catch (error) {
      fail(error)
    }
  }
  for (const type of ['keydown', 'keyup'])
    globalThis.addEventListener(type, (event) => {
      const wallAtMs = recordDispatchClock && Date.now()
      // Match the physical shortcuts sent by pressRecordedKey, regardless of layout or case.
      const menuKey = recordDispatchClock && ['KeyW', 'KeyD', 'KeyQ', 'KeyE'].includes(event.code)
      const key = menuKey || (recordSpace && event.code === 'Space') ? event.code : event.key
      if (
        ['Enter', 'Escape', 'F5', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          key,
        ) ||
        menuKey ||
        (recordSpace && key === 'Space')
      ) {
        const standingGait = globalThis.__routeStandingInput?.(event)
        const frameParkInput = globalThis.__chapterFrameParking?.inputReceipt(event)
        append(
          inputs,
          {
            type,
            key,
            repeat: event.repeat,
            ...(recordDispatchClock && { wallAtMs, trusted: event.isTrusted }),
            ...(standingGait && { standingGait }),
            ...(frameParkInput && { frameParkInput }),
          },
          2000,
        )
      }
    })
  const causal = createCausalObserver?.({
    expandCausalRecords: (records) => snapshots.unpack(records, snapshots.nodes),
    // Some causal payloads have kind=command (runtime-wait-consumed). Store the
    // complete actual causal stream, not a selection by its payload discriminant.
    // A six-minute spoken scene can emit more than 300k native clock and
    // script events. Keep every occurrence and fail closed on either bound.
    append: (list, value, limit) => append(list, value, longDialogue ? 500_000 : limit, true),
    fail,
    scenes: ['s001', 's002', 's003', 's004', 's005', 's014'],
    snapshotGame: globalThis.__errandGame,
    includeFullReforgeSnapshot: () => !compactScenes.has(draws.scene),
    context: (includePoses = true) => ({
      scene: draws.scene,
      sceneVisit: draws.sceneVisit,
      tick: draws.tick,
      renderId: worldRenders.at(-1)?.renderId ?? null,
      poses: includePoses ? snapshots.poses : undefined,
    }),
  })
  globalThis.__readErrandRouteEvidence = () =>
    structuredClone({
      events: events.filter((e) => e.kind === 'actor' && e.id === 'party'),
      errors,
      overflow,
    })
  globalThis.__readErrandRouteInterval = (afterOrder, withControl = false) => {
    const isParty = ({ kind, id }) => kind === 'actor' && id === 'party'
    // A field trigger can revoke control after the last party commit.
    // Include that edge in the cut whenever the caller consumes it.
    const throughOrder =
      events.findLast((e) => isParty(e) || (withControl && e.kind === 'control'))?.order ?? -1
    const commits = []
    if (afterOrder !== undefined) {
      for (let index = events.length - 1; index >= 0; index--) {
        const event = events[index]
        if (event.order <= afterOrder) break
        if (
          (withControl && event.kind === 'control') ||
          (isParty(event) &&
            ['commit:tickSceneInput', 'commit:player.input'].includes(event.source))
        )
          commits.push(event)
      }
    }
    // The live input ledger only needs the current interval. The unfiltered
    // archive retains every actor event for independent replay and comparison.
    // Live and offline checks need identical explore brackets and the
    // actual draw pair that straddles a battle fade deadline.
    // These primitive fields are outside the interned snapshot graph.
    const causes = []
    if (withControl && commits.some((event) => event.kind === 'control' && event.state)) {
      const records = causal?.read() ?? []
      for (let index = records.length - 1; index >= 0; index--) {
        const {
          order,
          engine,
          phase,
          sceneVisit,
          scene,
          tick,
          paletteFade,
          clock,
          source,
          renderId,
          atMs,
        } = records[index]
        if (order <= afterOrder) break
        if (
          order <= throughOrder &&
          engine === 'game' &&
          (['auto-explore-start', 'auto-explore-end', 'auto-batch-start', 'clock'].includes(
            phase,
          ) ||
            (phase === 'dialogue-presentation' && source === 'draw'))
        )
          causes.push({
            order,
            engine,
            phase,
            sceneVisit,
            scene,
            tick,
            paletteFade,
            atMs,
            source,
            renderId,
            clock: { now: clock.now },
          })
      }
    }
    return structuredClone({
      events: commits.reverse(),
      causes: causes.reverse(),
      throughOrder,
      errors,
      overflow,
    })
  }
  globalThis.__readErrandStatus = () =>
    structuredClone({
      final,
      errors,
      overflow,
      overflowDetails,
      byteSizes: recorder.byteSizes(),
      snapshots: snapshots.stats(),
      order: order - 1,
      saveCaptures: saveCaptures.length,
      saveCompletions: saveCompletions.length,
    })
  const archiveData = () => ({
    events,
    worldRenders,
    pages,
    restoreCommits,
    gameRestores,
    saveCaptures,
    saveCompletions,
    inputs,
    causes: causal?.read() ?? [],
    evidenceFormat: 'snapshot-graph/1',
    snapshotNodes: snapshots.nodes,
    resources: recorder.resources(),
    errors,
    overflow,
    overflowDetails,
    final,
    order: order - 1,
    byteSizes: recorder.byteSizes(),
  })
  globalThis.__readErrandArchive = () => structuredClone(archiveData())
  globalThis.__readErrandArchiveCut = () => {
    const archive = archiveData()
    globalThis.__e2eSealBattleAtWorldCut?.()
    for (const [field, values] of Object.entries(archive)) {
      if (Array.isArray(values))
        archive[field] = field === 'events' ? draws.exportPoses() : values.slice()
    }
    return archive
  }
  globalThis.__readErrandWorldTail = (afterOrder) => {
    if (!Number.isSafeInteger(afterOrder) || afterOrder < 0 || afterOrder >= order)
      throw new Error('native world tail lacks its recorded start')
    if (overflow || errors.length) throw new Error('native world tail recorder failed')
    const tail = (entries) => {
      const start = entries.findLastIndex(({ order }) => order <= afterOrder)
      return entries.slice(start + 1)
    }
    return structuredClone({
      throughOrder: order - 1,
      events: tail(events).map((row) => snapshots.expandActor(row, events)),
      resources: tail(recorder.resources()),
      heldDraws: events.filter(
        (row) =>
          row.kind === 'actor-render' && row.order <= afterOrder && row.throughOrder > afterOrder,
      ),
      worldRenders: tail(worldRenders),
      causes: snapshots.unpack(tail(causal.read()), snapshots.nodes),
      pages: tail(pages),
      inputs: tail(inputs),
    })
  }
  globalThis.__readErrandEvidence = () => {
    const { evidenceFormat: _, snapshotNodes, ...trace } = globalThis.__readErrandArchive()
    trace.causes = snapshots.unpack(trace.causes, snapshotNodes)
    trace.events = snapshots.expandEvents(trace.events)
    return structuredClone(trace)
  }
  globalThis.__readErrandNpcTrace = (ids) => {
    const selected = new Set(['party', ...(Array.isArray(ids) ? ids : [])])
    return structuredClone({
      resources: recorder.resources(),
      worldRenders,
      events: events
        .filter(
          (event) =>
            ['scene', 'scene-lifecycle', 'control'].includes(event.kind) || selected.has(event.id),
        )
        .map((row) => snapshots.expandActor(row, events)),
      pages,
      causes: snapshots.unpack(causal?.read() ?? [], snapshots.nodes),
      errors,
      overflow,
      sourceOverflow: overflow,
      order: order - 1,
    })
  }
  // A movement cue uses an actual completed world draw as well as the current actor state.
  globalThis.__readErrandPaintedActor = (scene, id) => {
    const render = worldRenders.at(-1)
    const pose = draws.lastPose(id)
    if (
      render?.scene !== scene ||
      render.sceneVisit !== draws.sceneVisit ||
      pose?.drawStatus !== 'drawn' ||
      pose.frameResourceId == null
    )
      return null
    const [left, top, width, height] = pose.geometry.worldRect
    const { x, y } = render.view.camera
    if (left + width <= x || top + height <= y || left >= x + 320 || top >= y + 200) return null
    return { pose, renderId: render.renderId }
  }
  globalThis.__readErrandDrive = (after) =>
    structuredClone({
      pages: pages.filter((p) => p.order > after),
      control: controlReceipt,
      worldRender: worldRenders.at(-1),
      errors,
      overflow,
      order: order - 1,
    })
}

export function readErrandGame() {
  const gs = window.__tpgs,
    menu = gs?.menuStack?.at(-1)
  return {
    scene: gs?.wNumScene,
    position: gs ? [gs.party.x, gs.party.y] : null,
    facing: gs?.party.facing,
    cash: gs?.dwCash,
    mode: gs?.mode,
    event: !!gs?.eventCursor,
    loading: !!gs?.sceneLoading,
    fading: !!(gs?.needToFadeIn || gs?.paletteFadeState || gs?.fadeState || gs?.blackScreenHold),
    dialog: gs?.dialogBox
      ? {
          phase: gs.dialogBox.phase,
          text: gs.dialogBox.currentLineText,
          title: gs.dialogBox.titleText,
        }
      : null,
    menu: menu ? { kind: menu.kind, cursor: menu.state?.selection?.cursor } : null,
    actors: Object.fromEntries(
      (gs?.allEventObjects ?? [])
        .filter((e) => [18, 19, 44, 53, 62, 83, 84, 95, 115, 123, 124, 127].includes(e.id))
        .map((e) => [
          `e${e.id}`,
          {
            position: [e.x, e.y],
            facing: e.facing,
            visible: e.sState > 0,
            state: e.sState,
            sprite: e.spriteNum,
            frame: e.scriptedFrame ?? 0,
            triggerMode: e.triggerMode,
            anchor: [e.autoTriggerAnchorX ?? e.x, e.autoTriggerAnchorY ?? e.y],
            trigger: e.triggerLabel,
            resume: e.triggerResume,
          },
        ]),
    ),
    routeActors:
      gs?.npcs
        .filter((e) => e.sState >= 2)
        .map((e) => ({
          col: (e.x / 16 + e.y / 8) / 2,
          row: (e.y / 8 - e.x / 16) / 2,
          collide: true,
        })) ?? [],
  }
}

export function readErrandReforge() {
  const runtime = window.__tpObserve?.readRuntime?.(),
    scene = window.__rfScene
  return {
    boot: window.__tpObserve?.readBoot?.(),
    runtime,
    scene: runtime?.sceneId,
    position: runtime
      ? [runtime.position.col, runtime.position.row, runtime.position.height]
      : null,
    facing: runtime?.facing,
    cash: window.__rfWorld?.money,
    actors: Object.fromEntries(
      (scene?.entities ?? []).map((e) => [
        e.id,
        {
          position: [e.pos.col, e.pos.row, e.pos.height],
          facing: e.facing ?? 'down',
          visible: !e.hidden,
          sprite: e.sprite ?? e.actor ?? null,
          frame:
            window.__tpEntityFrames && Object.hasOwn(window.__tpEntityFrames, e.id)
              ? (window.__tpEntityFrames[e.id] ?? null)
              : null,
          // __rfScene is the live projection: this single page already resolves canonical
          // behavior/page/activation overrides in refreshSceneViewBindings.
          activation: e.pages?.[0]?.trigger
            ? { on: e.pages[0].trigger.on, range: e.pages[0].trigger.range }
            : null,
        },
      ]),
    ),
    routeActors:
      scene?.entities
        .filter((e) => !e.hidden && e.collide)
        .map((e) => ({ col: e.pos.col, row: e.pos.row, collide: true })) ?? [],
  }
}

/** 006-only first-stage projection; keep the 005 observer shape stable. */
export function readBoatGame() {
  const gs = window.__tpgs,
    menu = gs?.menuStack?.at(-1),
    ids = [
      18, 19, 32, 35, 36, 44, 49, 53, 59, 60, 61, 62, 83, 84, 94, 95, 115, 116, 117, 123, 124, 127,
      203,
    ]
  return {
    scene: gs?.wNumScene,
    position: gs ? [gs.party.x, gs.party.y] : null,
    facing: gs?.party.facing,
    cash: gs?.dwCash,
    mode: gs?.mode,
    event: !!gs?.eventCursor,
    triggerOwner: gs?.eventCursor?.triggerOwnerId,
    loading: !!gs?.sceneLoading,
    fading: !!(gs?.needToFadeIn || gs?.paletteFadeState || gs?.fadeState || gs?.blackScreenHold),
    dialog: gs?.dialogBox
      ? {
          phase: gs.dialogBox.phase,
          text: gs.dialogBox.currentLineText,
          title: gs.dialogBox.titleText,
        }
      : null,
    menu: menu ? { kind: menu.kind, cursor: menu.state?.selection?.cursor } : null,
    actors: Object.fromEntries(
      (gs?.allEventObjects ?? [])
        .filter((e) => ids.includes(e.id))
        .map((e) => [
          `e${e.id}`,
          {
            position: [e.x, e.y],
            facing: e.facing,
            visible: e.sState > 0,
            state: e.sState,
            sprite: e.spriteNum,
            frame: e.scriptedFrame ?? 0,
            triggerMode: e.triggerMode,
            anchor: [e.autoTriggerAnchorX ?? e.x, e.autoTriggerAnchorY ?? e.y],
            trigger: e.triggerLabel,
            resume: e.triggerResume,
          },
        ]),
    ),
    routeActors:
      gs?.npcs
        .filter((e) => e.sState >= 2)
        .map((e) => ({
          col: (e.x / 16 + e.y / 8) / 2,
          row: (e.y / 8 - e.x / 16) / 2,
          collide: true,
        })) ?? [],
  }
}
