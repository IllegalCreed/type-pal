import { scriptedDefeatObserver } from '../battle-scripted-defeat-observer.mjs'

export function bossObserver(input) {
  const world = scriptedDefeatObserver(input)
  const battle = `(${installBossFrameObserver})(${JSON.stringify(input.engine)})`
  const foreground = input.foreground ? `;(${installBossForeground})(${JSON.stringify(input)})` : ''
  return `${world};${battle}${foreground}`
}

function installBossForeground({
  scene,
  handoffScene,
  handoffMatte,
  foregroundDialogueScenes = [],
  recordDialogueAfterBattle,
  owner,
  watched,
  visitScenes,
  assets,
  scriptedReturn,
  entrance,
  includesParty,
  victoryFade,
  watchChoice,
  itemEntrance,
  finale,
  serial,
  courtyard,
}) {
  const observation = globalThis.__defeat
  const ids = [owner, ...(watched ?? [])]
  let gameActors = {}
  let gameEdgeActors = {}
  let gameWorldDrawn = false
  let pending
  let previous
  let previousVisible
  let successor
  let returned
  let entered
  let shift = 0
  let requestedShift = 0
  let ditherStep
  let previousComposite
  let victoryReturnComplete = false
  let choice
  let jarDark = false
  let jarRevealed = false
  let firstFieldReturned = false
  let lastVisit
  let lastWorldDraw
  let backdrop
  let backdropSampler
  let dialogue
  let renderId = 0
  const watchesScene = (id) => id === scene || id === handoffScene || visitScenes?.includes(id)
  const visibleRect = ([x, y, w, h], camera) =>
    x + w > camera.x && x < camera.x + 320 && y + h > camera.y && y < camera.y + 200
  const rainScenes = new Map([[7, 's227'], [8, 's245'], ...(finale ? [[9, scene]] : [])])
  const rainResources = new WeakMap()
  let previousRainDraw

  const coversDialogueWorld = (id) =>
    foregroundDialogueScenes.includes(id) &&
    (recordDialogueAfterBattle || !observation.read().ended)
  const recordsFullCast = (id) =>
    Boolean(itemEntrance || finale || serial || courtyard) && coversDialogueWorld(id)

  // Every visible sprite used by the comparison needs its actual frame resource.
  globalThis.__e2eWantsNpcPixels = (id, rect, camera) => {
    const sceneId = globalThis.__rfScene?.id
    return (
      watchesScene(sceneId) &&
      (ids.includes(id) || recordsFullCast(sceneId)) &&
      visibleRect(rect, camera)
    )
  }

  function backdropSample(width, height, pixel) {
    const colors = [0.18, 0.4, 0.62, 0.83].flatMap((x) =>
      [0.28, 0.51, 0.76].map((y) => pixel(Math.floor(x * width), Math.floor(y * height))),
    )
    return {
      dark: colors.every((rgb) => rgb.every((value) => value <= 8)),
      textured: new Set(colors.map((rgb) => rgb.join())).size > 1,
      lit: colors.some((rgb) => rgb.some((value) => value > 0)),
    }
  }

  function recordDialogueWorld(sceneId, drewWorld) {
    const layer = backdrop
    const painted = dialogue
    backdrop = undefined
    dialogue = undefined
    if (!coversDialogueWorld(sceneId)) return
    observation.event('world-render', {
      scene: sceneId,
      renderId: renderId++,
      view: drewWorld ? (lastWorldDraw?.order ?? null) : null,
      backdrop: layer ?? null,
      dialogue: painted ?? false,
    })
  }

  function sampleColors(context) {
    const { width, height } = context.canvas
    return [0.2, 0.48, 0.79].flatMap((x) =>
      [0.18, 0.47, 0.72].map((y) =>
        Array.from(context.getImageData(Math.floor(x * width), Math.floor(y * height), 1, 1).data),
      ),
    )
  }

  function canvasState(context) {
    const { width, height } = context.canvas
    const colors = sampleColors(context)
    const black =
      colors.every(([r, g, b]) => r === 0 && g === 0 && b === 0) &&
      context.getImageData(0, 0, width, height).data.every((value, i) => i % 4 === 3 || value === 0)
    return { colors, black }
  }

  function recordVictoryReturn(frame, context) {
    if (!victoryFade || victoryReturnComplete) return
    const { ended, state } = observation.read()
    if (!ended || state.scene !== scene) return
    const { colors, black } = canvasState(context)
    observation.event('victory-return-paint', {
      scene,
      black,
      ready: state.ready,
      colors,
      world: frame && { ...frame, party: observation.worldDraw()?.party },
    })
    victoryReturnComplete = state.ready && !!frame && !black
  }

  function recordJarPresentation(frame, context) {
    if (!watchChoice || choice?.yes !== true || firstFieldReturned) return
    const { ended } = observation.read()
    if (jarRevealed && !ended) return
    const { colors, black } = canvasState(context)
    if (!jarRevealed) {
      if (black && !jarDark) {
        jarDark = true
        observation.eventOnce('jar-black-drawn', { scene, colors })
      } else if (!black && jarDark) {
        jarRevealed = true
        observation.eventOnce('jar-reveal-drawn', {
          ...frame,
          colors,
          party: frame && observation.worldDraw()?.party,
        })
      }
    } else if (!black) {
      firstFieldReturned = true
      observation.eventOnce('tian-first-return-drawn', {
        ...frame,
        colors,
        party: frame && observation.worldDraw()?.party,
      })
    }
  }

  function recordComposite(sceneId, context, step) {
    if (!includesParty || (!requestedShift && step === undefined && !previousComposite)) return
    const key = JSON.stringify([sceneId, step, shift, requestedShift])
    if (key === previousComposite) return
    previousComposite = key
    const { width, height } = context.canvas
    const scale = width / 320
    const band = Math.abs(shift) * scale
    const black =
      band > 0 &&
      context
        .getImageData(0, shift > 0 ? 0 : height - band, width, band)
        .data.every((value, index) => index % 4 === 3 || value === 0)
    let notePlatePixels
    if (step === 0) {
      // Sample the Earth Bead scroll panel on the unmodified first dither output.
      const panel = context.getImageData(112 * scale, 45 * scale, 98 * scale, 9 * scale).data
      let pale = 0
      for (let pixel = 0; pixel < panel.length; pixel += 4) {
        const [r, g, b] = [panel[pixel], panel[pixel + 1], panel[pixel + 2]]
        if (g >= 105 && b >= 85 && Math.abs(r - g) < 30) pale++
      }
      notePlatePixels = Math.round(pale / (scale * scale))
    }
    observation.event('scene-composite', {
      scene: sceneId,
      ditherStep: step,
      shift,
      requestedShift,
      black,
      notePlatePixels,
    })
  }

  function sceneTransition(sceneId) {
    const entering = entrance && sceneId === scene && !entered
    const ended = (handoffScene || scriptedReturn) && observation.read().ended
    const arriving = handoffScene && sceneId === handoffScene && !successor && ended
    const returning = scriptedReturn && !returned && ended
    const leaving = handoffScene && sceneId === scene && !successor && ended
    const newVisit = visitScenes && lastVisit !== sceneId
    // A curtain can uncover the same world submission without any actor or camera change.
    const followReveal = handoffMatte && ended && sceneId === handoffScene
    const boundary = entering || arriving || returning || leaving || newVisit
    return { entering, arriving, returning, newVisit, boundary, followReveal }
  }

  function sampleWorld(frame, context, step, { boundary, followReveal }) {
    const { width, height } = context.canvas
    const colors = sampleColors(context)
    const fullFrame =
      boundary || (followReveal && !previousVisible && frame.leader.some(Boolean))
        ? context.getImageData(0, 0, width, height).data
        : null
    const visible =
      !(visitScenes && step === 0) &&
      (!recordsFullCast(frame.scene) || Boolean(backdrop?.lit)) &&
      (fullFrame
        ? fullFrame.some((value, index) => index % 4 !== 3 && value > 0)
        : colors.some(([red, green, blue]) => Math.max(red, green, blue) > 0))
    return { colors, fullFrame, visible }
  }

  function recordVisibleTransition(
    frame,
    { colors, fullFrame },
    { newVisit, entering, arriving, returning },
  ) {
    if (newVisit) {
      lastVisit = frame.scene
      observation.event('scene-first-drawn', { ...frame, colors })
    }
    if (entering) {
      entered = true
      observation.eventOnce('entrance-drawn', { ...frame, colors })
    }
    if (arriving) {
      successor = { ...frame, colors }
      if (handoffMatte)
        successor.flatColor = fullFrame.every((value, index) => value === fullFrame[index % 4])
          ? Array.from(fullFrame.slice(0, 3))
          : null
      observation.eventOnce('successor-drawn', successor)
    }
    if (returning) {
      returned = { ...frame, colors }
      observation.eventOnce('scripted-return-drawn', returned)
    }
  }

  function commit(frame, context, step) {
    if (includesParty) frame = { ...frame, party: observation.worldDraw()?.party }
    if (visitScenes && step !== undefined) frame = { ...frame, ditherStep: step }
    const signature = JSON.stringify(frame)
    const transition = sceneTransition(frame.scene)
    if (previous === signature && !transition.boundary && !transition.followReveal) return
    const sample = sampleWorld(frame, context, step, transition)
    const { colors, visible } = sample
    if (previous === signature && previousVisible === visible) return
    previous = signature
    previousVisible = visible
    lastWorldDraw = observation.event('world-drawn', { ...frame, colors, visible })
    if (visible) recordVisibleTransition(frame, sample, transition)
  }

  function reforgeEdgeActors(draws, camera, pixels) {
    // These poses were selected but culled before drawing. Only use rejections
    // bound to this exact render pass, never copy them into the visible cast.
    const rejected = globalThis.__e2eNpcViewportCulls?.get(draws)
    const culled = []
    for (const [id, pose] of Object.entries(rejected ?? {})) {
      const rect = pose.geometry.worldRect
      if (!visibleRect(rect, camera)) continue
      culled.push([
        id,
        {
          asset: assets[pose.assetId] ?? null,
          position: pixels(pose.position),
          facing: pose.facing,
          frame: pose.frame,
          rect,
          cullVy: Math.round(rect[1] - camera.y) + 4,
          reason: pose.reason,
          eventViewport: pose.eventViewport,
          height: pose.position[2],
        },
      ])
    }
    return culled.length ? Object.fromEntries(culled) : undefined
  }

  globalThis.__bossForeground = {
    gameRainFrame(asset, frame) {
      const scene = rainScenes.get(asset)
      if (scene) observation.event('rain-draw', { scene, asset, frame, matte: 0, mode: 'playing' })
    },
    reforgeRainResource(asset, frame, resource) {
      const id = Number(asset.split('.').at(-1))
      if (rainScenes.has(id)) rainResources.set(resource, { asset: id, frame })
    },
    reforgeRainDraw(scene, resource, mode, opacity, caption) {
      if (scene !== 's227' && scene !== 's245' && !(finale && scene === 's281')) return
      const film = resource && rainResources.get(resource)
      // The curtain can uncover an unchanged world submission. Keep its actual
      // render coordinates on the frame that first exposes it.
      const world =
        scene === 's245' && !resource && pending?.scene === scene
          ? { leader: pending.leader, camera: pending.camera }
          : undefined
      const matte = Number(opacity.toFixed(3))
      const actors = world && pending.actors
      const key = JSON.stringify([scene, film, mode, matte, caption, world, actors])
      if (key === previousRainDraw) return
      previousRainDraw = key
      observation.event('rain-draw', { scene, ...film, matte, mode, caption, world, actors })
    },
    dialoguePainted(sceneId, slots) {
      if (!coversDialogueWorld(sceneId)) return
      dialogue = slots.some(
        ({ portrait, speaker, lines }) => portrait || speaker || lines.some(Boolean),
      )
      return renderId
    },
    gameBackdrop(gs, fb) {
      const sceneId = `s${String(gs.wNumScene - 1).padStart(3, '0')}`
      if (!coversDialogueWorld(sceneId) || !gs.palette) return
      backdrop = backdropSample(fb.width, fb.height, (x, y) =>
        gs.palette.colors[fb.indices[y * fb.width + x]].slice(0, 3),
      )
    },
    reforgeBackdrop(sceneId, ctx) {
      if (!coversDialogueWorld(sceneId)) return
      // One small readback from the composited background leaves the presentation clock alone.
      const width = 32
      const height = 20
      backdropSampler ??= new OffscreenCanvas(width, height).getContext('2d', {
        willReadFrequently: true,
      })
      backdropSampler.imageSmoothingEnabled = false
      backdropSampler.drawImage(ctx.canvas, 0, 0, width, height)
      const { data } = backdropSampler.getImageData(0, 0, width, height)
      backdrop = backdropSample(width, height, (x, y) => {
        const start = (y * width + x) * 4
        return Array.from(data.slice(start, start + 3))
      })
    },
    successor: () => successor,
    scriptedReturn: () => returned,
    choice: () => choice,
    showChoice(yes) {
      if (!watchChoice || choice?.yes === yes) return
      choice = observation.event('jar-choice-drawn', { yes })
    },
    beginComposite() {
      shift = 0
      requestedShift = 0
      ditherStep = undefined
    },
    shift(value) {
      shift = value
      requestedShift = value
    },
    dither(step) {
      ditherStep = step
      shift = 0
    },
    battleFrame() {
      previous = undefined
    },
    gameWorldDrawn() {
      gameWorldDrawn = true
    },
    gameActor(npc, sprite, frame, camera, sceneId) {
      const id = `e${npc.id}`
      if (!ids.includes(id) && !recordsFullCast(sceneId)) return
      const rect = [npc.x - sprite.anchorX, npc.y + 7 - sprite.anchorY, sprite.width, sprite.height]
      if (recordsFullCast(sceneId) && !visibleRect(rect, camera)) return
      gameActors[id] = {
        asset: npc.spriteNum,
        position: [npc.x, npc.y],
        facing: npc.facing ?? null,
        frame,
        resource: globalThis.__e2eRecordSpriteFrame(sprite),
        rect,
      }
    },
    gameCulledActor(npc, sprite, frame, camera, cullVy, sceneId) {
      const id = `e${npc.id}`
      if (!ids.includes(id) && !recordsFullCast(sceneId)) return
      const rect = [npc.x - sprite.anchorX, npc.y + 7 - sprite.anchorY, sprite.width, sprite.height]
      if (!visibleRect(rect, camera)) return
      gameEdgeActors[id] = {
        asset: npc.spriteNum,
        position: [npc.x, npc.y],
        facing: npc.facing ?? null,
        frame,
        rect,
        cullVy,
      }
    },
    gameFrame(gs, battle, context) {
      const actors = gameActors
      const edgeActors = gameEdgeActors
      const drewWorld = gameWorldDrawn
      gameActors = {}
      gameEdgeActors = {}
      gameWorldDrawn = false
      const sceneId = `s${String(gs.wNumScene - 1).padStart(3, '0')}`
      if (!drewWorld || battle || !watchesScene(sceneId)) {
        recordDialogueWorld(sceneId, false)
        previous = undefined
        recordVictoryReturn(undefined, context)
        recordJarPresentation(undefined, context)
        return
      }
      const frame = {
        scene: sceneId,
        camera: [gs.camera.x, gs.camera.y],
        leader: [gs.party.x, gs.party.y],
        actors,
        ...(Object.keys(edgeActors).length && { edgeActors }),
        ambience: gs.nightPalette ? 'night' : 'day',
        changing: !!gs.paletteFadeState,
        ...(includesParty && { partyLayer: gs.wLayer / 8 }),
      }
      commit(frame, context, gs.fadeState?.appliedSteps)
      recordDialogueWorld(sceneId, true)
      recordVictoryReturn(frame, context)
      recordJarPresentation(frame, context)
      recordComposite(sceneId, context, gs.fadeState?.appliedSteps)
    },
    reforgeWorld(sceneId, camera, draws, partyLayer) {
      if (!watchesScene(sceneId)) return
      const pixels = ([col, row]) => [16 * (col - row), 8 * (col + row)]
      const actors = {}
      const candidates = recordsFullCast(sceneId)
        ? Object.keys(draws ?? {}).filter((id) => id !== 'party')
        : ids
      for (const id of candidates) {
        const pose = draws?.[id]
        if (pose?.drawStatus !== 'drawn') continue
        if (!visibleRect(pose.geometry.worldRect, camera)) continue
        actors[id] = {
          asset: assets[pose.assetId] ?? null,
          position: pixels(pose.position),
          facing: pose.facing,
          frame: pose.frame,
          resource: pose.frameResourceId,
          rect: pose.geometry.worldRect,
        }
      }
      if (draws?.party?.drawStatus !== 'drawn') return
      const inspectEdge =
        (itemEntrance && sceneId === scene) || (courtyard && sceneId === handoffScene)
      const edgeActors = inspectEdge && reforgeEdgeActors(draws, camera, pixels)
      pending = {
        scene: sceneId,
        camera: [camera.x, camera.y],
        leader: pixels(draws.party.position),
        actors,
        ...(edgeActors && { edgeActors }),
        ...(includesParty && { partyLayer }),
      }
    },
    reforgeFrame(ambience, tint, changing, context) {
      if (!pending) {
        recordDialogueWorld(globalThis.__rfScene?.id, false)
        previous = undefined
        recordVictoryReturn(undefined, context)
        recordJarPresentation(undefined, context)
        return
      }
      const frame = pending
      pending = undefined
      commit({ ...frame, ambience, tint, changing }, context, ditherStep)
      recordDialogueWorld(frame.scene, true)
      recordVictoryReturn(frame, context)
      recordJarPresentation(frame, context)
      recordComposite(frame.scene, context, ditherStep)
    },
  }
}

