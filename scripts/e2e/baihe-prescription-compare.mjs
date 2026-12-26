import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { baiheSource, inspectBaihe } from './baihe-arrival-compare.mjs'
import { BAIHE_END } from './baihe-arrival-route.mjs'
import { prescriptionDraws } from './baihe-prescription-draws.mjs'
import {
  PRESCRIPTION_END,
  PRESCRIPTION_ROUTE,
  PRESCRIPTION_STEP,
  readPrescriptionStart,
} from './baihe-prescription-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { asset } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const maps = { s049: 'map-046', s052: 'map-047', s053: 'map-049' }
const read = async (name) => JSON.parse(await readFile(new URL(`../../${name}`, import.meta.url)))
export async function prescriptionSource() {
  const { commands } = (await read('data/extracted/events/all.json')).segments.find(
    (s) => s.name === 'all',
  )
  const groups = sourceDialogueGroups(commands, [
    { scene: 's053', first: 10085, last: 10144 },
    { scene: 's052', first: 10248, last: 10273 },
    { scene: 's053', first: 10665, last: 10698 },
  ])
  assert.equal(groups.length, 25)
  const source = {
    commands,
    groups,
    atlas: new Map(),
    scenes: {},
    definitions: {},
    terrain: {},
    locale: await read('projects/pal/content/locale.json'),
  }
  for (const id of Object.keys(maps)) {
    const scene = await read(`data/extracted/data/scene/${Number(id.slice(1))}.json`)
    source.scenes[id] = scene
    source.definitions[id] = await read(`projects/pal/content/scenes/${id}.json`)
    source.terrain[scene.mapNum] = await read(`data/extracted/data/tilemap/${scene.mapNum}.json`)
  }
  return source
}

function verifyWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    PRESCRIPTION_ROUTE,
    PRESCRIPTION_STEP,
    fieldBoundary(PRESCRIPTION_STEP, 'right'),
  )
  assert.deepEqual(
    walks.map((w) => w.length),
    [154, 55, 33, 33, 6, ...(fresh ? [1] : [])],
  )
  const confirm = game ? 'Space' : 'Enter'
  const advance = (stage, count) =>
    Array(count).fill([stage, confirm, 'confirm the fully drawn story page'])
  assert.deepEqual(
    [...delivered.keys()].map((k) => [
      k.phase,
      k.key,
      k.phase === 'terminal-save' ? null : k.reason,
    ]),
    [
      ...advance('ask-han', 12),
      ['face-abao', confirm, 'give-abao-the-prescription'],
      ...advance('divide-ingredients', 6),
      ...advance('private-conversation', 7),
      ...(game && fresh ? [['terminal-save', 'F5', null]] : []),
    ],
  )
  const runs = interactiveRuns(story, game)
  const calls = [
    ['s049', 802, 9704],
    ['s052', 885, 9768],
    ['s053', 905, 10081],
    ['s053', 903, 9772],
    ['s052', 897, 10245],
    ['s053', null, 10659],
  ]
  assert.deepEqual(
    runs.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook],
    ),
    game
      ? calls
      : calls.map(([s, id], i) => [s, id ? `e${id}` : null, i < 4 ? 'default' : 'legacy-001']),
  )
  for (const [i, w] of walks.slice(0, 5).entries()) {
    assert(w.at(-1).order < runs[i].order)
    if (i < 4) assert(runs[i].order < walks[i + 1][0].order)
  }
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  return { steps: walks.flat(), walks, delivered, runs }
}

