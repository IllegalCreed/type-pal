import { bossVictoryObserver, winRedKing } from './baihe-boss-victory.mjs'
import { POOL_CAST, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { POOL_END } from './baihe-pool-route.mjs'
import {
  RED_KING_BEATS,
  RED_KING_END,
  RED_KING_STEP,
  readRedKingStart,
  WAKE_RED_KING,
} from './baihe-red-king-route.mjs'
import { installTeachingFilm } from './jiu-jianxian-film.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

// A non-zero shake register alone cannot prove the strip reached the
// submitted image. Inspect each band after composition, and the item
// scroll area before the very first dissolve step mutates that image.
function installQuakeWitness() {
  const tap = globalThis.__palacePresentation
  const commit = tap.commit
  tap.commit = function (canvas, effects) {
    const shift = effects.fieldMotion?.shift ?? 0
    if (shift || effects.dither === 0) {
      const context = canvas.getContext('2d')
      const scale = canvas.width / 320
      const band = scale * Math.abs(shift)
      if (band) {
        const y = shift > 0 ? 0 : canvas.height - band
        effects.blackStrip = context
          .getImageData(0, y, canvas.width, band)
          .data.every((value, i) => i % 4 === 3 || value === 0)
      }
      if (effects.dither === 0) {
        const panel = context.getImageData(112 * scale, 45 * scale, 98 * scale, 9 * scale).data
        let count = 0
        for (let k = 0; k < panel.length; k += 4)
          if (panel[k + 1] >= 105 && panel[k + 2] >= 85 && Math.abs(panel[k] - panel[k + 1]) < 30)
            count++
        effects.scrollPixels = Math.round(count / (scale * scale))
      }
    }
    return commit.call(this, canvas, effects)
  }
}

const scenes = ['s059']
export function redKingObservation(engine) {
  const source = observeSuzhouBattle(engine, scenes, 'e1048', POOL_CAST, POOL_CAST, 's059', {
    longDialogue: true,
  })
  return observeRouteAudio(
    [
      source,
      bossVictoryObserver(engine, 27),
      `(${installTeachingFilm})()`,
      `(${installQuakeWitness})()`,
    ].join(';'),
  )
}
export async function runRedKing(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '051',
    name: 'baihe-red-king',
    start: POOL_END,
    end: () => RED_KING_END,
    fresh: RED_KING_STEP,
    freshFacing: 'right',
    startEvent: 'outside-red-king-control',
    endEvent: 'earth-orb-control',
    scenes,
    maps: [76],
    observation: redKingObservation,
    beats: RED_KING_BEATS,
    traceConfig: 'scripts/e2e/baihe-red-king.config.mts',
    readStart: readRedKingStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    extraSources: [
      ...POOL_SOURCES,
      ...[49, 50, 51, 52, 53, 60, 61, 63, 64, 65].flatMap((n) => [
        `data/extracted/data/scene/${n}.json`,
        `projects/pal/content/scenes/s0${n}.json`,
      ]),
    ],
    quickVictory: winRedKing,
    async story({ engine, report, page, walk, advance, battle, control }) {
      if (report.mode !== 'continuous') await unlockCaveAudio(page, engine, 83)
      await walk(WAKE_RED_KING)
      await advance('red-king-challenge', 6)
      await battle()
      await advance('earth-orb-history', 11)
      await control(RED_KING_END)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runRedKing()
