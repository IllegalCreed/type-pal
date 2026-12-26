import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { passageStage } from './baihe-passage-draws.mjs'
import {
  PASSAGE_BATTLES,
  PASSAGE_END,
  PASSAGE_SCENES,
  PASSAGE_STEP,
  readPassageStart,
} from './baihe-passage-route.mjs'
import { passageWalk } from './baihe-passage-walk.mjs'
import { repoRoot } from './browser-journey.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { abbotSource, inspectAbbot } from './jade-abbot-compare.mjs'
import { ABBOT_END } from './jade-abbot-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveInputs, caveSource } from './suzhou-cave-compare.mjs'
import { caveGains } from './suzhou-cave-gains.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const rawPaths = ['enemy-objects', 'enemy-teams', 'enemies'].map(
  (name) => `data/extracted/data/${name}.json`,
)
export async function passageSource(visits = PASSAGE_SCENES, dialogue = []) {
  const source = await caveSource(visits, dialogue)
  const [objects, teams, enemies] = await Promise.all(
    rawPaths.map(async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))),
  )
  return { ...source, raw: { objects, teams, enemies } }
}

// Team membership comes from the actual trigger, not the rendered monster.
export function verifyAdmission(source, encounters = PASSAGE_BATTLES.encounters, scripted = []) {
  const { objects, teams, enemies } = source.raw
  for (const [scene, id, ip, team, roster, cash, exp] of encounters) {
    const where = `s0${scene}`
    const caller = source.scenes[where].eventObjects.find((e) => e.id === id)
    const unit = source.definitions[where].entities.find((e) => e.id === `e${id}`)
    let foe = unit.hostile
    if (scripted.includes(id)) {
      assert.equal(foe, undefined)
      const [battle, hide, ...returning] = unit.behaviors.trigger.default.flow.stages[0].body
      assert.equal(battle.kind, 'startBattle')
      assert.deepEqual(hide, {
        kind: 'hideEntity',
        target: { scene: where, entity: unit.id },
        ticks: 800,
      })
      assert.deepEqual(
        returning,
        ['out', 'in'].map((dir) => ({ kind: 'fade', dir, ms: 600 })),
      )
      foe = battle
    }
    const cmd = source.commands[ip]
    assert.deepEqual(
      [caller.triggerLabel, cmd.opcode, cmd.operands, foe.enemyTeamId],
      [`L_${ip}`, 7, [team, 41075, 41073], `team-${team}`],
    )
    const lineup = teams[team].enemyObjectIndexes.filter((i) => i && i !== 65535)
    const members = lineup.map((i) => {
      const enemy = objects.find((e) => e.objectIndex === i)
      assert.deepEqual(
        [enemy.scriptOnTurnStart, enemy.scriptOnBattleEnd, enemy.scriptOnReady],
        [scene === 65 && id === 1308 && team === 83 && i === 436 ? 42836 : 0, 0, 0],
        `scripted enemy ${i}`,
      )
      return enemies.find((e) => e.id === enemy.enemyId)
    })
    assert.deepEqual(
      lineup.map((i, k) => [i, members[k].health]),
      roster,
    )
    assert.deepEqual(
      ['cash', 'exp'].map((key) => members.reduce((n, e) => n + e[key], 0)),
      [cash, exp],
    )
  }
}
function stateAfter(ctx, source) {
  const { original, save, r, story, fresh } = ctx
  const { world, gs } = save,
    start = JSON.parse(original)
  const { notes, ...gains } = caveGains(start, ctx, source, PASSAGE_BATTLES)
  assert.deepEqual(notes, [])
  const down = [
    [54, [927, 929]],
    [61, [1182]],
    [63, [1213, 1217]],
  ]
  if (r.engine === 'game') {
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.wNumMusic,
        gs.wNumBattleField,
        gs.nightPalette,
        gs.partyMembers,
        gs.sceneLoading,
      ],
      [65, 60, 43, false, [0, 1, 2], false],
    )
    assert.deepEqual(gs.party, { x: 416, y: 1840, facing: 'up' })
    assert.deepEqual(gs.camera, { x: 256, y: 1728 })
    for (const [s, ids] of down) {
      const hidden = source.scenes[`s0${s}`].eventObjects.filter(
        (e) => gs.allEventObjects[e.id].sState < 0,
      )
      assert.deepEqual(
        hidden.map((e) => e.id),
        ids,
      )
      for (const id of ids) {
        const a = gs.allEventObjects[id]
        assert(a.sState === -2 && a.sVanishTime > 0 && a.sVanishTime < 800)
      }
    }
    for (const i of [938, 939, 943, 954, 1219])
      assert.deepEqual(gs.allEventObjects[i], start.gs.allEventObjects[i], `other activity ${i}`)
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's064',
      pos: { col: 128, row: 102, height: 0 },
      facing: 'up',
    })
    assert.deepEqual(
      [world.audio.currentMusic, world.ambience, world.party.map((x) => x.id)],
      ['music.pal.060', 'day', PASSAGE_BATTLES.roles],
    )
    for (const [s, ids] of down) {
      const actors = world.entityLifecycles[`s0${s}`]
      assert.deepEqual(
        Object.keys(actors).sort(),
        ids.map((n) => `e${n}`),
      )
      for (const a of Object.values(actors))
        assert(a.phase === 'despawned' && a.remainingTicks > 0 && a.remainingTicks < 800)
    }
    for (const scene of ['s056', 's058'])
      for (const prop of ['entityState', 'entityPos'])
        assert.deepEqual(world.script[prop][scene], start.world.script[prop][scene])
  }
  for (const t of fresh ? [story, fresh] : [story]) {
    const { control, scene, actors, routeReady, routeDialogue } = t.final
    assert.deepEqual(
      [
        control,
        scene,
        routeReady,
        routeDialogue,
        actors.party.facing,
        continuousGrid(actors.party.position, r.engine),
      ],
      [
        true,
        's064',
        true,
        false,
        'up',
        t === story ? PASSAGE_END.position : PASSAGE_STEP.completion.position,
      ],
    )
  }
  return gains
}

