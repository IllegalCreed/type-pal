import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { courtyard, gate } from './shushan-gate.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { askKey, branch, point, visitAt } from './yangzhou-visits.mjs'

const temple = [159, 2650, 2673, 135]
const rooms = [160, 2674, 2685, 136]
const yard = [158, 2644, 2649, 134]
const track = 69

function visit(id, leg, scene, owner, first, last, pages, face, after) {
  // Wait for the actual release draw before a guard's second answer or
  // a change of room. The game can otherwise return to the idle facing
  // and accept another Search on the same tick, with no intervening paint.
  const release = { 2646: 3, 2677: 3, 2678: 3 }
  return {
    id,
    leg,
    scene,
    owner,
    first,
    last,
    pages,
    face,
    ...(after && { after }),
    ...(Object.hasOwn(release, owner) && { returnFrame: release[owner] }),
  }
}

// The first entry owns the whole scripted approach. The portal arrives at
// [112,74], but L22681–84 carry the party to the first line at [112,47].
const audience = point('s159', 112, 47, 'left')
export const hall = {
  ...branch(gate, {
    fragment: '122',
    name: 'shushan-hall',
    endEvent: 'first-audience',
    track,
    ranges: [courtyard, temple],
    legs: [['enter-hall', 'U44', audience.position, 2641, 's159', 'dialogue', audience]],
    visits: [],
    end: audience,
    step: ['D1', [112, 48], 'down'],
  }),
  actor: 'e2641',
  pages: 25,
}

const askSaint = visit('ask-about-linger', 0, 's159', 2650, 22833, 22852, 5, 'up')
const bead = point('s160', 110, 70, 'right')
const takeBead = (leg) => visit('little-stone', leg, 's160', 2676, 22921, 23005, 15, 'up', bead)
const faceSaint = ['face-saint', 'U2', [112, 45]]
const returnFromAlchemy = ['back-to-hall', 'R5 D7', [102, 42], 2675, 's159']
export const pearl = {
  ...branch(hall, {
    fragment: '123',
    name: 'shushan-pearl',
    endEvent: 'heard-little-stone',
    track,
    ranges: [temple, rooms],
    legs: [
      faceSaint,
      ['face-master', 'L2', [110, 45]],
      ['enter-alchemy', 'U1 L7 U4', [116, 75], 2654, 's160'],
      ['face-pearl', 'L6 U5', bead.position],
    ],
    visits: [askSaint, visit('consider', 1, 's159', 2651, 22858, 22860, 1, 'left'), takeBead(3)],
    end: bead,
    step: ['D1', [110, 71], 'down'],
  }),
  actor: 'e2676',
  pages: 21,
}

// L23186 transfers control to the rear courtyard hook, not to the player.
// L23147–55 occupies three pages and L23235–42 occupies two.
const reunited = point('s158', 116, 64, 'left')
export const farewell = {
  ...branch(pearl, {
    fragment: '124',
    name: 'shushan-farewell',
    endEvent: 'ready-for-rear-mountain',
    track,
    ranges: [rooms, temple, yard],
    legs: [
      returnFromAlchemy,
      ['approach-master', 'D3 R6', [108, 45]],
      ['confront-saint', 'D1 R4 U1', [112, 45], 2650, 's159', 'ready', reunited],
    ],
    visits: [visit('alarm', 1, 's159', 2651, 23013, 23016, 1, 'right')],
    end: reunited,
    step: ['U1', [116, 63], 'up'],
  }),
  actor: 'e2650',
  pages: 48,
}

const weather = (leg, id) => visit(id, leg, 's157', 2642, 22910, 22917, 2, 'up')
export const front = branch(gate, {
  fragment: '121-front',
  name: 'shushan-front',
  endEvent: 'courtyard-revisited',
  track,
  ranges: [courtyard, [155, 2517, 2520, 132]],
  legs: [
    ['left-acolyte', 'L2 U11', [120, 75]],
    ['right-acolyte', 'R3 U1 R1', [124, 74]],
    ['leave-courtyard', 'L2 D20', [132, 43], 2640, 's155'],
    ['return-through-gate', 'U7', [122, 86], 2520, 's157'],
    ['left-again', 'L2 U11', [120, 75]],
  ],
  visits: [
    visit('welcome', 0, 's157', 2642, 22907, 22909, 1, 'up'),
    weather(0, 'weather'),
    visit('cold', 1, 's157', 2643, 22918, 22920, 1, 'right'),
    weather(4, 'weather-again'),
  ],
  end: point('s157', 120, 75, 'up'),
  step: ['D1', [120, 76], 'down'],
})

