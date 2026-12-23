import assert from 'node:assert/strict'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { hasInk, witness } from './story-world-frames.mjs'
import { checkSlotInk, checkTyping } from './suzhou-dialogue-ink.mjs'
import { TOURNAMENT_BEATS } from './suzhou-tournament-route.mjs'

// The final taunt ends by its ~10 timer. It must be fully drawn without
// a cursor, then cleared before sound 213 and the battle command menu.
function timedLine(fight, group, previous, key, game, sound, locale, story, events) {
  const after = fight.filter((row) => row.atMs >= key.atMs)
  const first = after.findIndex((row) => row.slots.length === 1 && row.slots[0].slot === 'top')
  assert(first >= 0)
  for (const row of after.slice(0, first)) if (row.slots.length) checkSlotInk(row, previous, game)
  const end = after.findIndex((row, j) => j > first && !row.slots.length)
  assert(end > first)
  const shown = after.slice(first, end)
  const draws = shown.map(({ atMs, slots }) => ({ scene: group.scene, atMs, slots }))
  const result = compareRenderedDialogue(draws, [group], locale)
  assert.deepEqual(result.findings, [])
  let prior = ''
  for (const row of shown) {
    assert(!row.dialogueWait)
    checkSlotInk(row, [group], game)
    const text = row.slots[0].lines.join('')
    assert(text.startsWith(prior))
    prior = text
  }
  assert.equal(prior, group.rows[0].text)
  const cleared = after[end]
  const final = shown.at(-1)
  assert(final.atMs < sound.atMs)
  // The battle observer in Game runs just after presentation. In Reforge
  // the retained slot lives until the explicit close in the next update.
  // Require the FIRST submission after close to be blank, even if the
  // command menu and the later sound still look right.
  if (game) {
    const paint = events.find(
      (t) => t.kind === 'paint' && t.surface === 'battle' && !t.box && t.atMs > shown[0].atMs,
    )
    assert(
      paint && paint.atMs >= cleared.atMs && paint.atMs < after[end + 1].atMs,
      'wrong Game battle clear frame',
    )
  } else {
    const close = story.causes.find(
      (c) => c.phase === 'dialogue' && c.source === 'close' && c.atMs > shown[0].atMs,
    )
    assert(
      close && final.atMs < close.atMs && close.atMs <= cleared.atMs && close.atMs < sound.atMs,
      'wrong Reforge battle clear frame',
    )
    assert.deepEqual(
      close.beforeSlots.map((s) => s.pageTextIds),
      [['dlg.13213']],
    )
    assert.deepEqual(close.afterSlots, [])
  }
  assert(
    after.slice(end).every((row) => !hasInk(row) && !row.dialogueWait),
    'stale taunt during battle',
  )
  const complete = shown.find((row) => row.slots[0].lines.join('') === prior)
  const holdMs = after[end].atMs - complete.atMs
  // L_41407 includes the ~10 dismissal. Allow for the actual presentation
  // period, but never let the line survive into the following sound hold.
  assert(holdMs >= 90 && holdMs < 200, 'wrong timed taunt hold')
  return {
    ...witness(complete),
    ids: group.rows.map((x) => x.id),
    slot: group.slot,
    ink: complete.marks,
    holdMs,
    clear: after[end].id,
  }
}

export function tournamentDialogue(
  { r, rows, story, issue, steps: { delivered }, recording },
  source,
) {
  const { groups, battle, commands, locale } = source
  const worldKeys = presses(r, delivered, 'confirm the fully drawn story page')
  const fightKeys = presses(r, delivered, 'confirm a fully presented battle page')
  assert.deepEqual(
    [worldKeys.length, groups.length, fightKeys.length, battle.length],
    [92, 92, 5, 6],
  )
  const all = [...worldKeys.slice(0, 35), ...fightKeys, ...worldKeys.slice(35)]
  assert.equal(all.length, TOURNAMENT_BEATS.length)
  for (const [i, key] of all.entries()) {
    assert(!i || all[i - 1].atMs < key.atMs)
    if (r.profile === 'capture')
      assert(key.atMs >= r.markers.start.atMs + TOURNAMENT_BEATS[i] * 100)
  }
  const world = rows.filter((row) => !row.effects.battle)
  const fight = rows.filter((row) => row.effects.battle)
  const menu = recording.events.find((e) => e.kind === 'command-menu-drawn')
  const sound = recording.events.find((e) => e.kind === 'sfx-start' && e.asset === 213)
  const firstMenu = bindBattleMenu(menu, fight).frame
  assert(
    fight.every((f) => !f.effects.battleEntry || !hasInk(f)),
    'field dialogue leaked into fight',
  )
  assert(
    fight.every((f) => f.id < firstMenu.id || !hasInk(f)),
    'speech over battle commands',
  )
  const before = fight.filter((f) => f.atMs < fightKeys.at(-1).atMs)
  const pages = inspectStoryDialogue(
    world,
    r.pages,
    groups,
    commands,
    worldKeys,
    r.engine,
    locale,
    issue,
  )
  const opener = inspectStoryDialogue(
    before,
    r.battlePages,
    battle.slice(0, 5),
    commands,
    fightKeys,
    r.engine,
    locale,
    issue,
  )
  const game = r.engine === 'game'
  checkTyping(world, groups, worldKeys, commands, game, [48, 90])
  checkTyping(before, battle.slice(0, 5), fightKeys, commands, game, [])
  opener.push(
    timedLine(
      fight,
      battle[5],
      battle.slice(3, 5),
      fightKeys[4],
      game,
      sound,
      locale,
      story,
      recording.events,
    ),
  )
  return { pages, opener }
}
