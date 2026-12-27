// Standalone and continuous inputs for the real precursor to e1970.
// No checkpoint writer, fixture, shortcut, menu choice, or manual attack.
import assert from 'node:assert/strict'
import { fieldLeg, POOL_SOURCES } from './baihe-bridges-route.mjs'
import { gameScene, scenarios } from './boss-entrances/scenarios.mjs'
import { readStoneSources } from './forest-inn-evidence.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { observeStoryBattle } from './story-battle-observation.mjs'
import { readPresentedPage, storyPageKey } from './story-battle-playback.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

export const stone = scenarios['stone-elder-auto']
const fields = ['s106', 's110']
const spawn = { scene: 's106', position: [94, 39], facing: 'left' }
const end = { scene: 's110', position: [67, 16], facing: 'right' }

export function forestInn(previous, { fragment, name, endEvent }) {
  assert.deepEqual(previous.end, spawn)
  assert(fragment && name && endEvent && previous.entry && previous.endEvent)
  assert.equal(typeof previous.verifyStart, 'function')
  assert.equal(typeof previous.readStart, 'function')
  return {
    fragment,
    name,
    entry: name,
    start: previous.end,
    end,
    startEvent: previous.endEvent,
    endEvent,
    maps: { s106: 'map-101', s110: 'map-126' },
    walks: [
      fieldLeg('enter-forest-inn', spawn.position, 'L1', [75, 14], 'dialogue', 's106', 's110'),
    ],
    freshStep: fieldLeg('wake-readback', end.position, 'U1', [67, 15], 'ready', end.scene),
    freshFacing: 'up',
    readStart: fromSegment(previous),
    verifyStart: previous.verifyStart,
    traceConfig: previous.traceConfig ?? 'scripts/e2e/yangzhou.config.mts',
  }
}

// The story recorder owns __bossForeground. Q2's second foreground recorder
// would be overwritten. Reuse its catalog and native battle taps instead.
export function watchForestInn(engine) {
  const { owner, scene, seed, watched, world, sceneRoute } = stone
  return observeRouteAudio(
    observeStoryBattle(fields, {
      engine,
      scene,
      gameScene: gameScene(stone),
      owner,
      seed,
      watched,
      handoffScene: world.handoff.scene,
      visitScenes: fields,
      routeContacts: sceneRoute.visits.map(({ scene, owner }) => ({ scene, owner })),
      longDialogue: true,
      longGameVisit: true,
    }),
  )
}

const line = (text) => String(text).replace(/\s/gu, '')
export function admitStonePage(box, group) {
  assert(group && storyPageKey(box), 'unexpected automatic battle prompt')
  assert.equal(line(box.text), line(group.rows.map((r) => r.text).join('')))
  if (box.ids)
    assert.deepEqual(
      box.ids,
      group.rows.map((r) => r.id),
    )
}

export function playStoneAuto(groups) {
  assert.deepEqual(
    groups.map((g) => g.rows[0].ip),
    [41475, 41479, 41484],
  )
  return async function confirmStonePages(
    { page, engine, report, press, capture, health },
    plan,
    outcomeRequired,
  ) {
    assert.equal(plan, undefined)
    assert.equal(outcomeRequired, 'terminated')
    const read = () => page.evaluate(() => window.__defeat.read())
    const deadline = Date.now() + 160000
    const keys = new Set()
    assert.deepEqual([report.battlePlan, report.battlePages, report.settlement], [[], [], []])
    for (;;) {
      health()
      assert(Date.now() < deadline, 'automatic battle deadline')
      const { state, overflow, ended, outcome } = await read()
      assert.equal(overflow, false)
      if (ended) {
        assert.equal(outcome, 'terminated')
        assert.equal(keys.size, groups.length)
        return outcome
      }
      const box = state?.box
      const key = storyPageKey(box)
      if (key && !keys.has(key)) {
        assert.equal(state.scene, stone.scene)
        admitStonePage(box, groups[keys.size])
        if (capture.enabled)
          assert(
            await capture.readable(box.text, key, async () =>
              storyPageKey((await read()).state?.box),
            ),
          )
        const submitted = await readPresentedPage(page, key, false)
        admitStonePage(submitted, groups[keys.size])
        report.battlePages.push(submitted)
        keys.add(key)
        await press(engine === 'game' ? 'Space' : 'Enter', 'confirm a fully presented battle page')
      }
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
    }
  }
}

export async function runForestInn(spec, args, live) {
  const source = await readStoneSources(spec)
  const { facts, q2 } = source
  const pages = q2.automatic.presentation.battleDialogue
  const counts = [
    facts.inn.length,
    facts.ambush.length,
    pages.length,
    facts.aftermath.length - 1,
    facts.return.length,
  ]
  assert.deepEqual(counts, [24, 9, 3, 14, 5])
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: fields,
    maps: [101, 126],
    extraSources: [
      ...new Set([
        ...POOL_SOURCES,
        ...q2.paths,
        'data/extracted/data/object-magics.json',
        'data/extracted/data/magic.json',
        ...[104, 107].flatMap((n) => [
          `projects/pal/content/scenes/s${n}.json`,
          `data/extracted/data/scene/${n}.json`,
        ]),
      ]),
    ],
    observation: spec.observation ?? watchForestInn,
    beats: Array(counts.reduce((a, b) => a + b, 0)).fill(0),
    playBattle: playStoneAuto(pages),
    async story({ engine, page, walk, advance, battle, control, until }) {
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, 12)
      await walk(spec.walks[0])
      await advance('forest-inn', 24, 's110')
      await advance('forest-ambush', 9, 's106')
      await battle(undefined, 'terminated')
      await advance('forest-aftermath', 14, 's106')
      // Do not send a key for L16766. The first center line in s110 owns
      // the next confirmation, after the timed caption and palette transfer.
      await until(
        () => page.evaluate(() => window.__defeat.read()),
        (x) => x.ended && x.state?.scene === 's110' && !!storyPageKey(x.state.box),
        'L16980 wake dialogue',
        30000,
      )
      await advance('forest-wake', 5, 's110')
      await control(spec.end)
    },
  })
}
