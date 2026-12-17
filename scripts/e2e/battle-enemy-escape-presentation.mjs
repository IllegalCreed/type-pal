import { isDeepStrictEqual as same } from 'node:util'

const trio = [
  ['bottom', 5, []],
  ['top', 24, [['bottom', 5]]],
  ['top', 90, []],
]

// Reforge reserves the second line while the first is still typing.
// Game adds the newline only once there is text on the next line.
function pageProgress(frames, expected, waitPhase) {
  let previous = ''
  for (const { box } of frames) {
    const text = box.text.endsWith('\n') ? box.text.slice(0, -1) : box.text
    if (
      (box.phase !== 'typing' &&
        box.phase !== waitPhase &&
        !(waitPhase === 'waiting-end-key' && box.phase === 'line-done')) ||
      !text.startsWith(previous) ||
      !expected.startsWith(text) ||
      (box.phase === waitPhase && box.text !== expected)
    )
      return false
    previous = text
  }
  return previous === expected
}

export function checkEscapeDialogue({ battle, source, timing, check, isGame }) {
  const waitPhase = isGame ? 'waiting-end-key' : 'waiting-input'
  const portrait = (id) => (isGame ? id : `portrait.pal.${String(id).padStart(3, '0')}`)
  const normalize = (value) => (isGame ? value : Number(String(value).split('.').at(-1)))
  const lines = battle.filter(({ box }) => box && box.style !== 'narration')
  const confirms = lines.filter(({ box }) => box.phase === waitPhase)
  const uniquePages = confirms.filter(({ box }, i) => confirms[i - 1]?.box.text !== box.text)
  check('actual displayed dialogue and portrait slots', uniquePages.length, trio.length)
  // Only normalize the portrait ID after checking the actual native slot and asset.
  const pages = []
  let begin = 0
  for (const [index, [style, id, retained]] of trio.entries()) {
    const done = uniquePages[index]
    if (!done) break
    const finish = lines.indexOf(done)
    const frames = lines.slice(begin, finish + 1)
    const kept = retained.map(([slot, n]) => [slot, portrait(n)])
    check(
      'actual displayed dialogue and portrait slots',
      frames.every(
        (f) => f.box.style === style && f.box.portrait === portrait(id) && same(f.retained, kept),
      ),
    )
    check(
      'page text follows the authored dialogue',
      pageProgress(frames, source.pages[index], waitPhase),
    )
    timing[`dialogue${index + 1}`] = done.atMs - frames[0].atMs
    pages.push([
      done.box.text,
      done.box.style,
      normalize(done.box.portrait),
      done.retained.map(([slot, n]) => [slot, normalize(n)]),
    ])
    begin = finish + 1
  }
  check('all displayed dialogue frames are accounted for', begin, lines.length)
  return { pages, uniquePages }
}

function checkTerminalPresentation(group, check, sound, end) {
  const hooks = group('escape-hook')
  const terminals = group('terminal-request')
  const shown = group('escape-presentation')
  check(
    'Reforge escape order from hook to terminal presentation',
    hooks.length === 1 &&
      same(hooks[0].hp, [32767, null, null, null, null]) &&
      terminals.length === 1 &&
      terminals[0].result === 'enemyFled' &&
      hooks[0].seq < terminals[0].seq &&
      terminals[0].seq < sound?.seq &&
      shown[0]?.terminal === 'enemyFled' &&
      shown[0].seq > terminals[0].seq &&
      shown.every(
        (f) =>
          f.seq < end?.seq &&
          same(f.escaped, [32767]) &&
          (f.terminal === undefined || f.terminal === 'enemyFled'),
      ),
  )
}

export function checkEscapeFlight({
  battle,
  source,
  timing,
  check,
  group,
  uniquePages,
  end,
  isGame,
}) {
  const sounds = group('sound').filter(({ id }) => id === 45)
  check(
    'the native escape sample starts once',
    sounds.map(({ context, duration }) => [context, duration]),
    [['running', 0.8573541666666666]],
  )
  const sound = sounds[0]
  if (!isGame) checkTerminalPresentation(group, check, sound, end)
  const notice = battle.find(
    ({ box }) => box?.style === 'narration' && box.text === source.pages[3],
  )
  // Keep stationary draws for ownership checks. Dropping every x >= 100 would
  // hide a one-frame return to the starting point during the offscreen hold.
  const moved = battle.filter(
    ({ fighters }, i) => i > 0 && fighters[0]?.x !== battle[i - 1].fighters[0]?.x,
  )
  check(
    'escape stays on the actual single enemy and original foot y',
    moved.length >= 15 &&
      battle.every(
        ({ fighters }) =>
          fighters.length === 1 &&
          fighters[0].slot === 0 &&
          (!isGame || fighters[0].id === 502) &&
          fighters[0].y === 110 &&
          fighters[0].firstWidth === 95,
      ),
  )
  check(
    'escape only moves left in source 5 px increments',
    battle[0]?.fighters[0]?.x === 100 &&
      moved.every(({ fighters }, i) => {
        const x = fighters[0]?.x
        const dx = (moved[i - 1]?.fighters[0]?.x ?? 100) - x
        return dx > 0 && dx <= 20 && dx % 5 === 0
      }),
  )
  const first = moved[0],
    off = moved.at(-1)
  check(
    'sprite leaves at its source frame width',
    [first?.fighters[0]?.x, off?.fighters[0]?.x],
    [95, -95],
  )
  check(
    'timed scroll is centered and unretained after the actual escape',
    battle
      .filter(({ box }) => box?.style === 'narration')
      .map(({ box, retained, fighters }) => [
        box.text,
        box.phase,
        box.portrait,
        retained,
        fighters[0]?.x,
      ]),
    [[source.pages[3], isGame ? 'typing' : 'auto-advance', null, [], -95]],
  )
  if (first && off && sound && notice && end) {
    check(
      'battle presentation executes in source order',
      uniquePages.at(-1)?.atMs < sound.atMs &&
        first.atMs >= sound.atMs - 20 &&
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
