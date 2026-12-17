import assert from 'node:assert/strict'
import { islandEntranceObserverScript } from './island-entrance-trace.mjs'
import { PALACE_FAREWELL_SCENES } from './palace-farewell-route.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

// This projection only compacts action receipts. The renderer records every
// paint separately, including unchanged looping poses. Never elide an override
// from an installed track list, even when its base is a looping scene prop.
export function createPalaceCauseProjection() {
  const gates = new Map()
  const steps = new Map()
  let sceneVisit
  const repeating = (state) =>
    state?.source === 'automatic' && state.binding?.loop === true && !state.awaited && !state.owner
  const changed = (states, key, value) => {
    const previous = states.get(key)
    states.set(key, value)
    return previous !== value
  }
  return (row) => {
    if (row.engine !== 'reforge') return row
    if (row.sceneVisit !== sceneVisit) {
      sceneVisit = row.sceneVisit
      gates.clear()
      steps.clear()
    }
    if (row.phase === 'action-gate' && row.inputs?.source === 'automatic' && !row.inputs.owner) {
      const value = JSON.stringify([row.paused, row.inputs])
      return changed(gates, row.trackId, value) ? row : null
    }
    if (row.phase === 'action-advance-start' && repeating(row.state)) return null
    if (row.phase === 'action-advance-end' && repeating(row.state) && !row.failed) {
      const { stepIndex, finished, pendingLoopStartAtMs } = row.state
      const value = JSON.stringify([stepIndex, finished, pendingLoopStartAtMs])
      return changed(steps, row.trackId, value) ? row : null
    }
    if (row.phase === 'action-frame-start' || row.phase === 'action-frame-end') {
      const installed = row.installed.filter(
        ({ base, override }) => !repeating(base?.state) || override,
      )
      return { ...row, installed, ambientTracks: row.installed.length - installed.length }
    }
    return row
  }
}

export function palaceFarewellObserverScript() {
  const source = islandEntranceObserverScript(PALACE_FAREWELL_SCENES, {
    compactReforgeScenes: PALACE_FAREWELL_SCENES,
  })
  const causalObserver = String(createScriptCausalObserver)
  assert.equal(source.split(causalObserver).length, 2, 'scoped causal producer changed')
  return source.replace(
    causalObserver,
    () => `(options) => {
    const project = (${createPalaceCauseProjection})();
    return (${createScriptCausalObserver})({ ...options, append(list, row, limit) {
      const retained = project(row);
      if (retained) options.append(list, retained, limit);
    }});
  }`,
  )
}
