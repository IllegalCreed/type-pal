export const miaoComparators = new Map([
  [
    '158',
    async (game, reforge) => (await import('./miao-home-compare.mjs')).compareHome(game, reforge),
  ],
  [
    '159',
    async (game, reforge) => {
      const { bananas } = await import('./miao-road.mjs')
      return (await import('./miao-pickup-compare.mjs')).compareGathering(
        bananas,
        [9],
        game,
        reforge,
      )
    },
  ],
])
for (const id of ['158-return', '160']) {
  miaoComparators.set(id, async (game, reforge) => {
    const spec =
      id === '160'
        ? (await import('./miao-road.mjs')).woodland
        : (await import('./miao-gardens.mjs')).inside
    return (await import('./miao-trails-compare.mjs')).compareCrossing(spec, game, reforge)
  })
}

for (const [id, lengths] of [
  ['158-herbs', [11, 4, 2, 5, 4, 12, 6]],
  ['158-grove', [111, 1, 6]],
  ['158-vines', [96, 18, 83]],
  ['160-garden', [11, 21, 7, 68, 44, 68, 102]],
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const spec = (await import('./miao-gardens.mjs')).gardens.find((s) => s.fragment === id)
    return (await import('./miao-pickup-compare.mjs')).compareGathering(
      spec,
      lengths,
      game,
      reforge,
    )
  })
}

miaoComparators.set('161', async (game, reforge) => {
  const { canopy } = await import('./miao-treetops.mjs')
  return (await import('./miao-trails-compare.mjs')).compareCrossing(canopy, game, reforge)
})

miaoComparators.set('162', async (game, reforge) => {
  const { hollows } = await import('./miao-hollows.mjs')
  return (await import('./miao-march-compare.mjs')).compareMarch(hollows, game, reforge, {
    162: [[3307, 43]],
  })
})
miaoComparators.set('163', async (game, reforge) => {
  const { firstGift } = await import('./miao-first-gift.mjs')
  return (await import('./miao-fruit-compare.mjs')).compareFruit(firstGift, game, reforge)
})

miaoComparators.set('164', async (game, reforge) =>
  (await import('./miao-perch-compare.mjs')).comparePerch(game, reforge),
)

miaoComparators.set('165', async (game, reforge) => {
  const { lift } = await import('./miao-first-flight.mjs')
  return (await import('./miao-flight-compare.mjs')).compareFlight(lift, game, reforge)
})
miaoComparators.set('163-backtrack', async (game, reforge) => {
  const { backtrack } = await import('./miao-orchard.mjs')
  return (await import('./miao-march-compare.mjs')).compareMarch(backtrack, game, reforge, {
    '163-backtrack': [],
  })
})
for (const [id, lengths] of [
  ['163-orchard', [19, 4]],
  ['166-amber', [4]],
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const { canopyBranches } = await import('./miao-orchard.mjs')
    return (await import('./miao-pickup-compare.mjs')).compareGathering(
      canopyBranches.find((t) => t.fragment === id),
      lengths,
      game,
      reforge,
    )
  })
}
miaoComparators.set('166', async (game, reforge) =>
  (await import('./miao-north-compare.mjs')).compareNorth(game, reforge),
)
miaoComparators.set('167', async (game, reforge) => {
  const { raptor } = await import('./miao-raptor.mjs')
  return (await import('./miao-march-compare.mjs')).compareMarch(raptor, game, reforge, {
    167: [[3311, 17]],
  })
})
miaoComparators.set('168', async (game, reforge) => {
  const { bough } = await import('./miao-bough.mjs')
  return (await import('./miao-march-compare.mjs')).compareMarch(bough, game, reforge, { 168: [] })
})
miaoComparators.set('168-no-target', async (game, reforge) => {
  const { noTarget } = await import('./miao-no-target.mjs')
  return (await import('./miao-no-target-compare.mjs')).compareMiss(noTarget, game, reforge)
})
miaoComparators.set('168-ginkgo', async (game, reforge) => {
  const { ginkgo } = await import('./miao-bough.mjs')
  return (await import('./miao-pickup-compare.mjs')).compareGathering(ginkgo, [30], game, reforge)
})

