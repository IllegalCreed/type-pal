import assert from 'node:assert/strict'
import { runBrowserJourney } from './browser-journey.mjs'
import { installCommittedRoutePlayback } from './committed-route.mjs'
import {
  liveCausalObserverEntry,
  retainLiveScriptOwners,
} from './continuous-causal-observation.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { readEvidenceArchive } from './evidence-transport.mjs'
import { writeLongEvidenceArtifact } from './long-evidence.mjs'

export { isDirectCommand as directStoryCommand } from '../direct-command.mjs'

/** Count real persistence requests and commits across every observer replacement. */
export function installContinuousPersistence({ recordRestore = false } = {}) {
  const gameRestores = [],
    restoreCommits = [],
    saveCaptures = [],
    saveCompletions = [],
    sceneAutosaves = []
  globalThis.__chapterPersistence = {
    gameRestore(...args) {
      gameRestores.push({ atMs: performance.now() })
      if (recordRestore) globalThis.__errandGameRestored(...args)
    },
    reforgeRestore(payload, input, loadId) {
      restoreCommits.push({ loadId, atMs: performance.now() })
      if (recordRestore) globalThis.__errandRestoreCommitted(payload, input, loadId)
    },
    saveCapture(slot, sceneAutosave = false) {
      const native = sceneAutosave === true && slot === 'auto'
      const stage = recordRestore && typeof slot === 'number'
      const captures = native ? sceneAutosaves : saveCaptures
      const index = captures.length
      captures.push({ index, slot, atMs: performance.now() })
      return {
        index,
        native,
        ...(stage && { stage: globalThis.__errandGameSaving(slot, sceneAutosave) }),
      }
    },
    saveCompleted({ index, native, stage }) {
      if (stage !== undefined) globalThis.__errandGameSaved(stage)
      if (native) sceneAutosaves[index].committedAtMs = performance.now()
      else saveCompletions.push({ index, atMs: performance.now() })
    },
  }
  globalThis.__readContinuousPersistence = () =>
    structuredClone({ gameRestores, restoreCommits, saveCaptures, saveCompletions, sceneAutosaves })
}

const nativeWorldPredecessors = { '015': '014', '018': '017' }

