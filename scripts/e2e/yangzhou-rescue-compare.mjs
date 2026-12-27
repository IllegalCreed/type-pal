import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { repoRoot } from './browser-journey.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { confirm, plainPages, result, runOrder } from './mountain-dialogue.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { asset, cameraAt, foot, hasInk, sprite } from './story-world-frames.mjs'
import { caveStage, caveTransfers } from './suzhou-cave-stage.mjs'
import { blackoutWindows, compact, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { corpses, rescue } from './yangzhou-rescue.mjs'

export async function rescueSource(spec) {
  const visit = spec.visits[0]
  const source = await sideSource(spec, [[visit.first, visit.last, visit.scene]])
  const { commands, definitions, groups } = source
  assert.equal(groups.length, visit.pages)
  const raw = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
  const boat = (await raw('data/extracted/data/scene/111.json')).eventObjects.find(
    (a) => a.id === 2071,
  )
  const ferry = (await raw('projects/pal/content/scenes/s111.json')).entities.find(
    (a) => a.id === 'e2071',
  )
  assert.deepEqual(
    [boat.triggerLabel, commands[17025].opcode, commands[17025].operands, commands[15509].label],
    ['L_15507', 37, [2072, 15509, 0], 'L_15509'],
  )
  const selected = ferry.behaviors.trigger['legacy-001'].flow.stages[0].body[0]
  assert.equal(selected.cue.rows[0].text, `dlg.${commands[15511].messageIndex}`)
  const sequence = definitions.s109.entities.find((a) => a.id === 'e2039').behaviors.trigger.default
    .flow.stages[0].body
  assert.deepEqual(
    sequence.find((a) => a.kind === 'selectEntityBehavior'),
    {
      kind: 'selectEntityBehavior',
      target: { scene: 's111', entity: 'e2071' },
      channel: 'trigger',
      selection: { kind: 'use', value: 'legacy-001' },
    },
  )
  assert.deepEqual(
    [commands[17102].opcode, commands[17102].operands, sequence.at(-1)],
    [117, [3, 1, 0], { kind: 'setParty', members: ['lin-yueru', 'li-xiaoyao'] }],
  )
  assert.deepEqual(
    sequence.filter((a) => a.kind === 'fade').map((a) => [a.dir, a.ms]),
    [
      ['out', 600],
      ['in', 600],
      ['out', 600],
      ['in', 600],
    ],
  )
  return source
}

function contacts(ctx, spec, game) {
  const {
    recording: { events },
    r,
    steps,
  } = ctx
  const [v] = spec.visits
  const of = (kind) => events.filter((e) => e.kind === kind)
  const key = game ? 'Space' : 'Enter'
  const presses = [...steps.delivered.keys()].filter((a) => a.phase !== 'terminal-save')
  assert.deepEqual(
    presses.map((a) => [a.phase, a.key, a.reason]),
    [[spec.walks[1].id, key, `ask e${v.owner}`], ...Array(v.pages).fill([v.id, key, confirm])],
  )
  const triggers = of('scene-route-trigger')
  assert.deepEqual(
    triggers.map((e) => [e.scene, e.owner, e.position]),
    [
      ['s110', 'e2055', [77, 15, 0]],
      ['s109', `e${v.owner}`, [...spec.walks[1].completion.position, 0]],
    ],
  )
  assert(
    steps.delivered.get(presses[0]).atMs <= triggers[1].atMs &&
      triggers[1].atMs < steps.delivered.get(presses[1]).atMs,
  )
  runOrder(ctx, [
    ['s110', 2055, 16381, 'legacy-001'],
    ['s109', null, 21174],
    ['s109', v.owner, v.first],
  ])
  assert.deepEqual(
    [of('prepared'), of('sfx-request'), of('sfx-start'), r.battlePages],
    [[], [], [], []],
  )
  const standalone = r.mode !== 'continuous'
  assert.deepEqual(
    of('cave-audio-gesture').map((e) => e.trusted),
    !game && standalone ? [true] : [],
  )
  const title =
    game && standalone
      ? [
          ['music-start', 4],
          ['music-stop', 4],
        ]
      : []
  assert.deepEqual(
    events.filter((e) => e.kind.startsWith('music-')).map((e) => [e.kind, e.track, e.context]),
    [...title, ['music-start', 36]].map((a) => [...a, 'running']),
  )
}

// The second and third dark intervals change actors on the same map.
// L17023 is a scripted relocation while black, never a committed step.
export function reveal({ rows }, source, game) {
  const cuts = blackoutWindows(rows)
  const complete = source.spec === rescue
  assert.equal(cuts.length, complete ? 3 : 1)
  const doorOnly = complete ? rows.slice(0, cuts[1].from) : rows
  const { masked, fades } = caveTransfers(
    { game, commands: source.commands },
    doorOnly,
    ['s110', 's109'],
    [[16382, foot([77, 15])]],
  )
  for (const [i, { from, firstBlack, end, to }] of cuts.slice(1).entries()) {
    const outMs = rows[firstBlack].atMs - rows[from].atMs
    const inMs = rows[to + 1].atMs - rows[end + 1].atMs
    assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110)
    for (let j = from; j <= to; j++) {
      const q = rows[j],
        leaving = j < firstBlack
      masked.add(q)
      if (q.black) continue
      assert(q.lit || q.effects.held)
      const focus = foot(!i && leaving ? [99, 45] : [99, 44])
      assert.deepEqual(
        [q.world.scene, q.world.camera, q.cast],
        ['s109', cameraAt(focus), rows[leaving ? from - 1 : to + 1].cast],
      )
      if (game) assert.equal(q.effects.paletteFade, leaving ? 'out' : 'in')
      else {
        const old = rows[j - 1].effects.paletteFade
        if (j === from) {
          // L17020 and L17084 retain the confirmed frame before the
          // first fade tick. Require the complete unfaded composite.
          assert.deepEqual([q.effects.held, old, q.effects.paletteFade], [true, 0, 0])
          assert.deepEqual(q.image.luma, rows[j - 1].image.luma)
        } else assert(leaving ? q.effects.paletteFade > old : q.effects.paletteFade < old)
      }
    }
    fades.push({
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: rows[end + 1].id,
      end: rows[to].id,
      outMs,
      inMs,
    })
  }
  return { masked, fades }
}

