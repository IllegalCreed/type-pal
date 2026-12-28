import assert from 'node:assert/strict'
import { compareSide } from './baihe-side-evidence.mjs'
import { fieldSounds } from './mountain-audio.mjs'
import {
  formation,
  objectState,
  plainPages,
  releasedStride,
  result,
  runOrder,
} from './mountain-dialogue.mjs'
import { toadFiles, toadRoles, toadRoster, toadSource } from './mountain-toad-battle.mjs'
import { rewardEvidence } from './story-reward-compare.mjs'
import { asset, compact, sprite } from './story-world-frames.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { readyForToad } from './yangzhou-cave-compare.mjs'
import { toad } from './yangzhou-toad.mjs'

const rewardSpec = {
  id: 'toad',
  roles: toadRoles,
  indices: [0, 2],
  contact: ['s103', 'e1908', [85, 28, 0]],
  roster: toadRoster,
  files: toadFiles,
  script: 21515,
  team: 36,
  field: 36,
  music: 45,
  continuation: 21550,
  cash: 3400,
  exp: 1480,
  dropSlot: 1,
  pages: 7,
}
function inspect(ctx, source) {
  const { r, recording, rows, save } = ctx
  readyForToad(JSON.parse(ctx.original))
  runOrder(ctx, [
    ['s103', 1908, 21515, 'legacy-001'],
    ...(r.engine === 'game' ? [['s103', 1908, 21550]] : []),
  ])
  const { note, state, witnesses, cast } = rewardEvidence(ctx, source, rewardSpec)
  const field = rows.slice(
    0,
    rows.findIndex((q) => q.effects.battle),
  )
  const pages = plainPages(ctx, source, field)
  assert.deepEqual([objectState(save, 's103', 1908, 1), objectState(save, 's103', 1909, 0)], [0, 2])
  for (let n = 1910; n <= 1917; n++) assert.equal(objectState(save, 's103', n, 0), 2)
  assert.deepEqual(
    [sprite(rows.at(-1), 'e1908'), sprite(rows.at(-1), 'e1909')?.frame],
    [undefined, 1],
  )
  const turn = compact(
    field.flatMap((q) => (q.lit && sprite(q, 'e1908') ? [sprite(q, 'e1908').frame] : [])),
  )
  assert(turn.includes(0) && turn.includes(9))
  const score = recording.events.filter((e) => e.kind.startsWith('music-'))
  const music = score.map((q) => [q.kind, q.track])
  assert(score.every((q) => q.context === 'running'))
  assert.deepEqual(music, [
    ...restoreMusicEvents(r, 36),
    ['music-stop', 36],
    ['music-start', 45],
    ['music-start', 2],
    ['music-start', 82],
  ])
  assert.equal(asset(rows.at(-1).effects.music), 82)
  const ambient = fieldSounds(ctx, source, [269, 181])
  const path = formation(ctx, toad, { track: null })
  return result(
    ctx,
    toad,
    pages,
    { formation: path, turn, cast, state, music: music.slice(restoreMusicEvents(r, 36).length) },
    { state, music, ambient, battle: { pages: [], cast, note: note.text } },
    witnesses,
  )
}
export async function compareToad(g, r) {
  return compareSide(
    g,
    r,
    await toadSource({ ...toad, projectEntryFrames: releasedStride }),
    inspect,
  )
}
