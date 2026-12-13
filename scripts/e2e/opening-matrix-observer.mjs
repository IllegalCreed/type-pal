import { evidenceObserverScript } from './evidence-recorder.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

export function openingCausalObserverScript() {
  return evidenceObserverScript(installOpeningMatrix, createScriptCausalObserver)
}

/** Serializable read-only collector, installed only in fresh E2E browser contexts. */
export function installOpeningMatrix(createCausalObserver, createRecorder) {
  const sceneLifecyclePhases = {
    'commit:scene-materialized': 'materialized',
    'before:scene-projection': 'projecting',
    'commit:scene-ready': 'ready',
    'failed:scene-projection': 'failed',
  }
  let reportedVisit = 0
  const actors = [],
    lifecycle = [],
    renders = [],
    controls = [],
    pages = [],
    errors = [],
    sources = {}
  const previous = new Map()
  const commitOrders = new Map()
  let overflow = false
  let lastScene = null
  let sample = 0
  let control
  const recorder = createRecorder({
    context: (value) => ({ sample, ...draws.context(value) }),
    errors,
    onOverflow: () => {
      overflow = true
    },
  })
  const fail = recorder.fail
  const append = recorder.append
  const draws = recorder.createWorldDrawRecorder({
    append,
    poses: renders,
    poseLimit: 2400,
    causalClock: () => causal?.clock() ?? null,
    onVisit: () => {
      control = undefined
    },
  })
  const { startPoint, retainRender, worldRenders } = draws
  globalThis.__e2eSceneBoundary = draws.sceneBoundary
  globalThis.__openingMatrixError = fail
  globalThis.__openingMatrixPoint = (source, state) => {
    try {
      startPoint(source, state)
      if (!['s000', 's001'].includes(state.scene)) return
      sample++
      sources[source] = (sources[source] ?? 0) + 1
      if (reportedVisit !== draws.sceneVisit) {
        reportedVisit = draws.sceneVisit
        append(actors, { kind: 'scene', source, scene: state.scene, sample }, 2400)
        lastScene = state.scene
      }
      for (const [id, value] of Object.entries(state.actors)) {
        if (!value?.position.every(Number.isFinite)) throw new Error(`missing actor ${id}`)
        const key = `${draws.sceneVisit}/${state.scene}/${id}`
        const before = previous.get(key)
        if (
          before &&
          JSON.stringify(before.position) !== JSON.stringify(value.position) &&
          !source.startsWith('commit:')
        )
          fail(`unobserved matrix move ${key} at ${source}`)
        if (JSON.stringify(before) !== JSON.stringify(value)) {
          const committed = append(
            actors,
            {
              kind: 'actor',
              scene: state.scene,
              id,
              source,
              sample,
              before: before ?? null,
              state: value,
            },
            2400,
          )
          if (committed) {
            previous.set(key, structuredClone(value))
            commitOrders.set(key, committed.order)
          }
        }
        if (source === 'render:world') retainRender(source, state, id, value)
      }
      const phase = Object.hasOwn(sceneLifecyclePhases, source)
        ? sceneLifecyclePhases[source]
        : null
      if (phase)
        append(
          lifecycle,
          {
            kind: 'scene-lifecycle',
            phase,
            source,
            scene: state.scene,
            sceneVisit: draws.sceneVisit,
            tick: draws.tick,
            sample,
          },
          2400,
        )
      if (control !== state.control) {
        append(
          controls,
          {
            kind: 'control',
            scene: state.scene,
            source,
            sample,
            before: control ?? null,
            state: state.control,
          },
          2400,
        )
        control = state.control
      }
    } catch (error) {
      fail(error)
    } finally {
      draws.finishPoint()
    }
  }
  globalThis.__openingMatrixPage = (engine, scene, page) => {
    try {
      if (!page || !['s000', 's001'].includes(scene)) return
      const last = pages.at(-1)
      if (
        last?.engine === engine &&
        last.scene === scene &&
        last.sceneVisit === draws.sceneVisit &&
        JSON.stringify(last.page) === JSON.stringify(page)
      )
        return
      append(
        pages,
        {
          kind: 'page',
          engine,
          scene,
          sceneVisit: draws.sceneVisit,
          renderId: worldRenders.at(-1)?.renderId ?? null,
          page,
        },
        600,
      )
    } catch (error) {
      fail(error)
    }
  }
  globalThis.__openingMatrixGame = (gs, source, renderEvidence) => {
    if (gs)
      globalThis.__e2eSceneBoundary({
        scene: `s${String(gs.wNumScene - 1).padStart(3, '0')}`,
        instance: gs.npcs,
        tick: gs.frameNum,
      })
    try {
      if (!gs || ![1, 2].includes(gs.wNumScene)) return
      const actors = {
        party: {
          ...recorder.gameParty(gs),
          visible: true,
          frame: gs.partyScriptedFrame[0] ?? null,
        },
      }
      if (gs.wNumScene === 2)
        for (const id of [3, 8, 10, 11]) {
          const e = gs.allEventObjects.find((e) => e.id === id)
          if (!e) throw new Error(`missing game actor ${id}`)
          actors[`e${id}`] = {
            position: [e.x, e.y],
            facing: e.facing,
            visible: e.sState > 0,
            state: e.sState,
            trigger: e.triggerLabel ?? null,
            resume: e.triggerResume ?? null,
            auto: e.autoLabel ?? null,
            autoIp: e.autoCursor?.ip ?? null,
            triggerMode: e.triggerMode,
            sprite: e.spriteNum,
            frame: e.scriptedFrame ?? null,
          }
        }
      globalThis.__openingMatrixPoint(source, {
        tick: gs.frameNum ?? null,
        renderEvidence: renderEvidence ?? null,
        scene: gs.wNumScene === 1 ? 's000' : 's001',
        actors,
        control: gs.mode === 'explore' && !gs.eventCursor && !gs.dialogBox && !gs.sceneLoading,
      })
    } catch (error) {
      fail(error)
    }
  }
  globalThis.__openingMatrixGameRendered = (gs) => {
    try {
      const d = gs.dialogBox
      if (!d || ![1, 2].includes(gs.wNumScene)) return
      const lines = [...d.shownLines]
      if (
        d.currentLineText !== null &&
        (d.style === 'narration' || d.charsRevealed >= d.currentLineText.length)
      )
        lines.push(d.currentLineText)
      if (lines.length)
        globalThis.__openingMatrixPage('game', gs.wNumScene === 1 ? 's000' : 's001', {
          lines,
          title: d.titleText ?? null,
          slot: d.style,
          instance: causal.gamePageId(d),
        })
    } catch (error) {
      fail(error)
    }
  }
  globalThis.__openingMatrixRendered = (page) => {
    try {
      if (page && page.phase !== 'typing')
        globalThis.__openingMatrixPage('reforge', lastScene, causal.reforgePage(page))
    } catch (error) {
      fail(error)
    }
  }
  const causal = createCausalObserver?.({
    append,
    fail,
    scenes: ['s000', 's001'],
    snapshotGame: (gs, source) => globalThis.__openingMatrixGame(gs, source),
    context: () => ({
      scene: draws.scene,
      sceneVisit: draws.sceneVisit,
      tick: draws.tick,
      renderId: worldRenders.at(-1)?.renderId ?? null,
      poses: Object.fromEntries(
        [...previous]
          .filter(([key]) => key.startsWith(`${draws.sceneVisit}/${draws.scene}/`))
          .map(([key, state]) => [
            key.split('/').at(-1),
            { state, commitOrder: commitOrders.get(key) },
          ]),
      ),
    }),
  })
  globalThis.__readOpeningMatrix = () =>
    structuredClone({
      actors,
      lifecycle,
      renders,
      worldRenders,
      controls,
      pages,
      causes: causal?.read() ?? [],
      resources: recorder.resources(),
      errors,
      overflow,
      sources,
    })
}
