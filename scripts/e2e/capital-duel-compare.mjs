import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { duel } from './capital-duel.mjs'
import { linBattle } from './capital-duel-battle.mjs'
import { linCuts, linStage } from './capital-duel-stage.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { confirm, result, runOrder } from './mountain-dialogue.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset } from './story-world-frames.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { compact } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export function duelSource() {
  return sideSource(duel, [
    [18261, 18421, 's118'],
    [18433, 18514, 's117'],
    [18516, 18735, 's117'],
  ])
}
function entrance({ recording, r, story, fresh }, game) {
  const events = recording.events
  const restored = (game ? story.gameRestores : story.restoreCommits).length
  assert.equal(restored, fresh ? 1 : 0)
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    [['s114', 'e2122', [105, 27, 0]]],
  )
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game || !restored ? [] : [true],
  )
  assert.deepEqual(
    events.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    [
      ...restoreMusicEvents(r, 52),
      ['music-stop', 52],
      ['music-start', 34],
      ['music-stop', 34],
      ['music-start', 86],
      ['music-start', 24],
    ].map((x) => [...x, 'running']),
  )
}
function light(q, game, masked, track) {
  assert.equal(dialogueCursorIssue(q, q.marks), null)
  assert(
    (q.lit && !q.fading && !q.backdropBlack) || masked.has(q),
    `unexpected blackout frame ${q.id}`,
  )
  assert(!q.cinematic && !q.effects.dither && !q.effects.shake && !q.effects.wave)
  if (q.black) return
  if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
  else assert.deepEqual(q.effects.tint, [255, 255, 255])
  assert.equal(asset(q.effects.music) ?? 0, track)
}

function script({ r, steps, issue }, source, field, game) {
  const action = 'select the planned action through the native menu'
  const key = game ? 'Space' : 'Enter'
  const manual = []
  for (const k of steps.delivered.keys()) {
    if (k.phase === 'terminal-save') continue
    if (k.phase === 'story-battle') {
      assert(k.reason === action || k.reason === 'confirm a fully presented battle page')
      continue
    }
    assert.deepEqual([k.reason, k.key], [confirm, key])
    manual.push(k.phase)
  }
  assert.deepEqual(manual, [
    ...Array(28).fill('lin-visits'),
    ...Array(15).fill('challenge'),
    ...Array(34).fill('parting'),
  ])
  const inputs = presses(r, steps.delivered, confirm)
  const { groups, commands, locale } = source
  assert.deepEqual([inputs.length, r.pages.length, groups.length], [77, 77, 77])
  const pages = inspectStoryDialogue(
    field,
    r.pages,
    groups,
    commands,
    inputs,
    r.engine,
    locale,
    issue,
  )
  assert.equal(checkTyping(field, groups, inputs, commands, game, [28]).length, 77)
  return pages
}

export function inspectDuel(ctx, source) {
  const { r, rows, reloaded, story, fresh, steps } = ctx
  const game = r.engine === 'game'
  if (!game) for (const t of [story, fresh].filter(Boolean)) verifyWorldCadence(t)
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    fresh ? [20, 1] : [20],
  )
  runOrder(ctx, [
    ['s114', 2122, 15657],
    ['s118', null, 18261, 'legacy-001'],
    ['s117', null, 18433, 'legacy-001'],
    ...(game ? [['s117', null, 18516]] : []),
  ])
  entrance(ctx, game)
  assert.deepEqual(
    compact(rows, (q) => (q.effects.battle ? 'battle' : q.world.scene)),
    ['s114', 's118', 's117', 'battle', 's117'],
  )
  const field = rows.filter((q) => !q.effects.battle)
  const fight = rows.filter((q) => q.effects.battle)
  const { fades, masked } = linCuts(rows, game)
  for (const q of field) {
    const track =
      q.world.scene === 's114' ? 52 : q.world.scene === 's118' ? 0 : q.id < fight[0].id ? 34 : 24
    light(q, game, masked, track)
  }
  for (const q of reloaded ?? []) {
    light(q, game, masked, 24)
    assert(!q.slots.length && !q.marks.length)
  }
  const pages = script(ctx, source, field, game)
  const combat = linBattle(ctx, source, fight)
  const { pose, ...stage } = linStage(ctx, source)
  const state = aftermath(ctx, true, true)
  return result(
    ctx,
    source.spec,
    pages,
    { pose, state, battle: combat.shared },
    { ...stage, fades, battle: { pages: combat.pages, menu: combat.menu } },
    combat.pages.map((p, i) => ({ id: `sword-${i}-${p.ids[0]}`, frame: p.frame })),
  )
}
export const compareDuel = async (g, r) => compareSide(g, r, await duelSource(), inspectDuel)
