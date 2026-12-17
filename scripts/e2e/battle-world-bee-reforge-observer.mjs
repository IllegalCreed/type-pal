// Serialized into the page before boot. Only the arguments and browser globals are available.
export function installObserver(makeRng, createRecorder, seed, itemId, escapeCase, postWin) {
  const rng = makeRng(seed)
  const events = [],
    handoff = [],
    inputs = [],
    errors = []
  let overflow = false,
    activeSlot = null,
    surface = null,
    draws = 0,
    lastSettlement,
    contacted = false,
    entryBand = -1,
    entryComplete = false,
    commandDrawn = false,
    sourceDrawn = false,
    returnedWorld = false,
    lastVisibleText = null,
    lastEscapePaint,
    lastEscapeMenu
  const numbers = new WeakSet(),
    notices = new Set()
  const { append } = createRecorder({
    context: () => ({ atMs: performance.now() }),
    errors,
    onOverflow: () => {
      overflow = true
    },
  })
  const event = (kind, values) => {
    if (kind === 'contact') contacted = true
    return append(events, { kind, ...values }, 512)
  }
  const present = (stage, values) => append(handoff, { stage, ...values }, 512)

  function pixels({ width, height, data }) {
    let hash = 0x811c9dc5
    let rgb = 0
    let nonBlack = 0
    let opaque = 0
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i]
      const green = data[i + 1]
      const blue = data[i + 2]
      const alpha = data[i + 3]
      rgb += red + green + blue
      if (red || green || blue) nonBlack++
      if (alpha === 255) opaque++
      hash = Math.imul((hash ^ red ^ (green << 8) ^ (blue << 16) ^ (alpha << 24)) >>> 0, 16777619)
    }
    return {
      width,
      height,
      nonBlack,
      opaque,
      rgbMean: rgb / (width * height * 3),
      hash: hash >>> 0,
    }
  }
  const canvasPixels = (ctx) => pixels(ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height))
  const eventKeys = new Set(['ArrowRight', 'Enter', 'Escape', 'KeyQ'])
  if (escapeCase) for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowDown']) eventKeys.add(key)
  for (const type of ['keydown', 'keyup']) {
    globalThis.addEventListener(
      type,
      (input) => {
        if (!contacted && input.code !== 'ArrowRight') return
        if (!input.isTrusted || input.repeat || !eventKeys.has(input.code)) return
        append(
          inputs,
          {
            kind: type === 'keydown' ? 'down' : 'up',
            code: input.code,
            eventTimeStamp: input.timeStamp,
          },
          24,
        )
      },
      true,
    )
  }
  const getCount = (world) => world.inventory.find(({ itemId: id }) => id === itemId)?.count ?? 0
  globalThis.__beeWorld = Object.freeze({
    postWin,
    event,
    escape: escapeCase,
    escapeMenu(turn, slot, phase) {
      if (
        lastEscapeMenu?.turn === turn &&
        lastEscapeMenu.slot === slot &&
        lastEscapeMenu.phase === phase
      )
        return
      lastEscapeMenu = { turn, slot, phase }
      event('escape-menu', lastEscapeMenu)
    },
    escapePaint(players, text) {
      const visible = { players, text }
      const key = JSON.stringify(visible)
      if (key === lastEscapePaint) return
      lastEscapePaint = key
      event('escape-paint', visible)
    },
    read: () => ({
      seed,
      events,
      handoff,
      inputs,
      timeOrigin: performance.timeOrigin,
      errors,
      overflow,
    }),
    activeSlot: () => activeSlot !== null,
    route(source, sceneId, position, facing, ready) {
      globalThis.__routeObserve?.(source, {
        scene: sceneId,
        sceneVisit: 0,
        actors: { party: { position: [position.col, position.row, position.height], facing } },
        routeReady: ready,
        routeDialogue: false,
      })
    },
    take(source) {
      const sample = rng.next()
      event('draw', { source, sample, draw: ++draws, slot: activeSlot })
      return sample
    },
    slot(stage, slot, definition, world) {
      activeSlot = stage === 'before' ? slot : null
      event('slot', {
        stage,
        slot,
        definition,
        draws,
        loot: getCount(world),
        party: world.party.map(({ hp, mp }) => [hp, mp]),
      })
    },
    surface(value) {
      surface = value
    },
    entry(frame, completedRounds, complete) {
      if (completedRounds !== entryBand) {
        entryBand = completedRounds
        present(completedRounds === 0 ? 'battle-entry' : 'battle-intro', {
          completedRounds,
          pixels: pixels(frame),
        })
      }
      if (complete && !entryComplete) {
        entryComplete = true
        present('battle-entry-complete', { completedRounds, pixels: pixels(frame) })
      }
    },
    commandReady(ctx) {
      if (commandDrawn) return
      commandDrawn = true
      present('battle-command-ready', { pixels: canvasPixels(ctx) })
    },
    fade(layer, alpha, ctx, frame) {
      if (frame && !sourceDrawn) {
        sourceDrawn = true
        present('battle-source', { pixels: pixels(frame), text: lastVisibleText })
      }
      const stage = layer === 'world' ? 'world-fade-in' : alpha === 1 ? 'black' : 'fade-out'
      present(stage, { layer, alpha, pixels: canvasPixels(ctx) })
    },
    returned(ctx, scene, position, menu) {
      if ((!sourceDrawn && !(escapeCase && commandDrawn)) || returnedWorld) return
      returnedWorld = true
      present('world-ready', { scene, position: { ...position }, menu, pixels: canvasPixels(ctx) })
    },
    music(stage, asset, audioContextState) {
      if (contacted) event('music', { stage, asset, audioContextState })
    },
    ambient(asset, audioContextState, buffer) {
      event('ambient', {
        track: Number(asset.split('.').at(-1)),
        audioContextState,
        seconds: buffer.duration,
      })
    },
    notice(id, text) {
      if (surface === 'battle') lastVisibleText = text
      if (activeSlot === null || notices.has(id)) return
      notices.add(id)
      const world = globalThis.__rfWorld
      event('notice', {
        id,
        text,
        slot: activeSlot,
        surface,
        loot: getCount(world),
        party: world.party.map(({ hp, mp }) => [hp, mp]),
      })
    },
    number(number, age) {
      if (numbers.has(number)) return
      numbers.add(number)
      const { num, tone, x, y } = number
      event('number', { value: num, tone, x, y, age })
    },
    settlement(screen) {
      if (screen === lastSettlement) return
      lastSettlement = screen
      event('settlement', { screen })
    },
  })
}
