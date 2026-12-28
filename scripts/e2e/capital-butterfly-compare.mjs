import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { altarBoundary } from './capital-altar-boundary.mjs'
import { butterfly } from './capital-butterfly.mjs'
import { butterflyBattle } from './capital-butterfly-battle.mjs'
import { checkContact, lines, noRewards } from './capital-field-battle.mjs'
import { butterflyCamera, butterflyStage } from './capital-flight.mjs'
import { gardenBoundary } from './capital-garden-boundary.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { objectState, result, runOrder } from './mountain-dialogue.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { compact } from './suzhou-world-draws.mjs'

const scenes = ['s115', 's116', 's108']
function projectEntryFrames(head, report, story, source, _pool, tail) {
  return new Map([
    ...altarBoundary(head, report, story, source),
    ...gardenBoundary(tail, report, story, source),
  ])
}
export const butterflySource = () =>
  sideSource({ ...butterfly, projectEntryFrames, cameraOk: butterflyCamera }, [
    [20784, 20852, 's108'],
  ])
export function inspectButterfly(ctx, source) {
  const { r, rows, reloaded, fresh, steps } = ctx
  const game = r.engine === 'game'
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    [60, 82, 47, ...(fresh ? [1] : [])],
  )
  runOrder(ctx, [
    ['s115', 2134, 15631],
    ['s116', null, 20697, 'legacy-002'],
    ['s116', 2148, 15623],
    ['s108', null, 20697, 'legacy-002'],
    ['s108', 2009, 20784],
    ...(game ? [['s108', 2009, 20853]] : []),
  ])
  checkContact(
    ctx,
    [
      ['s115', 'e2134', [53, 39, 0]],
      ['s116', 'e2148', [109, 70, 0]],
      ['s108', 'e2009', [114, 71, 0]],
    ],
    [
      ['music-stop', 32],
      ['music-start', 48],
      ['music-start', 32],
    ],
  )
  assert.deepEqual(
    compact(rows, (q) => (q.effects.battle ? 'battle' : q.world.scene)),
    [...scenes, 'battle', 's108'],
  )
  const fight = rows.filter((q) => q.effects.battle)
  const field = rows.filter((q) => !q.effects.battle)
  const { fades, masked } = caveTransfers(
    { game, commands: source.commands },
    rows,
    scenes,
    [15632, 15624].map((ip, i) => [ip, fixedRoutePlan('game', butterfly.walks[i]).steps.at(-1).to]),
  )
  for (const q of [...field, ...(reloaded ?? [])]) {
    assert.equal(dialogueCursorIssue(q, q.marks), null)
    assert((q.lit && !q.fading && !q.backdropBlack) || masked.has(q), `unplanned blackout ${q.id}`)
    assert(!q.cinematic && !q.effects.dither && !q.effects.shake && !q.effects.wave)
    if (q.black) continue
    assert.equal(asset(q.effects.music), 32)
    if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
    else assert.deepEqual(q.effects.tint, [255, 255, 255])
  }
  for (const q of reloaded ?? []) assert(!q.slots.length && !q.marks.length)
  const pages = lines(ctx, source, field, Array(10).fill('mistaken-identity'))
  const battle = butterflyBattle(ctx, source, fight)
  const stage = butterflyStage(ctx, source, fight)
  const save = noRewards(ctx, true)
  const flags = [
    [108, 2009],
    [108, 2010],
    [108, 2011],
    ...Array.from({ length: 10 }, (_, i) => [115, 2136 + i]),
    [117, 2156],
    [117, 2157],
    [117, 2158],
    [117, 2159],
  ].map(([s, n]) => {
    const id = `s${s}`
    const initial =
      s === 117
        ? n === 2159
          ? 0
          : 2
        : source.scenes[id].eventObjects.find((e) => e.id === n).sState
    const after = objectState(ctx.save, id, n, initial)
    assert.equal(after, n === 2159 ? 1 : 0, `ending e${n}`)
    return [n, after]
  })
  return result(
    ctx,
    source.spec,
    pages,
    { pose: stage.pose, flags, save, battle: battle.shared },
    {
      ...stage.detail,
      fades,
      battle: { pages: battle.pages, menu: battle.menu, idle: battle.menus },
    },
    battle.pages.map((p, i) => ({ id: `plea-${i}-${p.ids[0]}`, frame: p.frame })),
  )
}
export const compareButterfly = async (g, r) =>
  compareSide(g, r, await butterflySource(), inspectButterfly)
