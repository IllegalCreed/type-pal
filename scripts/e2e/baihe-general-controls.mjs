import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { verifyBossVictory } from './baihe-boss-compare.mjs'
import {
  generalSource,
  inspectGeneralEvidence,
  readGeneralRecording,
  rewardPaints,
} from './baihe-general-compare.mjs'
import { checkGeneralFilm } from './baihe-general-film.mjs'
import { generalPages } from './baihe-general-pages.mjs'
import { generalStage } from './baihe-general-stage.mjs'
import { sprite } from './story-world-frames.mjs'
import { withCheckpointAncestors } from './suzhou-releases.mjs'

const findings = [],
  results = []
const source = await generalSource()
const load = (engine, i) => readGeneralRecording(process.argv[i], engine, source, findings)
const pair = [await load('game', 2), await withCheckpointAncestors(() => load('reforge', 3))]
const clean = pair.map((ctx) => inspectGeneralEvidence(ctx, source))
assert.deepEqual(findings, [])
assert.deepEqual(clean[0].shared, clean[1].shared)
for (const [i, ctx] of pair.entries()) {
  const { r, rows, film, inspected, reloaded } = ctx
  const deny = (name, check) => {
    let diagnostic
    try {
      check()
    } catch (err) {
      if (err.code !== 'ERR_ASSERTION') throw err
      diagnostic = err.message.slice(0, 130)
    }
    assert(diagnostic, `${r.engine} accepted ${name}`)
    results.push({ engine: r.engine, name, diagnostic })
  }
  // The input graph can be frozen or interned. Change only the requested
  // submitted picture, never a shared sprite, effects or command object.
  const replace = (set, row, diff) => set.with(set.indexOf(row), { ...row, ...diff })
  const scene = (row, diff) => () =>
    generalStage({ ...ctx, rows: replace(rows, row, diff) }, source)
  const pose = (row, id, diff) => ({ cast: replace(row.cast, sprite(row, id), diff) })
  const rerun = (frames, tape = film.tape) => {
    const actual = checkGeneralFilm(r, { film: tape }, frames)
    assert(same(actual.frameHashes, clean[1 - i].shared.frameHashes), 'different decoded paint')
  }
  const first = rows.find((q) => q.world?.scene === 's066')
  const pool = rows.find((q) => q.world?.scene === 's059' && q.lit)
  const head = inspected.find((q) => q.id === film.first)
  const cue = rows.find((q) => q.slots.some((slot) => slot.lines.some(Boolean)))
  assert(cue)
  if (r.engine === 'reforge') {
    deny('omitted last world beat reverses the film', () =>
      rerun(
        replace(inspected, head, {
          effects: { ...head.effects, fieldMotion: { ...head.effects.fieldMotion, shift: 4 } },
        }),
      ),
    )
  }
  const tail = inspected.find((q) => q.id === film.last + 1)
  deny(
    'double offset before collapse',
    scene(first, {
      effects: { ...first.effects, fieldMotion: { ...first.effects.fieldMotion, shift: 0 } },
    }),
  )
  deny(
    'static stand-in',
    scene(first, pose(first, 'e1336', { frame: sprite(first, 'e1336').frame + 1 })),
  )
  deny('stale battle room', () =>
    rewardPaints({
      ...ctx,
      rows: rows.toSpliced(rows.indexOf(first), 0, {
        ...first,
        world: { ...first.world, scene: 's065' },
      }),
    }),
  )
  deny('dialogue left on boss', () =>
    rewardPaints({
      ...ctx,
      rows: replace(
        rows,
        rows.find((q) => q.effects.battle),
        { slots: cue.slots, marks: cue.marks },
      ),
    }),
  )
  deny('ring decoder repeated frame', () =>
    rerun(inspected, { ...film.tape, paints: film.tape.paints.with(1, film.tape.paints[0]) }),
  )
  const luma = Buffer.from(head.image.luma)
  luma[0] ^= 1
  deny('changed first decoded pixel', () =>
    rerun(replace(inspected, head, { image: { ...head.image, luma } })),
  )
  deny('world flash at last frame', () =>
    rerun(replace(inspected, tail, { ...first, id: tail.id, atMs: tail.atMs })),
  )
  deny('wrong first landing camera', scene(pool, { world: { ...pool.world, camera: [320, 176] } }))
  deny('wrong solo sprite', scene(pool, pose(pool, 'party', { asset: 2 })))
  const page = rows.find((q) => q.id === r.pages[1].readyFrame)
  deny('unacknowledged shout', () =>
    generalPages({ ...ctx, rows: replace(rows, page, { slots: [], marks: [] }) }, source),
  )
  deny('late battle victory', () =>
    verifyBossVictory(
      {
        ...ctx,
        r: {
          ...r,
          battle: { ...r.battle, victory: { ...r.battle.victory, requests: [true, true] } },
        },
      },
      26,
      source,
    ),
  )
  deny('fresh wrong music', () =>
    generalStage(
      {
        ...ctx,
        reloaded: replace(reloaded, reloaded[0], {
          effects: { ...reloaded[0].effects, music: r.engine === 'game' ? 78 : 'music.pal.078' },
        }),
      },
      source,
    ),
  )
  assert.deepEqual(inspectGeneralEvidence(ctx, source), clean[i])
}
console.log(JSON.stringify({ status: 'passed', results }))
