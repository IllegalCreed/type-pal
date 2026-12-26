import assert from 'node:assert/strict'
import { GENERAL_BEATS, GENERAL_STEP, WAKE_GENERAL } from './baihe-general-route.mjs'
import { expectedRetained, inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'
import { checkInteractiveWaits, checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
export function generalWalk(r, story, fresh) {
  const proof = verifySuzhouWalk(
    r,
    story,
    fresh,
    [WAKE_GENERAL],
    GENERAL_STEP,
    fieldBoundary(GENERAL_STEP, 'down'),
  )
  const game = r.engine === 'game'
  assert.deepEqual(
    proof.walks.map((w) => w.length),
    fresh ? [1, 1] : [1],
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  const runs = interactiveRuns(story, game)
  if (game)
    assert.deepEqual(
      runs.map((c) => [c.scene, c.actor, c.ip]),
      [
        ['s065', 1302, 12143],
        ['s065', 1302, 12163],
        ['s066', null, 12166],
        ['s059', null, 12182],
      ],
    )
  else
    assert.deepEqual(
      runs.map((c) => [c.scene, c.author.entity ?? c.author.slot]),
      [
        ['s065', 'e1302'],
        ['s066', 'onEnter'],
        ['s059', 'onEnter'],
      ],
    )
  if (!game)
    checkInteractiveWaits(story, [
      [runs[0], [2, 2, 2, 2, 2, 2, 2]],
      [runs[1], [3]],
      [runs[2], [30, 10, 6, 8, 2, 8, 7, 4, 2, 5, 6, 4]],
    ])
  const confirm = game ? 'Space' : 'Enter'
  const key = (phase, scene, reason = 'confirm the fully drawn story page') => [
    phase,
    scene,
    confirm,
    reason,
  ]
  assert.deepEqual(
    r.actions
      .filter((a) => a.reason && a.phase !== 'restore')
      .map((a) => [a.phase, a.scene, a.key, a.reason]),
    [
      key('general-challenge', 's065'),
      ...Array.from({ length: 7 }, () =>
        key('story-battle', 's065', 'confirm drawn boss settlement'),
      ),
      ...Array.from({ length: 6 }, () => key('pool-landing', 's059')),
      ...(game && fresh
        ? [['terminal-save', 's059', 'F5', 'save the untriggered temple state']]
        : []),
    ],
  )
  return { ...proof, steps: 1 }
}
export function generalPages(ctx, { commands, groups, locale }) {
  const { r, rows } = ctx
  assert.deepEqual(
    expectedRetained(groups, commands),
    Array.from({ length: 7 }, () => []),
  )
  const keys = presses(r, ctx.steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual([keys.length, r.pages.length, r.battlePages], [7, 7, []])
  const worlds = rows.filter((q) => !q.effects.battle)
  const issues = []
  const pages = inspectStoryDialogue(
    worlds,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    (kind, row) => issues.push([kind, row?.id]),
  )
  assert.equal(issues.length, 0, JSON.stringify(issues.slice(0, 8)))
  const first = checkTyping(worlds, groups, keys, commands, r.engine === 'game', [2])
  for (const [i, g] of groups.entries()) {
    const q = worlds.find((w) => w.id === r.pages[i].readyFrame)
    assert.equal(q.world.scene, i === 0 ? 's065' : 's059')
    assert.deepEqual(
      q.slots.map((s) => s.lines),
      [g.rows.map((t) => t.text)],
    )
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= GENERAL_BEATS[i] * 100)
  }
  const fade = worlds.filter((q) => hasInk(q) && q.effects.held)
  assert(fade.length && fade[0].atMs >= keys[1].atMs && fade.at(-1).black)
  const span = fade.at(-1).atMs - fade[0].atMs
  assert(span >= 1100 && span < 1400, 'solo shout must fade with scene')
  return { first, keys, pages }
}