const observationProfiles = {
  '001': 'openingMatrix',
  '002': 'inn',
  '003': 'kitchen',
  '004': 'meal',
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
export function liveStoryObservation(
  fragment,
  scripts,
  { prior, worldPrior, diagnosticStart = false } = {},
) {
  const prefix = JSON.stringify(`__${observationProfiles[fragment] ?? 'errand'}`)
  const init = scripts
    .filter((script) => script !== installCommittedRoutePlayback)
    .map((script) => (typeof script === 'string' ? script : `(${script})()`))
    .map(retainLiveScriptOwners)
    .join(';\n')
  return `(() => {
    const worldPrior = ${JSON.stringify(worldPrior)};
    globalThis.__readChapterWorldBridge = undefined;
    if (worldPrior) {
      const tail = globalThis.__readErrandWorldTail(worldPrior.afterOrder);
      const bridge = {
        document: performance.timeOrigin,
        from: worldPrior.fragment,
        to: ${JSON.stringify(fragment)},
        afterOrder: worldPrior.afterOrder,
        ...tail,
      };
      globalThis.__readChapterWorldBridge = () => bridge;
    }
    globalThis.__continuousStoryFragment = ${JSON.stringify(fragment)};
    globalThis.__liveStoryMapIds ??= new WeakMap();
    ${liveCausalObserverEntry(fragment, prior, diagnosticStart)}
    (${installStoryRouteObservation})(${installCommittedRoutePlayback});
    globalThis.__continuousObservation?.abort();
    const observation = new AbortController();
    globalThis.__continuousObservation = observation;
    for (const key of [
      '__defeat', '__enemyEscape', '__battleEvidence', '__innVictory', '__teachingFilm',
      '__bossForeground', '__bossMusicFade', '__bossDrop', '__bossSettlement',
      '__bossNarration', '__bossReforgeNarration', '__battleGameRandom', '__battleGameTerminal',
      '__battleGameActionStart', '__battleGameActionComplete', '__e2eWantsNpcPixels',
      '__palacePresentation', '__readErrandStatus', '__islandVerify',
      '__openingTraceGame', '__openingRendered', '__chapterObservationHook'
    ]) globalThis[key] = undefined;
    for (const key of Object.keys(globalThis))
      if (key.startsWith(${prefix})) globalThis[key] = undefined;
    const subscribe = globalThis.addEventListener;
    globalThis.addEventListener = (name, listener, options) => subscribe.call(
      globalThis, name, listener,
      { ...(typeof options === 'boolean' ? { capture: options } : options), signal: observation.signal }
    );
    try {
      ${init}
    } catch (error) {
      observation.abort();
      throw error;
    } finally { globalThis.addEventListener = subscribe; }
    globalThis.__chapterObservationHook = (hook) => globalThis[${prefix} + hook];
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
  const { fragment } = live.report
  const prior = live.previous?.causalRange
  let worldPrior
  const predecessor = nativeWorldPredecessors[fragment]
  if (predecessor && !live.diagnosticStart) {
    assert.equal(live.previous.fragment, predecessor, 'missing native world predecessor')
    assert(Number.isSafeInteger(live.previous.nativeWorldThrough), 'missing prior native world cut')
    worldPrior = { fragment: predecessor, afterOrder: live.previous.nativeWorldThrough }
  }
  if (live.chapterEntry) {
    await page.addInitScript(liveStoryObservation(fragment, options.initScripts ?? []))
  } else if (live.diagnosticStart) {
    assert.equal(live.report.profile, 'continuous-diagnostic', 'chapter cannot start mid-story')
    assert(
      await page.evaluate(
        (fragment) => window.__continuousStoryFragment === fragment && !!window.__liveStoryRoute,
        fragment,
      ),
      'diagnostic recorder must observe the actual checkpoint restore',
    )
  } else {
    await page.evaluate(
      liveStoryObservation(fragment, options.initScripts ?? [], { prior, worldPrior }),
    )
  }
  const bridges = []
  if (worldPrior) bridges.push(['nativeWorldBridge', '__readChapterWorldBridge', 'native-world'])
  if (!live.diagnosticStart && /^00[2-7]$/u.test(fragment))
    bridges.push(['causalBridge', '__readChapterCausalBridge', 'causal'])

  // The old observer's tail was sealed before the driver started. Export it after
  // the new route so a large snapshot cannot consume the next input window.
  async function exportBridges() {
    for (const [field, reader, name] of bridges) {
      const evidence = await readEvidenceArchive(page, reader, { chunkRows: 500 })
      live.report[field] = await writeEvidenceArtifact(
        live.out,
        `${fragment}-${name}-bridge.json`,
        evidence,
      )
    }
  }
  try {
    const parked = live.previous?.frameParkId
    let release
    if (parked) {
      assert.equal(fragment, '006', '005 native frame park must be released into 006')
      release = await page.evaluate(async (id) => {
        if (window.__continuousStoryFragment !== '006' || !window.__liveStoryRoute)
          throw new Error('006 observer must be present before releasing the frame park')
        const media = await window.__localCapture?.releaseChapterBoundary(id)
        return { media, releasedAt: window.__chapterFrameParking.release(id) }
      }, parked)
    }
    if (live.resumeChapter) await live.resumeChapter()
    if (!options.startsAtTitle && !live.chapterEntry)
      await waitLiveRouteObservation(page, live.until)
    if (parked) {
      const native = await live.until(
        () => page.evaluate(() => window.__chapterFrameParking.read()),
        (receipt) => receipt?.firstOrdinary?.frameId > receipt?.epoch?.frameId,
        'first ordinary native frame after release',
      )
      assert.equal(native.park.id, parked, '006 resumed a different frame park')
      assert.equal(native.park.document, document)
      assert.equal(native.releasedAt, release.releasedAt)
    }
    await options.journey({
      ...live,
      newPage: () => assert.fail('a live story driver requested another browser page'),
    })
    if (parked) {
      const native = await page.evaluate(() => window.__chapterFrameParking.read())
      assert(
        native.park.id === parked && native.firstInput?.up && !native.unexpectedInput,
        '006 is missing the first controlled keydown and keyup',
      )
      live.report.frameResume = await writeEvidenceArtifact(live.out, '006-frame-resume.json', {
        native,
        media: release.media,
      })
    }
    assert.equal(
      await page.evaluate(() => performance.timeOrigin),
      live.chapterEntry ? live.report.first.document : document,
      'a live story driver navigated or reloaded the page',
    )
  } catch (error) {
    await exportBridges().catch((archiveError) => {
      live.report.bridgeEvidenceError = String(archiveError)
    })
    throw error
  }
  await exportBridges()
}

export async function recordLiveStory({
  report,
  out,
  point,
  archive,
  diagnosticRestore,
  chapterEntry,
  persist = writeLongEvidenceArtifact,
}) {
  const trace = await archive()
  assert.equal(trace.overflow, false, 'live story recording overflowed')
  assert.deepEqual(trace.errors, [], 'live story recorder reported an error')
  const restoreField = report.engine === 'game' ? 'gameRestores' : 'restoreCommits'
  if (chapterEntry) {
    assert.equal(report.fragment, chapterEntry)
    assert.equal(trace[restoreField].length, 1, 'chapter needs exactly one initial restore')
    assert.equal(trace[report.engine === 'game' ? 'restoreCommits' : 'gameRestores'].length, 0)
  } else if (diagnosticRestore) {
    assert.equal(report.profile, 'continuous-diagnostic', 'same-page runs must not restore')
    assert.equal(restoreField, 'restoreCommits', 'diagnostic receipt is for Reforge')
    const [restore, extra] = trace.restoreCommits
    assert(restore && !extra, 'diagnostic must contain exactly one actual load')
    assert.deepEqual(
      [restore.loadId, restore.order],
      [diagnosticRestore.loadId, diagnosticRestore.order],
    )
    assert(
      trace.inputs.length > 0 && trace.inputs.every(({ order }) => order > restore.order),
      'diagnostic load must precede the recorded route inputs',
    )
  } else {
    assert(
      Array.isArray(trace[restoreField]) && trace[restoreField].length === 0,
      `live story crossed a production persistence entry: ${restoreField}`,
    )
  }
  for (const field of ['saveCaptures', 'saveCompletions']) {
    assert.deepEqual(
      trace[field].length,
      chapterEntry && report.engine === 'game' ? 1 : 0,
      `live story crossed a production persistence entry: ${field}`,
    )
  }
  if (/^00[1-7]$/u.test(report.fragment)) {
    const { causes } = trace
    const first = causes[0]?.chapterCauseOrder
    const last = causes.at(-1)?.chapterCauseOrder
    assert(
      Number.isSafeInteger(first) && first >= 0 && last === first + causes.length - 1,
      'missing native causal interval',
    )
    assert(
      causes.every((event, index) => event.chapterCauseOrder === first + index),
      'causal interval contains a gap',
    )
    report.causalRange = { fragment: report.fragment, first, last }
  }
  if (Object.values(nativeWorldPredecessors).includes(report.fragment)) {
    assert(Number.isSafeInteger(trace.order), 'native world recorder lacks its current order')
    report.nativeWorldThrough = trace.order
  }
  report.endWorld ??= { ...point, controlReturned: true }
  report.contextTraces = [await persist(out, `${report.fragment}-live-trace.json`, trace)]
  report.route.status = 'passed'
}
