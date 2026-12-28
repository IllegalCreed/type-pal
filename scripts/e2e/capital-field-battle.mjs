import assert from 'node:assert/strict'
import { forestHealing } from './mountain-aftermath.mjs'
import { confirm, money } from './mountain-dialogue.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export function checkContact({ recording, r, story, fresh }, contacts, music) {
  const events = recording.events
  const game = r.engine === 'game'
  if (!game) for (const t of [story, fresh].filter(Boolean)) verifyWorldCadence(t)
  const restored = (game ? story.gameRestores : story.restoreCommits).length
  assert.equal(restored, fresh ? 1 : 0)
  assert.deepEqual(
    events
      .filter((t) => t.kind === 'scene-route-trigger')
      .map((t) => [t.scene, t.owner, t.position]),
    contacts,
  )
  assert.deepEqual(
    events.filter((t) => t.kind === 'cave-audio-gesture').map((t) => t.trusted),
    game || !restored ? [] : [true],
  )
  assert.deepEqual(
    events.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    [...restoreMusicEvents(r, r.fragment === '120' ? 36 : 32), ...music].map((a) => [
      ...a,
      'running',
    ]),
  )
}
export function lines(ctx, source, field, phases, holds = []) {
  const { r, steps, issue } = ctx
  const events = [...steps.delivered].filter(
    ([k]) => !['terminal-save', 'story-battle'].includes(k.phase),
  )
  const key = r.engine === 'game' ? 'Space' : 'Enter'
  assert.deepEqual(
    events.map(([a, d]) => [a.phase, a.reason, a.key, d.key]),
    phases.map((p) => [p, confirm, key, key]),
  )
  assert.deepEqual(
    r.pages.map((a) => a.id),
    phases,
  )
  const keys = presses(r, steps.delivered, confirm)
  const { groups, commands, locale } = source
  assert.equal(groups.length, phases.length)
  const pages = inspectStoryDialogue(
    field,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  assert.equal(
    checkTyping(field, groups, keys, commands, r.engine === 'game', holds).length,
    phases.length,
  )
  return pages
}
export function noRewards({ r, original, save, story, fresh }, garden) {
  const before = JSON.parse(original)
  const roles = ['li-xiaoyao', 'lin-yueru']
  const read = (w, kit, formation) => {
    assert.deepEqual(kit.party, formation)
    assert.deepEqual(stock(w), stock(before))
    assert.equal(kit.money, money(w))
    assert.deepEqual(kit.inventory, Object.fromEntries(stock(w).map((t) => [t.itemId, t.count])))
    const players = heroes(
      w,
      formation,
      formation.map((id) => (id === roles[0] ? 0 : 2)),
    )
    const li = players.find((p) => p.id === roles[0])
    assert.deepEqual(kit.skills, li.known.toSorted())
    assert.equal(kit.weapon, li.equipment.weapon)
    return players
  }
  const start = read(before, r.before, garden ? roles.slice(0, 1) : roles.toReversed())
  const team = read(save, r.after, garden ? roles.toReversed() : roles)
  const ordered = garden ? team.toReversed() : team
  assert.deepEqual(ordered.slice(0, start.length), garden ? start : start.toReversed())
  for (const t of [story, fresh].filter(Boolean))
    assert.deepEqual(
      [t.final.control, t.final.routeReady, t.final.routeDialogue, t.final.money],
      [true, true, false, money(save)],
    )
  return { team: forestHealing(ordered, r.engine), kit: r.after }
}
