export function evidenceObserverScript(install, causal) {
  return `(${install.toString()})(${causal ? causal.toString() : 'undefined'}, ${createEvidenceRecorder.toString()})`
}

/** Browser-serializable storage kernel. Adapters supply facts, never expected values. */
export function createEvidenceRecorder({ context, errors, onOverflow, budgets = {} }) {
  const limits = {
    events: 4 * 1024 * 1024,
    causes: 192 * 1024 * 1024,
    worldRenders: 24 * 1024 * 1024,
    atomicSnapshots: 8 * 1024 * 1024,
    resources: 16 * 1024 * 1024,
    ...budgets,
  }
  const used = Object.fromEntries(Object.keys(limits).map((key) => [key, 0]))
  const sizes = new WeakMap()
  const encoder = new TextEncoder()
  let order = 0,
    sealed = false
  const overflow = () => {
    sealed = true
    onOverflow()
  }
  const size = (value) => encoder.encode(JSON.stringify(value)).byteLength
  const groupFor = (value) =>
    value.kind === 'sprite-frame'
      ? 'resources'
      : value.kind === 'cause'
        ? 'causes'
        : value.kind === 'world-render' || value.kind === 'world-drawn'
          ? 'worldRenders'
          : Object.hasOwn(value, 'payload')
            ? 'atomicSnapshots'
            : 'events'
  const append = (list, value, limit = 16000) => {
    if (sealed) return
    if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error('invalid evidence count limit')
    if (list.length >= limit) {
      overflow()
      return
    }
    // No caller may replace envelope identity with a copied seq/order.
    const event = {
      ...structuredClone(context(value)),
      ...structuredClone(value),
      seq: list.length,
      order,
    }
    const group = groupFor(event),
      bytes = size(event)
    if (used[group] + bytes > limits[group]) {
      overflow()
      return
    }
    used[group] += bytes
    order++
    list.push(event)
    sizes.set(event, { group, bytes })
    return event
  }
  // A repeated draw extends an existing span; growth consumes the same byte budget.
  // Detached exports cannot mutate live evidence, and caller-owned tail objects are cloned.
  const extend = (event, tail) => {
    if (sealed) return false
    const prior = sizes.get(event)
    if (!prior) throw new Error('cannot extend unrecorded evidence')
    for (const key of Object.keys(tail))
      if (!['throughRenderId', 'throughAtMs', 'throughOrder'].includes(key))
        throw new Error(`invalid render span field ${key}`)
    const copy = structuredClone(tail),
      bytes = size({ ...event, ...copy }),
      growth = bytes - prior.bytes
    if (used[prior.group] + growth > limits[prior.group]) {
      overflow()
      return false
    }
    used[prior.group] += growth
    Object.assign(event, copy)
    sizes.set(event, { ...prior, bytes })
    return true
  }
  const fail = (error) => {
    if (errors.length < 12) errors.push(String(error))
    else overflow()
  }
  // Keep the actual decoded pixels selected by the draw caller, not an asset-name claim.
  // A cached object is checked byte-for-byte on reuse, so in-place corruption is not hidden.
  const resources = [],
    frameReceipts = new WeakMap(),
    frameContents = new Map()
  const sameFrame = (receipt, frame, pixels, opaque) =>
    receipt.width === frame.width &&
    receipt.height === frame.height &&
    pixels.every((value, index) => value === receipt.pixels[index]) &&
    opaque.every((value, index) => value === receipt.opaque[index])
  const recordSpriteFrame = (frame, renderedAtMs) => {
    try {
      const pixels = frame?.pixels ?? frame?.indices,
        opaque = frame?.opaque
      const count = frame?.width * frame?.height
      if (
        !Number.isSafeInteger(count) ||
        count <= 0 ||
        pixels?.length !== count ||
        opaque?.length !== count
      )
        throw new Error('drawn sprite has no complete decoded pixel payload')
      const previous = frameReceipts.get(frame)
      if (previous && sameFrame(previous, frame, pixels, opaque)) return previous.order
      // Palette/image rebuilds can wrap the same decoded pixels in different objects.
      // The fingerprint only selects candidates. Reuse always requires equal bytes.
      let fingerprint = 2166136261
      for (let i = 0; i < count; i++) {
        fingerprint = Math.imul(fingerprint ^ pixels[i], 16777619)
        fingerprint = Math.imul(fingerprint ^ opaque[i], 16777619)
      }
      const key = `${frame.width}:${frame.height}:${fingerprint}`
      const candidates = frameContents.get(key) ?? []
      const duplicate = candidates.find((candidate) => sameFrame(candidate, frame, pixels, opaque))
      if (duplicate) {
        frameReceipts.set(frame, duplicate)
        return duplicate.order
      }
      const receipt = append(
        resources,
        {
          kind: 'sprite-frame',
          atMs: renderedAtMs ?? performance.now(),
          width: frame.width,
          height: frame.height,
          pixels: Array.from(pixels),
          opaque: Array.from(opaque),
        },
        4096,
      )
      if (!receipt) return null
      frameReceipts.set(frame, receipt)
      candidates.push(receipt)
      frameContents.set(key, candidates)
      return receipt.order
    } catch (error) {
      fail(error)
      return null
    }
  }
  globalThis.__e2eRecordSpriteFrame = (frame) => recordSpriteFrame(frame)
  const entry = (table, id) => (table && Object.hasOwn(table, id) ? table[id] : undefined)
  const recordViewportCull = (draws, id, atMs) => {
    // The renderer only publishes these selections for its exact completed draw pass.
    const candidate = entry(globalThis.__e2eNpcViewportCulls?.get(draws), id)
    if (!candidate) return null
    if (!Number.isFinite(atMs)) throw new Error('viewport cull lacks a completed draw clock')
    const { decodedFrame, ...selection } = candidate
    return { ...selection, selectedFrameResourceId: recordSpriteFrame(decodedFrame, atMs) }
  }

  const sceneLifecyclePhases = {
    'commit:scene-materialized': 'materialized',
    'before:scene-projection': 'projecting',
    'commit:scene-ready': 'ready',
    'failed:scene-projection': 'failed',
  }
  // All story profiles share the world draw clock and completed actor pose spans.
  // Adapters still own their observed scene/actor scope and event lists.
  const createWorldDrawRecorder = ({ append, poses, poseLimit, causalClock, onVisit }) => {
    const worldRenders = [],
      spans = new Map()
    let sceneVisit = 0,
      scene = null,
      instance,
      tick = null,
      current = null
    const sceneBoundary = (boundary) => {
      if (
        boundary.scene !== scene ||
        (boundary.instance != null && instance !== undefined && boundary.instance !== instance)
      ) {
        sceneVisit++
        scene = boundary.scene
        instance = boundary.instance
        spans.clear()
        onVisit()
      } else if (boundary.instance != null) instance = boundary.instance
      tick = Number.isFinite(boundary.tick) ? boundary.tick : null
    }
    const numericTuple = (value, length) =>
      Array.isArray(value) && value.length === length && [...value].every(Number.isFinite)
    const startPoint = (source, state) => {
      current = null
      sceneBoundary({ scene: state.scene, tick: state.tick })
      if (source !== 'render:world') return
      const { atMs, actors, view } = state.renderEvidence ?? {}
      if (!actors || typeof actors !== 'object' || Array.isArray(actors))
        throw new Error(`missing completed world draw pass in ${scene}`)
      if (!Number.isFinite(atMs)) throw new Error(`missing completed world draw clock in ${scene}`)
      if (
        !Number.isFinite(view?.camera?.x) ||
        !Number.isFinite(view?.camera?.y) ||
        !numericTuple(view.canvasSize, 2) ||
        !view.canvasSize.every((size) => size > 0) ||
        !numericTuple(view.transform, 6) ||
        !['unrounded', 'round-after-camera'].includes(view.pixelRounding)
      )
        throw new Error(`missing completed world draw view in ${scene}`)
      for (const id of spans.keys()) if (!Object.hasOwn(state.actors, id)) spans.delete(id)
      const previous = worldRenders.at(-1)
      current = append(
        worldRenders,
        {
          kind: 'world-render',
          scene,
          source,
          sceneVisit,
          renderId: worldRenders.length + 1,
          tick,
          atMs,
          view,
          causalFrame: causalClock(),
          previousRenderId: previous?.renderId ?? null,
          elapsedSincePreviousRenderMs: previous ? atMs - previous.atMs : null,
        },
        // 240 seconds at up to 250 completed draws per second, plus the byte limit.
        60_000,
      )
      if (!current) throw new Error('world render evidence overflow')
    }
    const retainRender = (source, state, id, actor) => {
      const { actors, candidates } = state.renderEvidence
      const drawn = entry(actors, id)
      const viewportCull = drawn ? null : recordViewportCull(actors, id, current.atMs)
      const rendered = {
        position: drawn?.position ?? actor.position,
        facing: drawn?.facing ?? actor.facing,
        visible: actor.visible,
        geometry:
          drawn?.geometry ?? viewportCull?.geometry ?? entry(candidates, id)?.geometry ?? null,
        drawOrder: drawn?.drawOrder ?? null,
        frame: drawn?.frame ?? null,
        frameSource: drawn ? 'drawn' : 'none',
        drawStatus: drawn ? 'drawn' : 'not-drawn',
        ...(viewportCull ? { viewportCull } : {}),
        ...(drawn
          ? {
              assetId: drawn.assetId ?? null,
              resourceAssetId: drawn.resourceAssetId ?? null,
              frameResourceId: drawn.frameResourceId ?? null,
              spriteSource: drawn.spriteSource,
              fallback: drawn.fallback,
            }
          : {}),
      }
      const previous = spans.get(id)
      const tail = {
        throughRenderId: current.renderId,
        throughAtMs: current.atMs,
        throughOrder: current.order,
      }
      if (previous && JSON.stringify(previous.state) === JSON.stringify(rendered)) {
        extend(previous, tail)
        return
      }
      const row = append(
        poses,
        {
          kind: 'actor-render',
          scene,
          id,
          source,
          sceneVisit,
          renderId: current.renderId,
          tick: current.tick,
          atMs: current.atMs,
          ...tail,
          state: rendered,
        },
        poseLimit,
      )
      if (row) spans.set(id, row)
    }
    return {
      sceneBoundary,
      startPoint,
      retainRender,
      retainSceneLifecycle(source) {
        const phase = entry(sceneLifecyclePhases, source)
        if (phase)
          append(
            poses,
            { kind: 'scene-lifecycle', phase, source, scene, sceneVisit, tick },
            poseLimit,
          )
      },
      retainPage(pages, limit, engine, pageScene, page) {
        const last = pages.at(-1)
        if (last?.sceneVisit !== sceneVisit || JSON.stringify(last.page) !== JSON.stringify(page))
          append(pages, { kind: 'page', engine, scene: pageScene, sceneVisit, page }, limit)
      },
      worldRenders,
      exportPoses() {
        const cut = poses.slice()
        // Only the active draw spans may still extend after this browser task.
        for (const span of spans.values()) cut[span.seq] = { ...span }
        return cut
      },
      context(value) {
        return {
          atMs: current?.atMs ?? performance.now(),
          ...(['actor', 'actor-render', 'control', 'scene'].includes(value.kind)
            ? { sceneVisit, tick, renderId: current?.renderId ?? null }
            : {}),
        }
      },
      finishPoint() {
        current = null
      },
      lastPose: (id) => spans.get(id)?.state,
      get scene() {
        return scene
      },
      get sceneVisit() {
        return sceneVisit
      },
      get tick() {
        return tick
      },
      get current() {
        return current
      },
    }
  }
  return {
    append,
    extend,
    fail,
    resources: () => resources,
    recordViewportCull,
    createWorldDrawRecorder,
    // Game remaps the two return steps for three-frame directions before applying facing.
    // This is the selected index. A completed world draw is still required to prove visibility.
    gameNpcFrame(npc) {
      let local = npc.scriptedFrame ?? 0
      const count = npc.nSpriteFrames
      if (!(count > 0)) return local
      if (count === 3) {
        if (local === 2) local = 0
        else if (local === 3) local = 2
      }
      const direction = { down: 0, left: 1, up: 2, right: 3 }[npc.facing] ?? 0
      return direction * count + local
    },
    gameParty(gs) {
      const sprite = globalThis.__e2eGameLeaderSprite?.(gs)
      if (!Number.isSafeInteger(sprite) || sprite < 0)
        throw new Error('missing native Game party sprite selection')
      return { position: [gs.party.x, gs.party.y], facing: gs.party.facing, sprite }
    },
    get nextOrder() {
      return order
    },
    byteSizes: () => ({ ...used }),
  }
}
