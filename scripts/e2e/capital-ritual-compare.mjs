import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { altarBoundary } from './capital-altar-boundary.mjs'
import { manorWaveBoundary } from './capital-garden-boundary.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { requestPages, requestSource } from './capital-return-pages.mjs'
import { ritual } from './capital-ritual.mjs'
import { altarCast, ritualMusic } from './capital-ritual-stage.mjs'
import { sleepEffects } from './capital-sleep-effects.mjs'
import { chamberSteps } from './capital-stairs.mjs'
import { streetCast } from './capital-street-cast.mjs'
import {
  chestCast,
  collectOfferings,
  sleepingCast,
  sleepingRoom,
} from './capital-supplies-compare.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { compact, leader } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const stage = {
  scripts: [
    [20523, 20541, 's100'],
    [20564, 20693, 's115'],
  ],
  scenes: ['s119', 's118', 's114', 's100', 's115'],
  ports: [15649, 15653, 15661, 20538],
  calls: [
    ['s119', 2173, 15648],
    ['s118', null, 19792, 'legacy-002'],
    ['s118', 2162, 15653],
    ['s114', null, 19792, 'legacy-002'],
    ['s114', 2123, 15661],
    ['s100', null, 17886, 'default', 'legacy-002'],
    ['s100', 1838, 20523],
    ['s115', null, 20551, 'legacy-002'],
    ['s115', 2145, 20564],
  ],
  contacts: [
    ['s119', 'e2173', [54, 11, 0]],
    ['s118', 'e2162', [77, 7, 0]],
    ['s114', 'e2123', [128, 26, 0]],
    ['s100', 'e1838', [34, 14, 0]],
    ['s115', 'e2145', [67, -2, 0]],
  ],
  input: [
    ['ask-teacher', 0, 's100', 1838],
    ['offer', 1, 's100'],
    ['ritual', 4, 's115'],
    ['drunk', 9, 's115'],
  ],
  answers: { 20523: { yes: true, items: ['81', '83', '82', '86'] } },
  sounds: [265],
  heldAfter: [1],
  musicChanges: [
    ['music-start', 53],
    ['music-start', 32],
    ['music-start', 64],
    ['music-stop', 64],
    ['music-start', 32],
  ],
}
function projectEntryFrames(head, report, story, source, _pool, tail) {
  return new Map([
    ...manorWaveBoundary(head, report, story),
    ...altarBoundary(tail, report, story, source),
  ])
}
export const ritualSource = () => requestSource({ ...ritual, projectEntryFrames }, stage)

function transfers(opts, rows, scenes, ports) {
  assert.deepEqual(ports[0], [15650, [688, 520]])
  ports[0] = [15650, [656, 552]]
  assert.deepEqual(ports[3], [20539, [320, 384]])
  return caveTransfers(
    { ...opts, entryLanding: new Map([[20539, 20554]]), heldPages: new Set([20539]) },
    rows,
    scenes,
    ports,
  )
}
// Search turns the teacher before L20523. A restored street remains
// facing up until that interaction, including the whole supplies trip.
function teacherTurn({ r, story }, rooms) {
  const id = 'e1838'
  const game = r.engine === 'game'
  const visits = rooms.filter((v) => v[0].pass.scene === 's100')
  assert.equal(visits.length, 1)
  const [street] = visits
  const calls = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      c.scene === 's100' &&
      (game ? c.actor === 1838 : c.occurrence.self?.entity === id),
  )
  const first = calls[0]
  const say = calls.find((c) =>
    game ? c.ip === 20531 : c.occurrence.command.command?.kind === 'dialog',
  )
  assert(first && say)
  const turn = story.events.find(
    (t) =>
      t.scene === 's100' &&
      t.sceneVisit === first.sceneVisit &&
      t.kind === 'actor' &&
      t.id === id &&
      t.before?.facing === 'up' &&
      t.state.facing === 'left',
  )
  assert(turn, 'e1838 did not face the player on Search')
  if (game) {
    assert.equal(first.ip, 20523)
    assert.equal(turn.source, 'commit:tickSceneInput')
    assert(turn.order < first.order)
  } else {
    const commands = calls.slice(0, 2).map((c) => c.occurrence.command.command)
    assert.deepEqual(
      commands.map((q) => [q.kind, q.target.entity, q.frame]),
      [
        ['faceEntityToParty', id, undefined],
        ['setEntityFrame', id, 0],
      ],
    )
    assert(first.order < turn.order && turn.order < calls[2].order)
  }
  let approach = false,
    speaking = false
  for (const v of street) {
    const dir = v.pass.order < turn.order ? 2 : 1
    assert(checkPose(v, game, id, [336, 392], dir, dir))
    if (dir === 2) approach = true
    else assert.deepEqual(leader(v.row).position, [320, 384])
    if (v.row.slots.length) {
      assert.equal(dir, 1, 'teacher turned after the dialogue opened')
      speaking = true
    }
  }
  assert(approach && speaking)
}

export async function inspectRitual(ctx, source) {
  const { runs } = await requestPages(ctx, source)
  const watch = sleepEffects(ctx, source)
  const game = ctx.r.engine === 'game'
  const visible = sleepingRoom(watch)
  const ritualIds = Array.from({ length: 11 }, (_, i) => `e${2136 + i}`)
  return inspectScene(ctx, source, {
    ...stage,
    interactions: () => runs,
    transitions: transfers,
    lengths: [15, 38, 21, 9, ...(ctx.fresh ? [1] : [])],
    track: 32,
    trackAt: ritualMusic(ctx),
    waveAt: watch.waveAt,
    active: (id, ...args) => (ritualIds.includes(id) ? true : visible(id, ...args)),
    special(c, src, views, actors) {
      const stairs = chamberSteps(views[0], false)
      const fixed = fieldCast(views, actors, src, game, new Set([...sleepingCast, ...ritualIds]))
      const residents = capitalResidents(c, src, views, actors)
      const street = streetCast(c, src, views, actors)
      const effects = watch.audit(views, actors)
      chestCast(views, game)
      teacherTurn(c, views[0].rooms)
      const pose = views.flatMap((v) =>
        v.rooms.map((room) =>
          compact(room, (x) => partyAt(x.row, x.row.world.scene === 's115' ? [2] : [2, 7])),
        ),
      )
      for (const q of c.rows)
        if (q.lit) assert.deepEqual(q.world.camera, cameraAt(leader(q).position))
      return {
        shared: { ritual: altarCast(c, src, views), stairs, pose, ...collectOfferings(ctx) },
        fixed,
        residents,
        street,
        effects,
      }
    },
  })
}
export const compareRitual = async (g, r) => compareSide(g, r, await ritualSource(), inspectRitual)
