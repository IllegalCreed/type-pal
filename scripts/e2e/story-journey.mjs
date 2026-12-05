import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runBrowserJourney } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import {
  liveCausalObserverEntry,
  retainLiveScriptOwners,
} from './continuous-causal-observation.mjs'
import { writeLongEvidenceArtifact } from './long-evidence.mjs'

export function directStoryCommand(moduleURL) {
  return process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === moduleURL
}

function installStoryRouteObservation(install) {
  if (globalThis.__liveStoryRoute?.armed()) throw new Error('story boundary has an armed route')
  install()
  const { __routeObserve: observe, __routeArm: arm } = globalThis
  let armed = false
  let observed = false
  globalThis.__liveStoryRoute = { armed: () => armed, observed: () => observed }
  globalThis.__routeObserve = (source, state) => {
    observe(source, state)
    observed = state.routeReady === true || state.routeDialogue === true
  }
  globalThis.__routeArm = (request) => {
    const target = arm(request)
    armed = true
    return target
  }
  for (const name of ['__routeCancel', '__routeFinalize']) {
    const complete = globalThis[name]
    globalThis[name] = () => {
      const result = complete()
      armed = false
      return result
    }
  }
}

export function waitLiveRouteObservation(page, until) {
  return until(
    () => page.evaluate(() => window.__liveStoryRoute.observed()),
    Boolean,
    'first native route observation in the current recording segment',
  )
}

/** Collector replacement advances an evidence boundary within the same game document. */
export function liveStoryObservation(fragment, scripts) {
  const init = scripts
    .filter((script) => script !== installCommittedRoutePlayback)
    .map((script) => (typeof script === 'string' ? script : `(${script})()`))
    .map(retainLiveScriptOwners)
    .join(';\n')
  return `(() => {
    globalThis.__continuousStoryFragment = ${JSON.stringify(fragment)};
    globalThis.__liveStoryMapIds ??= new WeakMap();
    ${liveCausalObserverEntry()}
    (${installStoryRouteObservation})(${installCommittedRoutePlayback});
    globalThis.__continuousObservation?.abort();
    const signal = (globalThis.__continuousObservation = new AbortController()).signal;
    for (const key of [
      '__defeat', '__enemyEscape', '__battleEvidence', '__innVictory', '__teachingFilm',
      '__bossForeground', '__bossMusicFade', '__bossDrop', '__bossSettlement',
      '__bossNarration', '__bossReforgeNarration', '__battleGameRandom', '__battleGameTerminal',
      '__battleGameActionStart', '__battleGameActionComplete', '__e2eWantsNpcPixels',
      '__palacePresentation', '__readErrandStatus'
    ]) globalThis[key] = undefined;
    const subscribe = globalThis.addEventListener;
    globalThis.addEventListener = (name, listener, options) => subscribe.call(
      globalThis, name, listener,
      { ...(typeof options === 'boolean' ? { capture: options } : options), signal }
    );
    try {
      ${init}
    } finally { globalThis.addEventListener = subscribe; }
    const presentation = globalThis.__palacePresentation;
    if (presentation) {
      const observeWorld = presentation.world;
      presentation.world = (scene, map, ...args) => {
        if (globalThis.__liveStoryMapIds.has(map))
          presentation.map(map, globalThis.__liveStoryMapIds.get(map));
        return observeWorld(scene, map, ...args);
      };
    }
  })()`
}

/** Run the same controls on the chapter's owned page or in an independent verification. */
export async function runStoryJourney(options, live) {
  if (!live) return runBrowserJourney(options)
  const { page } = live
  const document = await page.evaluate(() => performance.timeOrigin)
  await page.evaluate(liveStoryObservation(live.report.fragment, options.initScripts ?? []))
  await waitLiveRouteObservation(page, live.until)
  await options.journey({
    ...live,
    newPage: () => assert.fail('a live story driver requested another browser page'),
  })
  assert.equal(
    await page.evaluate(() => performance.timeOrigin),
    document,
    'a live story driver navigated or reloaded the page',
  )
}

export async function recordLiveStory({
  report,
  out,
  point,
  archive,
  persist = writeLongEvidenceArtifact,
}) {
  const trace = await archive()
  assert.equal(trace.overflow, false, 'live story recording overflowed')
  assert.deepEqual(trace.errors, [], 'live story recorder reported an error')
  const restoreField = report.engine === 'game' ? 'gameRestores' : 'restoreCommits'
  for (const field of [restoreField, 'saveCaptures', 'saveCompletions']) {
    assert.deepEqual(
      trace[field],
      [],
      `live story crossed a production persistence entry: ${field}`,
    )
  }
  report.endWorld ??= { ...point, controlReturned: true }
  report.contextTraces = [await persist(out, `${report.fragment}-live-trace.json`, trace)]
  report.route.status = 'passed'
}