miaoComparators.set('169', async (game, reforge) => {
  const { secondLift } = await import('./miao-second-flight.mjs')
  return (await import('./miao-flight-compare.mjs')).compareFlight(secondLift, game, reforge)
})

for (const [id, contacts] of [
  ['170', []],
  ['171', [[3306, 8]]],
  ['172', []],
  ['173', [[3309, 10]]],
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const { descentRoute } = await import('./miao-descent.mjs')
    return (await import('./miao-march-compare.mjs')).compareMarch(
      descentRoute.find((t) => t.fragment === id),
      game,
      reforge,
      { [id]: contacts },
    )
  })
}
miaoComparators.set('171-trial-fruit', async (game, reforge) => {
  const { trialFruit } = await import('./miao-descent.mjs')
  return (await import('./miao-pickup-compare.mjs')).compareGathering(
    trialFruit,
    [28],
    game,
    reforge,
  )
})

miaoComparators.set('174', async (game, reforge) => {
  const { secondGift } = await import('./miao-second-gift.mjs')
  return (await import('./miao-fruit-compare.mjs')).compareFruit(secondGift, game, reforge)
})
miaoComparators.set('175', async (game, reforge) => {
  const { twig } = await import('./miao-twig.mjs')
  return (await import('./miao-march-compare.mjs')).compareMarch(twig, game, reforge, { 175: [] })
})

for (const id of ['176', '176-return']) {
  miaoComparators.set(id, async (game, reforge) => {
    const { farRoutes } = await import('./miao-farside.mjs')
    return (await import('./miao-trails-compare.mjs')).compareCrossing(
      farRoutes.find((t) => t.fragment === id),
      game,
      reforge,
    )
  })
}
for (const [id, contacts] of [
  ['177', [[3128, 9]]],
  [
    '178',
    [
      [3127, 10],
      [3122, 68],
    ],
  ],
  ['181', []],
  ['182', []],
  ['183', []],
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const { nestRoutes } = await import('./miao-nest.mjs')
    return (await import('./miao-march-compare.mjs')).compareMarch(
      nestRoutes.find((t) => t.fragment === id),
      game,
      reforge,
      { [id]: contacts },
    )
  })
}

for (const id of ['179', '180'])
  miaoComparators.set(id, async (game, reforge) =>
    (await import('./miao-fork-compare.mjs')).compareFork(id, game, reforge),
  )
miaoComparators.set('184', async (game, reforge) =>
  (await import('./miao-nest-compare.mjs')).compareNest(game, reforge),
)
miaoComparators.set('185', async (game, reforge) =>
  (await import('./miao-phoenix-compare.mjs')).comparePhoenix(game, reforge),
)
miaoComparators.set('186', async (game, reforge) => {
  const { herbs } = await import('./miao-clearing.mjs')
  return (await import('./miao-pickup-compare.mjs')).compareGathering(
    herbs,
    [127, 53, 60],
    game,
    reforge,
  )
})

miaoComparators.set('187', async (game, reforge) =>
  (await import('./miao-cavity-compare.mjs')).compareCavity(game, reforge),
)

for (const id of [
  '187-return',
  '187-west',
  '188',
  '189',
  '189-north',
  '190',
  '190-south',
  '191',
  '191-vault',
  '192',
  '193',
  '193-return',
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const { cavernRoutes } = await import('./miao-cavern.mjs')
    const [spec] = cavernRoutes.find(([s]) => s.fragment === id)
    if (id === '191') return (await import('./miao-lore-compare.mjs')).compareLore(game, reforge)
    if (!spec.fights)
      return (await import('./miao-passage-compare.mjs')).comparePassage(spec, game, reforge)
    const contacts = {
      '187-west': [],
      189: [],
      '191-vault': [],
      188: [
        [3026, 22],
        [3025, 31],
      ],
      190: [
        [3023, 54],
        [3022, 81],
        [3019, 95],
        [3020, 138],
      ],
      '189-north': [[3024, 42]],
      '190-south': [
        [3017, 116],
        [3015, 179],
        [3014, 185],
      ],
    }
    if (spec.rows)
      return (await import('./miao-lockboxes-compare.mjs')).compareLockboxes(
        spec,
        game,
        reforge,
        contacts,
      )
    return (await import('./miao-march-compare.mjs')).compareMarch(spec, game, reforge, contacts)
  })
}

