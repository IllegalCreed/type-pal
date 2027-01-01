import assert from 'node:assert/strict'
import { encounterFiles, encounterObserver } from './capital-encounter.mjs'
import { cliffs, road } from './miao-peach-road.mjs'
import { approach } from './miao-peach-village.mjs'
import { playStoryBattle } from './story-battle-playback.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { enemyImage } from './tower-fights.mjs'
import { point } from './yangzhou-visits.mjs'

export const empty = [182, 2983, 2992, 17]
const parting = point('s182', 113, 48, 'down')
export const taoist = {
  ...road(
    approach,
    'miao-peach-end',
    '218',
    'wood-taoist',
    56,
    [cliffs, [183, 2993, 3009, 158], empty],
    [['at-cliff', 'L1', [129, 81], 2979, 's181', 'dialogue', parting]],
    parting,
    ['R1', [114, 48], 'right'],
  ),
  actor: 'e2979',
  battleScene: 's181',
  pages: 64,
  worldPages: 65,
  battlePages: 2,
  extraSources: [...encounterFiles, enemyImage(474), enemyImage(512)],
}
const li = 'li-xiaoyao',
  anu = 'anu'

// The first two speeches are turnStart. Let the first six ready actions
// play, including two summons and the timed challenge on the sixth.
// Li keeps the party alive. Two early casts clear the two attendants
// without the possibility of defeating their master before his line.
export function woodCommand({ turn, selectingPlayerId: actorId, snapshot }) {
  const { players, enemies } = snapshot
  assert.deepEqual(
    players.map((p) => p.id),
    [li, anu],
  )
  const active = players.find((p) => p.id === actorId)
  assert(active?.hp > 0 && turn >= 1 && turn <= 10)
  const base = { turn, actorId, targetId: null }
  const weak = players.filter((p) => p.hp > 0 && p.hp < 350).sort((a, b) => a.hp - b.hp)[0]
  if (actorId === anu && (turn === 4 || turn === 5 || turn >= 7) && active.mp >= 1) {
    assert(enemies.some((p) => p.alive))
    return { ...base, kind: 'cast', skillId: '394', targetSide: 'enemy' }
  }
  if (weak && active.mp >= 40 && turn !== 6 && (actorId === li || players[0].hp <= 0))
    return { ...base, kind: 'cast', skillId: '299', targetSide: 'player', targetId: weak.id }
  return { ...base, kind: 'defend' }
}
async function playWood(ctx, plan, requiredOutcome) {
  assert.equal(plan, undefined)
  assert.equal(requiredOutcome, 'victory')
  const { report } = ctx
  assert(report.before.money >= 20000)
  report.woodSelections = []
  return playStoryBattle(
    ctx,
    (live) => {
      const { turn, selectingPlayerId, snapshot } = live
      report.woodSelections.push({ turn, selectingPlayerId, snapshot })
      return woodCommand(live)
    },
    requiredOutcome,
  )
}
// Observe native ready cursors at fighter paints, including the two
// summons. There is no test-only damage or victory request in this fight.
function observeWood(game) {
  const e = globalThis.__battleEvidence
  const draw = e.fighterDrawn
  let prior
  e.fighterDrawn = (fighter, frame) => {
    draw(fighter, frame)
    const state = game ? globalThis.__tpgs?.battleState : globalThis.__rfBattle?.state
    const boss = state?.enemies[1]
    if (!boss || (game ? boss.objectId !== 474 : boss.def.id !== 'enemy-474')) return
    const ready = game ? boss.scriptOnReady : (boss.hookCursors.ready ?? 'initial')
    const summoned = state.enemies.flatMap((foe, slot) => {
      const alive = game
        ? foe?.objectId === 512 && foe.e.health > 0
        : foe?.def?.id === 'enemy-512' && foe.hp > 0
      return alive ? [slot] : []
    })
    const fingerprint = [ready, ...summoned].join('/')
    if (fingerprint === prior) return
    prior = fingerprint
    globalThis.__defeat.event('wood-ready', { turn: state.turn + Number(game), ready, summoned })
  }
}

export async function runWood(spec, args, live) {
  assert.equal(spec, taoist)
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => parting,
    fresh: spec.freshStep,
    maps: [160, 158, 17],
    scenes: Object.keys(spec.maps),
    beats: Array(spec.pages + spec.battlePages).fill(0),
    observation: (engine) =>
      `${encounterObserver(spec, engine)};(${observeWood})(${String(engine === 'game')})`,
    playBattle: playWood,
    async story({ page, engine, report, walk, advance, battle, control }) {
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      assert.deepEqual(report.before.party, [li, anu])
      await walk(spec.walks[0])
      await advance('release-the-elder', 6, 's181')
      await battle()
      await advance('golden-bead', 27, 's181')
      await advance('village-farewell', 17, 's183')
      await advance('find-the-horn', 14, 's182')
      await control(parting)
      report.after = await readTravelKit(page, engine)
      assert.deepEqual([report.pages.length, report.battlePages.length], [64, 2])
      assert.deepEqual(report.after.party, [anu, li])
      assert.deepEqual(report.after.inventory, { ...report.before.inventory, 261: 1, 269: 1 })
    },
  })
}