function prescriptionState({ r, story, fresh, original, save }) {
  const game = r.engine === 'game'
  const before = JSON.parse(original)
  const { gs, world } = save
  assert.deepEqual(stock(save), stock(before))
  const money = game ? gs.dwCash : world.money
  assert.equal(money, game ? before.gs.dwCash : before.world.money)
  assert.equal(money, 4118)
  if (game) {
    assert.deepEqual(
      [gs.wNumScene, gs.wNumMusic, gs.nightPalette, gs.partyMembers, gs.sceneLoading],
      [53, 12, false, [0], false],
    )
    assert.deepEqual(gs.party, { x: 896, y: 896, facing: 'right' })
    assert.deepEqual(gs.camera, { x: 736, y: 784 })
    const a = gs.allEventObjects
    assert.deepEqual(
      [
        a[797].sState,
        a[798].sState,
        a[876].triggerLabel,
        a[897].triggerResume.ip,
        a[905].triggerMode,
        a[905].triggerResume.ip,
        a[905].autoLabel,
        a[904].scriptedFrame,
      ],
      [2, 2, 'L_9825', 10281, 2, 10147, 'L_10156', 0],
    )
    assert.equal(a[696].triggerResume.ip, 9313)
    for (const id of [671, 687, 696, 757, 760, 790, 791, 792, 793, 794])
      assert.deepEqual(a[id], before.gs.allEventObjects[id])
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's052',
      pos: { col: 84, row: 28, height: 0 },
      facing: 'right',
    })
    assert.deepEqual(
      [world.ambience, world.audio.currentMusic, world.party.map((p) => p.id)],
      ['day', 'music.pal.012', ['li-xiaoyao']],
    )
    const { behaviors, entityState } = world.script
    const a = behaviors.entities
    const han = a.s053.e905
    assert.deepEqual(
      [
        entityState.s048.e797,
        entityState.s048.e798,
        a.s051.e876.trigger.selection.value,
        a.s052.e897.trigger.cursor.at.stage,
        han.trigger.cursor.at.stage,
        han.auto.selection.value,
      ],
      [2, 2, 'legacy-001', 'phase-002', 'legacy-002', 'legacy-001'],
    )
    assert.equal(a.s043.e696.trigger.cursor.at.stage, 'legacy-003')
    for (const scene of ['s041', 's042', 's043', 's047']) {
      assert.deepEqual(a[scene], before.world.script.behaviors.entities[scene])
      assert.deepEqual(entityState[scene], before.world.script.entityState[scene])
    }
  }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    assert(final.control && final.routeReady && !final.routeDialogue)
    assert.deepEqual([final.scene, final.money], ['s052', money])
  }
  return { money, items: stock(save), position: PRESCRIPTION_END }
}

export async function inspectPrescription(path, engine, source, findings) {
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    fragment: '038',
    entry: 'baihe-prescription',
    traceConfig: 'scripts/e2e/baihe-prescription.config.mts',
    start: BAIHE_END,
    end: PRESCRIPTION_END,
    startEvent: 'baihe-village-control',
    endEvent: 'courtyard-solo-control',
    freshStep: PRESCRIPTION_STEP,
    freshFacing: 'right',
    maps,
    readStart: readPrescriptionStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk,
  })
  const { r, story, fresh, side, steps, recording } = ctx
  if (r.predecessor?.rebuilt) {
    const prior = await inspectBaihe(r.predecessor.report, engine, await baiheSource(), findings)
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  if (engine === 'reforge') {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const state = prescriptionState(ctx)
  const tracks = recording.events.filter(
    (e) => e.kind.startsWith('music-') || e.kind.startsWith('sfx-'),
  )
  const intro =
    engine === 'game'
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : []
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    [...intro, ['music-start', 12]].map((pair) => [...pair, 'running']),
  )
  for (const row of [...ctx.rows, ...ctx.reloaded]) assert.equal(asset(row.effects.music), 12)
  const { shared, ...visual } = prescriptionDraws(ctx, source)
  return {
    shared: { ...shared, state },
    side: { ...side, ...visual, steps: steps.steps, state, tracks, battle: { pages: [] } },
  }
}

export async function compareBaihePrescription(game, reforge) {
  return compareSuzhouPair('038', game, reforge, await prescriptionSource(), inspectPrescription)
}