const atGuards = [
  ['western-guard', 'L3 U19', [114, 57]],
  ['eastern-guard', 'R3 U1 R1', [118, 56]],
]
const guards = (leg) => [
  visit('tower', leg, 's158', 2646, 22870, 22880, 2, 'up'),
  visit('tower-height', leg, 's158', 2646, 22881, 22886, 1, 'up'),
  visit('snake', leg + 1, 's158', 2647, 22887, 22901, 4, 'right'),
  visit('skill', leg + 1, 's158', 2647, 22902, 22906, 1, 'right'),
]
const refusal = (leg, id, after) => ({
  ...visit(id, leg, 's158', 2645, 22861, 22869, 1, 'up', after),
  touch: true,
})
const rejected = point('s158', 118, 57, 'down')
const atStudy = ['inside-study', 'U4 L7', [61, 26]]
const leaveStudy = ['leave-study', 'R1 D3 R8', [100, 44], 2674, 's159']
export const early = branch(hall, {
  fragment: '122-early',
  name: 'shushan-early',
  endEvent: 'before-stone',
  standing: { 'still-forbidden': 0 },
  track,
  ranges: [temple, yard, rooms],
  legs: [
    faceSaint,
    ['rear-door', 'R8 U5 L8 U8', [117, 76], 2653, 's158'],
    ...atGuards,
    ['forbidden', 'U1', [118, 55], 2645, 's158', 'dialogue', rejected],
    ['still-forbidden', 'U2', [118, 55], 2645, 's158', 'dialogue', rejected],
    ['leave-guards', 'D20', [110, 34], 2644, 's159'],
    ['enter-empty-study', 'R10 D11 L10 U1 L12', [68, 30], 2655, 's160'],
    atStudy,
    leaveStudy,
    ['enter-alchemy', 'R1 U4', [116, 75], 2654, 's160'],
    ['meet-apprentice', 'L7 U6', [109, 69]],
  ],
  visits: [
    askSaint,
    visit('keep-out', 0, 's159', 2650, 22853, 22857, 1, 'up'),
    ...guards(2),
    refusal(4, 'first-refusal', rejected),
    refusal(5, 'second-refusal', rejected),
    visit('introduce', 11, 's160', 2677, 23006, 23008, 1, 'up'),
  ],
  end: point('s160', 109, 69, 'up'),
  step: ['D1', [109, 70], 'down'],
})

const stillLocked = point('s158', 117, 57, 'down')
export const locked = branch(pearl, {
  fragment: '123-locked',
  name: 'shushan-locked',
  endEvent: 'pearl-alone-insufficient',
  track,
  ranges: [rooms, temple, yard],
  legs: [
    // The same Search cell now ranks the apprentice first (the bead is gone).
    ['check-table', 'D1 U1', [110, 70]],
    returnFromAlchemy,
    ['rear-before-permission', 'D4 R18 U6 L8 U8', [117, 76], 2653, 's158'],
    ['no-permission', 'U21', [117, 55], 2645, 's158', 'dialogue', stillLocked],
  ],
  visits: [
    visit('responsibility', 0, 's160', 2677, 23009, 23012, 1, 'up'),
    refusal(3, 'bead-refusal', stillLocked),
  ],
  end: stillLocked,
  step: ['D1', [117, 58], 'down'],
})

// Each scroll advances by itself. A second Search from the same tile
// must not run any script or grant a second copy.
const shelves = [
  [2680, 25042, 103, '得到 紫菁玉蓉膏', 'R4 U4 R2 U2', 116, 64],
  [2679, 25037, 98, '得到 天香续命露', 'D1 L6 U1', 110, 64],
  [2681, 25047, 108, '得到雪莲子', 'L2 U1 L1', 107, 63],
  [2682, 25052, 111, '得到 灵葫仙丹', 'D2 R1 L1', 107, 65],
  [2683, 25057, 136, '得到 九阴散', 'D3 R1 L1', 107, 68],
  [2684, 25062, 63, '得到 金刚符', 'D3 R1 L1', 107, 71],
  [2685, 25067, 62, '得到 圣灵符', 'D2 R1 L1', 107, 73],
]
export const remedies = {
  ...branch(pearl, {
    fragment: '123-remedies',
    name: 'shushan-remedies',
    endEvent: 'shelves-cleared',
    track,
    ranges: [rooms],
    legs: shelves.map(([owner, , , , moves, x, y]) => [`shelf-${owner}`, moves, [x, y]]),
    visits: shelves.map(([owner, first, item, text], leg) => ({
      ...visit(`take-${owner}`, leg, 's160', owner, first, first + 4, 0, leg < 2 ? 'up' : 'left'),
      item,
      text,
    })),
    end: point('s160', 107, 73, 'left'),
    step: ['D1', [107, 74], 'down'],
  }),
  pages: 0,
}

