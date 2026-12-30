import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { withEncounterStride } from './encounter-stride.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset } from './story-world-frames.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording, restoreMusicEvents } from './suzhou-recording.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export async function readSide(file, engine, source, findings) {
  const { spec } = source
  const inspect = () =>
    readSuzhouRecording(typeof file === 'string' ? resolve(file) : file, engine, source, findings, {
      ...spec,
      verifyWalk: (r, story, fresh) => {
        const steps = verifySuzhouWalk(
          r,
          story,
          fresh,
          spec.walks,
          spec.freshStep,
          fieldBoundary(spec.freshStep, spec.freshFacing),
        )
        return withEncounterStride(r, story, source, steps)
      },
    })
  if (typeof file !== 'string' || engine !== 'reforge') return inspect()
  // The terminal becomes an input to the offline comparison. A later edit
  // outside this route can change its global digest. Authenticate it against
  // live first, then validate both restores against the actual recorded build.
  const report = resolve(file)
  const { value, sha256 } = await readEvidenceArtifact(dirname(report), { path: basename(report) })
  const { payload } = await readCheckpointInput(
    { report, reportSha256: sha256, sha256: value.checkpoint.sha256 },
    engine,
    spec.fragment,
  )
  const { checkpointSource, openCheckpointProject } = await import('./reforge-checkpoint.mjs')
  const proof = await checkpointSource(payload, await openCheckpointProject())
  if (!proof) return inspect()
  assert(Array.isArray(proof.evidence), 'shared library change requires a new recording')
  for (const scene of proof.originals) {
    assert(!Object.hasOwn(spec.maps, scene.id), `replay scene changed: ${scene.id}`)
    assert(!value.hashes[`projects/pal/content/scenes/${scene.id}.json`])
  }
  return withCheckpointAncestors(inspect, sha256)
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
  const traces = fresh ? [story, fresh] : [story]
  if (!game) for (const trace of traces) verifyWorldCadence(trace)
  const interactions = checks.interactions?.(ctx, source)
  const key = game ? 'Space' : 'Enter'
  if (!checks.interactions)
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
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  for (const trace of traces)
    assert.deepEqual(
      [trace.final.control, trace.final.routeReady, trace.final.routeDialogue, trace.final.scene],
      [true, true, false, spec.end.scene],
    )
  const confirms = presses(r, steps.delivered, 'confirm the fully drawn story page')
  let pages
  if (checks.timedNotices) {
    // A timed notice owns the whole interval. No confirm or dialogue
    // advance may stand in for the expiry or hide an extra submission.
    assert(groups.length && groups.every((q) => q.slot === 'narration'))
    assert.deepEqual([r.pages, confirms, r.battlePages], [[], [], []])
    pages = checks.timedNotices(ctx, source)
    assert.deepEqual(
      pages.map((q) => q.ids),
      groups.map((q) => q.rows.map((v) => v.id)),
    )
  } else {
    assert.deepEqual(
      [r.pages.length, confirms.length, r.battlePages],
      [groups.length, groups.length, []],
    )
    // A question can consume a selection instead of a page confirm. Its
    // dedicated oracle checks the complete stream including the choice.
    // Keep every world draw for the scene, cast and transfer oracles.
    const manual = checks.manualPages ?? rows
    pages = inspectStoryDialogue(
      manual,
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
      assert.equal(
        checkTyping(manual, groups, confirms, commands, game, checks.heldAfter ?? []).length,
        groups.length,
      )
    } catch (error) {
      if (error.code !== 'ERR_ASSERTION') throw error
      issue('dialogue-ink-rejected', null, { reason: error.message })
    }
  }
  const events = recording.events
  const restored = (game ? story.gameRestores : story.restoreCommits).length
  assert.equal(restored, fresh || checks.chapterEntry ? 1 : 0)
  const title = game
    ? [
        ['music-start', 4],
        ['music-stop', 4],
      ]
    : []
  assert(!events.some((e) => e.kind === 'prepared'), 'unexpected battle')
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    checks.contacts,
  )
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game || !restored ? [] : [true],
  )
  assert.deepEqual(
    events.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    [
      ...(restored && !fresh
        ? checks.track === 0
          ? title
          : [...title, ['music-start', checks.track]]
        : restoreMusicEvents(r, checks.track)),
      ...(checks.musicChanges ?? []),
    ].map((pair) => [...pair, 'running']),
  )
  const scenes = checks.scenes ?? Object.keys(spec.maps)
  const ports = checks.ports.map((ip, i) => [
    ip + 1,
    fixedRoutePlan('game', spec.walks[checks.transferLegs?.[i] ?? i]).steps.at(-1).to,
  ])
  const { fades, masked } = (checks.transitions ?? caveTransfers)(
    { game, commands },
    rows,
    scenes,
    ports,
  )
  const sources = sceneActors(source.scenes)
  const dissolves = checks.dissolve?.(ctx, source)
  const views = traces.map((trace, i) => {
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
          (!q.effects.dither || (!i && dissolves?.has(q))) &&
          !q.effects.shake,
      )
      assert.equal(q.effects.wave ?? 0, checks.waveAt?.(q, i) ?? 0, `wave at frame ${q.id}`)
      if (i) assert(!q.slots.length && !q.marks.length)
      if (q.black) continue
      const dark = q.world.ambience === 'night'
      if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, dark])
      else assert.deepEqual(q.effects.tint, dark ? [117, 229, 255] : [255, 255, 255])
      assert.equal(asset(q.effects.music) ?? 0, checks.trackAt?.(q, i) ?? checks.track)
    }
    const parts = windows(
      frames,
      checks.lighting?.[i] ?? (i ? [spec.end.scene] : scenes).map((scene) => [scene, 'day']),
    )
    return caveStage(
      {
        ...source,
        game,
        report: r,
        story: trace,
        submissions: i ? frames : (checks.submissions ?? frames),
        layerChanges: checks.layerChanges,
        partyLayer: checks.partyLayer,
        beforeReveal: checks.beforeReveal,
        cameraOk: source.spec.cameraOk,
      },
      trace,
      parts,
      sources,
      (id, row, pass) => checks.active(id, row, pass, i),
    )
  })
  const { shared, ...details } = checks.special(ctx, source, views, sources, pages, interactions)
  const witnesses = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...pages.map((p, i) => ({ id: `page-${i}-${p.ids[0]}`, frame: p.frame })),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ]
  const cast = views.map(({ visible, overlays }) => ({ visible, overlays }))
  return {
    shared: { ...shared, pages: pages.map((q) => q.ids), steps: checks.lengths },
    side: {
      ...side,
      steps: checks.lengths,
      pages,
      battle: { pages: r.battlePages },
      cast,
      fades,
      witnesses,
      ...details,
    },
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