function inspect(ctx, source) {
  const { r, rows, reloaded, story, fresh } = ctx
  const { spec } = source
  const complete = spec === rescue,
    game = r.engine === 'game'
  contacts(ctx, spec, game)
  const state = aftermath(ctx, false, complete)
  const pages = plainPages(ctx, source, rows, source.groups, { heldAfter: complete ? [1, 13] : [] })
  const { masked, fades } = reveal(ctx, source, game)
  const fields = sceneActors(source.scenes)
  const views = [story, fresh].filter(Boolean).map((trace, i) => {
    if (!game) verifyWorldCadence(trace)
    const frames = i ? reloaded : rows
    for (const q of frames) {
      assert.equal(dialogueCursorIssue(q, q.marks), null)
      assert((q.lit && !q.fading && !q.backdropBlack) || masked.has(q))
      assert(
        !q.cinematic &&
          !q.effects.battle &&
          !q.effects.dither &&
          !q.effects.wave &&
          !q.effects.shake,
      )
      if (i) assert(!hasInk(q))
      if (q.black) continue
      assert.equal(asset(q.effects.music) ?? 0, q.world.scene === 's110' ? 0 : 36)
      if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
      else assert.deepEqual(q.effects.tint, [255, 255, 255])
    }
    const groups = windows(
      frames,
      i
        ? [['s109', 'day']]
        : [
            ['s110', 'day'],
            ['s109', 'day'],
          ],
    )
    return caveStage(
      {
        ...source,
        game,
        report: r,
        submissions: frames,
        beforeReveal: (prior, row) => !same(prior.world.camera, row.world.camera),
      },
      trace,
      groups,
      fields,
      (id, row) => {
        if (row.world.scene === 's110') return ['e2069', 'e2070'].includes(id)
        if (!complete) return
        if (id === 'e2039') return !i && row.id < fades[1].firstLight
        if (id === 'e2040')
          return !i && row.id >= fades[1].firstLight && row.id < fades[2].firstLight
      },
    )
  })
  const paths = views.flatMap((v, i) =>
    v.rooms.map((room) =>
      compact(room, ({ row }) => {
        const led = complete && (i || (row.id > pages.at(-1).frame && sprite(row).asset === 7))
        return [led ? 7 : 2, ...partyAt(row, led ? [7, 2] : [2, 7])]
      }),
    ),
  )
  const outside = views[0].rooms[1]
  const down = actorDraws(outside, 'e2039')
  const awake = actorDraws(outside, 'e2040')
  assert.deepEqual(down, [[848, 1160, 'down', 0]])
  assert.deepEqual(
    awake,
    complete
      ? [
          [848, 1160, 'up', 6],
          [848, 1160, 'right', 9],
        ]
      : [],
  )
  assert.equal(paths[1].at(-1)[0], complete ? 7 : 2)
  if (complete) {
    assert(pages[0].frame < fades[1].from && fades[1].end < pages[1].frame)
    assert(pages[12].frame < fades[2].from && fades[2].end < pages[13].frame)
  }
  return result(
    ctx,
    spec,
    pages,
    { state, paths, down, awake },
    { fades, cast: views.map(({ visible, overlays }) => ({ visible, overlays })) },
    fades.map((f, i) => ({ id: `reveal-${i}`, frame: f.firstLight })),
  )
}
async function compare(spec, g, r) {
  return compareSide(g, r, await rescueSource(spec), inspect)
}
export const compareRescue = (g, r) => compare(rescue, g, r)
export const compareCorpses = (g, r) => compare(corpses, g, r)