for (const id of [
  '194',
  '195',
  '196',
  '197',
  '198',
  '199',
  '200',
  '201',
  '202',
  '203',
  '204',
  '205',
  '206',
  '194-warning',
  '195-return',
  '206-return',
  '198-return',
  '204-return',
  '196-orchard',
  '196-fruit',
  '198-ice',
  '200-bees',
  '200-lamp',
  '201-needle',
  '204-stone',
  '207',
  '208',
  '209',
  '210',
  '211',
  '212',
  '213',
  '214',
  '215',
  '216',
  '217',
  '207-refusals',
  '207-family',
  '208-talk',
  '209-return',
  '215-reminder',
  '216-return',
  '211-tea',
  '212-stone',
  '213-venom',
  '208-fruit',
  '208-house-2887',
  '208-house-2888',
  '208-house-2889',
  '208-house-2890',
  '208-house-2891',
  '218',
  '219',
  '220',
  '218-gone',
  '219-return',
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const { peachRoutes } = await import('./miao-peach.mjs')
    const [spec] = peachRoutes.find(([s]) => s.fragment === id)
    return (await import('./miao-peach-checks.mjs')).comparePeach(spec, game, reforge)
  })
}

for (const id of [
  '221',
  '222',
  '223',
  '224',
  '225',
  '226',
  '227',
  '228',
  '229',
  '230',
  '231',
  '232',
  '233',
  '234',
  '235',
  '236',
  '237',
  '238',
  '239',
  '240',
  '241',
  '242',
  '193-direct-from-tree',
  '221-lingshan',
  '221-mountain-return',
  '222-battlefield',
  '222-valley-guard',
  '223-city-watch',
  '224-leave-before-council',
  '224-early-cave',
  '224-hall-watch',
  '225-warehouse',
  '226-elders',
  '227-stairs-again',
  '227-back-to-wood',
  '224-town-voices',
  '224-black-miao',
  '224-han-lane',
  '224-han-gossip',
  '224-house-bracer',
  '224-house-child',
  '224-house-supplies',
  '224-house-family',
  '224-house-armory',
  '224-house-medicine',
  '224-house-war-widow',
  '224-house-poppy',
  '224-house-outfit',
  '224-house-pawn',
  '224-house-herbalist',
  '224-house-elixir',
  '224-house-couple',
  '224-sell-and-buy',
  '224-patrol-3475',
  '224-patrol-3476',
  '224-patrol-3479',
  '224-patrol-3480',
  '224-patrol-3481',
  '230-cave-mouth',
  '234-return-from-depths',
  '230-outer-teleport',
  '234-inner-teleport',
  '241-sealed-gate',
  '241-after-horn',
  '240-walk-out-1',
  '240-walk-out-2',
  '240-walk-out-3',
  '240-walk-out-4',
  '240-walk-out-5',
  '240-walk-back-1',
  '240-walk-back-2',
  '240-walk-back-3',
  '240-walk-back-4',
  '241-cave-reentry',
  '241-second-visit-1',
  '241-second-visit-2',
  '241-second-visit-3',
  '241-second-visit-4',
  '241-second-visit-5',
]) {
  miaoComparators.set(id, async (game, reforge) => {
    const { daliRoutes } = await import('./miao-dali.mjs')
    const [spec] = daliRoutes.find(([s]) => s.fragment === id)
    return (await import('./miao-dali-checks.mjs')).compareDali(spec, game, reforge)
  })
}