export const revisit = branch(farewell, {
  fragment: '124-revisit',
  name: 'shushan-revisit',
  endEvent: 'before-tower-path',
  track,
  ranges: [yard, temple, rooms],
  legs: [
    ['parting-words', 'U1 L2', [114, 63]],
    ['leave-rear', 'D14', [110, 34], 2644, 's159'],
    ['retired-saint', 'R10 D10 L22', [68, 30], 2655, 's160'],
    atStudy,
    leaveStudy,
    ['laboratory-after-gifts', 'R1 U4', [116, 75], 2654, 's160'],
    ['check-the-table', 'L6 U5', [110, 70]],
    returnFromAlchemy,
    ['unoccupied-hall', 'D2 R18 U4 L8 U8', [117, 76], 2653, 's158'],
    ...atGuards,
    ['before-permission-line', 'D1 L2 U1', [116, 56]],
  ],
  visits: [
    visit('take-care', 0, 's158', 2648, 23283, 23285, 1, 'left'),
    visit('hopeless', 3, 's160', 2678, 23021, 23022, 1, 'left'),
    visit('still-gone', 6, 's160', 2677, 23009, 23012, 1, 'up'),
    ...guards(9),
  ],
  end: point('s158', 116, 56, 'up'),
  step: ['D1', [116, 57], 'down'],
})

// Re-enter the hall after the audience has completed. L22832 is already
// consumed and the player stays at the door, without an automatic walk.
export const porch = branch(hall, {
  fragment: '122-porch',
  name: 'shushan-porch',
  endEvent: 'silent-return',
  track,
  ranges: [temple, courtyard],
  legs: [
    ['leave-hall', 'R1 D29', [119, 45], 2652, 's157'],
    ['return-to-hall', 'U3', [112, 74], 2641, 's159'],
  ],
  visits: [],
  end: point('s159', 112, 74, 'up'),
  step: ['U1', [112, 73], 'up'],
})

export const halls = { hall, pearl, farewell, front, early, locked, remedies, revisit, porch }

for (const spec of Object.values(halls)) spec.entry = 'shushan-halls'

async function pickup(ctx, leg, v) {
  const { page, engine, control, press } = ctx
  const target = { ...leg.completion, facing: v.face }
  await control(target)
  await press(askKey(engine), `ask e${v.owner}`)
  await page.waitForFunction(
    (text) => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return dialogues[frames.at(-1).dialogue]?.some(
        (s) => s.slot === 'narration' && s.lines.join('') === text,
      )
    },
    v.text,
    { timeout: 5000 },
  )
  await page.waitForFunction(
    () => {
      const { frames, dialogues } = window.__palacePresentation.read()
      return !dialogues[frames.at(-1).dialogue]?.length
    },
    undefined,
    { timeout: 4000 },
  )
  await control(target)
  await probe(ctx, target, v.owner)
}

async function probe(ctx, target, owner) {
  const { page, engine } = ctx
  const before = await readTravelKit(page, engine)
  await ctx.press(askKey(engine), `empty e${owner}`)
  await ctx.control(target)
  assert.deepEqual(await readTravelKit(page, engine), before)
}

async function traverse(spec, ctx) {
  for (const [i, leg] of spec.walks.entries()) {
    await ctx.walk(leg)
    if (spec === hall) await ctx.advance('audience', 25, 's159')
    else if (spec === farewell && i === 2) {
      await ctx.control({ ...leg.completion, facing: 'up' })
      await ctx.press(askKey(ctx.engine), 'ask e2650')
      await ctx.advance('argument', 32, 's159')
      await ctx.advance('gifts', 15, 's158')
    } else if (spec === remedies) await pickup(ctx, leg, remedies.visits[i])
    else if (spec === early && i === 8)
      await probe(ctx, { ...leg.completion, facing: 'left' }, 2678)
    else await visitAt(ctx, spec, i)
  }
}

export function expectedKit(spec, before) {
  const result = structuredClone(before)
  const add = (item, count) => {
    result.inventory[item] = (result.inventory[item] ?? 0) + count
  }
  if (spec === pearl) add(274, 1)
  if (spec === farewell) {
    result.skills = [...result.skills, '370', '390', '393'].sort()
    for (const [item, count] of [
      [264, 1],
      [62, 3],
      [66, 3],
      [63, 3],
      [86, 2],
    ])
      add(item, count)
  }
  if (spec === remedies) for (const { item } of remedies.visits) add(item, 1)
  return result
}

export function runHalls(spec, args = process.argv.slice(2), live) {
  return playCapital(
    spec,
    args,
    live,
    (ctx) => traverse(spec, ctx),
    ({ before, after }) => assert.deepEqual(after, expectedKit(spec, before)),
  )
}

if (directStoryCommand(import.meta.url)) {
  const [name, ...args] = process.argv.slice(2)
  assert(Object.hasOwn(halls, name))
  await runHalls(halls[name], args)
}
