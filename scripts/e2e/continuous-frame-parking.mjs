import assert from 'node:assert/strict'
import { storyTraceSource } from './story-trace-source.mjs'

export function chapterFrameParkingScript(chapter, plan) {
  return `(${installChapterFrameParking})(${chapter},${JSON.stringify(plan)})`
}

/** Installed only on an owned continuous E2E document. All rAF samples remain native. */
export function installChapterFrameParking(chapter = 1, plan = []) {
  // The chapter dispatcher validates the selected checkpoint and its plan.
  // Every run restored from a checkpoint uses the same physical key handoff.
  const fromDock = chapter > 1
  const keys = new Set()
  const inputBindings = new WeakMap()
  let frameNumber = 0
  let inFlight = null
  let last = null
  let pendingRead = null
  let parking = null
  let completed = null
  const demand = (condition, message) => {
    if (!condition) throw new Error(`chapter frame parking: ${message}`)
  }
  const copy = (value) => structuredClone(value)
  const unchanged = (native) => {
    demand(
      JSON.stringify(native) === JSON.stringify(parking.park.native),
      'native state advanced during the park',
    )
  }
  const keyEvent = (event) => {
    if (!event.isTrusted) return
    if (event.type === 'keydown') keys.add(event.code)
    else keys.delete(event.code)
    if (fromDock) {
      const release = globalThis.__chapterInputTurn?.delivered(event)
      if (release) inputBindings.set(event, release)
    }
    const boundary = parking ?? completed
    const input = boundary?.firstInput
    if (!boundary || input?.up || (fromDock && completed)) return
    const phase = input?.down ? 'up' : 'down'
    const { type, key, code, repeat } = event
    const receipt = { id: boundary.park.id, type, key, code, atMs: performance.now() }
    if (!input || type !== `key${phase}` || key !== input.key || code !== input.key || repeat) {
      boundary.unexpectedInput ??= receipt
      return
    }
    input[phase] = receipt
    inputBindings.set(event, receipt)
  }
  for (const type of ['keydown', 'keyup']) addEventListener(type, keyEvent, true)

  globalThis.__chapterFrameParking = {
    enter(engine, raf) {
      demand(!inFlight && Number.isFinite(raf), 'overlapping or invalid native frame')
      if (fromDock && globalThis.__chapterInputTurn?.pending()) return null
      if (parking && (!parking.releasedAt || raf < parking.releasedAt)) return null
      demand(
        !last || (last.frame.engine === engine && last.frame.raf < raf),
        'native frame identity changed',
      )
      if (parking)
        demand(!parking.unexpectedInput && !keys.size, 'input before the first ordinary frame')
      inFlight = {
        engine,
        raf,
        frameId: ++frameNumber,
        kind: parking && !parking.epoch ? 'epoch' : 'ordinary',
      }
      if (inFlight.kind === 'epoch') inFlight.holdId = parking.park.id
      return inFlight
    },
    finish(frame, readNative) {
      demand(inFlight === frame, 'finished a different frame')
      last = { frame, readNative }
      inFlight = null
      if (frame.kind === 'epoch') {
        const native = readNative()
        unchanged(native)
        parking.epoch = { ...frame, native }
      } else if (parking) {
        completed = { ...parking, firstOrdinary: { ...frame, native: readNative() } }
        parking = null
      }
      const read = pendingRead
      pendingRead = null
      read?.()
    },
    isEpoch(raf) {
      return inFlight?.kind === 'epoch' && inFlight.raf === raf ? inFlight.holdId : null
    },
    atFrameBoundary(read) {
      if (!inFlight) return read()
      demand(!pendingRead, 'a second boundary reader is pending')
      return new Promise((resolve, reject) => {
        pendingRead = () => {
          try {
            resolve(read())
          } catch (error) {
            reject(error)
          }
        }
      })
    },
    park(boundary) {
      demand(
        last && !inFlight && !parking && !completed && !keys.size,
        'world or input has not returned to the boundary',
      )
      demand(
        (chapter === 1
          ? boundary.fragment === '005' && boundary.scene === 's004'
          : fromDock &&
            plan.includes(boundary.fragment) &&
            boundary.fragment === globalThis.__continuousStoryFragment &&
            boundary.scene ===
              (last.frame.engine === 'game'
                ? `s${String(last.readNative().scene - 1).padStart(3, '0')}`
                : last.readNative().scene)) && Number.isSafeInteger(boundary.renderId),
        'missing chapter boundary paint',
      )
      const requestedAt = performance.now()
      demand(requestedAt >= last.frame.raf, 'park request precedes the last actual frame')
      const park = {
        id: `${boundary.fragment}/${last.frame.frameId}`,
        document: performance.timeOrigin,
        requestedAt,
        lastFrame: { ...last.frame },
        native: last.readNative(),
        boundary: copy(boundary),
      }
      parking = { park }
      return copy(park)
    },
    release(id) {
      demand(
        parking?.park.id === id && !parking.releasedAt && !parking.unexpectedInput && !keys.size,
        'unexpected release or parked input',
      )
      unchanged(last.readNative())
      parking.releasedAt = performance.now()
      demand(parking.releasedAt >= parking.park.requestedAt, 'release preceded park')
      return parking.releasedAt
    },
    takeResume(id) {
      demand(
        fromDock &&
          completed &&
          completed.park.id === id &&
          !completed.unexpectedInput &&
          !keys.size,
        'unexpected chapter resume',
      )
      const receipt = copy(completed)
      completed = null
      return receipt
    },
    armFirstInput(key) {
      demand(
        completed && !completed.firstInput && !completed.unexpectedInput && !keys.size,
        'input before the 006 driver armed its first key',
      )
      completed.firstInput = { key, armedAt: performance.now() }
    },
    inputReceipt(event) {
      return inputBindings.get(event)
    },
    read() {
      return copy(completed ?? parking)
    },
  }
}

