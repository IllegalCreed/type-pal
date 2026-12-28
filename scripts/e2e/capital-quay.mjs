import assert from 'node:assert/strict'
import { readBaiheParent } from './baihe-parent.mjs'
import { observeSideStoryUi } from './side-stories/choices.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import { capital } from './yangzhou-capital.mjs'
import { branch, point, visitAt } from './yangzhou-visits.mjs'

export function readCapitalGate(engine, from) {
  return readBaiheParent(engine, from, {
    id: capital.fragment,
    entry: capital.entry,
    end: capital.end,
    read: capital.readStart,
    accepted: {
      game: '2d0073a213f85bdde15cd92dcefa1280be609709d5621e3d06d5cd1a9dfc2980',
      reforge: '47a054aea6a5efb626dfe3481e7d8a1cbd9473b3987a7b17223e507eddc0db9d',
    },
  })
}

// A room can activate previously hidden performers. Record the whole room
// even if the route stops short of talking to any of them.
export function watchCapital(engine, spec) {
  const scenes = Object.keys(spec.maps)
  const contacts = spec.ranges.flatMap(([s, first, last]) =>
    Array.from({ length: last - first + 1 }, (_, i) => ({
      scene: `s${s}`,
      owner: `e${first + i}`,
    })),
  )
  const observer = observeSuzhouBattle(
    engine,
    scenes,
    spec.actor ?? contacts[0].owner,
    contacts.map(({ owner }) => owner),
    contacts,
    spec.battleScene ?? scenes.at(-1),
    { longDialogue: true },
  )
  return `${observeRouteAudio(observer)};(${observeSideStoryUi})()`
}

export function playCapital(spec, args, live, perform, verify) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: [...new Set(Object.values(spec.maps).map((id) => Number(id.slice(4))))],
    beats: Array(spec.pages ?? spec.visits.reduce((n, v) => n + v.pages, 0)).fill(0),
    observation: (engine) => watchCapital(engine, spec),
    async story(ctx) {
      const { engine, page, report } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      if (perform) await perform(ctx)
      else {
        for (const [i, leg] of spec.walks.entries()) {
          await ctx.walk(leg)
          await visitAt(ctx, spec, i)
        }
      }
      await ctx.control(spec.end)
      report.after = await readTravelKit(page, engine)
      if (verify) verify(report)
      else assert.deepEqual(report.after, report.before)
    },
  })
}

export const gateRooms = [
  [107, 1990, 1994, 102],
  [112, 2086, 2110, 103],
]
export const approach = [
  ['enter-capital', 'U1', [146, 70], 1991, 's112'],
  ['opera-stairs', 'U2', [151, 67], 2089],
]
export const quay = {
  ...branch(capital, {
    fragment: '097',
    name: 'capital-quay',
    endEvent: 'before-boatman',
    track: 12,
    ranges: [...gateRooms, [111, 2071, 2085, 103]],
    legs: [
      ...approach,
      ['pass-theatre', 'U6 L28 D11 L27', [96, 72], 2086, 's111'],
      ['face-boatman', 'L4 U54 R5', [97, 18]],
    ],
    visits: [],
    end: point('s111', 97, 18, 'right'),
    step: ['L1', [96, 18], 'left'],
  }),
  readStart: readCapitalGate,
  traceConfig: 'scripts/e2e/capital.config.mts',
}
export const runQuay = (args = process.argv.slice(2), live) =>
  // A continuous crossing has no intervening save menu. Wait for the
  // native stop after the final Right release before parking at the boat.
  playCapital(
    live
      ? {
          ...quay,
          terminalFrames: [
            ['party', 9],
            ['party-member-1', 9],
          ],
        }
      : quay,
    args,
    live,
  )
if (directStoryCommand(import.meta.url)) await runQuay()
