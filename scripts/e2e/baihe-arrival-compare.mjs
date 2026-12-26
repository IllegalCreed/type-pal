import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { BAIHE_END, BAIHE_ROUTE, BAIHE_STEP, readBaiheStart } from './baihe-arrival-route.mjs'
import { baiheDraws } from './baihe-draws.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { gateSource, inspectGateRecording } from './suzhou-gate-compare.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { pixel } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const read = async (name) => JSON.parse(await readFile(new URL(`../../${name}`, import.meta.url)))
export async function baiheSource() {
  const { commands } = (await read('data/extracted/events/all.json')).segments.find(
    (s) => s.name === 'all',
  )
  const source = { commands, atlas: new Map(), scenes: {}, definitions: {}, terrain: {} }
  for (const id of ['s048', 's049']) {
    const scene = await read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)
    source.scenes[id] = scene
    source.definitions[id] = await read(`projects/pal/content/scenes/${id}.json`)
    source.terrain[scene.mapNum] = await read(`data/extracted/data/tilemap/${scene.mapNum}.json`)
  }
  const portal = source.scenes.s048.eventObjects.find((e) => e.id === 789)
  assert.deepEqual(
    [portal.triggerLabel, portal.triggerMode, portal.x, portal.y, source.scenes.s049.onEnterLabel],
    ['L_9776', 5, 1824, 1504, 'L_11112'],
  )
  assert.deepEqual([commands[11112].opcode, commands[11112].operands[0]], [67, 12])
  return source
}

function verifyWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    BAIHE_ROUTE,
    BAIHE_STEP,
    fieldBoundary(BAIHE_STEP, 'up'),
  )
  assert.deepEqual(
    [...delivered.keys()].map((k) => [k.phase, k.key]),
    game && fresh ? [['terminal-save', 'F5']] : [],
  )
  assert.equal(walks[0].length, 231)
  const last = walks[0].at(-1)
  assert.deepEqual(pixel(last.to, game), [1792, 1504])
  for (const [i, step] of walks[0].entries()) {
    const [x, y] = pixel(step.to, game)
    assert.equal(
      Math.abs(x - 1824) + 2 * Math.abs(y - 1504) < 48,
      i === 230,
      'incorrect portal entry',
    )
  }
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook],
    ),
    game
      ? [
          ['s048', 789, 9776],
          ['s049', null, 11112],
        ]
      : [
          ['s048', 'e789', 'default'],
          ['s049', null, 'default'],
        ],
  )
  assert(last.order < runs[0].order && runs[0].order < runs[1].order)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  return { steps: walks.flat(), walks }
}

function terminal({ r, save, original, story, fresh }) {
  const before = JSON.parse(original)
  const { gs, world } = save
  const game = r.engine === 'game'
  assert.deepEqual(stock(save), stock(before))
  const money = game ? gs.dwCash : world.money
  assert.equal(money, game ? before.gs.dwCash : before.world.money)
  assert.equal(money, 4118)
  if (game) {
    assert.deepEqual(
      [gs.wNumScene, gs.wNumMusic, gs.nightPalette, gs.partyMembers, gs.sceneLoading],
      [50, 12, false, [0, 2], false],
    )
    assert.deepEqual(gs.party, { x: 576, y: 1632, facing: 'up' })
    assert.deepEqual(gs.camera, { x: 416, y: 1520 })
    assert.deepEqual(
      gs.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 576 - 16 * i, y: 1632 + 8 * i, dir: 'up' })),
    )
    for (const key of [
      'Exp',
      'inventory',
      'PlayerRolesRuntime',
      'rgPoisonStatus',
      'rgPlayerStatus',
    ])
      assert.deepEqual(gs[key], before.gs[key], key)
    for (const id of [671, 687, 696, 757, 760, 790, 791, 792, 793, 794])
      assert.deepEqual(gs.allEventObjects[id], before.gs.allEventObjects[id])
    assert.equal(gs.allEventObjects[696].triggerResume.ip, 9313)
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's049',
      pos: { col: 120, row: 84, height: 0 },
      facing: 'up',
    })
    assert.deepEqual(save.formation, {
      trail: Array.from({ length: 6 }, (_, i) => ({
        pos: { col: 120, row: 84 + i, height: 0 },
        dir: 'up',
        ...(!i && { formationSeed: true }),
      })),
      frozen: [],
    })
    assert.deepEqual(
      [world.ambience, world.audio.currentMusic, world.party.map((p) => p.id)],
      ['day', 'music.pal.012', ['li-xiaoyao', 'lin-yueru']],
    )
    for (const key of ['party', 'reserve', 'inventory', 'learnedSkills', 'skillUseCounts'])
      assert.deepEqual(world[key], before.world[key], key)
    for (const scene of ['s041', 's042', 's043', 's047']) {
      assert.deepEqual(
        world.script.behaviors.entities[scene],
        before.world.script.behaviors.entities[scene],
      )
      assert.deepEqual(world.script.entityState[scene], before.world.script.entityState[scene])
    }
    assert.equal(world.script.behaviors.entities.s043.e696.trigger.cursor.at.stage, 'legacy-003')
    assert.deepEqual(world.script.entityState.s048, before.world.script.entityState.s048)
  }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    assert(final.control && final.routeReady && !final.routeDialogue)
    assert.deepEqual([final.scene, final.money], ['s049', money])
  }
  return { money, items: stock(save), position: BAIHE_END }
}

export async function inspectBaihe(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment: '037',
    entry: 'baihe-arrival',
    traceConfig: 'scripts/e2e/baihe-arrival.config.mts',
    start: GATE_END,
    end: BAIHE_END,
    startEvent: 'forest-farewell-control',
    endEvent: 'baihe-village-control',
    freshStep: BAIHE_STEP,
    freshFacing: 'up',
    maps: { s048: 'map-045', s049: 'map-046' },
    readStart: readBaiheStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk,
  })
  const { r, side, steps, story, fresh } = ctx
  if (r.predecessor?.rebuilt) {
    const parent = await inspectGateRecording(
      r.predecessor.report,
      engine,
      await gateSource(),
      findings,
    )
    assert.equal(parent.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const state = terminal(ctx)
  const { shared, ...visual } = baiheDraws(ctx, source)
  return {
    shared: { state, ...shared },
    side: { ...side, ...visual, state, steps: steps.steps, battle: { pages: [] }, pages: [] },
  }
}
export async function compareBaiheArrival(game, reforge) {
  return compareSuzhouPair('037', game, reforge, await baiheSource(), inspectBaihe)
}
