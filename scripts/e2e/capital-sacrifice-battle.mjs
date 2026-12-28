import assert from 'node:assert/strict'
import { battleAudio, defense } from './capital-defense.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'
import { drawSpell, phase } from './suzhou-guardian-effects.mjs'

// L43445 branches to the timed L43455 sequence on Lin's death. Verify
// this reaction separately before comparing the four manually advanced
// pages. No page or key is consumed by the casualty script.
function reaction(ctx, source, fight, of) {
  const { commands } = source
  assert.deepEqual(commands[43445].operands, [75, 43455, 0])
  assert(commands[43456].text.endsWith('~60'))
  const [plea, notice] = sourceDialogueGroups(commands, [
    { scene: 's138', first: 43455, last: 43458, initialSlot: 'top' },
  ])
  const game = ctx.r.engine === 'game'
  const death = of('action').findLast((q) => q.turn === 6)
  const final = fight.find((q) => q.id === ctx.r.battlePages[3].readyFrame)
  const samples = fight.filter(
    (q) =>
      q.atMs > death.atMs &&
      q.atMs < final.atMs &&
      q.slots.some((s) => s.slot === 'bottom' || s.slot === 'narration'),
  )
  const start = fight.indexOf(samples[0]),
    end = fight[start + samples.length]
  assert(start > 0 && end && end.id < final.id)
  assert(!hasInk(fight[start - 1]) && !hasInk(end), 'cut to or from casualty reaction')
  assert(
    !ctx.story.inputs.some(
      (q) => q.type === 'keydown' && q.atMs >= samples[0].atMs && q.atMs < end.atMs,
    ),
  )
  const text = plea.rows[0].text
  const line = notice.rows[0]
  let full,
    prior = '',
    narrator
  for (const [i, q] of samples.entries()) {
    assert.equal(q.id, samples[0].id + i)
    assert(!q.dialogueWait)
    if (q.slots[0].slot === 'bottom') {
      assert(!narrator)
      checkSlotInk(q, [plea], game)
      const prefix = q.slots[0].lines.join('')
      assert(prefix.startsWith(prior))
      prior = prefix
      if (prefix === text) full ??= q
    } else {
      assert(full)
      narrator ??= q
      assert.deepEqual(q.slots, [
        {
          slot: 'narration',
          speaker: null,
          portrait: null,
          lines: [line.text],
          portraitLayout: false,
          ...(!game && { ids: [line.id] }),
        },
      ])
      assert.deepEqual(q.marks, [['text', line.text, 168 - 8 * Array.from(line.text).length, 50]])
    }
  }
  assert(full && narrator)
  assert(Math.abs(narrator.atMs - full.atMs - 685) < 100, 'casualty portrait wait')
  assert(Math.abs(end.atMs - narrator.atMs - 1400) < 100, 'casualty notice wait')
  return new Set(samples)
}

