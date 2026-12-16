import { mealCausalObserverScript } from './meal-observer.mjs'

// Browser hooks belong to one host. Advance the same clock for explicit
// world draws and recorder callbacks without installing hooks on Node.
export function mealObserverFixture() {
  const host = {}
  let ms = 0
  const now = () => ++ms
  new Function('globalThis', 'performance', mealCausalObserverScript())(host, { now })
  return { host, now }
}
