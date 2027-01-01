import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { fruitMenu } from './miao-fruit-menu.mjs'
import { existing, solo } from './miao-home-compare.mjs'
import { wildlife } from './miao-wildlife.mjs'
import { notice, runOrder } from './mountain-dialogue.mjs'
import { hasInk } from './story-world-frames.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact, leader } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

function miss(ctx, src) {
  const { r, steps } = ctx
  const runs = runOrder(ctx, r.engine === 'game' ? [['s192', null, 39757]] : [])
  const menu = fruitMenu(ctx, src, runs)
  assert.deepEqual(
    [...steps.delivered.keys()]
      .filter((a) => a.phase !== 'terminal-save')
      .map((a) => [a.phase, a.scene, a.key, a.reason]),
    menu.keys.map((key, i) => [
      'no-target',
      's192',
      key,
      i === menu.keys.length - 1
        ? 'use banana away from both monkeys'
        : 'navigate to 291 in the native use panel',
    ]),
  )
  return menu
}

function inspect(ctx, src) {
  const prior = JSON.parse(ctx.original)
  return inspectScene(ctx, src, {
    lengths: [1],
    ports: [],
    track: 70,
    contacts: [],
    interactions: miss,
    active: (id, row, _pass, i) => existing(i ? ctx.save : prior, src, id, row),
    timedNotices: () => [notice(ctx, src.groups[0])],
    special: (_ctx, _src, views, _actors, [text], menu) => {
      const kit = solo(prior)
      assert.equal(kit.inventory[291], 1)
      for (const result of [ctx.r.before, ctx.r.after, solo(ctx.save)])
        assert.deepEqual(result, kit)
      assert.deepEqual(heroes(ctx.save, kit.party, [0]), heroes(prior, kit.party, [0]))
      const at = compact(ctx.rows, (q) => {
        if (q.id < text.frame || q.id >= text.clear) assert(!hasInk(q))
        return [...partyAt(q, [2])[0], leader(q).frame]
      })
      assert.deepEqual(at, [[1744, 984, 'down', 0]])
      const animals = wildlife(ctx, src, views)
      assert(Object.values(animals[0]).every((x) => !x.takeoverOrder))
      const { emitted } = forestAudio(ctx, src)
      return {
        shared: { kit, at },
        emitted,
        animals,
        menu: { cursor: menu.cursor, frame: menu.frame, draw: menu.draw },
      }
    },
  })
}
export async function compareMiss(spec, game, reforge) {
  const src = await sideSource(spec, [[38780, 38782]])
  assert.equal(src.groups.length, 1)
  assert.deepEqual(
    src.groups[0].rows.map((q) => q.id),
    ['dlg.12538'],
  )
  return compareSide(game, reforge, src, inspect)
}
