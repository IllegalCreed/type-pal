// Fixed contacts must match the reviewed step in both native traces.
const pinned = {
  196: [[2961, 32]],
  197: [],
  199: [],
  201: [
    [3173, 13],
    [3174, 52],
    [3176, 119],
  ],
  202: [[3181, 61]],
  203: [],
  205: [[2969, 15]],
  210: [[3199, 29]],
  211: [
    [3200, 89],
    [3201, 121],
    [3202, 153],
  ],
  212: [[3203, 43]],
  213: [[3206, 65]],
  214: [[3205, 22]],
  '196-fruit': [],
  '196-orchard': [
    [2964, 20],
    [2965, 49],
  ],
  '198-ice': [[3162, 45]],
  '200-bees': [[3173, 13]],
  '200-lamp': [
    [3172, 28],
    [3170, 107],
  ],
  '201-needle': [[3182, 73]],
  '204-stone': [
    [2969, 15],
    [2967, 52],
  ],
  '211-tea': [[3209, 55]],
  '212-stone': [],
  '213-venom': [],
}
export async function comparePeach(spec, game, reforge) {
  if (spec.fragment === '200')
    return (await import('./miao-dali-pursuit.mjs')).comparePursuit(spec, game, reforge, [3168])
  if (spec.fragment === '218')
    return (await import('./miao-peach-farewell.mjs')).compareWood(game, reforge)
  if (spec.conversation)
    return (await import('./miao-peach-talk.mjs')).compareTalk(spec, game, reforge)
  if (spec.home)
    return (await import('./miao-peach-homes-compare.mjs')).compareHouse(spec, game, reforge)
  if (spec.jewel)
    return (await import('./miao-peach-jewel-compare.mjs')).compareJewel(spec, game, reforge)
  if (spec.rows)
    return (await import('./miao-lockboxes-compare.mjs')).compareLockboxes(
      spec,
      game,
      reforge,
      pinned,
    )
  if (spec.fights)
    return (await import('./miao-march-compare.mjs')).compareMarch(spec, game, reforge, pinned)
  return (await import('./miao-peach-crossings.mjs')).comparePeachCrossing(spec, game, reforge)
}