const encounter = {
  reaction,
  party: ['li-xiaoyao', 'lin-yueru'],
  experience: 545,
  scene: 's138',
  owner: 'e2341',
  ip: 21805,
  team: 42,
  field: 42,
  music: 38,
  enemy: 'enemy-435',
  health: 32767,
  result: 'terminated',
  draws: 54,
  slot: 'top',
  speeches: [
    [1, 41533, 41536, 1],
    [3, 41538, 41541, 1],
    [5, 41543, 41547, 1],
    [7, 41549, 41552, 1],
  ],
  turns: [
    ['attack', 0, 23, 0],
    ['attack', 0, 23, 0],
    [317, 0, 101, 72],
    [317, 1, 176, 144],
    [318, 1, 176, 239],
    [318, 1, 176, 375],
    [319, 0, 345, 375],
  ],
}
const spells = {
  317: [
    1,
    7,
    [31, 155],
    [
      [270, 146],
      [234, 170],
      [180, 180],
    ],
    2,
    325,
  ],
  318: [35, 15, [147, 174], [[268, 172]], 0, 323],
  319: [46, 10, [192, 170], [[240, 190]], 0, 107],
}
function effects(source, game, of, one, requests) {
  const { commands } = source
  assert.deepEqual(
    [41533, 41540, 41546, 41551, 41553].map((i) => [commands[i].opcode, ...commands[i].operands]),
    [
      [71, 245, 0, 0],
      [103, 317, 0, 0],
      [103, 318, 0, 0],
      [103, 319, 0, 0],
      [137, 0, 0, 0],
    ],
  )
  const shots = of('effect-drawn')
  const cues = requests.filter((t) => t.asset === 204)
  assert.equal(cues.length, 5)
  for (const [i, chant] of cues.entries()) {
    const turn = 3 + i
    const [id] = encounter.turns[turn - 1]
    const [sprite, frames, size, points, speed, sound] = spells[id]
    const { animation: a } = source.skills.skills.find((s) => s.id === String(id))
    assert.deepEqual(
      [a.effectSprite, a.speed, a.effectTimes, asset(a.sound)],
      [sprite, speed, 0, sound],
    )
    const moves = of('action').filter((t) => t.turn === turn)
    const open = game ? moves.at(-2) : moves.at(-1)
    const close = game
      ? moves.at(-1)
      : (of('command').find((q) => q.turn > turn) ?? one('battle-finished'))
    const cue = requests[requests.indexOf(chant) + 1]
    assert.equal(cue.asset, sound)
    assert(
      open.order < chant.order &&
        cue.order < shots[0].order &&
        shots[frames * points.length - 1].order < close.order,
      'spell outside turn',
    )
    phase(cue, chant, 200)
    phase(shots[0], cue, 0)
    drawSpell(shots, game, { sprite, frames, size, points, speed })
  }
  assert.equal(shots.length, 0)
}
function boss(of, game) {
  const poses = of('boss-frame')
  const changed = poses.filter(
    (q, i) =>
      i === 0 || q.x !== poses[i - 1].x || q.y !== poses[i - 1].y || q.frame !== poses[i - 1].frame,
  )
  const enemy = of('fighter-drawn').filter((t) => t.side === 'enemy')
  assert.deepEqual(
    enemy.map((t) => [t.slot, t.frame, t.x, t.y, t.size, t.fading]),
    changed.map((t) => [0, t.frame, t.x, t.y, [160, t.frame === 2 ? 96 : 104], false]),
    'spider sprite',
  )
  const expected = [[0, 100, 118, null]]
  for (const [i, [id, target]] of encounter.turns.entries()) {
    const swing = id === 'attack'
    const active = {
      turn: i + 1,
      side: 'enemy',
      slot: 0,
      kind: swing ? 'attack' : game ? 'magic' : 'cast',
      target,
    }
    const steps = swing
      ? [
          [0, 98, 117],
          [0, 96, 116],
          [0, 94, 115],
          [1, 156, 160],
          [2, 156, 160],
        ]
      : [
          [0, 112, 124],
          [0, 116, 126],
          [1, 116, 126],
          [2, 116, 126],
        ]
    for (const step of steps) expected.push([...step, active])
    expected.push([0, 100, 118, active], [0, 100, 118, null])
    if (!swing) expected.push([1, 100, 118, null], [0, 100, 118, null])
    // Lin collapses during turn six. The enemy continues animating
    // while her defeat is displayed before the next speech.
    if (i === 5) expected.push([1, 100, 118, null], [0, 100, 118, null])
  }
  assert.deepEqual(
    poses.map((t) => [t.frame, t.x, t.y, t.active]),
    expected,
    'spider animation',
  )
  return poses.map((t) => [t.frame, t.x, t.y, t.active?.turn ?? null, t.active?.target ?? null])
}

function fighter(of, slot) {
  const x = slot ? 256 : 200,
    y = slot ? 152 : 176,
    size = slot ? [61, 61] : [57, 66]
  const draws = of('fighter-drawn').filter((q) => q.side === 'player' && q.slot === slot)
  const expected = []
  const pose = (frame, dx = 0, dy = 0) => expected.push([frame, x + dx, y + dy, size, false])
  pose(0)
  for (const [i, [skill, target]] of encounter.turns.entries()) {
    pose(3)
    if (skill === 'attack' && target === slot) {
      // The first blow lands. The second is blocked but still pushes Li.
      if (i === 0) pose(4)
      pose(i ? 3 : 4, 8, 4)
      pose(i ? 3 : 4, 10, 5)
      pose(3)
    }
    if (skill === 317 || (skill === 318 && slot === 1) || (skill === 319 && slot === 0)) {
      pose(4)
      pose(4, 4, 2)
      pose(4, 6, 3)
      pose(4, 7, 3)
      if (i === 5 || i === 6) {
        pose(i === 5 ? 2 : 1)
        break
      }
      pose(3)
    }
    pose(0)
  }
  const samples = draws.map((t) => [t.frame, t.x, t.y, t.size, t.fading])
  assert.deepEqual(samples, expected, `spider hurt poses slot ${slot}`)
  return samples
}

function draw({ game, source, of, one, events }) {
  const requests = battleAudio(one, events)
  const audio = requests.map((t) => t.asset)
  assert.deepEqual(
    audio,
    [245, 397, 397, 15, 204, 325, 204, 325, 204, 323, 204, 323, 25, 204, 107, 19],
  )
  effects(source, game, of, one, requests)
  assert(
    of('fighter-drawn').every(
      (q) => q.side === 'enemy' || (q.side === 'player' && (q.slot === 0 || q.slot === 1)),
    ),
  )
  return { audio, spider: boss(of, game), li: fighter(of, 0), lin: fighter(of, 1) }
}
export function sacrificeBattle(ctx, source, fight) {
  return defense(ctx, source, fight, encounter, draw)
}
