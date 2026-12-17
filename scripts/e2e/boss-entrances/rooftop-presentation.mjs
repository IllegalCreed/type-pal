import { isDeepStrictEqual } from 'node:util'
import { speaker, subtitle } from './dialogue.mjs'

export function checkThiefForeground(
  spec,
  source,
  events,
  draws,
  { trigger, launch, won, control },
  game,
) {
  const issues = []
  const expect = (condition, rule, actual) => {
    if (!condition) issues.push({ rule, actual })
  }
  const worldFrames = events.filter(({ kind }) => kind === 'world-drawn')
  const pre = worldFrames.filter(({ order }) => order >= trigger.order && order < launch.order)
  const post = worldFrames.filter(
    ({ order, atMs }) => order > won.order && atMs <= control.atMs + 34,
  )
  const initial = pre.find(({ ambience, changing }) => ambience === 'night' && !changing)
  const day = post.find(({ ambience, changing }) => ambience === 'day' && !changing)
  const palette = events.find(
    (event) =>
      event.order > won.order && (game ? event.ip === 13843 : event.op === 'toggleDayNight'),
  )
  const expectedPages = [
    {
      slot: 'top',
      speaker: null,
      portrait: null,
      lines: source.pre.slice(2, 3).map((row) => row.text),
    },
    {
      slot: 'bottom',
      speaker: '女飞贼',
      portrait: 41,
      lines: source.post
        .filter(({ messageIndex }) => [4608, 4609].includes(messageIndex))
        .map((row) => row.text),
    },
    {
      slot: 'bottom',
      speaker: '林月如',
      portrait: 22,
      lines: source.post.filter(({ messageIndex }) => messageIndex === 4611).map((row) => row.text),
    },
  ]
  const painted = expectedPages.map((page, index) => {
    const opening = index === 0
    const start = opening ? trigger.atMs : won.atMs
    const end = opening ? launch.atMs : control.atMs
    const frames = draws.filter(
      ({ atMs, scene, slots }) =>
        scene === spec.scene &&
        atMs >= start &&
        atMs <= end &&
        slots.some(
          ({ speaker: heading, lines }) => speaker(heading) === page.speaker && lines.length > 0,
        ),
    )
    const full = frames.find(({ slots }) =>
      slots.some(({ lines }) => isDeepStrictEqual(lines.map(subtitle), page.lines.map(subtitle))),
    )
    const first = frames[0]
    const slot = full?.slots.find(({ speaker: heading }) => speaker(heading) === page.speaker)
    const actual = slot && {
      slot: slot.slot,
      speaker: speaker(slot.speaker),
      portrait: slot.portrait,
      lines: slot.lines,
      portraitLayout: slot.portraitLayout,
    }
    expect(
      actual &&
        isDeepStrictEqual(
          { ...actual, lines: actual.lines.map(subtitle) },
          { ...page, lines: page.lines.map(subtitle), portraitLayout: page.portrait !== null },
        ),
      `rendered dialogue ${index + 1}`,
      actual ?? null,
    )
    return { firstMs: first?.atMs ?? null, full: actual ?? null }
  })
  expect(initial, 'settled night frame before entering battle', pre[0] ?? null)
  expect(
    post[0]?.ambience === 'night' && !post[0].changing,
    'first world frame still at night',
    post[0] ?? null,
  )
  for (const [rule, frame] of [
    ['contact', initial],
    ['world return', post[0]],
  ]) {
    if (!frame) {
      expect(false, `${rule} frame present`, null)
      continue
    }
    expect(
      isDeepStrictEqual(frame.camera, [1088, 144]) && isDeepStrictEqual(frame.leader, [1248, 256]),
      `${rule} first camera and leader`,
      frame,
    )
    const thief = frame.actors[spec.owner]
    const standIn = frame.actors.e1630
    expect(
      thief?.asset === 350 &&
        thief.frame === 3 &&
        thief.facing === 'left' &&
        isDeepStrictEqual(thief.position, [1296, 280]),
      `${rule} thief pose`,
      thief ?? null,
    )
    expect(
      standIn?.asset === 380 && isDeepStrictEqual(standIn.position, [1312, 272]),
      `${rule} second actor draw`,
      standIn ?? null,
    )
  }
  const paletteMs = day && palette ? day.atMs - palette.atMs : null
  expect(
    paletteMs !== null && paletteMs >= 775 && paletteMs <= 1050,
    '800 ms palette transition',
    paletteMs,
  )
  expect(
    day && painted[1].firstMs !== null && painted[1].firstMs >= day.atMs - 20,
    'dawn finishes before the first rendered line',
    { dayMs: day?.atMs, firstLineMs: painted[1].firstMs },
  )
  const colorWeight = (frame) => frame?.colors.reduce((total, [r, g, b]) => total + r + g + b, 0)
  expect(
    initial && day && colorWeight(initial) > 0 && colorWeight(day) > colorWeight(initial),
    'visible brightening at the unchanged camera',
    { night: colorWeight(initial), day: colorWeight(day) },
  )

  const jump = events.filter(
    ({ kind, asset, order }) =>
      kind === 'sfx-start' && asset === 45 && order > won.order && order < control.order,
  )
  expect(jump.length === 1, 'one actual jump sound', jump)
  const thiefDraws = post.filter(({ actors }) => actors[spec.owner])
  const firstStep = thiefDraws.find(({ actors }) => actors[spec.owner].position[1] === 288)
  const lastJump = thiefDraws.find(({ actors }) => actors[spec.owner].position[1] === 452)
  const hidden =
    lastJump && post.find(({ actors, order }) => order > lastJump.order && !actors[spec.owner])
  expect(
    hidden && painted[2].firstMs !== null && hidden.atMs < painted[2].firstMs,
    'thief finishes escape before Lin Yueru speaks',
    { hiddenMs: hidden?.atMs, firstLineMs: painted[2].firstMs },
  )
  const positions = []
  if (firstStep && lastJump) {
    for (const { actors, leader, order } of thiefDraws) {
      if (order < firstStep.order || order > lastJump.order) continue
      const pose = actors[spec.owner]
      const frame = [pose.position, pose.frame, pose.facing, leader]
      if (!isDeepStrictEqual(frame, positions.at(-1))) positions.push(frame)
    }
  }
  const afterJump = [
    [20, 8],
    [16, 8],
    [12, 8],
    [8, 10],
    [4, 12],
    [0, 14],
    [0, 16],
  ]
  const sources = []
  let [x, y] = [1104, 376]
  for (const [dx, dy] of afterJump) {
    x -= dx
    y += dy
    sources.push([[x, y], 13, 'down'])
  }
  const jumps = positions.map((frame) => frame.slice(0, 3)).filter(([[, y]]) => y > 376)
  expect(isDeepStrictEqual(jumps, sources), 'all seven drawn leap positions', jumps)
  const leaderRoute = [
    [55, -23, 0],
    [56, -23, 0],
    [57, -23, 0],
    ...Array.from({ length: 11 }, (_, step) => [58, -22 + step, 0]),
  ]
  const paints = events.filter(({ kind, surface }) => kind === 'paint' && surface === 'world')
  function formationAt(frame, reason) {
    const party = frame?.geometry?.party
      .slice()
      .sort((a, b) => a.slot - b.slot)
      .map((member) => ({
        role: member.id,
        position: member.world,
        frame: member.frame,
        sprite:
          typeof member.spriteId === 'string'
            ? source.spriteChunks.get(member.spriteId)
            : member.spriteId,
      }))
    expect(
      party?.length === 2 &&
        party.every(({ frame, sprite }) => Number.isInteger(frame) && Number.isInteger(sprite)),
      reason,
      { position: frame?.position, party },
    )
    return party ?? null
  }
  const arrival = paints.find(({ order }) => order > trigger.order && order < launch.order)
  const contactFormation = formationAt(arrival, 'both party sprites on the first contact frame')
  const afterVictory = paints.filter(({ order }) => order > won.order && order < control.order)
  const formations = leaderRoute.map((position) =>
    formationAt(
      afterVictory.find((entry) => isDeepStrictEqual(entry.position, position)),
      'both party sprites at the actual route footstep',
    ),
  )
  return {
    issues,
    paletteMs,
    painted,
    positions,
    formations,
    contactFormation,
    jumpMs: jump[0]?.atMs,
    hiddenMs: hidden?.atMs,
  }
}