function installBossFrameObserver(engine) {
  const observation = globalThis.__defeat
  globalThis.__bossMusicFade = (asset, ms, context) =>
    observation.event('music-fade-out', { track: Number(asset.split('.').at(-1)), ms, context })
  let drop
  const observeRandom = globalThis.__battleGameRandom
  globalThis.__battleGameRandom = (...args) => {
    observeRandom(...args)
    if (drop) observation.event('drop-sample', { ...drop, value: args[2] })
  }
  globalThis.__bossDrop = {
    begin(slot, id) {
      drop = { slot, id }
      observation.event('defeated-script-start', drop)
    },
    end() {
      const inventory =
        engine === 'game' ? globalThis.__tpgs.inventory : globalThis.__rfWorld.inventory
      observation.event('defeated-script-end', {
        ...drop,
        inventory: inventory
          .filter(({ count }) => count > 0)
          .map(({ itemId, count }) => ({ itemId: String(itemId), count })),
      })
      drop = undefined
    },
    active: () => !!drop,
    sample() {
      const value = observation.rng()
      observation.event('drop-sample', { ...drop, value })
      return value
    },
  }
  globalThis.__bossSettlement = (screen) => {
    if (screen?.kind === 'exp-cash')
      observation.eventOnce('victory-summary-drawn', {
        exp: screen.expGained ?? screen.exp,
        cash: screen.cashGained ?? screen.cash,
      })
  }
  const nativeTerminal = globalThis.__battleGameTerminal
  // finalizeBattleCleanup creates a fresh event cursor for the winning
  // continuation. A different field interaction may also draw a scroll,
  // even if no second battle has started in between.
  let rewardCursor
  globalThis.__battleGameTerminal = (gs, outcome) => {
    nativeTerminal(gs, outcome)
    rewardCursor = outcome === 'won' ? gs.eventCursor : undefined
  }
  globalThis.__bossNarration = (state) => {
    const text = state.currentLineText ?? state.shownLines[0]
    const gs = globalThis.__tpgs
    if (!text) return
    if (gs.battleState?.phase === 'won') observation.eventOnce('defeated-note-drawn', { text })
    else if (!gs.battleState && rewardCursor && gs.eventCursor === rewardCursor)
      observation.eventOnce('reward-note-drawn', { text })
  }
  globalThis.__bossReforgeNarration = (text, victoryHeld) => {
    if (text && victoryHeld && drop) observation.eventOnce('defeated-note-drawn', { text })
  }
  const seen = new WeakMap()
  const frameKeys = new Map()
  let actor, lastAction
  const nativeStart = globalThis.__battleGameActionStart
  globalThis.__battleGameActionStart = (state, gs, who, action, roles) => {
    nativeStart(state, gs, who, action, roles)
    actor = {
      turn: state.turn + 1,
      side: who.isEnemy ? 'enemy' : 'player',
      slot: who.idx,
      kind: action.type,
      target: action.target,
    }
  }
  const nativeComplete = globalThis.__battleGameActionComplete
  globalThis.__battleGameActionComplete = (...args) => {
    nativeComplete(...args)
    actor = undefined
  }
  const nativeReforgeAction = observation.reforgeAction
  observation.reforgeAction = (action, state) => {
    nativeReforgeAction(action, state)
    lastAction = {
      turn: state.turn,
      side: action.side,
      slot: action.idx,
      kind: action.kind,
      target: action.targetPlayerIdx ?? action.targetEnemyIdx ?? null,
    }
  }
  Object.assign(globalThis.__battleEvidence, {
    labelFighter(draw, side, slot, fading, frame) {
      seen.set(draw, { side, slot, fading, frame })
    },
    fighterDrawn(draw, frame) {
      const identity = seen.get(draw)
      if (identity?.side !== 'enemy' || identity.fading) return
      // Enemy escape and other script-owned timelines use the same
      // player as a cast. Only a turn-owned timeline has a lastAction.
      const playback = globalThis.__rfBattle?.actionPresentation
      if (engine === 'reforge' && playback?.active && typeof playback.scripted !== 'boolean')
        throw new Error('battle playback owner missing')
      const active =
        engine === 'game'
          ? globalThis.__tpgs.battleState?.battleAnim && actor
          : playback?.active && !playback.scripted && lastAction
      const { x, y } = draw
      const recorded = {
        slot: identity.slot,
        frame: frame ?? identity.frame,
        x,
        y,
        active: active || null,
      }
      const key = JSON.stringify(recorded)
      if (frameKeys.get(identity.slot) !== key) {
        observation.event('boss-frame', recorded)
        frameKeys.set(identity.slot, key)
      }
    },
    magicOverlayDrawn() {},
  })
}
