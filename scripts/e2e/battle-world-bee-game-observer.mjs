// Serialized into the page before boot. Only the arguments and browser globals are available.
export function installBeeObserver(makeRng, createRecorder) {
  const params = new URL(location.href).searchParams
  const seed = params.get('q2WorldSeed')
  const escapeCase = params.has('q2Escape')
  const errors = [],
    rng = [],
    slots = [],
    frames = [],
    escapeRolls = [],
    escapeLabels = [],
    escapeSound = [],
    commands = [],
    moves = [],
    restores = [],
    handoff = [],
    inputs = [],
    music = [],
    ambient = []
  let overflow = false
  const { append } = createRecorder({
    context: () => ({ atMs: performance.now() }),
    errors,
    onOverflow: () => {
      overflow = true
    },
  })
  if (seed !== null) {
    const native = makeRng(Number(seed))
    const take = (kind, ...args) => {
      const before = native.getState()
      const value = native[kind](...args)
      const after = native.getState()
      if (after !== before) append(rng, { kind, args, value, before, after }, 64)
      return value
    }
    globalThis.__beeGameRng = {
      next: () => take('next'),
      range: (lo, hi) => take('range', lo, hi),
      rangeFloat: (lo, hi) => take('rangeFloat', lo, hi),
      rangeInclusive: (lo, hi) => take('rangeInclusive', lo, hi),
      getState: native.getState,
    }
  }

  function read(gs = globalThis.__tpgs) {
    if (!gs) return null
    const actor = gs.npcs.find((npc) => npc.id === 154)
    const menu = gs.menuStack.at(-1)
    const box = gs.dialogBox
    const battle = gs.battleState
    const settlement = battle?.settlement
    const [x, y] = [gs.party.x, gs.party.y]
    return {
      scene: gs.wNumScene,
      mode: gs.mode,
      field: gs.wNumBattleField,
      party: gs.partyMembers.map((id) => ({
        id,
        hp: gs.PlayerRolesRuntime.rgwHP[id],
        mp: gs.PlayerRolesRuntime.rgwMP[id],
        maxHP: gs.PlayerRolesRuntime.rgwMaxHP[id],
        maxMP: gs.PlayerRolesRuntime.rgwMaxMP[id],
        level: gs.PlayerRolesRuntime.rgwLevel[id],
        weapon: gs.PlayerRolesRuntime.rgwEquipment[3][id],
        ...(escapeCase && { exp: gs.Exp.rgPrimaryExp[id].wExp }),
      })),
      position: [x, y],
      grid: [(x / 16 + y / 8) / 2, (y / 8 - x / 16) / 2],
      facing: gs.party.facing,
      ready: globalThis.__routeGameReadiness(gs).routeReady,
      cash: gs.dwCash,
      loot: gs.inventory.find((item) => item.itemId === 115)?.count ?? 0,
      npc: actor
        ? {
            position: [actor.x, actor.y],
            state: actor.sState,
            vanishTime: actor.sVanishTime ?? 0,
            label: actor.triggerLabel,
            cursor: actor.triggerResume ?? null,
          }
        : null,
      menu: menu ? { kind: menu.kind, cursor: menu.state?.selection?.cursor } : null,
      event: gs.eventCursor
        ? { entry: gs.eventCursor.ip, owner: gs.eventCursor.triggerOwnerId ?? null }
        : null,
      resume: gs.postBattleResume
        ? {
            entry: gs.postBattleResume.wonIp,
            owner: gs.postBattleResume.triggerOwnerId,
            lost: gs.postBattleResume.lostIp,
            fled: gs.postBattleResume.fledIp,
          }
        : null,
      starts: globalThis.__battleStartCount ?? 0,
      team: globalThis.__lastBattleEnemyTeam ?? null,
      battle: battle
        ? {
            phase: battle.phase,
            ui: battle.uiState,
            menu: battle.menuState,
            selection: battle.selectedAction,
            round: battle.turn,
            active: battle.currentActionIndex,
            auto: !!(battle.fAutoAttack || battle.fAutoBattle),
            enemies: battle.enemies.map((enemy) => ({
              id: enemy.objectId,
              hp: enemy.e.health,
              defeated: !!enemy.defeated,
            })),
            players: battle.players.map((p) => ({
              id: p.roleId,
              dual: p.status.dualAttack,
              frame: p.currentFrame,
              position: p.pos,
              ...(escapeCase && { luckWeight: gs.Exp.rgFleeExp[p.roleId].wCount }),
            })),
            animation: battle.battleAnim?.idx ?? null,
            ...(escapeCase && {
              fleeStep: battle.fleeAnim?.step ?? null,
              selectingPlayer: battle.selectingPlayerIdx ?? null,
            }),
            pending: [...battle.pendingActions],
            queue: battle.actionQueue.map(({ idx, isEnemy, dex }) => ({ idx, isEnemy, dex })),
            settlement: settlement
              ? {
                  index: settlement.index,
                  shownMs: settlement.shownMs,
                  screen: settlement.screens[settlement.index] ?? null,
                }
              : null,
          }
        : null,
      dialog: box ? { text: box.currentLineText, style: box.style } : null,
    }
  }

  // Read the ImageData just passed to the real canvas. Hashes are quick fingerprints;
  // the frozen-source claim compares every index to the last live battle frame.
  function inspectPixels({ data, width, height }, indices, sourceIndices) {
    let rgbTotal = 0,
      maxChannel = 0,
      nonBlack = 0,
      opaque = 0
    let rgbaHash = 0x811c9dc5,
      indexHash = 0x811c9dc5
    let sameIndices = sourceIndices?.length === indices.length
    for (let i = 0, offset = 0; i < indices.length; i++, offset += 4) {
      const red = data[offset],
        green = data[offset + 1],
        blue = data[offset + 2],
        alpha = data[offset + 3]
      rgbTotal += red + green + blue
      maxChannel = Math.max(maxChannel, red, green, blue)
      if (red || green || blue) nonBlack++
      if (alpha === 255) opaque++
      rgbaHash = Math.imul(
        rgbaHash ^ (red | (green << 8) | (blue << 16) | (alpha << 24)),
        0x01000193,
      )
      indexHash = Math.imul(indexHash ^ indices[i], 0x01000193)
      if (sameIndices && sourceIndices[i] !== indices[i]) sameIndices = false
    }
    return {
      width,
      height,
      rgbMean: rgbTotal / (width * height * 3),
      maxChannel,
      nonBlack,
      opaque,
      rgbaHash: (rgbaHash >>> 0).toString(16).padStart(8, '0'),
      indexHash: (indexHash >>> 0).toString(16).padStart(8, '0'),
      ...(sourceIndices && { sameIndicesAsBattleSource: sameIndices }),
    }
  }
  const point = (stage, gs, extra = {}) => {
    const { x, y } = gs.party
    const box = gs.dialogBox
    return {
      stage,
      scene: gs.wNumScene,
      grid: [(x / 16 + y / 8) / 2, (y / 8 - x / 16) / 2],
      mode: gs.mode,
      dialog: box ? { text: box.currentLineText, style: box.style } : null,
      ready: globalThis.__routeGameReadiness(gs).routeReady,
      sceneMusic: gs.wNumMusic,
      battleMusic: gs.wNumBattleMusic,
      battlePhase: gs.battleState?.phase ?? null,
      ...extra,
    }
  }
  const eventKeys = new Set(['ArrowRight', 'Space', 'Escape', 'KeyQ'])
  if (escapeCase) for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowDown']) eventKeys.add(key)
  let contacted,
    battleEntered = false,
    commandReady = false,
    worldReady = false
  let layer,
    introRounds,
    lastIntroRounds = 0,
    draw = 0,
    lastBattleDraw,
    lastBattleImage,
    lastBattleIndices,
    frozenSourceDraw
  globalThis.__beeGameContact = (gs, npc) => {
    if (seed === null || gs.wNumScene !== 7 || npc.id !== 154) return
    contacted = append(
      handoff,
      point('contact', gs, {
        entityId: 'e154',
        entry: gs.eventCursor.ip,
        enemyPosition: [npc.x, npc.y],
      }),
      512,
    )
  }
  globalThis.__beeGameBattleStart = (gs, teamId, battleFieldId) => {
    if (!contacted || gs.wNumScene !== 7) return
    append(handoff, point('battle-start', gs, { teamId, battleFieldId }), 512)
  }
  globalThis.__beeGameLayer = (value) => {
    layer = value
  }
  globalThis.__beeGameIntro = (value) => {
    introRounds = value
  }
  globalThis.__beeGamePrepareDraw = (gs, renderer, ticked) => {
    const renderedLayer = renderer === 'battle' ? 'battle' : layer
    const completedRounds = introRounds
    layer = undefined
    introRounds = undefined
    if (seed === null || gs.wNumScene !== 7) return undefined
    draw++
    if (!contacted || worldReady) return undefined
    const fade = gs.paletteFadeState
    const phase = gs.battleState?.phase
    let stage
    if (renderer === 'battle') {
      if (!battleEntered) {
        battleEntered = true
        stage = 'battle-entry'
      } else if (completedRounds > lastIntroRounds) {
        stage = 'battle-intro'
      } else if (
        !commandReady &&
        phase === 'selectAction' &&
        gs.battleState.uiState === 'selectMove'
      ) {
        commandReady = true
        stage = 'battle-command-ready'
      } else if (phase === 'won') stage = 'battle-victory'
      if (completedRounds !== undefined) lastIntroRounds = completedRounds
    } else if (!battleEntered) stage = 'contact-world'
    else if (lastBattleDraw) {
      // The immediately preceding successful draw becomes the frozen source only at handoff.
      append(
        handoff,
        {
          ...lastBattleDraw,
          stage: 'battle-source',
          pixels: inspectPixels(lastBattleImage, lastBattleIndices),
        },
        512,
      )
      frozenSourceDraw = lastBattleDraw.draw
      lastBattleDraw = undefined
      lastBattleImage = undefined
    }
    if (renderer === 'world' && battleEntered) {
      if (fade?.fade60 === 'out') stage = 'fade-out'
      else if (fade?.fade60 === 'in') stage = 'world-fade-in'
      else if (globalThis.__routeGameReadiness(gs).routeReady) {
        worldReady = true
        stage = 'world-ready'
      } else stage = 'world-handoff'
    }
    if (!stage) return undefined

    const paletteFade = fade
      ? {
          direction: fade.fade60 ?? fade.fade63 ?? null,
          freeze: fade.freeze === true,
          startAtMs: fade.startTimeMs,
          durationMs: fade.totalMs,
        }
      : null
    return (image, indices) => {
      const atMs = performance.now()
      const isFrozen = renderedLayer === 'frozen' && lastBattleIndices !== undefined
      if (stage === 'battle-victory') {
        lastBattleIndices ??= new Uint8Array(indices.length)
        lastBattleIndices.set(indices)
        lastBattleImage = image
        lastBattleDraw = point(stage, gs, {
          atMs,
          draw,
          renderer,
          layer: renderedLayer,
          ticked,
          paletteFade,
        })
        return
      }
      const pixels = inspectPixels(image, indices, isFrozen ? lastBattleIndices : undefined)
      append(
        handoff,
        point(
          pixels.nonBlack === 0 && (stage === 'fade-out' || stage === 'world-handoff')
            ? 'black'
            : stage,
          gs,
          {
            atMs,
            draw,
            renderer,
            layer: renderedLayer ?? null,
            ticked,
            paletteFade,
            pixels,
            ...(completedRounds !== undefined && { completedRounds }),
            ...(isFrozen && { frozenFromDraw: frozenSourceDraw }),
            settlement:
              gs.battleState?.settlement?.screens[gs.battleState.settlement.index]?.kind ?? null,
          },
        ),
        512,
      )
    }
  }
  globalThis.__beeGameMusic = (stage, track, ctx, loop) => {
    if (!contacted) return
    append(
      music,
      {
        stage,
        backend: 'midi',
        track,
        loop,
        audioContextTime: ctx.currentTime,
        audioContextState: ctx.state,
      },
      24,
    )
  }
  globalThis.__beeGameAmbient = (track, audioContextState, buffer) => {
    if (seed === null || globalThis.__tpgs?.wNumScene !== 7) return
    if (escapeCase && track === 45)
      append(escapeSound, { track, audioContextState, seconds: buffer.duration }, 8)
    if (![66, 73].includes(track)) return
    append(ambient, { track, audioContextState, seconds: buffer.duration }, 32)
  }
  for (const type of ['keydown', 'keyup']) {
    globalThis.addEventListener(
      type,
      (event) => {
        if (!restores.length || !event.isTrusted || event.repeat || !eventKeys.has(event.code))
          return
        const gs = globalThis.__tpgs
        if (gs?.wNumScene !== 7) return
        append(
          inputs,
          {
            kind: type === 'keydown' ? 'down' : 'up',
            code: event.code,
            key: event.key,
            eventTimeStamp: event.timeStamp,
            mode: gs.mode,
            battlePhase: gs.battleState?.phase ?? null,
          },
          24,
        )
      },
      true,
    )
  }

  const routePoint = (gs, source) =>
    globalThis.__routeObserve(source, {
      scene: 's006',
      sceneVisit: 1,
      actors: { party: { position: [gs.party.x, gs.party.y], facing: gs.party.facing } },
      ...globalThis.__routeGameReadiness(gs),
    })
  let beforeInput, lastFrame, lastKey
  globalThis.__innGame = (gs, source) => {
    if (gs.wNumScene !== 7) return
    if (source === 'before:tickSceneInput') beforeInput = [gs.party.x, gs.party.y]
    if (source !== 'commit:tickSceneInput') return
    const to = [gs.party.x, gs.party.y]
    if (beforeInput && (beforeInput[0] !== to[0] || beforeInput[1] !== to[1]))
      append(moves, { source, from: beforeInput, to, facing: gs.party.facing }, 16)
    routePoint(gs, source)
  }
  globalThis.__beeGameRead = read
  globalThis.__beeGameLastFrame = () => lastFrame
  globalThis.__beeGameEvidence = () => ({
    seed: Number(seed),
    overflow,
    errors,
    moves,
    restores,
    native: {
      rng,
      slots,
      frames,
      commands,
      handoff,
      inputs,
      music,
      ambient,
      timeOrigin: performance.timeOrigin,
      ...(escapeCase && { escapeRolls, escapeLabels, escapeSound }),
    },
  })
  globalThis.__beeEscapeRoll = (observation) => {
    if (escapeCase) append(escapeRolls, observation, 16)
  }
  let previousLabel = null
  globalThis.__beeEscapeLabel = (text) => {
    if (!escapeCase || text === previousLabel) return
    previousLabel = text
    append(escapeLabels, { text }, 32)
  }
  globalThis.__beeGameRestored = (gs) => append(restores, read(gs), 1)
  globalThis.__beeGameSlot = (stage, gs, slot, entry, state) => {
    const {
      party: [member],
      loot,
    } = read(gs)
    append(
      slots,
      {
        stage,
        slot,
        entry,
        draws: rng.length,
        loot,
        hp: member.hp,
        mp: member.mp,
        messages: state.battleDialogQueue?.map(({ text }) => text) ?? [],
      },
      4,
    )
  }
  globalThis.__beeGameDraw = (gs, renderer, drained) => {
    if (gs.wNumScene !== 7) return
    const current = read(gs)
    if (!current.battle) globalThis.__beeEscapeLabel(null)
    const { settlement, ...action } = current.battle ?? {}
    // An unchanged hold does not create extra cues or movement observations.
    const key = JSON.stringify({
      renderer,
      ...current,
      npc: current.npc?.state,
      battle: { ...action, screen: settlement?.screen },
    })
    if (key !== lastKey) {
      lastFrame = append(frames, { renderer, draw, rngDraws: rng.length, ...current }, 256)
      lastKey = key
    }
    if (drained.length && current.battle)
      append(commands, { commands: drained.map(({ cmd }) => cmd) }, 128)
    routePoint(gs, 'render:canvas')
  }
}
