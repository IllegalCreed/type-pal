import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset } from './story-world-frames.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export async function readSide(file, engine, source, findings) {
  const { spec } = source
  return readSuzhouRecording(resolve(file), engine, source, findings, {
    ...spec,
    verifyWalk: (r, story, fresh) =>
      verifySuzhouWalk(
        r,
        story,
        fresh,
        spec.walks,
        spec.freshStep,
        fieldBoundary(spec.freshStep, spec.freshFacing),
      ),
  })
}
export async function sideSource(spec, segments) {
  const fields = segments.map(([first, last, scene = spec.end.scene]) => ({
    scene,
    first,
    last,
    initialSlot: 'top',
  }))
  return { ...(await caveSource(Object.keys(spec.maps), fields)), spec }
}
export function inspectScene(ctx, source, checks) {
  const { r, story, fresh, steps, recording, rows, reloaded, side, issue } = ctx
  const { spec, groups, commands, locale } = source
  const game = r.engine === 'game'
  if (!game) for (const trace of [story, fresh]) verifyWorldCadence(trace)
  const key = game ? 'Space' : 'Enter'
  assert.deepEqual(
    [...steps.delivered.keys()]
      .map((x) => [x.phase, x.key, x.reason])
      .filter((x) => x[0] !== 'terminal-save'),
    checks.inputs.map(([p, q]) => [p, key, q]),
  )
  assert.deepEqual(
    steps.walks.map((v) => v.length),
    checks.lengths,
  )
  assert.deepEqual(interactiveRuns(fresh, game), [])
  for (const trace of [story, fresh])
    assert.deepEqual(
      [trace.final.control, trace.final.routeReady, trace.final.routeDialogue, trace.final.scene],
      [true, true, false, spec.end.scene],
    )
  const confirms = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual(
    [r.pages.length, confirms.length, r.battlePages],
    [groups.length, groups.length, []],
  )
  const pages = inspectStoryDialogue(
    rows,
    r.pages,
    groups,
    commands,
    confirms,
    r.engine,
    locale,
    issue,
  )
  // Retain the hard rejection and inspect the independent actor channels too.
  try {
    assert.equal(checkTyping(rows, groups, confirms, commands, game, []).length, groups.length)
  } catch (error) {
    if (error.code !== 'ERR_ASSERTION') throw error
    issue('dialogue-ink-rejected', null, { reason: error.message })
  }
  const events = recording.events
  assert(!events.some((e) => e.kind === 'prepared'), 'unexpected battle')
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    checks.contacts,
  )
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game ? [] : [true],
  )
  assert.deepEqual(
    events.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    (game ? [4, -4, checks.track] : [checks.track]).map((t) => [
      t < 0 ? 'music-stop' : 'music-start',
      Math.abs(t),
      'running',
    ]),
  )
  const scenes = checks.scenes ?? Object.keys(spec.maps)
  const ports = checks.ports.map((ip, i) => [
    ip + 1,
    fixedRoutePlan('game', spec.walks[checks.transferLegs?.[i] ?? i]).steps.at(-1).to,
  ])
  const { fades, masked } = caveTransfers({ game, commands }, rows, scenes, ports)
  const sources = sceneActors(source.scenes)
  const views = [story, fresh].map((trace, i) => {
    const frames = i ? reloaded : rows
    for (const q of frames) {
      assert.equal(dialogueCursorIssue(q, q.marks), null)
      assert(
        (q.lit && !q.fading && !q.backdropBlack) || masked.has(q),
        `unexpected blackout frame ${q.id}`,
      )
      assert(
        !q.cinematic &&
          !q.effects.battle &&
          !q.effects.dither &&
          !q.effects.shake &&
          !q.effects.wave,
      )
      if (i) assert(!q.slots.length && !q.marks.length)
      if (q.black) continue
      if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
      else assert.deepEqual(q.effects.tint, [255, 255, 255])
      assert.equal(asset(q.effects.music), checks.track)
    }
    const parts = windows(
      frames,
      (i ? [spec.end.scene] : scenes).map((scene) => [scene, 'day']),
    )
    return caveStage(
      { ...source, game, report: r, story: trace },
      trace,
      parts,
      sources,
      (id, row, pass) => checks.active(id, row, pass, i),
    )
  })
  const { shared, ...details } = checks.special(ctx, source, views, sources, pages)
  const witnesses = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...pages.map((p, i) => ({ id: `page-${i}-${p.ids[0]}`, frame: p.frame })),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ]
  const cast = views.map(({ visible, overlays }) => ({ visible, overlays }))
  return {
    shared: { ...shared, pages: pages.map((q) => q.ids), steps: checks.lengths },
    side: { ...side, steps: checks.lengths, pages, cast, fades, witnesses, ...details },
  }
}
export function compareSide(game, reforge, source, inspect) {
  return compareSuzhouPair(
    source.spec.fragment,
    game,
    reforge,
    source,
    async (path, engine, src, findings) =>
      inspect(await readSide(path, engine, src, findings), src),
  )
}
