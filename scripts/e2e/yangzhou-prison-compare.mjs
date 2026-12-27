import assert from 'node:assert/strict'
import { dirname, resolve } from 'node:path'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { dialogueCursorIssue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { fieldBoundary, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording, restoreMusicEvents } from './suzhou-recording.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { prisonRuns } from './yangzhou-prison-calls.mjs'
import { prisonCast } from './yangzhou-prison-cast.mjs'
import { prisonDialogue } from './yangzhou-prison-dialogue.mjs'
import { prisonState } from './yangzhou-prison-state.mjs'

export async function prisonSource(spec) {
  const thief = spec.fragment.endsWith('-thief')
  assert.equal(spec.fragment, thief ? '080-thief' : '078-yueru')
  const scenes = [...(thief ? ['s081'] : []), 's084', 's088', 's091']
  assert.deepEqual(Object.keys(spec.maps), scenes)
  assert.equal(spec.track, thief ? 31 : 54)
  const segments = spec.visits.map(({ scene, first, last }) => ({
    scene,
    first,
    last,
    initialSlot: first === 15390 ? 'bottom' : 'top',
  }))
  const base = await caveSource(scenes, segments)
  const prompts = sourceDialogueGroups(base.commands, [
    { scene: 's084', first: 14581, last: 14582, initialSlot: 'top' },
    { scene: 's091', first: 15384, last: 15387, initialSlot: 'bottom' },
  ])
  assert.equal(prompts.length, 2)
  const questions = { 14583: prompts[0], 15388: prompts[1] }
  assert.deepEqual(
    prompts.map((p) => p.rows.map((q) => q.id)),
    [['dlg.4933'], ['dlg.5337', 'dlg.5338']],
  )
  const expected = thief
    ? [[5100, 5101], [4935], [4937], [5340], [5342], [5379, 5380], [5381, 5382]]
    : [
        [4931],
        [4935],
        [4937],
        [5344],
        [5346, 5347, 5348],
        [5350],
        [4939],
        [4941],
        [4943, 4944, 4945],
        [4947, 4948],
      ]
  assert.deepEqual(
    base.groups.map((g) => g.rows.map((q) => q.id)),
    expected.map((a) => a.map((n) => `dlg.${n}`)),
  )
  return { ...base, spec, questions, thief }
}

export async function readPrison(file, engine, source, findings) {
  // An automatic confirm is not a page waiting for its own key. Bind the
  // same native movement and control boundary, then prove both scrolls,
  // the complete question and the selected submission in prisonDialogue.
  const path = resolve(file),
    { spec } = source
  const automatic = spec.walks.find((q) => q.id === 'inner-guard')
  assert.equal(automatic.completion.mode, 'dialogue')
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    ...spec,
    verifyWalk: (r, story, fresh) =>
      verifySuzhouWalk(
        r,
        story,
        fresh,
        spec.walks,
        spec.freshStep,
        fieldBoundary(spec.freshStep, spec.freshFacing, automatic),
      ),
  })
  const original = await readEvidenceArtifact(dirname(path), ctx.r.presentation)
  assert.equal(original.binding.status, 'verified')
  ctx.rendered = original.value
  return ctx
}

export function inspectPrison(ctx, source) {
  const { r, story, fresh, steps, rows, reloaded, recording, side } = ctx
  const { spec, commands, thief } = source
  const scenes = Object.keys(spec.maps)
  const game = r.engine === 'game'
  assert(fresh, 'independent prison side route requires reload')
  for (const trace of [story, fresh]) {
    if (!game) verifyWorldCadence(trace)
    assert.deepEqual(
      [trace.final.control, trace.final.routeReady, trace.final.routeDialogue, trace.final.scene],
      [true, true, false, 's091'],
    )
  }
  const lengths = steps.walks.map((v) => v.length)
  assert.deepEqual(lengths, [...(thief ? [45, 95, 53] : [64]), 15, 8, 38, 6, 41, 74, 1])
  const { events } = recording
  assert.equal((game ? story.gameRestores : story.restoreCommits).length, 1)
  assert.deepEqual(
    events.filter((q) => q.kind === 'cave-audio-gesture').map((q) => q.trusted),
    game ? [] : [true],
  )
  assert.deepEqual(
    events.filter((q) => q.kind.startsWith('music-')).map((q) => [q.kind, q.track, q.context]),
    restoreMusicEvents(r, spec.track).map((q) => [...q, 'running']),
  )
  assert(!events.some((q) => q.kind === 'prepared' || q.kind === 'sfx-request'))
  const states = prisonState(ctx, source)
  const runs = prisonRuns(ctx, source)
  const { pages, choices, painted, kit } = prisonDialogue(ctx, source, runs)
  // L13195–13202 nudges the party four times before starting the fade.
  const { fades, masked } = caveTransfers({ commands, game }, painted, scenes, [
    ...(thief ? [[13042, [880, 1336]]] : []),
    [13022, [1744, 1000]],
    [13204, [400, 1608]],
  ])
  const actors = sceneActors(source.scenes)
  const views = [story, fresh].map((trace, i) => {
    const frames = i ? reloaded : painted
    for (const row of frames) {
      assert.equal(dialogueCursorIssue(row, row.marks), null)
      assert(
        (row.lit && !row.fading && !row.backdropBlack) || masked.has(row),
        `blackout ${row.id}`,
      )
      const fx = row.effects
      assert(!row.cinematic && !fx.battle && !fx.dither && !fx.shake && !fx.wave)
      if (i) assert(!row.slots.length && !row.marks.length)
      if (row.black) continue
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, false])
      else assert.deepEqual(fx.tint, [255, 255, 255])
      assert.equal(asset(fx.music), spec.track)
    }
    const parts = windows(
      frames,
      (i ? [spec.end.scene] : scenes).map((q) => [q, 'day']),
    )
    return caveStage(
      { ...source, game, report: r, story: trace, submissions: i ? reloaded : rows },
      trace,
      parts,
      actors,
      (id) => states[id] > 0,
    )
  })
  const { figures, party, stairs, release } = prisonCast(ctx, source, views)
  const witnesses = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...pages.map((q, i) => ({ id: `page-${i}-${q.ids[0]}`, frame: q.frame })),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ]
  const cast = views.map(({ visible, overlays }) => ({ visible, overlays }))
  return {
    shared: {
      steps: lengths,
      states,
      party,
      figures,
      choices,
      kit,
      pages: pages.map((p) => p.ids),
    },
    side: {
      ...side,
      steps: lengths,
      runs,
      choices,
      states,
      kit,
      stairs,
      ...(release && { release }),
      cast,
      figures,
      fades,
      pages,
      witnesses,
      battle: { pages: [] },
    },
  }
}
export async function comparePrison(spec, game, reforge) {
  return compareSuzhouPair(
    spec.fragment,
    game,
    reforge,
    await prisonSource(spec),
    async (file, engine, source, findings) =>
      inspectPrison(await readPrison(file, engine, source, findings), source),
  )
}