const gameLoop = 'packages/game/src/shell/main-loop.ts'
const reforgeMain = 'packages/reforge/src/main.ts'
const frameSession = 'packages/reforge/src/runtime-frame-session.ts'
const worldMotion = 'packages/reforge/src/world-motion-runtime.ts'

function spliceOnce(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, `chapter frame parking anchor changed: ${anchor}`)
  return source.replace(anchor, replacement)
}

export function chapterFrameParkingPlugin() {
  return {
    name: 'chapter-frame-parking',
    enforce: 'pre',
    apply: 'serve',
    transform(source, id) {
      const file = storyTraceSource(id)
      if (file === gameLoop) {
        const anchor = '    advanceRafFrame(state, now, ctx, dump, isSpeedrunPaused())'
        let code = spliceOnce(
          source,
          anchor,
          `    const parking = globalThis.__chapterFrameParking;
    const frame = parking?.enter('game', now);
    if (parking && !frame) {
      raf = requestAnimationFrame(loop);
      return;
    }
    if (frame?.kind === 'epoch') {
      state.lastTickTime = now;
    } else {
${anchor}`,
        )
        const end = '    raf = requestAnimationFrame(loop)\n  }'
        code = spliceOnce(
          code,
          end,
          `    }
    parking?.finish(frame, () => ({ tick: ctx.gs.frameNum, stepFrame:ctx.gs.walkingFrame.stepFrame, gameplayNow: ctx.gs.nowMs ?? null,
      accumulator: state.accumulator, scene: ctx.gs.wNumScene,
      position: [ctx.gs.party.x, ctx.gs.party.y], facing: ctx.gs.party.facing }));
${end}`,
        )
        return { code, map: null }
      }
      if (file === reforgeMain) {
        const anchor = '    await frames.tick(t, framePorts)'
        const code = spliceOnce(
          source,
          anchor,
          `    const parking = globalThis.__chapterFrameParking;
    const frame = parking?.enter('reforge', t);
    if (parking && !frame) {
      requestAnimationFrame(tick);
      return;
    }
${anchor}
    parking?.finish(frame, () => ({ ...frames.__chapterTiming, tick: motion.worldTick,stepFrame,
      accumulator: motion.__chapterAccumulator, scene: activeScene.scene.id,
      position: [player.pos.col, player.pos.row, player.pos.height], facing }));`,
        )
        return { code, map: null }
      }
      if (file === frameSession) {
        const anchor = '  async tick(realNow: number, ports: RuntimeFramePorts): Promise<void> {'
        const code = spliceOnce(
          source,
          anchor,
          `  get __chapterTiming() {
    return { gameplayNow: this.now, timers: this.#waits.map(({ deadline, pausedRemaining }) =>
      [deadline, pausedRemaining ?? null]) };
  }
${anchor}
    const holdId = globalThis.__chapterFrameParking?.isEpoch(realNow);
    if (holdId) {
      if (this.#now === undefined || this.#stepActive || this.#stepRequested ||
          this.#clock.advance(realNow, true).gameplayNow !== this.#now)
        throw new Error('chapter parking requires a settled ordinary frame clock');
      globalThis.__openingCauseFrame?.({ now: this.#now, realNow, frozen: true,
        stepping: false, requested: false, source: 'chapter-resume-epoch', holdId });
      return;
    }`,
        )
        return { code, map: null }
      }
      if (file === worldMotion) {
        const anchor = '  get worldTick(): number {'
        const code = spliceOnce(
          source,
          anchor,
          `  get __chapterAccumulator(): number {
    return this.moveAccumulator;
  }
${anchor}`,
        )
        return { code, map: null }
      }
      return null
    },
  }
}