export async function inspectPassage(path, engine, source, findings) {
  verifyAdmission(source)
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment: '044',
    entry: 'baihe-passage',
    traceConfig: 'scripts/e2e/baihe-passage.config.mts',
    start: ABBOT_END,
    end: PASSAGE_END,
    startEvent: 'vanished-temple-control',
    endEvent: 'cemetery-entrance-control',
    freshStep: PASSAGE_STEP,
    freshFacing: 'up',
    maps: { s057: 'map-125', s054: 'map-059', s061: 'map-052', s063: 'map-053', s064: 'map-054' },
    readStart: readPassageStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: (r, story, fresh) => passageWalk(r, story, fresh, source),
  })
  const { r, story, fresh, side, steps } = ctx
  for (const name of [
    ...Object.values(caveInputs),
    ...rawPaths,
    'projects/pal/content/shared-scripts.json',
  ])
    assert(r.dependencies.definition.declared.includes(name) && r.hashes[name], name)
  if (r.predecessor?.rebuilt) {
    const prior = await inspectAbbot(r.predecessor.report, engine, await abbotSource(), findings)
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  assert.deepEqual([r.pages, r.battlePages], [[], []])
  const state = stateAfter(ctx, source)
  const { music, ambient, cast, witnesses: world, formation } = passageStage(ctx, source)
  const { encounters, receipts, witnesses } = verifyCaveBattles(ctx, source, {
    ...PASSAGE_BATTLES,
    music: 40,
    ambient,
    allies: [
      [0, 180, 180, 57, 66],
      [1, 234, 170, 56, 63],
      [6, 270, 146, 61, 61],
    ],
  })
  return {
    shared: { state, formation, encounters, music, steps: steps.steps },
    side: {
      ...side,
      steps: steps.steps,
      pages: [],
      cast,
      music,
      state,
      battle: { pages: [], receipts },
      witnesses: [...world, ...witnesses].sort((a, b) => a.frame - b.frame),
    },
  }
}
export async function comparePassage(game, reforge) {
  return compareSuzhouPair('044', game, reforge, await passageSource(), inspectPassage)
}
