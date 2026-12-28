import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { exchangeInputs } from './capital-exchange-inputs.mjs'
import { exchangePages } from './capital-exchange-pages.mjs'
import { exchangeState } from './capital-exchange-state.mjs'
import { estateWalk, hallParty, hallTransfers } from './capital-hall.mjs'
import { jade } from './capital-jade.mjs'
import { letter } from './capital-letter.mjs'
import { parcel } from './capital-parcel.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows } from './suzhou-world-draws.mjs'
import { fieldCast } from './yangzhou-field-cast.mjs'

const plan = new Map([
  [
    parcel,
    {
      scripts: [
        [16524, 16530, 's137'],
        [16538, 16623, 's137'],
        [16624, 16626, 's137'],
        [38454, 38459, 's137'],
        [19833, 19851, 's100'],
        [19852, 19856, 's100'],
      ],
      scenes: ['s100', 's137', 's100'],
      ports: [15887, 15891],
      transferLegs: [0, 3],
      lengths: [18, 30, 9, 20, 26],
      prompt: 19836,
    },
  ],
  [
    letter,
    {
      scripts: [
        [17194, 17326, 's118'],
        [19873, 19875, 's118'],
        [19879, 19907, 's118'],
        [19908, 19916, 's118'],
      ],
      scenes: ['s100', 's114', 's118'],
      ports: [15665, 15657],
      lengths: [9, 20, 8],
      prompt: 19888,
    },
  ],
  [
    jade,
    {
      scripts: [
        [19923, 19937, 's100'],
        [19938, 19941, 's100'],
        [19801, 19804, 's100'],
        [19942, 19961, 's100'],
        [19962, 19965, 's100'],
        [19966, 19975, 's118'],
        [19976, 19981, 's118'],
      ],
      scenes: ['s118', 's114', 's100', 's114', 's118'],
      ports: [15653, 15661, 15665, 15657],
      transferLegs: [0, 1, 4, 5],
      lengths: [22, 21, 9, 15, 9, 20, 21],
    },
  ],
])
export async function exchangeSource(spec) {
  const stage = plan.get(spec)
  const source = await sideSource(spec, stage.scripts)
  const ordered = source.groups
  const notices = ordered.filter((g) => g.slot === 'narration')
  const question = ordered.find((g) => g.rows.at(-1).ip === stage.prompt - 1)
  const groups = ordered.filter((g) => g !== question && !notices.includes(g))
  assert.equal(groups.length, spec.pages)
  return {
    ...source,
    groups,
    ordered,
    notices,
    questions: question ? { [stage.prompt]: question } : {},
    stage,
  }
}

// The answer at L16561 turns Song away for one full line. The next
// confirmation (L16566) returns her to the player. Check the whole room,
// including the switch from the item panel and the final re-interaction.
function song(ctx, room, pages, commands, game) {
  const facing = (v) => v.pass.actors.get('e2332').facing
  const turns = changeRows(room, facing)
  assert.deepEqual(turns.map(facing), ['down', 'left', 'down', 'left'])
  for (const v of room) {
    const dir = facing(v) === 'down' ? 0 : 1
    checkPose(v, game, 'e2332', [848, 360], dir, dir)
  }
  assert.deepEqual(
    pages.slice(0, 19).map((p) => facing(room.find((v) => v.row.id === p.frame))),
    Array.from({ length: 19 }, (_, i) => (i === 6 ? 'down' : 'left')),
  )
  const edges = (phase) =>
    [...ctx.steps.delivered].filter(([a]) => a.phase === phase).map(([, k]) => k.atMs)
  const replies = edges('song-history')
  const wait = commands[16560]
  assert.deepEqual([wait.opcode, wait.operands[0]], [9, 2])
  const times = [edges('ask-song')[0], replies[3] + wait.operands[0] * 100, replies[4]]
  turns.slice(1).forEach((v, i) => {
    const ms = v.row.atMs - times[i]
    assert(ms >= 0 && ms < 130, `Song turn ${i} at ${ms} ms`)
  })
}

