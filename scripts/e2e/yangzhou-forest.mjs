import { forestInn, runForestInn, watchForestInn } from './forest-inn.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { innTrack } from './yangzhou-descent.mjs'

// The grayscale thumbnail cannot distinguish the original red palette
// from a gray replacement. Retain RGB on the first visible return matte.
export function recordMatte() {
  const tap = globalThis.__palacePresentation
  const commit = tap.commit
  let found = false
  tap.commit = function (canvas, effects) {
    const before = tap.read().frames.length
    commit.call(this, canvas, effects)
    if (found || effects.held || effects.battle) return
    const { frames, worlds } = tap.read()
    if (frames.length === before) return
    const f = frames.at(-1)
    const view = worlds[f.world]
    if (
      !f.painted ||
      view?.scene !== 's110' ||
      !view.cast.some((a) => a.id === 'party' && a.position[0] === 0 && a.position[1] === 0)
    )
      return
    const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    if (!rgba.some((c, i) => i % 4 !== 3 && c > 7)) return
    const flatColor = rgba.every((v, i) => v === rgba[i % 4]) ? Array.from(rgba.slice(0, 3)) : null
    globalThis.__defeat.event('forest-matte', { frame: f.id, flatColor })
    found = true
  }
}
export function watchForestStage(engine) {
  return [watchForestInn(engine), `(${recordMatte})()`].join(';')
}
export const forest = {
  ...forestInn(innTrack, {
    fragment: '094',
    name: 'yangzhou-forest',
    endEvent: 'forest-inn-morning',
  }),
  observation: watchForestStage,
  visits: [
    { scene: 's110', owner: 2061, leg: 0, first: 16790, last: 16964, pages: 24 },
    { scene: 's106', leg: 0, first: 16627, last: 16682, pages: 9 },
    { scene: 's106', leg: 0, first: 16684, last: 16774, pages: 15 },
    { scene: 's110', leg: 0, first: 16974, last: 17013, pages: 5 },
  ],
}
export function runForest(args = process.argv.slice(2), live) {
  return runForestInn(forest, args, live)
}
if (directStoryCommand(import.meta.url)) await runForest()
