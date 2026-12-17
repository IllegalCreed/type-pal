const trio = [
  ['bottom', 5, []],
  ['top', 24, [['bottom', 5]]],
  ['top', 90, []],
]

export function checkEscapeDialogue({ battle, source, timing, check }) {
  const portrait = (id) => (id === null ? null : Number(String(id).split('.').at(-1)))
  const confirms = battle.filter(({ box }) => box?.phase.startsWith('waiting'))
  const uniquePages = confirms.filter(
    ({ box }, index) => confirms[index - 1]?.box.text !== box.text,
  )
  const pages = uniquePages.map(({ box, retained }) => [
    box.text,
    box.style,
    portrait(box.portrait),
    retained.map(([slot, id]) => [slot, portrait(id)]),
  ])
  check(
    'actual displayed dialogue and portrait slots',
    pages,
    trio.map((attrs, i) => [source.pages[i], ...attrs]),
  )
  for (const [index, done] of uniquePages.entries()) {
    const started = battle.find(
      ({ box, atMs }) =>
        atMs <= done.atMs && box?.style === done.box.style && box.portrait === done.box.portrait,
    )
    if (started) timing[`dialogue${index + 1}`] = done.atMs - started.atMs
  }
  return { pages, uniquePages }
}

export function checkEscapeFlight({ battle, source, timing, check, group, uniquePages, end }) {
  const sounds = group('sound').filter(({ id }) => id === 45)
  check(
    'the native escape sample starts once',
    sounds.map(({ context, duration }) => [context, duration]),
    [['running', 0.8573541666666666]],
  )
  const sound = sounds[0]
  const notice = battle.find(
    ({ box }) => box?.style === 'narration' && box.text === source.pages[3],
  )
  const rawTravel = battle.filter(
    ({ atMs, fighters }) =>
      atMs >= (sound?.atMs ?? Infinity) - 20 &&
      atMs < (notice?.atMs ?? -Infinity) &&
      fighters.length &&
      fighters[0].x < 100,
  )
  const moved = rawTravel.filter(
    ({ fighters }, i) => rawTravel[i - 1]?.fighters[0].x !== fighters[0].x,
  )
  check(
    'escape stays on the actual single enemy and original foot y',
    moved.length >= 15 &&
      moved.every(
        ({ fighters }) =>
          fighters.length === 1 && fighters[0].y === 110 && fighters[0].firstWidth === 95,
      ),
  )
  check(
    'escape only moves left in source 5 px increments',
    moved.every(({ fighters }, i) => {
      const x = fighters[0].x
      const dx = (moved[i - 1]?.fighters[0].x ?? 100) - x
      return dx > 0 && dx <= 20 && dx % 5 === 0
    }),
  )
  const first = moved[0],
    off = moved.at(-1)
  check(
    'sprite leaves at its source frame width',
    [first?.fighters[0].x, off?.fighters[0].x],
    [95, -95],
  )
  const lastNotice = battle.findLast(
    ({ box }) => box?.style === 'narration' && box.text === source.pages[3],
  )
  check(
    'timed scroll is centered and unretained after the actual escape',
    [notice?.box.style, notice?.box.portrait, notice?.retained, notice?.fighters[0]?.x],
    ['narration', null, [], -95],
  )
  if (first && off && sound && notice && lastNotice && end) {
    check(
      'battle presentation executes in source order',
      uniquePages.at(-1)?.atMs < sound.atMs &&
        sound.atMs < off.atMs &&
        off.atMs < notice.atMs &&
        notice.atMs < end.atMs,
    )
    timing.travel = off.atMs - first.atMs
    timing.offscreenHold = notice.atMs - off.atMs
    timing.narration = end.atMs - notice.atMs
    check('slide lasts about 390 ms', timing.travel >= 340 && timing.travel <= 425)
    check('offscreen hold about 500 ms', timing.offscreenHold >= 480 && timing.offscreenHold <= 580)
    check(
      'scroll stays automatically about 1400 ms',
      timing.narration >= 1360 && timing.narration <= 1490,
    )
  } else check('complete slide, sound, and scroll timestamps', false)
}