function switchGuard({ story, r }) {
  if (r.fragment !== '101') return
  const swaps = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (r.engine === 'game'
        ? [19925, 19926].includes(c.ip)
        : c.occurrence?.command?.command?.kind === 'setEntityState'),
  )
  assert.equal(swaps.length, 2)
  if (r.engine === 'reforge')
    assert.deepEqual(
      swaps.map((c) => c.occurrence.command.command),
      [
        { kind: 'setEntityState', state: 0, target: { scene: 's100', entity: 'e1813' } },
        { kind: 'setEntityState', state: 2, target: { scene: 's100', entity: 'e1814' } },
      ],
    )
  return swaps[1].order
}

export async function inspectExchange(ctx, source) {
  const { spec, stage } = source
  const { r } = ctx,
    game = r.engine === 'game'
  const { contacts, menus, runs } = exchangeInputs(ctx, source)
  const { painted, plain, timed, question } = await exchangePages(ctx, source)
  const swap = switchGuard(ctx)
  const sounds = bindBattleSounds(ctx.recording.events)
  const expected = spec === parcel ? [78] : []
  assert.deepEqual(
    sounds.requests.map((q) => q.asset),
    expected,
  )
  assert.deepEqual(
    sounds.sounds.map((q) => q.asset),
    expected,
  )
  const result = inspectScene({ ...ctx, rows: painted }, source, {
    scenes: stage.scenes,
    manualPages: plain,
    submissions: ctx.rows,
    interactions: () => runs,
    lengths: [...stage.lengths, ...(ctx.fresh ? [1] : [])],
    ports: stage.ports,
    transitions: spec === letter ? hallTransfers : undefined,
    transferLegs: stage.transferLegs,
    contacts,
    track: spec.track,
    trackAt: (q) => (q.world.scene === 's114' || q.world.scene === 's118' ? 73 : 53),
    musicChanges:
      spec === parcel
        ? []
        : spec === letter
          ? [['music-start', 73]]
          : [
              ['music-start', 53],
              ['music-start', 73],
            ],
    active(id, _row, pass) {
      if (['e1805', 'e1806', 'e1807'].includes(id)) return false
      if (swap && ['e1813', 'e1814'].includes(id)) return pass.order > swap === (id === 'e1814')
    },
    special(c, src, views, actors, pages) {
      const extra = new Set([
        'e1800',
        'e1801',
        'e1802',
        'e1803',
        'e1804',
        'e1805',
        'e1806',
        'e1807',
        'e1831',
        'e1832',
        'e2332',
        'e2333',
        'e2167',
        'e2164',
      ])
      fieldCast(views, actors, src, game, extra)
      const residents = capitalResidents(c, src, views, actors)
      for (const [i, view] of views.entries())
        for (const room of view.rooms) {
          const scene = room[0].pass.scene
          if (scene === 's137') song(c, room, pages, src.commands, game)
          if (scene === 's118' && (i || spec !== letter))
            for (const v of room) checkPose(v, game, 'e2167', [1184, 496], 0, 0)
          if (scene === 's100' && spec === jade)
            for (const v of room)
              checkPose(v, game, v.pass.order > swap ? 'e1814' : 'e1813', [320, 352], 3, 3)
        }
      const pose = views.flatMap((view, i) =>
        view.rooms.map((room) =>
          !i && spec === letter && room[0].pass.scene === 's118'
            ? hallParty(room, src.commands, pages, game, c.story)
            : estateWalk(c, src, room),
        ),
      )
      const state = exchangeState(c)
      return {
        shared: { state, pose },
        residents,
        menus,
        timed,
        question,
        runs: runs.map((q) => q.runId),
      }
    },
  })
  const { witnesses } = result.side
  for (const p of [...timed, ...(question ? [question] : [])])
    witnesses.push({ id: `auto-${p.ids[0]}`, frame: p.frame })
  witnesses.sort((a, b) => a.frame - b.frame)
  return result
}
export const compareParcel = async (g, r) =>
  compareSide(g, r, await exchangeSource(parcel), inspectExchange)
export const compareLetter = async (g, r) =>
  compareSide(g, r, await exchangeSource(letter), inspectExchange)
export const compareJade = async (g, r) =>
  compareSide(g, r, await exchangeSource(jade), inspectExchange)
