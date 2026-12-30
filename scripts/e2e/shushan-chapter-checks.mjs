import { treasureTours } from './chest-tours.mjs'

function halls(name) {
  return async (game, reforge) =>
    (await import('./shushan-halls-compare.mjs')).compareHalls(name, game, reforge)
}

export const shushanComparators = new Map([
  [
    '121',
    async (game, reforge) =>
      (await import('./shushan-gate-compare.mjs')).compareGate(game, reforge),
  ],
  ['121-front', halls('front')],
  ['122', halls('hall')],
  ['122-early', halls('early')],
  ['122-porch', halls('porch')],
  ['123', halls('pearl')],
  ['123-locked', halls('locked')],
  ['123-remedies', halls('remedies')],
  ['124', halls('farewell')],
  ['124-revisit', halls('revisit')],
])

for (let n = 125; n <= 148; n++) {
  const fragment = String(n)
  shushanComparators.set(fragment, async (game, reforge) =>
    (await import('./shushan-tower-compare.mjs')).compareTower(fragment, game, reforge),
  )
}

for (let n = 149; n <= 157; n++) {
  const fragment = String(n)
  shushanComparators.set(fragment, async (game, reforge) =>
    (await import('./shushan-pillars-compare.mjs')).comparePillars(fragment, game, reforge),
  )
}
for (const fragment of ['149-return', '157-bedside', '157-medicine']) {
  shushanComparators.set(fragment, async (game, reforge) =>
    (await import('./shushan-pillar-visits-compare.mjs')).comparePillarVisit(
      fragment,
      game,
      reforge,
    ),
  )
}

// Keep the global registry lazy. Loading a historic comparator must not
// evaluate the Shushan route builder or its current encounter catalogue.
for (const fragment of [
  '125-return',
  '126-return',
  '127-return',
  '132-pass',
  '133-remains',
  '135-sealed',
  '135-passage',
  '136-decline',
  '136-reconsider',
  '137-empty',
  '139-return',
  '139-reading',
  '139-enquire',
  '139-recruit',
  '139-answer',
  '140-stumped',
  '144-north',
  '144-cross',
  '148-return',
  '125-orb',
  '126-orb',
  '127-orb',
  '128-no-exit',
  '141-book',
  ...treasureTours.map(([parent, , , [[first]]]) => `${parent}-chests-${first}`),
]) {
  shushanComparators.set(fragment, async (game, reforge) =>
    (await import('./shushan-detours-compare.mjs')).compareDetours(fragment, game, reforge),
  )
}
